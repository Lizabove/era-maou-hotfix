/**
 * @file 持续接吻系统：「一有破绽就接吻」（对齐 AM `TEQUIP:接吻` / `@EQUIP_COM6`，并按本作需求增强）。
 *
 * == 核心规则 ==
 *   1. 状态位：`tequip:<target>:6`（0 = 未开启；1..5 = 吻度层数，与 `source-check.js` 已有预留对齐）。
 *   2. 严格准入（执行 COM6 接吻 / COM128 正常位·接吻 后判定）：
 *      - 硬红线：`反抗刻印(MARK:3) === 0`（仅【接吻魔(371)】、【魔界傀儡(376)】或被推倒主动索吻 `tequip:158` 例外）；
 *      - 功勋【百无禁忌(`unleash`)】只免除 40 分实行值门槛，**仍受反抗刻印红线约束**；
 *      - 陷落/特化（爱慕 85 / 淫乱 76 / 接吻魔 371 / 荡唇 353 / 盲从 86 / 魔界傀儡 376）或被推倒中无反抗直通；
 *      - 否则按严格实行值算分（≥ 40 达标；剔除苦痛刻印与恐怖参数加分，纳入欲望、侍奉、快乐、欲情、口部感觉与 M 性向）。
 *   3. 回合联动（方案全 A）：
 *      - 不占口部的兼容动作默认一并触发接吻（含后背位侧头/扳下巴亲吻、被推倒主动索吻）；
 *      - 占口部或远距离指令（口交/舔阴/手足/道具场景等）本回合**暂停**不触发，但保留状态；
 *      - 戴口塞(45)、触手口辱(108/98)、3P(64)、颜面骑乘(216)、双人逆推(159/217)、魔兽/兽奸/死斗场、失神、切人([902]/[912]/[914])或手点 [918] 停止接吻时立即解除。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { PALAMLV } = require('#/era-utils/palam-level');
const { com_order } = require('#/system/train/com-order');
const exec_gate = require('#/system/train/exec-gate');
const passout_state = require('#/system/train/passout-state');
const { merit_owned } = require('#/system/merit-rules');
const { chara_callname } = require('#/utils/callname-utils');
const { NARRATION_POOL, VOICE_LINES } = require('#/data/continuous-kiss/index');

/** TEQUIP 槽位（0 = 关闭，1..5 = 吻度层数） */
const KISS_TEQUIP_BIT = 6;
const MAX_KISS_DEPTH = 5;
/** 严格档位持续接吻实行值门槛 */
const STRICT_SCORE_THRESHOLD = 40;

/** 本身即为完整接吻的指令：负责开启/加深，本回合不重复叠加 30% 追加结算 */
const DIRECT_KISS_COMS = new Set([6, 128]);

/** 硬冲突指令：执行前直接解除持续接吻 */
const BREAK_KISS_COMS = new Set([
  55, // 放置PLAY
  64, // 3P
  88, // 驱使魔兽PLAY
  89, // 兽奸PLAY
  159, // 被两人逆推
  200, 201, 202, 203, 204, 205, 206, 207, // 死斗场系
  216, // 颜面骑乘
  217, // 双人逆推
]);

/** 占口部、远距离、助手独舞或纯辅助指令：本回合暂停追加接吻，但保留持续状态 */
const PAUSE_KISS_COMS = new Set([
  1, // 舔阴
  4, // 口交(主)
  9, // 舔肛
  18, // 淋浴
  31, // 口交(奴)
  37, // 肛门侍奉
  38, // 足交
  41, // 鞭打
  43, // 眼罩
  44, // 绳子
  45, // 口塞
  47, // 穿戴拘束衣
  48, // 践踏
  50, 51, 52, 53, 54, 56, 57, 58, 59, // 药剂与场景
  60, // 助手接吻
  61, // 强制舔阴
  62, // 侵犯助手
  65, // 逆侵犯助手
  66, // 双枪口交
  68, // 双人口交
  69, // 69式
  71, // 双人乳交
  72, // 刮阴毛
  73, // 拨弄发型
  74, // 拔出来
  80, // 强制口交
  85, // 放尿
  87, // 穿环
  100, // 触手生物
  108, // 触手口辱
  110, // 穿脱衣服
  123, // 责弄颈部
  124, // 深喉
  125, // 自慰口交
  126, // 手淫口交
  127, // 轮流口交
  135, // 自助舔舐
  149, // 淋尿
  151, // 喝套内精液
  163, // 鼻钩
  168, // 肌肉松弛剂
  211, // 给对方足交
  213, // 侍奉舔阴
  215, // 口侍肛门
  218, // 生机灌注
]);

