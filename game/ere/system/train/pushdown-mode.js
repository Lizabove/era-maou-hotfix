/**
 * @file 「被推倒」模式控制器（2026-10-25，照根目录 `被推倒-实现方案.md` 定稿实现）。
 *
 * 状态落点（全部在调教域 tequip / tflag，不占持久存档槽）：
 *   - `tequip:<target>:158` 单人被推倒状态
 *   - `tequip:<target>:159` 双人被逆推状态
 *   - `tflag:903` 剩余回合数（进入时 7 + rand(4) = 7..10）
 *   - `tflag:904` 双人模式当前主动方（0 = target / 1 = assi；普通回合翻转，多人回合不翻转）
 *   - `tflag:905` [917] 任她五回合的快速连播剩余次数（>0 时不弹三按钮，减至 0 自动结束）
 *   - `tequip:<target>:216` 面部骑乘装着位
 *   - `tflag:906` [217] 双人逆推变体位（0 = 目标骑乘+助手面部奉仕 / 1 = 助手骑乘+目标面部奉仕）
 *
 * 底部交互三按钮：
 *   - [915] 回归主导
 *   - [916] 再多一回合
 *   - [917] 任她五回合
 */
'use strict';

const era = require('#/era-electron');
const passout_state = require('#/system/train/passout-state');
const era_flag = require('#/era-utils/era-flag');
const { chara_callname } = require('#/utils/callname-utils');
const { print_button_grid } = require('#/utils/button-grid');
const { emit_pushdown_reaction } = require('#/data/pushdown-lines');

const BTN_REGAIN = 915;
const BTN_ONE_MORE = 916;
const BTN_FIVE_TURNS = 917;

/** 单人主动池（她主动对调教者施为的指令） */
const SOLO_POOL = [30, 31, 32, 33, 34, 36, 37, 38, 6, 24, 25, 215, 216];
/** 双人逆推 30% 多人回合池（217 优先，不可用退 68/71/66） */
const MULTI_POOL = [217, 68, 71, 66];

const default_rand = (n) => Math.floor(Math.random() * n);
const get = (k) => era.get(k) || 0;
const abl = (cid, i) => Math.floor(get(`abl:${cid}:${i}`));
const tal = (cid, i) => (get(`talent:${cid}:${i}`) ? 1 : 0);

/** 指令 → 类别键（供 §3.2 性格系数查表） */
function category_of(com) {
  switch (com) {
    case 30:
      return 'hand';
    case 31:
      return 'mouth';
    case 32:
      return 'chest';
    case 38:
      return 'foot';
    case 34:
    case 36:
      return 'ride';
    case 6:
      return 'kiss';
    case 37:
    case 215:
      return 'anal_srv';
    case 33:
      return 'sumata';
    case 24:
    case 25:
      return 'rape';
    case 216:
      return 'facesit';
    default:
      return 'other';
  }
}

/** §3.2① 基础权重（完全看主动方自身的 ABL 与素质，至少保底 1） */
function base_weight(cid, com) {
  const s16 = abl(cid, 16); // 侍奉精神
  const s13 = abl(cid, 13); // 侍奉技术
  const s12 = abl(cid, 12); // 技巧
  const s32 = abl(cid, 32); // 精液中毒
  const s20 = abl(cid, 20); // 抖S气质
  const s11 = abl(cid, 11); // 欲望
  const s1 = abl(cid, 1); // 乳房感觉
  const s2 = abl(cid, 2); // 私处感觉
  const s3 = abl(cid, 3); // 肛门感觉
  const s22 = abl(cid, 22); // 百合气质
  const t85 = tal(cid, 85); // 爱慕
  const t76 = tal(cid, 76); // 淫乱

  let w = 1;
  switch (com) {
    case 30: // 手淫
      w = s16 * 2 + s13 + s12 / 2;
      break;
    case 31: // 口交(奴)
      w = s16 * 2 + s13 + s32 * 2;
      break;
    case 32: // 乳交
      w = s16 * 2 + s13 + s1;
      break;
    case 38: // 足交
      w = s20 * 2 + s13;
      break;
    case 34: // 骑乘位
      w = s11 + s2 + t76 * 2;
      break;
    case 36: // 骑乘位肛交
      w = s11 + s3 + t76 * 2;
      break;
    case 6: // 接吻
      w = (t85 + t76) * 2 + s22;
      break;
    case 37: // 肛门侍奉
      w = s20 * 2 + s13;
      break;
    case 33: // 股间性交
      w = s16 * 2 + s2;
      break;
    case 24: // 逆强奸
    case 25: // 逆肛门强奸
      w = s20 * 3 + s11 + t76 * 2;
      break;
    case 216: // 面部骑乘
      w = s20 * 2 + t76 * 2 + s2 + 2;
      break;
    case 215: // 肛门奉仕
      w = s20 * 2 + t76 * 2 + s3 + 2;
      break;
    default:
      w = 2;
  }
  return Math.max(1, w);
}

