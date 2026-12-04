/**
 * @file 助手的工作（2026-10-25，AM `ERB/TRAIN/EVENT_ASSI.ERB` 的等价移植）。
 *
 * == AM 的三件套 ==
 *   - 助手等级 `ABL:69 助手`（0-5）；升级经验 `EXP:12 助手経験`，
 *     阈值 **50 / 200 / 500 / 1000 / 2000**（AM `:142-170`）；
 *   - 工作指示位域（AM `CFLAG:6 助手の指示`；本作 6 号已被名字编号占用，
 *     落在 **CFLAG:572**）：20 润滑 / 21 媚药 / 27 摄像 / 40 擦主人 /
 *     41 擦对象 / 45 剥光；
 *   - **能同时指定几项 = 助手等级**（AM `:1075-1080`）。
 *
 * == 本作的执行时点 ==
 *   - 调教开始（EVENTTRAIN 收尾）：剥光 → 润滑 → 媚药 → 摄像；
 *   - 每个成功回合结束：清洁主人/对象 + 助手经验。
 *   经验：每回合助手在场 +1，交代助手（她在动手）再 +1（操作者 2026-10-25 拍板）。
 *
 * == 与 AM 的差异（均记录在案） ==
 *   - AM 的「媚药」指示是死代码（菜单能选、全库无执行点），本作补上执行；
 *   - AM 的「摄像」用摄像机道具，本作用【水晶球】+【水晶球魔力源】（com53 同源）；
 *   - AM 判「助手失神 / 被 W 推倒或 3P 占用」；本作没有逐角色的失神槽，
 *     简化为不判（助手气力 > 5 仍判）；
 *   - 清洁按「部位位掩码」简化：只清精液/尿两种污渍（AM 逐种污渍各写一段）。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { game } = require('#/facade/game');
const { chara } = require('#/facade/chara');
const { chara_callname } = require('#/utils/callname-utils');
const { GENERIC, LULUM, UNIQUE_ASSI_VOICE } = require('#/data/assi-job-text');

/** 露露姆（37）：专属口上池 */
const LULUM_CID = 37;

/**
 * 工作指示位（本作内部位序 0-5）。
 *
 * AM 用 `GETBIT(CFLAG:助手の指示, 20/21/27/40/41/45)` —— 那是**位号 20~45**，
 * 在 JS 的 32 位位运算里放不下（1<<40 会溢出）。本作只有这六项，改成
 * CFLAG:572 的 0-5 位自编号；AM 位号→本作位的对应写在各条注释里，
 * 数据语义不变。
 */
const BIT = Object.freeze({
  LUBE: 1 << 0, // AM bit 20
  DRUG: 1 << 1, // AM bit 21
  VIDEO: 1 << 2, // AM bit 27
  NUDE: 1 << 3, // AM bit 45
  CLEAN_MASTER: 1 << 4, // AM bit 40
  CLEAN_TARGET: 1 << 5, // AM bit 41
});
const JOB_MASK_ALL = 0x3f;

/** 指示位域的落点（AM 是 CFLAG:6；本作 6 号已作名字编号） */
const JOB_FLAG = 572;
/** 助手经验（AM EXP:12）与等级（AM ABL:69）的落点 */
const EXP_ID = 12;
const ABL_ID = 69;
/** 升到 LV(n+1) 所需的经验（AM 原值） */
const LV_THRESHOLDS = Object.freeze([50, 200, 500, 1000, 2000]);

/** 污渍位（与 `system/train/com-order-stain.js` 的 STAIN_KIND_BIT 同源） */
const STAIN_SEMEN = 4;
const STAIN_URINE = 32;

/** 工作清单（顺序即指示菜单顺序；key 对应 data/assi-job-text.js） */
const JOBS = Object.freeze([
  { bit: BIT.LUBE, desc: '开始时使用润滑液', key: 'lube' },
  { bit: BIT.DRUG, desc: '开始时使用媚药', key: 'drug' },
  { bit: BIT.VIDEO, desc: '开始时打开水晶球录像', key: 'video' },
  { bit: BIT.NUDE, desc: '开始时把对象剥光', key: 'nude' },
  { bit: BIT.CLEAN_MASTER, desc: '每回合替您擦干净', key: 'clean_master' },
  { bit: BIT.CLEAN_TARGET, desc: '每回合替对象擦干净', key: 'clean_target' },
]);

/**
 * 当前助手（没挂助手返回 0；`era_flag.assi` 的 -1/0 都算没挂）。
 * @returns {number}
 */
function assi_cid() {
  const assi = era_flag.assi;
  return typeof assi === 'number' && assi > 0 ? assi : 0;
}