/** 后背/背面体位：允许侧头/扳过下巴接吻 */
const BACK_POSITION_COMS = new Set([
  21, // 后背位
  23, // 背面座位
  27, // 后背位肛交
  29, // 背面座位肛交
  131, // 后背位·胸爱抚
  132, // 后背位SP
  133, // 站立背后位
  134, // 背后位·尻抚
  141, // 尿道后背位
  144, // 尿道背面座位
  156, // 后背位肛交侍奉
  161, // 后背位侍奉
]);

/** 正面/骑乘/逆性交等插入结合类兼容动作（用于场景拆分描写） */
const INSERT_KISS_COMS = new Set([
  20, 22, 24, 25, 26, 28, 34, 36, 63,
  120, 121, 129, 130, 136, 137, 138, 139, 140, 142, 143, 145,
  155, 157, 160, 162, 166, 167,
]);

// COM6 同源源值表（用于 30% 追加折算）
const ABL_SERVE_TIERS_COM6 = [
  [50, 10, 4.0],
  [150, 50, 2.5],
  [200, 100, 1.5],
  [250, 180, 1.0],
  [300, 300, 0.5],
  [350, 500, 0.1],
];
const ABL_SKILL_TIERS_COM6 = [
  [0.5, 0.5],
  [0.8, 0.8],
  [1.0, 1.0],
  [1.5, 1.5],
  [2.5, 2.5],
  [4.0, 4.0],
];

/** 瞬时伴侣映射（targetCid -> playerCid），不进存档，防切人残留 */
const kiss_partner_by_target = new Map();
/** 防连出随机轮换记录（bucketKey -> 上次索引） */
const last_picked = new Map();

const times = (v, mult) => Math.floor(v * mult);

function palam_ladder(value) {
  if (value < PALAMLV[1]) return 0;
  if (value < PALAMLV[2]) return 1;
  if (value < PALAMLV[3]) return 2;
  if (value < PALAMLV[4]) return 3;
  if (value < PALAMLV[5]) return 4;
  return 5;
}

function kiss_depth(cid = era_flag.target) {
  if (typeof cid !== 'number' || cid < 0) return 0;
  return Math.max(0, Math.floor(era.get(`tequip:${cid}:${KISS_TEQUIP_BIT}`) || 0));
}

function is_kissing(cid = era_flag.target) {
  return kiss_depth(cid) > 0;
}

function clear_kiss(cid) {
  if (typeof cid !== 'number' || cid < 0) return;
  era.set(`tequip:${cid}:${KISS_TEQUIP_BIT}`, 0);
  kiss_partner_by_target.delete(cid);
}

function reset_all() {
  kiss_partner_by_target.clear();
  last_picked.clear();
  for (const cid of era.getCharactersInTrain()) {
    era.set(`tequip:${cid}:${KISS_TEQUIP_BIT}`, 0);
  }
}

/** 物理/场景硬阻断状态检查 */
function is_hard_blocked_state(cid) {
  if (typeof cid !== 'number' || cid < 0) return true;
  const t = (bit) => (era.get(`tequip:${cid}:${bit}`) || 0) !== 0;
  if (t(45) || t(98) || t(216) || t(159) || t(88) || t(89) || t(55)) {
    return true;
  }
  if ((passout_state.get(cid) || 0) >= 1) {
    return true;
  }
  const full_cloth =
    (era.get(`cflag:${cid}:42`) || 0) === 11 &&
    ((era.get(`cflag:${cid}:40`) || 0) & 64) !== 0;
  return full_cloth;
}

/** 同源计算主人口污扣分（避免反向 require com-caress.js） */
function calc_kiss_stain_penalty(cid, player) {
  const mouth = era.get(`stain:${player}:0`) || 0;
  let y = 0;
  if (mouth & 1) y += 1; // 爱液
  if (mouth & 4) y += 3; // 精液
  if (mouth & 8) y += 7; // 肛门
  if (mouth & 16) y += 1; // 母乳
  if (mouth & 32) y += 3; // 尿
  if (era.get(`tequip:${cid}:89`)) y = 7;
  if (era.get(`talent:${cid}:61`)) y = Math.floor(y / 3);
  if (era.get(`talent:${cid}:62`)) y *= 2;
  return Math.floor(y / 2);
}