/** §3.2② K 号性格偏好表（命中类别 ×1.8） */
const K_PREF = {
  0: ['hand', 'mouth', 'kiss'],
  1: ['ride', 'kiss'],
  2: ['hand', 'mouth', 'chest'],
  3: ['foot', 'rape'],
  4: ['hand', 'mouth'],
  5: ['kiss', 'ride', 'sumata'],
  6: ['rape', 'foot', 'anal_srv', 'facesit'],
  7: ['ride', 'mouth'],
  8: ['chest', 'sumata'],
  9: ['rape', 'anal_srv', 'foot', 'facesit'],
  10: ['facesit', 'anal_srv', 'foot'],
  11: ['chest', 'hand', 'kiss'],
  12: ['hand', 'mouth', 'ride'],
  13: ['ride', 'kiss'],
  14: ['rape', 'foot'],
  15: ['mouth', 'chest', 'sumata'],
  19: ['kiss', 'ride', 'facesit'],
  904: ['kiss', 'ride', 'facesit'],
  901: ['kiss', 'ride', 'hand'],
  902: ['foot', 'rape', 'facesit'],
  903: ['foot', 'facesit', 'ride'],
  905: ['mouth', 'chest', 'ride', 'kiss', 'facesit', 'anal_srv'],
};

function k_multiplier(cid, com) {
  let k = -1;
  try {
    const { get_kojo_num } = require('#/kojo/kojo-system');
    const local = get_kojo_num(cid);
    if (local >= 100 && local < 120) k = local - 100;
    else if (local === 134) k = 34;
    else if (local >= 1001) k = local - 100;
    else if (local >= 901) k = local;
  } catch (_) {
    k = -1;
  }
  const cat = category_of(com);
  let mult = 1.0;
  if (k === 2) mult *= 0.8; // K2 畏缩整体 ×0.8
  if (k === 905) mult *= 1.25; // K905 露露姆均衡偏高
  const prefs = K_PREF[k];
  if (prefs && prefs.includes(cat)) {
    mult *= 1.8;
  }
  return mult;
}

/** 计算单条指令的最终抽签权重 */
function calc_weight(cid, com, prev_com, rand = default_rand) {
  let w = base_weight(cid, com) * k_multiplier(cid, com);
  if (com === prev_com) {
    w *= 0.5; // 连用同一条权重减半
  }
  // ±20% 随机扰动（0.80 ~ 1.20）
  const jitter = 0.8 + (rand(41) / 100);
  return Math.max(0.1, w * jitter);
}

/** 进调教（EVENTTRAIN）时清理被推倒与面部骑乘残留状态 */
function reset_state(target = era_flag.target, assi = era_flag.assi) {
  era.set('tflag:903', 0);
  era.set('tflag:904', 0);
  era.set('tflag:905', 0);
  era.set('tflag:906', 0);
  if (target >= 0) {
    era.set(`tequip:${target}:158`, 0);
    era.set(`tequip:${target}:159`, 0);
    era.set(`tequip:${target}:216`, 0);
  }
  if (assi > 0) {
    era.set(`tequip:${assi}:158`, 0);
    era.set(`tequip:${assi}:159`, 0);
    era.set(`tequip:${assi}:216`, 0);
  }
}

/** 当前是否处于被推倒模式（158 单人或 159 双人） */
function active(target = era_flag.target) {
  if (target === undefined || target < 0) return false;
  return Boolean(get(`tequip:${target}:158`) || get(`tequip:${target}:159`));
}