/** @returns {number} 指示位域 */
function job_bits(cid) {
  return era.get(`cflag:${cid}:${JOB_FLAG}`) || 0;
}

/** 写一位指示 */
function set_job(cid, bit, on) {
  const bits = job_bits(cid);
  era.set(`cflag:${cid}:${JOB_FLAG}`, on ? bits | bit : bits & ~bit);
}

/** @returns {number} 已指定几项工作 */
function job_count(cid) {
  let bits = job_bits(cid) & JOB_MASK_ALL;
  let n = 0;
  while (bits) {
    n += bits & 1;
    bits >>>= 1;
  }
  return n;
}

/** @returns {number} 助手等级 */
function assi_lv(cid) {
  return era.get(`abl:${cid}:${ABL_ID}`) || 0;
}

/** @returns {number} 助手经验 */
function assi_exp(cid) {
  return era.get(`exp:${cid}:${EXP_ID}`) || 0;
}

/**
 * 升级检查（AM `EVENTCHECK_A` 的等价物）：经验过线就 +1 级，一级一级来。
 * @param {number} cid
 * @returns {boolean} 本次是否升了级
 */
function check_levelup(cid) {
  const lv = assi_lv(cid);
  if (lv >= 5) return false;
  if (assi_exp(cid) < LV_THRESHOLDS[lv]) return false;
  era.set(`abl:${cid}:${ABL_ID}`, lv + 1);
  const line = pick_line(cid, 'levelup');
  if (line) era.print(line);
  return true;
}

/** 取一句工作台词（露露姆走专属口上，其他助手走通用地文） */
function pick_line(cid, key, rand = (n) => Math.floor(Math.random() * n)) {
  const bank =
    UNIQUE_ASSI_VOICE[cid] ||
    ((era.get(`ex_talent:${cid}:2`) || 0) !== 0 ? UNIQUE_ASSI_VOICE.child : null);
  if (bank) {
    const pool = bank[key];
    if (pool && pool.length > 0) return pool[rand(pool.length)];
    return '';
  }
  const tpl = GENERIC[key];
  if (!tpl) return '';
  return tpl({
    assi: chara_callname(cid),
    target: chara_callname(era_flag.target),
    player: chara_callname(era_flag.player),
  });
}

/**
 * 能不能干活（AM `:797-813` 的门槛简化版）：
 * 助手在、不是交代助手模式、有指示、助手气力 > 5。
 * @returns {number} 可干活时返回助手 ID，否则 0
 */
function can_work() {
  const assi = assi_cid();
  if (!assi) return 0;
  if (era_flag.assiplay) return 0; // AM: 交代助手时她自己就是执行者
  if (job_bits(assi) === 0) return 0; // AM: CFLAG:助手の指示 == 0 → 不动
  if ((era.get(`base:${assi}:1`) || 0) <= 5) return 0; // AM: BASE:精力 > 5
  return assi;
}

/** 剥光（AM `SETFLAG_CLO "衣装全脱ぎ"` 的等价：清 CFLAG:40 的穿着位） */
function strip_naked(cid) {
  if ((era.get('flag:37') || 0) === 0) return false; // 着衣系统关 = 本来就裸
  if ((chara(cid).train.着衣状态 || 0) === 0) return false;
  chara(cid).train.着衣状态 = 0;
  return true;
}

/** 自动润滑：消耗 1 瓶润滑液，直接 +10000 润滑（AM `:1010-1018`） */
function apply_lube(cid) {
  if ((era.get(`palam:${cid}:3`) || 0) >= 5000) return false; // 已经够滑
  if ((game.train.润滑液 || 0) <= 0) return false;
  game.train.润滑液 -= 1;
  era.add(`palam:${cid}:3`, 10000);
  return true;
}

/** 自动媚药：复用 com51 的数值段（AM 此项是死代码，本作补上） */
function apply_drug(cid) {
  if (chara(cid).train.媚药效果) return false;
  if ((game.train.媚药 || 0) <= 0) return false;
  const { apply_aphrodisiac } = require('#/system/train/com-special');
  apply_aphrodisiac(cid);
  return true;
}

/** 自动摄像：复用 com53 的开启段（AM `:1026` 的「有摄影经历」口径改判拍摄经验） */
function apply_video(cid) {
  if (chara(cid).train.录像摄影) return false;
  if ((era.get('item:6') || 0) <= 0 || (era.get('item:28') || 0) <= 0) {
    return false; // 没有水晶球或魔力源
  }
  if ((era.get(`exp:${cid}:70`) || 0) <= 0) return false; // 没有拍摄经历
  const { start_video } = require('#/system/train/com-special');
  start_video(cid);
  return true;
}

