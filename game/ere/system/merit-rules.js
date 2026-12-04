/**
 * @file 功勋商店的买断位与规则件读取（2026-10-24 真机反馈四轮重做）。
 *
 * 设计口径（操作者拍板）：功勋商店卖的是**规则改写与继承权**，不卖数值垫子；
 * 买断件存 global:merit_own:{key}（跨存档跨周目），买断后**每次开局自动生效**
 * （eraAV 式）。本模块是叶子（只依赖 era），任何模块都可安全 require。
 *
 * 买断键表（价目见 page/page-merit-shop.js 的 RULES/STAMPS）：
 *   vip       议会贵宾——悬赏换批上限 3→6
 *   regulars  议会常客——告示只出二星题（一星池关闭）
 *   heroes    英杰云集——勇者基础等级基座抬到 20（更强来袭）
 *   golden    商店街的黄金时代——税金 ×2
 *   era       魔王的时代——通关结算日 500→1000
 *   patron    议会包养——悬赏赏金 ×1.5（旧的 flag:556 ×1.2 机制保留兼容）
 *   unleash   百无禁忌——实行值判定视为自动通过（物理门照旧）
 * 素质开门键 → 素质号：
 *   lewd 淫乱 76 / maso 自慰狂 74 / nymph 性爱狂 75 / anal 尻穴狂 77 /
 *   milk 弄乳狂 78
 */
'use strict';

const era = require('#/era-electron');
const { log_caught_error } = require('#/utils/safe-catch');

/** 买断桶（引擎三段键需桶先存在——§2.41 病根同款） */
const OWN_BUCKET = 'merit_own';

function ensure_bucket() {
  try {
    if (!era.get(`global:${OWN_BUCKET}`)) {
      era.set(`global:${OWN_BUCKET}`, {});
    }
  } catch (_) {
    /* 增益层 */
    log_caught_error('system/merit-rules:ensure_bucket', _);
  }
}

/** 是否已买断且当前启用某件（1 = 启用，2 = 已买断但暂停） */
function merit_owned(key) {
  try {
    ensure_bucket();
    return era.get(`global:${OWN_BUCKET}:${key}`) === 1;
  } catch (_) {
    return false;
  }
}

/** 是否曾买断某件（含 1=启用 与 2=暂停，二周目可 0 玉自由切换开关） */
function merit_purchased(key) {
  try {
    ensure_bucket();
    const v = era.get(`global:${OWN_BUCKET}:${key}`);
    return v === 1 || v === 2;
  } catch (_) {
    return false;
  }
}

/** 买断落位（商店购入时调；显式落盘由调用方或商店统一做） */
function merit_set_own(key, state = 1) {
  ensure_bucket();
  era.set(`global:${OWN_BUCKET}:${key}`, state);
  // 媚骨天成(lewd)与一见倾心(beloved)互斥启用：启用其一时若另一项已购则自动置为暂停(2)
  if (state === 1 && key === 'lewd' && merit_owned('beloved')) {
    era.set(`global:${OWN_BUCKET}:beloved`, 2);
  } else if (state === 1 && key === 'beloved' && merit_owned('lewd')) {
    era.set(`global:${OWN_BUCKET}:lewd`, 2);
  }
}

/** 已买断项 0 玉切换启用(1)/暂停(2) */
function merit_toggle_own(key) {
  if (!merit_purchased(key)) return false;
  const next = merit_owned(key) ? 2 : 1;
  merit_set_own(key, next);
  return next === 1;
}

/** 读取当前档的三档难度模式（exflag:9031：1=沙盒 / 0或2=标准 / 3=硬核） */
function get_game_mode() {
  try {
    const raw = Number(era.get('exflag:9031') || 0);
    if (raw === 1) return 1;
    if (raw === 3) return 3;
    return 2;
  } catch (_) {
    return 2;
  }
}

/** 当前是否为沙盒模式（exflag:9031 === 1） */
function is_sandbox_mode() {
  return get_game_mode() === 1;
}

/** 当前是否为硬核模式（exflag:9031 === 3） */
function is_hardcore_mode() {
  return get_game_mode() === 3;
}

/** 通关结算日（沙盒 999999 天无限制；硬核固定 100 天无视功勋延长；标准默认 100 天，买断双百王权 100→200 天） */
function era_day_limit() {
  const mode = Number(era.get('exflag:9031') || 0);
  if (mode === 1) return 999999;
  if (mode === 3) return 100;
  return merit_owned('era') ? 200 : 100;
}

/** 素质开门的键→素质号 */
const MERIT_TALENT_IDS = {
  maso: 74, // 自慰狂（耽溺指尖之印）
  nymph: 75, // 性爱狂（渴求交合之印）
  lewd: 76, // 淫乱（媚骨天成之印）
  anal: 77, // 尻穴狂（后庭盛开之印）
  milk: 78, // 弄乳狂（乳海沉沦之印）
  beloved: 85, // 爱慕（一见倾心之印）
};

/**
 * 素质盖章：对当前在队的所有角色，把已买断的开门素质全部写上。
 * 若已买断「一见倾心之印」（beloved），同时将角色初始好感度保底抬至 2000。
 * 调用点：NG+ 落地尾（此时名册已按继承选择定形）与 EVENTFIRST 尾
 * （一周目新档的初始奴隶）。幂等（素质带 1 即 1）。
 */
function stamp_merit_talents() {
  try {
    const owned = Object.keys(MERIT_TALENT_IDS).filter((k) => merit_owned(k));
    if (!owned.length) return 0;
    const has_beloved = owned.includes('beloved');
    const has_lewd = owned.includes('lewd') && !has_beloved;
    const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
    let n = 0;
    for (const cid of added) {
      if (cid <= 0) continue;
      for (const k of owned) {
        if (k === 'lewd' && has_beloved) continue;
        era.set(`talent:${cid}:${MERIT_TALENT_IDS[k]}`, 1);
        n += 1;
      }
      if (has_beloved) {
        era.set(`talent:${cid}:76`, 0);
        if ((era.get(`cflag:${cid}:2`) || 0) < 2000) {
          era.set(`cflag:${cid}:2`, 2000);
        }
      } else if (has_lewd) {
        era.set(`talent:${cid}:85`, 0);
      }
    }
    return n;
  } catch (_) {
    return 0; /* 增益层 */
  }
}

/**
 * 开局被动件落地（英杰云集的等级基座、渊博魔王的四项知识等——每次开局调一次）。
 * @returns {void}
 */
function merit_apply_passives() {
  try {
    if (merit_owned('heroes')) {
      // 勇者基础等级基座：抬到 20（不动更高的既有值；逐次开局幂等）
      const cur = era.get('flag:60') || 0;
      if (cur < 20) {
        era.set('flag:60', 20);
      }
    }
    if (merit_owned('scholar')) {
      // 渊博魔王：0 号魔王自动习得【调合知识(55)】【魔界知识(325)】【淫魔知识(327)】【魔虫知识(328)】【工程知识(384)】
      for (const tid of [55, 325, 327, 328, 384]) {
        era.set(`talent:0:${tid}`, 1);
      }
    }
  } catch (_) {
    /* 增益层 */
    log_caught_error('system/merit-rules:merit_apply_passives', _);
  }
}

module.exports = {
  MERIT_TALENT_IDS,
  merit_owned,
  merit_purchased,
  merit_set_own,
  merit_toggle_own,
  get_game_mode,
  is_sandbox_mode,
  is_hardcore_mode,
  era_day_limit,
  stamp_merit_talents,
  merit_apply_passives,
};