/** 当前是否为 159 双人逆推模式 */
function is_double(target = era_flag.target) {
  if (target === undefined || target < 0) return false;
  return Boolean(get(`tequip:${target}:159`)) && era_flag.assi > 0;
}

/** 当前回合的主动角色（单人恒为 target；双人按 tflag:904 为 target 或 assi） */
function current_actor() {
  if (is_double() && get('tflag:904') === 1 && era_flag.assi > 0) {
    return era_flag.assi;
  }
  return era_flag.target;
}

/**
 * 开启被推倒模式（由 com158 / com159 调用）。
 * @param {158|159} mode
 * @param {(n: number) => number} [rand]
 */
async function begin(mode = 158, rand = default_rand) {
  const target = era_flag.target;
  era.set(`tequip:${target}:158`, 1);
  if (mode === 159) {
    era.set(`tequip:${target}:159`, 1);
  } else {
    era.set(`tequip:${target}:159`, 0);
  }
  // 持续 7–10 回合
  const turns = 7 + rand(4);
  era.set('tflag:903', turns);
  era.set('tflag:904', 0);
  era.set('tflag:905', 0);
  await emit_pushdown_reaction('enter', target, rand);
  if (mode === 159 && era_flag.assi > 0) {
    await emit_pushdown_reaction('enter', era_flag.assi, rand);
  }
}

/** 检查当前 usable 里是否有被推倒池内的可用指令 */
function has_usable(usable = []) {
  const pool = is_double() ? [...SOLO_POOL, ...MULTI_POOL] : SOLO_POOL;
  return pool.some((id) => usable.includes(id));
}

/**
 * 从 usable 中按角色偏好抽取本回合自动执行的指令（§3.2 + §3.3）。
 * @param {number[]} usable
 * @param {(n: number) => number} [rand]
 * @returns {number} 抽中的指令号（无可用时返回 -1）
 */
function pick(usable = [], rand = default_rand) {
  const prev = era_flag.prevcom;

  // 双人模式：30% 概率进入「多人回合」（优先 217 双人逆推，不可用时退 68/71/66）
  if (is_double()) {
    const multi_candidates = MULTI_POOL.filter((id) => usable.includes(id));
    if (multi_candidates.length > 0 && rand(100) < 30) {
      if (multi_candidates.includes(217)) {
        return 217;
      }
      const rest = multi_candidates.filter((id) => id !== 217);
      return rest[rand(rest.length)];
    }
  }

  // 单人池加权轮盘
  const candidates = SOLO_POOL.filter((id) => usable.includes(id));
  if (candidates.length === 0) {
    // 若单人池全不可用但双人池可用，兜底从双人池取
    const fallback_multi = is_double() ? MULTI_POOL.filter((id) => usable.includes(id)) : [];
    if (fallback_multi.length > 0) return fallback_multi[0];
    return -1;
  }

  const actor = current_actor();
  // 普通回合翻转双人主动位（下次换另一人）
  if (is_double()) {
    era.set('tflag:904', get('tflag:904') === 1 ? 0 : 1);
  }

  const weights = candidates.map((id) => calc_weight(actor, id, prev, rand));
  const total = weights.reduce((s, x) => s + x, 0);
  let r = (rand(10000) / 10000) * total;
  for (let i = 0; i < candidates.length; i += 1) {
    r -= weights[i];
    if (r <= 0) {
      return candidates[i];
    }
  }
  return candidates[candidates.length - 1];
}

/** 每回合自动指令前的状态行与主导旁白 */
async function narrate(rand = default_rand) {
  const target = era_flag.target;
  const assi = era_flag.assi;
  const left = get('tflag:903');
  if (is_double()) {
    era.print(`<被两人逆推中（剩余 ${left} 回合）>`);
  } else {
    era.print(`<被推倒中（剩余 ${left} 回合）>`);
  }
  const actor = is_double() && get('tflag:904') === 1 && assi > 0 ? assi : target;
  await emit_pushdown_reaction('turn', actor, rand);
}

/**
 * 结束被推倒模式并清理状态。
 * @param {'regain'|'finish'|'faint'|'no_usable'|'cancelled'} reason
 * @param {(n: number) => number} [rand]
 */