/**
 * 清洁：清掉某角色各部位上的「精液 / 尿」位（AM `EVENT_ASSI_お掃除` 的简化版）。
 * @param {number} cid
 * @param {number[]} places
 * @returns {boolean} 是否清掉了东西
 */
function clean_stains(cid, places) {
  let cleared = false;
  for (const place of places) {
    const value = era.get(`stain:${cid}:${place}`) || 0;
    const next = value & ~(STAIN_SEMEN | STAIN_URINE);
    if (next !== value) {
      era.set(`stain:${cid}:${place}`, next);
      cleared = true;
    }
  }
  return cleared;
}

/**
 * 开场准备（EVENTTRAIN 收尾调用）。顺序照 AM：剥光 → 润滑 → 摄像，
 * 本作的媚药补在润滑之后。
 * @returns {Promise<void>}
 */
async function start_jobs() {
  const assi = can_work();
  if (!assi) return;
  const target = era_flag.target;
  if (!(target > 0)) return;
  const bits = job_bits(assi);
  const done = [];
  if ((bits & BIT.NUDE) !== 0 && strip_naked(target)) done.push('nude');
  if ((bits & BIT.LUBE) !== 0 && apply_lube(target)) done.push('lube');
  if ((bits & BIT.DRUG) !== 0 && apply_drug(target)) done.push('drug');
  if ((bits & BIT.VIDEO) !== 0 && apply_video(target)) done.push('video');
  for (const key of done) {
    const line = pick_line(assi, key);
    if (line) era.print(line);
  }
  if (done.length > 0) era.println();
}

/**
 * 回合收尾（每个成功回合调用）：经验 + 清洁。
 * @returns {Promise<void>}
 */
async function round_jobs() {
  const assi = assi_cid();
  if (!assi) return;
  // 经验：在场 +1，交代助手（她亲自动手）+1
  // 【2026-10-25 拍板 ③】对象交代后的旁观者默认不拿助手经验；两人都有
  // 助手资格时才给（3B）——判定见 system/train/target-swap.js。
  let grant = true;
  try {
    grant = require('#/system/train/target-swap').assistant_exp_allowed();
  } catch (_) {
    grant = true;
  }
  if (grant) {
    era.add(`exp:${assi}:${EXP_ID}`, era_flag.assiplay ? 2 : 1);
    check_levelup(assi);
  }
  const worker = can_work();
  if (!worker) return;
  const bits = job_bits(worker);
  if ((bits & BIT.CLEAN_MASTER) !== 0 && clean_stains(era_flag.player, [2])) {
    const line = pick_line(worker, 'clean_master');
    if (line) era.print(line);
  }
  if ((bits & BIT.CLEAN_TARGET) !== 0 && clean_stains(era_flag.target, [2, 3, 4])) {
    const line = pick_line(worker, 'clean_target');
    if (line) era.print(line);
  }
}

/**
 * 工作指示菜单（[913] 打开）：列出全部工作、○/－、名额 = 助手等级。
 * @returns {Promise<number>} 恒 0
 */
async function instruction_menu() {
  const assi = assi_cid();
  if (!assi) return 0;
  for (;;) {
    await require('#/page/components/screen-change').change_screen();
    const lv = assi_lv(assi);
    if (lv <= 0) {
      era.print(`${chara_callname(assi)}还不懂怎么帮忙（助手 Lv0）`, {
        color: '#FFD75E',
      });
    }
    era.print(
      `${chara_callname(assi)}的能力一共可以胜任${lv}个助手的工作。`,
    );
    era.print('以下的指示要进行哪一个？');
    const bits = job_bits(assi);
    const items = [];
    for (let i = 0; i < JOBS.length; i += 1) {
      const job = JOBS[i];
      const on = (bits & job.bit) !== 0;
      items.push([i, `${on ? '○' : '－'} ${job.desc}`]);
    }
    require('#/utils/button-grid').print_button_grid(items, 2);
    era.drawLine();
    era.printButton('这样就好', 100);
    const result = await era.input();
    if (result === 100) return 0;
    if (result >= 0 && result < JOBS.length) {
      const job = JOBS[result];
      const on = (job_bits(assi) & job.bit) !== 0;
      set_job(assi, job.bit, !on);
      if (job_count(assi) > assi_lv(assi)) {
        set_job(assi, job.bit, on); // 回滚
        era.print('给予的指示数超过了能力上限');
        await era.waitAnyKey();
      }
    }
  }
}

module.exports = {
  BIT,
  JOBS,
  JOB_FLAG,
  LV_THRESHOLDS,
  assi_cid,
  assi_exp,
  assi_lv,
  can_work,
  check_levelup,
  instruction_menu,
  job_bits,
  job_count,
  round_jobs,
  set_job,
  start_jobs,
};