/**
 * 严格档位准入判定：
 *   1. 硬阻断直接拒绝；
 *   2. 反抗刻印(MARK:3) > 0 一票否决（仅 接吻魔371 / 魔界傀儡376 / 被推倒158 例外，百无禁忌不豁免）；
 *   3. 陷落/特化或功勋【百无禁忌】直通；
 *   4. 严格实行值算分 ≥ 40（剔除苦痛刻印与恐怖参数加分，补入口部感觉与 M 性向）。
 */
async function evaluate_entry(cid = era_flag.target, player = era_flag.player) {
  if (is_hard_blocked_state(cid)) {
    return { ok: false, reason: 'blocked', score: 0, threshold: STRICT_SCORE_THRESHOLD };
  }
  const abl = (i) => Math.floor(era.get(`abl:${cid}:${i}`) || 0);
  const tal = (i) => (era.get(`talent:${cid}:${i}`) || 0) !== 0;
  const mark = (i) => Math.floor(era.get(`mark:${cid}:${i}`) || 0);
  const palam = (i) => era.get(`palam:${cid}:${i}`) || 0;

  const mark3 = mark(3);
  const bypass_resist = tal(371) || tal(376) || (era.get(`tequip:${cid}:158`) || 0) !== 0;
  if (mark3 > 0 && !bypass_resist) {
    return {
      ok: false,
      reason: 'resist_mark',
      mark3,
      score: 0,
      threshold: STRICT_SCORE_THRESHOLD,
    };
  }

  const fast_track =
    tal(85) || // 爱慕
    tal(76) || // 淫乱
    tal(371) || // 接吻魔
    tal(353) || // 荡唇
    tal(86) || // 盲从
    tal(376) || // 魔界傀儡
    merit_owned('unleash') || // 百无禁忌只免分数
    (era.get(`tequip:${cid}:158`) || 0) !== 0; // 被推倒主动索吻
  if (fast_track) {
    return {
      ok: true,
      reason: 'fast_track',
      score: STRICT_SCORE_THRESHOLD,
      threshold: STRICT_SCORE_THRESHOLD,
    };
  }

  const { a: base_a } = await com_order(0, 0);
  // 剔除畏惧来源（苦痛刻印 ×5、恐怖参数 L×3），避免纯靠拷打凑出持续湿吻
  const pain_contrib = mark(0) * 5;
  const fear_contrib = palam_ladder(palam(10)) * 3;
  let score = base_a - pain_contrib - fear_contrib;

  // COM6 专属项
  score += abl(11); // 欲望 ×1
  score += abl(16) * 4; // 侍奉精神 ×4
  score += mark(1) * 2; // 快乐刻印 ×2
  score += palam_ladder(palam(5)); // 欲情 L ×1
  if (tal(35)) score -= 1; // 害羞
  if (tal(61)) score += 1; // 不怕污臭
  if (tal(62)) score -= 1; // 反感污臭
  if (tal(63)) score += 6; // 献身的
  if (tal(71)) score -= 1; // 否定快感
  score -= calc_kiss_stain_penalty(cid, player);

  // 口部亲和项
  score += abl(6) * 2; // 口部感觉 ×2
  if (tal(238)) score += 8; // M性向

  if (score >= STRICT_SCORE_THRESHOLD) {
    return {
      ok: true,
      reason: 'score',
      score,
      threshold: STRICT_SCORE_THRESHOLD,
    };
  }
  return {
    ok: false,
    reason: 'score_low',
    score,
    threshold: STRICT_SCORE_THRESHOLD,
  };
}