async function end(reason = 'finish', rand = default_rand) {
  const target = era_flag.target;
  const assi = era_flag.assi;
  const was_double = is_double(target);
  reset_state(target, assi);

  const tname = chara_callname(target) || '她';
  if (reason === 'regain') {
    era.print(`你重新掌握了主动权，将${tname}压回身下。`);
    await emit_pushdown_reaction('regain', target, rand);
  } else if (reason === 'faint') {
    era.print(`${tname}先一步体力不支瘫软下来，主动权回到了你手中。`);
    if (!passout_state.is_passed_out(target)) {
      await emit_pushdown_reaction('finish', target, rand);
    }
  } else if (reason === 'no_usable' || reason === 'cancelled') {
    era.print(`${tname}也没了继续主动的兴致，退开身子把主导权让了回来。`);
  } else {
    era.print(`${was_double ? '两人' : tname}总算尽兴地松开了手，主动权重新回到你手中。`);
    await emit_pushdown_reaction('finish', target, rand);
  }
}

/** 检查目标（及双人模式下的助手）是否失神或体力耗尽 */
function someone_fainted() {
  const target = era_flag.target;
  if ((passout_state.get() || 0) > 0) return true;
  if ((get(`base:${target}:0`) || 0) <= 0) return true;
  if (is_double() && era_flag.assi > 0 && (get(`base:${era_flag.assi}:0`) || 0) <= 0) {
    return true;
  }
  return false;
}

/**
 * 自动回合执行完毕后的收尾（扣减回合、判失神、处理 [917] 连播或弹出 [915]/[916]/[917] 三按钮）。
 * @param {(n: number) => number} [rand]
 * @returns {Promise<{ended: boolean, fast?: boolean}>}
 */
async function after_turn(rand = default_rand) {
  if (!active()) return { ended: true };

  // 1. 失神检查
  if (someone_fainted()) {
    await end('faint', rand);
    return { ended: true };
  }

  // 2. 剩余回合 -1
  const left = Math.max(0, get('tflag:903') - 1);
  era.set('tflag:903', left);

  // 3. 若处于 [917] 任她五回合连播中：逐回合递减，不问按钮；跑完自动结束
  const fast = get('tflag:905');
  if (fast > 0) {
    const next_fast = fast - 1;
    era.set('tflag:905', next_fast);
    if (next_fast <= 0 || left <= 0) {
      await end('finish', rand);
      return { ended: true };
    }
    return { ended: false, fast: true };
  }

  // 4. 自然回合耗尽 → 结束
  if (left <= 0) {
    await end('finish', rand);
    return { ended: true };
  }

  // 5. 渲染底部三枚控制按钮并等待输入
  era.drawLine();
  print_button_grid(
    [
      [BTN_REGAIN, '回归主导', { title: '立即结束被推倒状态，重新拿回调教主导权。' }],
      [BTN_ONE_MORE, '再多一回合', { title: '继续任由她主动施为一回合。' }],
      [BTN_FIVE_TURNS, '任她五回合', { title: '快速连播最多5回合（中途不再逐回合询问），跑完后自动拿回主导权。' }],
    ],
    3,
  );
  for (;;) {
    const choice = await era.input();
    if (choice === BTN_REGAIN) {
      await end('regain', rand);
      return { ended: true };
    }
    if (choice === BTN_ONE_MORE) {
      return { ended: false };
    }
    if (choice === BTN_FIVE_TURNS) {
      // [917] 是短版本：只缩短不延长；后续连跑至多 4 回合（含刚跑完的本回合共 5 回合，或接下来连跑 5 回合）
      // 按 §5.1「917 → tflag:905 = 5 后继续」，同时钳制 tflag:903 <= 5
      era.set('tflag:905', 5);
      if (get('tflag:903') > 5) {
        era.set('tflag:903', 5);
      }
      return { ended: false, fast: true };
    }
  }
}

module.exports = {
  BTN_REGAIN,
  BTN_ONE_MORE,
  BTN_FIVE_TURNS,
  SOLO_POOL,
  MULTI_POOL,
  reset_state,
  active,
  is_double,
  current_actor,
  begin,
  has_usable,
  pick,
  calc_weight,
  narrate,
  after_turn,
  end,
};