/** COM6 / COM128 成功后尝试开启或加深持续接吻 */
async function try_activate_on_kiss(cid = era_flag.target, player = era_flag.player) {
  if (exec_gate.is_probing()) return false;
  const verdict = await evaluate_entry(cid, player);
  if (!verdict.ok) {
    if (verdict.reason === 'resist_mark') {
      era.print(
        `（${chara_callname(cid)}仍心怀抵触，暂无法进入【一有破绽就接吻】——需先消除反抗刻印）`,
        { color: '#B0B8C8' },
      );
    } else if (verdict.reason === 'score_low') {
      era.print(
        `（接吻契合度不足 ${verdict.score}/${verdict.threshold}，暂未进入【一有破绽就接吻】——提升顺从、侍奉、口部感觉或达成陷落后即可触发）`,
        { color: '#B0B8C8' },
      );
    }
    return false;
  }

  const prev = kiss_depth(cid);
  const next = Math.min(MAX_KISS_DEPTH, prev + 1);
  era.set(`tequip:${cid}:${KISS_TEQUIP_BIT}`, next);
  kiss_partner_by_target.set(cid, player);

  if (prev === 0) {
    era.print(
      '★ 唇舌难舍难分——进入【一有破绽就接吻】状态！（后续不占口部的动作将自动一并接吻，可随时通过 [918] 停止接吻）',
      { color: '#FF69B4' },
    );
  } else if (next > prev) {
    era.print(
      `★ 双唇缠绵更深——【一有破绽就接吻】吻度加深（Lv${next}）！`,
      { color: '#FF69B4' },
    );
  }
  return true;
}

/** 回合开始前检查：换人或硬冲突指令直接解除 */
function on_before_command(com, cid = era_flag.target, player = era_flag.player) {
  if (!is_kissing(cid)) return;
  if (kiss_partner_by_target.has(cid) && kiss_partner_by_target.get(cid) !== player) {
    clear_kiss(cid);
    return;
  }
  if (BREAK_KISS_COMS.has(com) || is_hard_blocked_state(cid)) {
    clear_kiss(cid);
  }
}

/** 指令执行后检查：若刚挂上口塞/触手口辱等阻断态，立刻解除 */
function on_after_command(com, cid = era_flag.target) {
  if (!is_kissing(cid)) return;
  if (BREAK_KISS_COMS.has(com) || is_hard_blocked_state(cid)) {
    clear_kiss(cid);
  }
}

/** 本回合是否允许同步追加接吻 */
function can_followup_kiss(com, cid = era_flag.target, player = era_flag.player) {
  if (!is_kissing(cid)) return false;
  if (DIRECT_KISS_COMS.has(com)) return false;
  if (BREAK_KISS_COMS.has(com) || PAUSE_KISS_COMS.has(com)) return false;
  if (is_hard_blocked_state(cid)) return false;
  if (kiss_partner_by_target.has(cid) && kiss_partner_by_target.get(cid) !== player) {
    return false;
  }
  return true;
}

/** 判定当前动作对应的接吻地文场景（pushdown / back / insert / caress） */
function resolve_kiss_scene(com, cid = era_flag.target) {
  if ((era.get(`tequip:${cid}:158`) || 0) !== 0) return 'pushdown';
  if (BACK_POSITION_COMS.has(com)) return 'back';
  if (INSERT_KISS_COMS.has(com)) return 'insert';
  return 'caress';
}

/** 结合吻度、荡唇(353)、擅用舌头(52)与接吻魔(371)计算表现档位（1..5） */
function effective_tier(cid, player, depth = kiss_depth(cid)) {
  const kiss_lover = (era.get(`talent:${cid}:371`) || 0) !== 0;
  const lewd_lips = (era.get(`talent:${cid}:353`) || 0) !== 0;
  const skilled_tongue = (era.get(`talent:${player}:52`) || 0) !== 0;
  let eff = Math.max(1, Math.min(5, depth + (lewd_lips ? 1 : 0) + (skilled_tongue ? 1 : 0)));
  if (kiss_lover && eff < 4) eff = 4;
  return eff;
}

/**
 * 路由受训角色对应的轻口上声线键：
 *   1. 十阶远征首领（cflag:9387 = 1..10）优先走 boss_1..boss_10（严禁污染通用性格）；
 *   2. 12 专属女主与 17 通用性格走 kojo_handler_id(cid) → k<hid>（19 归一至 k904）；
 *   3. 其余无匹配者走 generic 兜底。
 */
function resolve_kiss_voice_key(cid = era_flag.target) {
  if (typeof cid !== 'number' || cid < 0) return 'generic';
  const boss_stage = Math.floor(era.get(`cflag:${cid}:9387`) || 0);
  if (boss_stage >= 1 && boss_stage <= 10 && VOICE_LINES[`boss_${boss_stage}`]) {
    return `boss_${boss_stage}`;
  }
  let hid = -1;
  try {
    ({ kojo_handler_id: hid } = (() => {
      const { kojo_handler_id } = require('#/kojo/kojo-system');
      return { kojo_handler_id: kojo_handler_id(cid) };
    })());
  } catch (_) {
    hid = -1;
  }
  if (hid === 19) return 'k904';
  if (hid >= 0 && VOICE_LINES[`k${hid}`]) {
    return `k${hid}`;
  }
  return 'generic';
}

/** 防连出随机挑选：列表长度 > 1 时排除上一句索引 */
function pick_no_repeat(bucketKey, list) {
  if (!Array.isArray(list) || list.length === 0) return '';
  if (list.length === 1) {
    last_picked.set(bucketKey, 0);
    return list[0];
  }
  const prevIdx = last_picked.has(bucketKey) ? last_picked.get(bucketKey) : -1;
  let idx = Math.floor(Math.random() * list.length);
  if (idx === prevIdx) {
    idx = (idx + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
  }
  last_picked.set(bucketKey, idx);
  return list[idx];
}

function format_kiss_line(tpl, cid, player) {
  const t_name = chara_callname(cid);
  const p_name = chara_callname(player);
  return String(tpl || '').replace(/\{p\}/g, p_name).replace(/\{t\}/g, t_name);
}

function pick_kiss_voice_line(voiceKey, scene, tier, cid, player) {
  const entry = VOICE_LINES[voiceKey] || VOICE_LINES.generic;
  const fallback = VOICE_LINES.generic;
  const is_male_k14 = voiceKey === 'k14' && (era.get(`talent:${cid}:122`) || 0) !== 0;

  const scenePool =
    entry && entry.scenes && Array.isArray(entry.scenes[scene]) && entry.scenes[scene].length > 0
      ? entry.scenes[scene]
      : null;

  let tierPool = null;
  if (is_male_k14 && entry.male_tiers && Array.isArray(entry.male_tiers[tier]) && entry.male_tiers[tier].length > 0) {
    tierPool = entry.male_tiers[tier];
  } else if (entry && entry.tiers && Array.isArray(entry.tiers[tier]) && entry.tiers[tier].length > 0) {
    tierPool = entry.tiers[tier];
  }

  let chosenPool = null;
  let bucket = '';
  if (scenePool && tierPool) {
    if (Math.random() < 0.5) {
      chosenPool = scenePool;
      bucket = `voice:${voiceKey}:scene:${scene}`;
    } else {
      chosenPool = tierPool;
      bucket = `voice:${voiceKey}:tier:${tier}${is_male_k14 ? ':m' : ''}`;
    }
  } else if (tierPool) {
    chosenPool = tierPool;
    bucket = `voice:${voiceKey}:tier:${tier}${is_male_k14 ? ':m' : ''}`;
  } else if (scenePool) {
    chosenPool = scenePool;
    bucket = `voice:${voiceKey}:scene:${scene}`;
  } else {
    chosenPool = (fallback.tiers && fallback.tiers[tier]) || [];
    bucket = `voice:generic:tier:${tier}`;
  }

  const raw = pick_no_repeat(bucket, chosenPool);
  return raw ? format_kiss_line(raw, cid, player) : '';
}

/** 地文尾部追加联动接吻描写 + 轻量含混喘息口上（在 train_message_b 内调用） */
function maybe_print_kiss_narration(com = era_flag.selectcom, cid = era_flag.target, player = era_flag.player) {
  if (!can_followup_kiss(com, cid, player)) return false;
  const d = kiss_depth(cid);
  const scene = resolve_kiss_scene(com, cid);
  const tier = effective_tier(cid, player, d);
  const narPool =
    (NARRATION_POOL[scene] && NARRATION_POOL[scene][tier]) ||
    NARRATION_POOL.caress[tier] ||
    [];
  const narRaw = pick_no_repeat(`nar:${scene}:${tier}`, narPool);
  if (narRaw) {
    era.print(format_kiss_line(narRaw, cid, player));
  }
  if ((era.get('flag:7') || 0) > 0) {
    const voiceKey = resolve_kiss_voice_key(cid);
    const voiceLine = pick_kiss_voice_line(voiceKey, scene, tier, cid, player);
    if (voiceLine) {
      era.print(voiceLine);
    }
  }
  return true;
}

/** SOURCE_CHECK 阶段追加 30% 接吻结算（不依赖文本是否省略） */
function apply_continuous_kiss_source(cid = era_flag.target, player = era_flag.player) {
  const com = era_flag.selectcom || 0;
  if (!can_followup_kiss(com, cid, player)) return false;
  if (typeof cid !== 'number' || cid < 0) return false;

  const d = kiss_depth(cid);
  const abl = (c, i) => Math.floor(era.get(`abl:${c}:${i}`) || 0);
  const tal = (c, i) => (era.get(`talent:${c}:${i}`) || 0) !== 0;

  era.print('<一有破绽就接吻中>');

  // 1. 口部快感（SOURCE:21）：基础 150..270，受调教者擅用舌头(52)与目标接吻魔(371)加成
  let m_gain = [150, 180, 210, 240, 270][Math.min(Math.max(d - 1, 0), 4)];
  if (tal(player, 52)) m_gain = times(m_gain, 1.2);
  if (tal(cid, 371)) m_gain = times(m_gain, 1.5);
  era.add(`source:${cid}:21`, m_gain);

  // 2. 情爱/性行为/达成感/屈从/不洁（约 30% + 吻度深度加值）
  const p_skill = Math.min(abl(player, 12), 5);
  const serve = Math.min(abl(cid, 16), 5);
  const skill = Math.min(abl(cid, 12), 5);

  let love_src = times([100, 150, 200, 300, 500, 800][p_skill], 0.3) + 60 * d;
  if (tal(cid, 85)) love_src = times(love_src, 1.5);
  era.add(`source:${cid}:3`, love_src);

  const serve_row = ABL_SERVE_TIERS_COM6[serve];
  const skill_row = ABL_SKILL_TIERS_COM6[skill];
  const act_src = times(times(serve_row[0], skill_row[0]), 0.3) + 40 * d;
  const ach_src = times(times(serve_row[1], skill_row[1]), 0.3) + 30 * d;
  const sub_src = times([0, 0, 0, 50, 100, 200][p_skill], 0.3) + 20 * d;
  const y = calc_kiss_stain_penalty(cid, player);
  const dirty_src = times(times(y * 20 + 10, serve_row[2]), 0.3);

  era.add(`source:${cid}:4`, act_src);
  era.add(`source:${cid}:5`, ach_src);
  era.add(`source:${cid}:10`, sub_src);
  era.add(`source:${cid}:8`, dirty_src);

  // 3. 体力/气力微消耗
  era.add(`deltabase:${cid}:0`, -2);
  era.add(`deltabase:${cid}:1`, -15);

  // 4. 污垢双向交换（口 ⇔ 口）
  const merged_stain =
    (era.get(`stain:${cid}:0`) || 0) | (era.get(`stain:${player}:0`) || 0);
  era.set(`stain:${cid}:0`, merged_stain);
  era.set(`stain:${player}:0`, merged_stain);

  // 5. 接吻经验（对齐 AM EQUIP_COM6_2）
  const exp_bonus = Math.floor(
    Math.min(Math.max(d - 1, 0) + (tal(cid, 353) ? 1 : 0), 4) / 2,
  );
  const kiss_exp = 1 + exp_bonus;
  era.add(`exp:${cid}:96`, kiss_exp);
  era.add(`exp:${player}:96`, kiss_exp);
  era.print(`接吻经验+${kiss_exp}`);

  // 6. 爱情经验与主人接吻计数
  if ((era.get(`cflag:${cid}:2`) || 0) >= 1000 && era_flag.assiplay === 0) {
    const love_e = tal(cid, 85) ? 2 : 1;
    era.add(`exp:${cid}:23`, love_e);
    era.print(`爱情经验+${love_e}`);
  }
  if (era_flag.assiplay === 0) {
    era.add('tflag:30', 1);
  }
  return true;
}

module.exports = {
  BACK_POSITION_COMS,
  BREAK_KISS_COMS,
  DIRECT_KISS_COMS,
  INSERT_KISS_COMS,
  KISS_TEQUIP_BIT,
  MAX_KISS_DEPTH,
  PAUSE_KISS_COMS,
  STRICT_SCORE_THRESHOLD,
  apply_continuous_kiss_source,
  calc_kiss_stain_penalty,
  can_followup_kiss,
  clear_kiss,
  effective_tier,
  evaluate_entry,
  is_hard_blocked_state,
  is_kissing,
  kiss_depth,
  maybe_print_kiss_narration,
  on_after_command,
  on_before_command,
  pick_no_repeat,
  reset_all,
  resolve_kiss_scene,
  resolve_kiss_voice_key,
  try_activate_on_kiss,
};
