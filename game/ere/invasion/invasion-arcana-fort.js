/**
 * @file 圣灵骑士堡垒攻略（issue #470，阶段 5c Q13 侵略残余·3；0.6.0 银黑桃平衡重修与战术姿态版）。
 *
 * 东南西北四门各一名圣灵骑士守将（FLAG:92 位掩码：&1 东·黑方片 / &2 南·
 * 银黑桃 / &4 西·白梅花 / &8 北·金红桃，预设号东 22 西 23 南 21 北 20）。
 * 玩家选一个奴隶去攻打：赢了俘虏对方入队、拿钱、拿牌（FLAG:92 置位）；
 * 四门全下（FLAG:92 == 15）后菜单只剩总结叙述。战斗本体是
 * ere/invasion/invasion-arcana-battle.js 的 arcana_battle。
 *
 * 【0.6.0 调整说明】：
 *   1. `is_candidate` 放行已缔结契约（`TALENT:254 == 1`）与原生魔族眷属（`37` 露露姆 / 魔王直系后代 `ex_talent:2`），
 *      解决原先给主力角色戴上契约戒指（`CFLAG:0` 变为 0）后反而在圣灵要塞列表里消失的痛点。
 *   2. 候选列表直观显示各角色当前装备与战术姿态，并提供 `[1002] - 切换战术姿态` 按钮，支持在战前切换【均衡推进 / 强袭歼灭 / 攻心生擒 / 铁壁守护】。
 *   3. 为 `flag:60`（勇者动态成长等级）对四门圣灵骑士的额外升级次数设 25 级封顶，防止后期 `flag:60` 过高导致圣灵骑士属性二次膨胀。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { chara } = require('#/facade/chara');
const { ptj_dispatch_state } = require('#/system/bank-ptj');
const { weapon_restore } = require('#/system/equip/weapon-restore');
const { snapshot_chara, restore_chara } = require('#/utils/chara-snapshot');
const { roster_numbers, sort_by_number } = require('#/chara/chara-portcflag');

/**
 * 解救在圣灵骑士堡垒决战中战败被俘（cflag:cid:1 === 9 [ NTR中]）的己方将领。
 * @param {number} [defeated_knight_cid=0] 刚刚击败的圣灵骑士 ID（0 表示进入页面时的存档自愈巡检）
 */
async function rescue_ntr_captives_on_fort_clear(defeated_knight_cid = 0) {
  const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
  const stage_mask = era_flag.arcana_fort_stage || 0;
  if (defeated_knight_cid <= 0 && stage_mask === 0) return;

  for (const cid of added) {
    if (cid <= 0) continue;
    if ((era.get(`cflag:${cid}:1`) || 0) !== 9) continue;
    const captor = era.get(`cflag:${cid}:525`) || 0;
    const should_rescue =
      defeated_knight_cid > 0
        ? captor === 0 || captor === defeated_knight_cid || (era.get(`cflag:${captor}:1`) || 0) !== 2
        : captor === 0 || (era.get(`cflag:${captor}:1`) || 0) !== 2 || stage_mask > 0;
    if (!should_rescue) continue;

    chara(cid).invasion.状态 = 0;
    era.set(`cflag:${cid}:525`, 0);
    const max_hp = era.get(`maxbase:${cid}:0`) || 1500;
    const max_mp = era.get(`maxbase:${cid}:1`) || 1000;
    chara(cid).dungeon.体力 = max_hp;
    chara(cid).dungeon.气力 = max_mp;
    weapon_restore(cid);
    await era.printAndWait(
      `★ 【要塞地牢解救】随着圣灵骑士堡垒被攻破，此前战败被虏往敌营的【${name_of(cid)}】已被成功解救回魔王城待机，体力与气力已全额恢复！`,
    );
  }
}
const { is_pending_removal } = require('#/event/event-execution-common');
const { apply_preset_stats } = require('#/chara/preset-stats');
const { is_non_combatant_wife, get_homefront_wife_boons } = require('#/chara/chara-category');
const { change_screen } = require('#/page/components/screen-change');
const { game } = require('#/facade/game');
const { add_chara_ex } = require('#/chara/chara-ex');
const {
  char_body_generate_wapped,
  char_size_generate,
} = require('#/chara/chara-body');
const { cn_rebuild } = require('#/chara/chara-name');
const { wearing_cloth_able } = require('#/system/train/cloth');
const { st_up } = require('#/dungeon/dungeon-lvup');
const { party_char_del } = require('#/dungeon/dungeon-party');
const { arcana_battle } = require('#/invasion/invasion-arcana-battle');
const {
  get_tactical_stance,
  cycle_tactical_stance,
  format_equip_line,
} = require('#/dungeon/battle-hud');
const {
  war_prep_menu,
  get_war_prep_summary,
  consume_war_prep_buffs,
} = require('#/page/page-war-prep');
const { log_caught_error } = require('#/utils/safe-catch');

/** RAND:N（0..N-1）的缺省实现 */
const default_rand = (n) => Math.floor(Math.random() * n);

/** 名字承载（#5 决议：SAVESTR:x ↔ callname:x:-1） */
function name_of(cid) {
  return era.get(`callname:${cid}:-1`) ?? '';
}

/** 每页候选数（#DIM NUM_PAGE = 26） */
const NUM_PAGE = 26;

/**
 * 勇者选择候选条件：状态 0/7 + 爱(85)或淫乱(76) + 已调教完成(CFLAG:0==2)或已契约(TALENT:254==1)或原生魔族眷属 + 非魔王。
 * @param {number} cid 候选角色
 * @param {boolean} pregnant_ok 妊娠者可出击（GETBIT(FLAG:5,10)）
 * @returns {boolean}
 */
function is_candidate(cid, pregnant_ok) {
  if (cid === 0) return false;
  if (is_non_combatant_wife(cid)) return false;
  if (is_pending_removal(cid)) return false;
  if ((era.get(`cflag:${cid}:9343`) || 0) === 1) return false;
  if (ptj_dispatch_state(cid).active) return false;
  if (chara(cid).dungeon.体力 <= 0) {
    return false;
  }
  const state = chara(cid).invasion.状态;
  if (state !== 0 && state !== 7) {
    return false;
  }
  if (
    (era.get(`talent:${cid}:85`) || 0) !== 1 &&
    (era.get(`talent:${cid}:76`) || 0) !== 1
  ) {
    return false;
  }
  const is_tamed =
    (era.get(`cflag:${cid}:0`) || 0) === 2 ||
    (era.get(`mark:${cid}:2`) || 0) >= 3 ||
    ((era.get(`cflag:${cid}:0`) || 0) >= 1 && (era.get(`abl:${cid}:10`) || 0) >= 3) ||
    (era.get(`talent:${cid}:254`) || 0) === 1 ||
    (era.get(`talent:${cid}:220`) || 0) === 1 ||
    cid === 37 ||
    (era.get(`ex_talent:${cid}:2`) || 0) !== 0;
  if (!is_tamed) {
    return false;
  }
  return pregnant_ok || (era.get(`talent:${cid}:153`) || 0) === 0;
}

/**
 * 诊断单个角色当前无法被派往圣灵堡垒的最主要原因（用于无候选人时的玩家指引）。
 * @param {number} cid
 * @param {boolean} pregnant_ok
 * @returns {string|null} null 表示可派遣，否则返回简短原因
 */
function diagnose_candidate_block(cid, pregnant_ok) {
  if (cid === 0) return null;
  if (is_pending_removal(cid)) return '待移出队列';
  if ((era.get(`cflag:${cid}:9343`) || 0) === 1) return '已改造拘束匣(不可出战)';
  if (is_non_combatant_wife(cid)) return '后方留守中(需在角色面板切为前线出战)';
  const has_fallen =
    (era.get(`talent:${cid}:85`) || 0) === 1 ||
    (era.get(`talent:${cid}:76`) || 0) === 1;
  if (!has_fallen) return '尚未获得[爱慕]或[淫乱]';
  const is_tamed =
    (era.get(`cflag:${cid}:0`) || 0) === 2 ||
    (era.get(`mark:${cid}:2`) || 0) >= 3 ||
    ((era.get(`cflag:${cid}:0`) || 0) >= 1 && (era.get(`abl:${cid}:10`) || 0) >= 3) ||
    (era.get(`talent:${cid}:254`) || 0) === 1 ||
    (era.get(`talent:${cid}:220`) || 0) === 1 ||
    cid === 37 ||
    (era.get(`ex_talent:${cid}:2`) || 0) !== 0;
  if (!is_tamed) return '未达驯服门槛(需调教完成/屈服刻印>=3/服从>=3/已契约)';
  if (ptj_dispatch_state(cid).active) return '打工派遣中(召回后可出战)';
  const state = chara(cid).invasion.状态;
  if (state !== 0 && state !== 7) return '非城内待机(正在迎击/远征/外出或被俘)';
  if (chara(cid).dungeon.体力 <= 0) return '体力为0(需先恢复体力)';
  if (!pregnant_ok && (era.get(`talent:${cid}:153`) || 0) !== 0) {
    return '妊娠中(需在设定开启[妊娠者可出击])';
  }
  return null;
}

/**
 * 打印圣灵堡垒“派遣刺客”清晰条件说明与当前城内受阻原因诊断。
 * @param {boolean} pregnant_ok
 */
async function print_no_candidate_guide(pregnant_ok) {
  era.drawLine();
  era.print('【圣灵堡垒派遣指引】');
  era.print('提示：这里说的“刺客”并非独立职业或单独菜单，而是直接从你调教好的己方战斗部下中选派 1 人单挑圣灵骑士。');
  era.print('只要城内至少有 1 名部下同时满足以下条件，再次点击本入口即可选门出战：');
  era.print('  1. 持有 [爱慕] 或 [淫乱] 素质；');
  era.print('  2. 已完成调教（已陷落 / 屈服刻印 >= 3 / 服从 >= 3 / 已缔结契约，或魔王直系后代）；');
  era.print('  3. 处于城内待机状态且体力 > 0（未在打工派遣、迎击、远征或被俘中）；');
  era.print('  4. 玛奥/莉莉/菲娅/露露姆默认留守后方，若要派她们出战需先在角色面板切为[前线披挂出战]。');
  if (!pregnant_ok) {
    era.print('  5. 若候选人正处于妊娠状态，需在游戏设定中开启[妊娠者可出击]。');
  }
  const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
  const near_ready = [];
  for (const cid of added) {
    if (cid <= 0) continue;
    const has_fallen =
      (era.get(`talent:${cid}:85`) || 0) === 1 ||
      (era.get(`talent:${cid}:76`) || 0) === 1;
    if (!has_fallen) continue;
    const reason = diagnose_candidate_block(cid, pregnant_ok);
    if (reason) {
      near_ready.push(`${name_of(cid) || `角色#${cid}`}：${reason}`);
    }
  }
  if (near_ready.length > 0) {
    const shown = near_ready.slice(0, 4);
    const suffix = near_ready.length > 4 ? ` 等共 ${near_ready.length} 人` : '';
    era.print(`当前已陷落部下受阻原因：${shown.join('；')}${suffix}`);
  } else {
    era.print('当前城内尚无已获得 [爱慕] 或 [淫乱] 的可用前线部下，请先调教俘虏后再来挑战。');
  }
  era.drawLine();
  await era.waitAnyKey();
}

/** 圣灵堡垒分兵镇守状态码（非待机驻守态，撤回恢复 0） */
const FORT_GARRISON_STATE = 14;
/** 圣灵堡垒镇守将领最低等级要求 */
const GARRISON_MIN_LV = 120;
/**
 * 东/南/西/北四座圣灵堡垒与 exflag:9033..9036 映射表（与 FLAG:92 位掩码对齐）。
 * gate_idx 对齐原菜单选项：0 东 / 1 西 / 2 南 / 3 北；manage_btn 为 10..13。
 */
const FORT_GARRISON_GATES = [
  { gate_idx: 0, manage_btn: 10, exflag: 9033, bit: 1, name: '东方堡垒', knight: '黑方片', rec_lv: 105 },
  { gate_idx: 2, manage_btn: 12, exflag: 9034, bit: 2, name: '南方堡垒', knight: '银黑桃', rec_lv: 460 },
  { gate_idx: 1, manage_btn: 11, exflag: 9035, bit: 4, name: '西方堡垒', knight: '白梅花', rec_lv: 315 },
  { gate_idx: 3, manage_btn: 13, exflag: 9036, bit: 8, name: '北方堡垒', knight: '金红桃', rec_lv: 700 },
];

/**
 * 读取指定堡垒当前有效镇守将领 cid（不在籍或状态非 14 时自动自愈清零）。
 * @param {number} exflag_id 9033..9036
 * @returns {number}
 */
function get_fort_garrison_cid(exflag_id) {
  const cid = Number(era.get(`exflag:${exflag_id}`) || 0);
  if (cid <= 0) return 0;
  const added = (era.getAddedCharacters && era.getAddedCharacters()) || [];
  if (!added.includes(cid) || (era.get(`cflag:${cid}:1`) || 0) !== FORT_GARRISON_STATE) {
    era.set(`exflag:${exflag_id}`, 0);
    return 0;
  }
  return cid;
}

/**
 * 汇总四座圣灵堡垒攻陷与分兵镇守进度（供堡垒菜单与天神宫结界提示复用）。
 * @returns {{ count: number, total: number, conquered_count: number, gates: Array<object> }}
 */
function get_arcana_garrison_status() {
  const stage = era_flag.arcana_fort_stage || 0;
  let count = 0;
  let conquered_count = 0;
  const gates = FORT_GARRISON_GATES.map((g) => {
    const conquered = (stage & g.bit) !== 0;
    if (conquered) conquered_count += 1;
    const cid = conquered ? get_fort_garrison_cid(g.exflag) : 0;
    if (cid > 0) count += 1;
    return {
      ...g,
      conquered,
      cid,
      holder_name: cid > 0 ? name_of(cid) || `角色#${cid}` : '',
    };
  });
  return { count, total: 4, conquered_count, gates };
}

/**
 * 判定角色是否满足四圣灵堡垒镇守资格：
 * 城内待机（cflag:1 === 0 || 7，未打工/采集）+ 已陷落（爱慕85 或 淫乱76）+ Lv >= 120。
 * @param {number} cid
 * @returns {boolean}
 */
function is_garrison_candidate(cid) {
  if (cid <= 0) return false;
  if (is_pending_removal(cid)) return false;
  if ((era.get(`cflag:${cid}:9343`) || 0) === 1) return false;
  if (ptj_dispatch_state(cid).active) return false;
  if ((era.get(`cflag:${cid}:1802`) || 0) >= 1) return false;
  const st = era.get(`cflag:${cid}:1`) || 0;
  if (st !== 0 && st !== 7) return false;
  const fallen =
    (era.get(`talent:${cid}:85`) || 0) === 1 ||
    (era.get(`talent:${cid}:76`) || 0) === 1;
  if (!fallen) return false;
  return (era.get(`cflag:${cid}:9`) || 0) >= GARRISON_MIN_LV;
}

/**
 * 撤回某座圣灵堡垒的镇守将领并恢复待机态（cflag:cid:1 = 0）。
 * @param {object} gate
 * @returns {number} 被撤回的原将领 cid
 */
function recall_fort_garrison(gate) {
  const old_cid = Number(era.get(`exflag:${gate.exflag}`) || 0);
  if (old_cid > 0 && (era.get(`cflag:${old_cid}:1`) || 0) === FORT_GARRISON_STATE) {
    era.set(`cflag:${old_cid}:1`, 0);
  }
  era.set(`exflag:${gate.exflag}`, 0);
  return old_cid;
}

/**
 * 指派/换防指定将领镇守圣灵堡垒（写入 exflag:9033..9036 并置 cflag:cid:1 = 14）。
 * @param {object} gate
 * @param {number} cid
 */
function assign_fort_garrison(gate, cid) {
  recall_fort_garrison(gate);
  era.set(`exflag:${gate.exflag}`, cid);
  era.set(`cflag:${cid}:1`, FORT_GARRISON_STATE);
  if (era_flag.target === cid) era_flag.target = -1;
  if (era_flag.assi === cid) era_flag.assi = -1;
}

/**
 * 查询指定角色当前镇守的圣灵堡垒门对象（非镇守中返回 null）。
 * @param {number} cid
 * @returns {{ gate_idx: number, manage_btn: number, exflag: number, bit: number, name: string, short: string, knight: string, rec_lv: number }|null}
 */
function get_fort_garrison_gate_of(cid) {
  if (!cid || cid <= 0) return null;
  if ((era.get(`cflag:${cid}:1`) || 0) !== FORT_GARRISON_STATE) return null;
  for (const g of FORT_GARRISON_GATES) {
    if (Number(era.get(`exflag:${g.exflag}`) || 0) === cid) {
      return { ...g, short: g.name.slice(0, 1) };
    }
  }
  return null;
}

/**
 * 单座已攻陷圣灵堡垒的分兵镇守管理子界面（支持指派、换防、撤回）。
 * @param {object} gate
 */
async function manage_fort_garrison(gate) {
  for (;;) {
    await change_screen();
    const cur_cid = get_fort_garrison_cid(gate.exflag);
    const numbers = roster_numbers();
    const added = (era.getAddedCharacters && era.getAddedCharacters()) || [];
    const candidates = sort_by_number(
      added.filter((cid) => is_garrison_candidate(cid)),
      numbers,
    );

    era.print(`□ 【${gate.name}】分兵镇守管理（原守将：${gate.knight}）`);
    era.print(
      ` 当前镇守将领：${cur_cid > 0 ? `${name_of(cur_cid)} (LV.${era.get(`cflag:${cur_cid}:9`) || 0})` : '空防 / 未指派'}`,
    );
    era.print(
      ` 镇守资格：城内待机、已陷落（爱慕或淫乱）且等级 >= LV.${GARRISON_MIN_LV}（镇守期间不可参与其他任务，可随时撤回）`,
    );
    era.drawLine();

    if (cur_cid > 0) {
      era.printButton(
        `撤回当前镇守将领【${name_of(cur_cid)}】（恢复城内待机）`,
        990,
      );
      era.drawLine();
    }

    if (candidates.length === 0) {
      era.print(
        ` 　当前城内暂无符合资格的待机将领（需已陷落[爱慕/淫乱]且 LV >= ${GARRISON_MIN_LV}）。`,
      );
    } else {
      era.print(' ── 可指派入驻镇守的将领（点击立即入驻/换防） ──');
      for (const cid of candidates) {
        const lv = era.get(`cflag:${cid}:9`) || 0;
        const atk = chara(cid).dungeon.攻击力 || 0;
        const def = chara(cid).dungeon.防御力 || 0;
        const num = numbers.get(cid) ?? cid;
        era.printButton(
          `[NO.${num}] ${name_of(cid)} LV.${lv} 攻${atk}/防${def} [指派镇守]`,
          10000 + cid,
        );
      }
    }

    era.drawLine();
    era.printButton('返回圣灵堡垒主菜单', 999);

    const sel = await era.input();
    if (sel === 999) return;
    if (sel === 990 && cur_cid > 0) {
      const old_name = name_of(cur_cid);
      recall_fort_garrison(gate);
      await era.printAndWait(`已将【${old_name}】从${gate.name}撤回魔王城待机！`);
      continue;
    }
    if (sel >= 10000) {
      const picked_cid = sel - 10000;
      if (candidates.includes(picked_cid)) {
        const old_cid = cur_cid;
        assign_fort_garrison(gate, picked_cid);
        const swap_note =
          old_cid > 0 ? `（原镇守将领【${name_of(old_cid)}】已自动撤回待机）` : '';
        await era.printAndWait(
          `已指派【${name_of(picked_cid)}】入驻镇守${gate.name}${swap_note}！`,
        );
        continue;
      }
    }
  }
}

/**
 * arcana_fort：圣灵骑士堡垒攻略主体。
 * @param {(n: number) => number} [rand] RAND:N 随机源（缺省均匀随机）
 * @param {object} [move_ctx] 战斗上下文（透传 arcana_battle）
 * @returns {Promise<number>} 1 = 回合已耗（打了一仗），
 *   0 = 取消（撤退/无候选/已全破）
 */
async function arcana_fort(rand = default_rand, move_ctx = {}) {
  await rescue_ntr_captives_on_fort_clear(0);
  const settings = era.get('flag:5') || 0;
  // 若某位圣灵骑士已通过地城诱饵或遭遇战被生擒入城（cflag:1 !== 2 且 !== -1），自动同步置位对应堡垒攻占掩码，防止已抓获却重播初回传闻或重复攻打空堡
  let synced_stage = era_flag.arcana_fort_stage || 0;
  const added_now = era.getAddedCharacters ? era.getAddedCharacters() : [];
  const GATE_CID_BITS = [
    [22, 1], // 东·黑方片
    [21, 2], // 南·银黑桃
    [23, 4], // 西·白梅花
    [20, 8], // 北·金红桃
  ];
  for (const [k_cid, bit] of GATE_CID_BITS) {
    if (added_now.includes(k_cid)) {
      const k_st = era.get(`cflag:${k_cid}:1`);
      if (k_st !== undefined && k_st !== 2 && k_st !== -1) {
        synced_stage |= bit;
      }
    }
  }
  if (synced_stage !== (era_flag.arcana_fort_stage || 0)) {
    era_flag.arcana_fort_stage = synced_stage;
  }
  const stage = synced_stage;

  // === 入场叙述 ===
  if (stage !== 0) {
    if (stage === 15) {
      // 四门全破：保留叙述并继续进入主菜单，以便管理四门分兵镇守与战前整备
      era.print('圣灵骑士全部都被打倒了，四个据点也都被攻陷了。');
      await era.waitAnyKey();
      era.print('然后，你得到了四张独特的牌，有何作用呢？');
      await era.waitAnyKey();
      era.print(
        '（作为狂王的情妇及亲卫队长，也许在金红桃身上能得到一点情报？）',
      );
      await era.waitAnyKey();
    }
    if (stage === 14 || stage === 13 || stage === 11 || stage === 7) {
      let last_one = '';
      if ((stage & 1) === 0) {
        last_one += '黑方片';
      }
      if ((stage & 2) === 0) {
        last_one += '银黑桃';
      }
      if ((stage & 4) === 0) {
        last_one += '白梅花';
      }
      if ((stage & 8) === 0) {
        last_one += '金红桃';
      }
      await era.printAndWait(
        `最后只剩下${last_one}一位圣灵骑士，决战时刻临近了……`,
      );
    } else if (
      stage === 3 ||
      stage === 5 ||
      stage === 9 ||
      stage === 6 ||
      stage === 10 ||
      stage === 12
    ) {
      era.print('现在打倒了两位圣灵骑士，还剩下两个堡垒……');
      await era.waitAnyKey();
    } else if (stage === 1 || stage === 2 || stage === 4 || stage === 8) {
      let knight_name = '';
      if (stage === 1) {
        knight_name = '黑方片';
      }
      if (stage === 2) {
        knight_name = '银黑桃';
      }
      if (stage === 4) {
        knight_name = '白梅花';
      }
      if (stage === 8) {
        knight_name = '金红桃';
      }
      await era.printAndWait(
        `你的奴隶，将伟大的圣灵骑士${knight_name}打倒了，还剩下三位圣灵骑士……`,
      );
    }
  } else {
    // 初回：俘虏情报 + 有无可派刺客（侦察条件无妊娠项）
    era.print(
      '有俘虏说，狂王的亲卫队【圣灵骑士】正在为进攻你的地下城而在东南西北四个堡垒里特训着。',
    );
    await era.waitAnyKey();
    era.print(
      '其它的俘虏也有提起，圣灵骑士正在为封印你的整个地下城而进行了某种仪式。',
    );
    await era.waitAnyKey();
    era.print('其它不同种族的人，也都或多或少地提到【圣灵骑士堡垒】这东西。');
    await era.waitAnyKey();
    era.print('听起来像是有意传播的谣言呢。');
    await era.waitAnyKey();
    if (era.getAddedCharacters().some((cid) => is_candidate(cid, true))) {
      era.print('但是，从中看出机会的你反而命令你的奴隶去捕捉圣灵骑士……');
      await era.waitAnyKey();
    } else {
      era.print(
        '圣灵骑士全是一骑当千的高手，手下的怪物想必去到也只有被秒杀的份了吧。',
      );
      await era.waitAnyKey();
      era.print('要把这样的猛士抓回来调教，看来必须派遣刺客才行……');
      await era.waitAnyKey();
      await print_no_candidate_guide(((settings >> 10) & 1) === 1);
      return 0;
    }
  }

  // === 東西南北の門（含战前整备与四圣灵堡垒分兵镇守） ===
  let tmp_arcana = -1;
  let first_gate_draw = true;
  for (;;) {
    if (!first_gate_draw) {
      await change_screen();
    }
    first_gate_draw = false;
    const g_status = get_arcana_garrison_status();
    const by_idx = Object.fromEntries(g_status.gates.map((g) => [g.gate_idx, g]));

    era.drawLine();
    era.print(
      stage === 15
        ? '四座圣灵骑士堡垒已全部攻陷，可在此分兵镇守各门或进行战前整备。'
        : '要向哪个堡垒派遣刺客呢？必须打倒圣灵骑士才算胜利。',
    );
    era.print(` 当前战前整备：${get_war_prep_summary()}`);
    era.print([
      {
        content: ` ◆ 四圣灵堡垒分兵镇守：已攻陷 ${g_status.conquered_count}/4 座 ｜ 天神宫 80% 四圣灵结界提示：已镇守 ${g_status.count}/4`,
        color: g_status.count >= 4 ? '#66ff99' : '#ffdd88',
      },
    ]);
    if (g_status.conquered_count > 0) {
      const gate_summary = g_status.gates
        .map((g) => {
          if (!g.conquered) return `${g.name.slice(0, 1)}:未攻陷`;
          return `${g.name.slice(0, 1)}:${g.cid > 0 ? g.holder_name : '空防'}`;
        })
        .join(' ｜ ');
      era.print(` 　四门镇守状态：${gate_summary}`);
    }
    era.drawLine();

    for (const idx of [0, 1, 2, 3]) {
      const g = by_idx[idx];
      if (g.conquered) {
        const g_label =
          g.cid > 0
            ? `镇守中：${g.holder_name} LV.${era.get(`cflag:${g.cid}:9`) || 0}`
            : '未指派镇守';
        era.printButton(
          `- ${g.name}（已攻占 / ${g.knight} LV.${g.rec_lv} ｜ ${g_label}）[分兵镇守/换防]`,
          g.manage_btn,
          {
            title: `管理${g.name}的镇守将领（需城内待机、已陷落[爱慕/淫乱]且 LV >= ${GARRISON_MIN_LV}）。`,
          },
        );
      } else {
        era.printButton(
          `- ${g.name}（守将：${g.knight} / 推荐 LV.${g.rec_lv}+）`,
          g.gate_idx,
        );
      }
    }
    era.drawLine();
    era.printButton(
      `- 战前整备（快捷换装 / 随行军师 / 一次性军需，不占时段）`,
      5,
      {
        title: '进入战前整备页面，快速为出战主力换装、指定随行军师或购置本战一次性军需品。',
      },
    );
    era.printButton('- 撤退返回 [4 / 999]', 4);

    const result = await era.input();
    if (result === 4 || result === 999) {
      return 0;
    }
    if (result === 5) {
      await war_prep_menu();
      continue;
    }
    const manage_gate = g_status.gates.find((g) => g.conquered && g.manage_btn === result);
    if (manage_gate) {
      await manage_fort_garrison(manage_gate);
      continue;
    }
    if (result < 0 || result > 3) {
      continue;
    }
    if ((stage & 1) !== 0 && result === 0) {
      continue;
    }
    if ((stage & 4) !== 0 && result === 1) {
      continue;
    }
    if ((stage & 2) !== 0 && result === 2) {
      continue;
    }
    if ((stage & 8) !== 0 && result === 3) {
      continue;
    }
    tmp_arcana = result;
    break;
  }

  // === 勇者選択 ===
  let pregnant_ok = ((settings >> 10) & 1) === 1;
  let numbers = roster_numbers();
  let candidates = sort_by_number(
    era.getAddedCharacters().filter((cid) => is_candidate(cid, pregnant_ok)),
    numbers,
  );
  if (candidates.length === 0) {
    era.print('*没有可以攻击的勇士*');
    await print_no_candidate_guide(pregnant_ok);
    return 0;
  }
  let max_page = Math.ceil(candidates.length / NUM_PAGE) - 1;
  let no_page = 0;

  let y_arcana = 0;
  for (;;) {
    await change_screen();
    numbers = roster_numbers();
    candidates = sort_by_number(
      era.getAddedCharacters().filter((cid) => is_candidate(cid, pregnant_ok)),
      numbers,
    );
    era.drawLine();
    era.print('派遣谁去攻击呢？（非战斗伴侣留守后方提供营地支援；可先点击下方 [切换战斗架势] 调整交战风格）');
    const boons = get_homefront_wife_boons();
    if (boons.tags.length > 0) {
      era.print(`★ 后方伴侣支援：${boons.tags.join(' | ')}`);
    }
    era.drawLine();
    candidates.forEach((cid, index) => {
      if (index >= no_page * NUM_PAGE && index < (no_page + 1) * NUM_PAGE) {
        if ((era.version && era.version.engine !== undefined) || (era.print && era.print._s)) {
          weapon_restore(cid);
        }
        const stance = get_tactical_stance(cid);
        const iron_wall_active =
          (era.get(`talent:${cid}:249`) || 0) === 1 &&
          Math.floor(((era.get(`base:${cid}:1`) || 0) * 100) / Math.max(1, era.get(`maxbase:${cid}:1`) || 1)) < 40;
        const iron_tag = iron_wall_active ? '[铁壁触发中]' : '';
        const num = numbers.get(cid) ?? cid;
        era.printButton(
          `[NO.${num}] ${name_of(cid)} LV${era.get(`cflag:${cid}:9`) || 0} 攻击${
            chara(cid).dungeon.攻击力
          } 防御${chara(cid).dungeon.防御力}${iron_tag} [架势：${stance.short}｜${stance.desc.split('：')[1] || stance.desc}] (${format_equip_line(cid)}) [可以攻击]`,
          index,
          { title: stance.desc },
        );
      }
    });
    era.drawLine();
    era.printButton('- 上一页', 1000);
    era.printButton('- 返 回', 999);
    era.printButton('- 下一页', 1001);
    era.printButton(
      '- 切换战斗架势（标准[攻防100%] ➔ 强袭[伤+25%/受+15%] ➔ 压制[削气+45%/活捉] ➔ 防御[受-30%/回气防]）',
      1002,
    );

    const result = await era.input();
    if (result === 1000) {
      if (no_page > 0) {
        no_page -= 1;
      }
      continue;
    }
    if (result === 1001) {
      if (no_page < max_page) {
        no_page += 1;
      }
      continue;
    }
    if (result === 1002) {
      for (const cid of candidates) {
        cycle_tactical_stance(cid);
      }
      continue;
    }
    if (result === 999) {
      return 0;
    }
    if (result < 0 || result >= candidates.length) {
      pregnant_ok = true;
      continue;
    }
    y_arcana = candidates[result];
    break;
  }

  // === 東西南北の遭遇叙述 ===
  const former_hero =
    (era.get(`talent:${y_arcana}:167`) || 0) !== 0 ||
    (era.get(`talent:${y_arcana}:168`) || 0) !== 0 ||
    (era.get(`talent:${y_arcana}:169`) || 0) !== 0 ||
    (era.get(`talent:${y_arcana}:170`) || 0) !== 0;
  const naked = (era.get(`cflag:${y_arcana}:40`) || 0) === 0;
  const print_w = async (text) => {
    era.print(text);
    await era.waitAnyKey();
  };
  if (tmp_arcana === 0) {
    // 東の砦 黑方片
    if (former_hero) {
      await print_w('在东方堡垒遇到了黑方片，把剑插在地上，双臂交叉抱于胸前。');
      await print_w(`黑方片看着曾经是同伴的${name_of(y_arcana)}，皱起了眉头。`);
      await print_w(
        '「怎么会这样，难道你已经成为了魔王的手下了吗？……没办法了，事已至此，受伤可别怪我！做好觉悟吧！」',
      );
      if (naked) {
        await print_w('「竟然派你全裸来战斗……魔王这混蛋，绝对不可原谅！」');
      }
      await print_w('黑方片犹豫了一下，但还是挥舞着黑亮的大剑发起了袭击。');
    } else {
      await print_w('在东方堡垒遇到了黑方片，把剑插在地上，双臂交叉抱于胸前。');
      await print_w(
        '「等着我来解放你。唉……可悲的人啊，放弃了勇者光明的未来去做魔王的爪牙，真是何苦！」',
      );
      if (naked) {
        await print_w('「被全裸地派来战斗，真是值得同情啊！」');
      }
      await print_w('黑方片挥舞着黑亮的大剑发起了袭击。');
    }
  } else if (tmp_arcana === 1) {
    // 西の砦 白梅花
    if (former_hero) {
      await print_w(
        '在西方堡垒遇到了白梅花，发现刺客的她把正在看的书塞回了长袍内。',
      );
      await print_w(`白梅花看着曾经是同伴的${name_of(y_arcana)}，瞪大了眼睛。`);
      await print_w(
        '「哎呀呀……你成了魔王的奴隶真令人意外呢，我还以为你会咬舌自尽之类的。」',
      );
      if (naked) {
        await print_w('「而且要全裸着和我对战啊？稍微有点后悔了吗？」');
      }
      await print_w(
        '白梅花眼神突然变得凌厉了起来，举起雪白的魔杖开始咏唱起咒文！',
      );
    } else {
      await print_w(
        '在西方堡垒遇到了白梅花，发现刺客的她把正在看的书塞回了长袍内。',
      );
      await print_w(
        '「唉……我才刚开始看这本书没多久啊……能让我快点把书看完再来应付你么？……不行么？真没办法呢……」',
      );
      if (naked) {
        await print_w('「哇……全裸战斗这种事……是魔王的恶趣味？」');
      }
      await print_w(
        '白梅花无奈地叹着气，但雪白的魔杖却突然开始放出强烈的魔力波动！',
      );
    }
  } else if (tmp_arcana === 2) {
    // 南の砦 银黑桃
    if (former_hero) {
      await print_w(
        '在南方堡垒遇到了银黑桃，穿着全套黑色的忍者服，完全不像被偷袭的样子。',
      );
      await print_w(
        `银黑桃看着曾经是同伴的${name_of(y_arcana)}，发出了一声吃惊的声音。`,
      );
      await print_w(
        '「原来如此，与你为敌我也从未想过。既然如此，我也要认真起来了！」',
      );
      if (naked) {
        await print_w('「哪，哪怕你全裸，我也是不会分心的！」');
      }
      await print_w('银黑桃用脚在地上一踏，分出了分身袭击过来了！');
    } else {
      await print_w(
        '在南方堡垒遇到了银黑桃，穿着全套黑色的忍者服，完全不像被偷袭的样子。',
      );
      await print_w(
        '「哎呀哎呀……这样引你们过来然后捕获实在与我的个性不符……不过这也是狂王大人的命令，效忠一个主公也是一件很艰难的事呢。」',
      );
      if (naked) {
        await print_w('「啊……对了……我还想问你们，全裸了防御力也不下降的么？」');
      }
      await print_w('银黑桃分出了分身袭击过来了！');
    }
  } else if (tmp_arcana === 3) {
    // 北の砦 金红桃
    if (former_hero) {
      await print_w(
        '在北方堡垒遇到了作为亲卫队长的金红桃，金色的铠甲闪烁着犹如太阳一样的光芒，隐约可见有符文在光芒里浮动着。',
      );
      await print_w(
        `金红桃看着曾经是同伴的${name_of(y_arcana)}，露出了一瞬间的悲伤，但马上又重振了精神。`,
      );
      await print_w(
        '「哎呀呀……真令人为难，我也不想和曾经的同伴兵戎相见但这也是狂王大人的命令～所以……」',
      );
      if (naked) {
        await print_w('「呵呵呵……特意全身赤裸地来挑战是为了被侵犯的么？」');
      }
      await print_w('金红桃微笑着，举起毫不留情的剑刺过来了！');
    } else {
      await print_w(
        '在北方堡垒遇到了作为亲卫队长的金红桃，金色的铠甲闪烁着犹如太阳一样的光芒，隐约可见有符文在光芒里浮动着。',
      );
      await print_w('「欢迎光临～可怜的魔王奴隶哦♪～请务必让我愉悦一下呢！」');
      if (naked) {
        await print_w(
          '「特意全裸出现是为了展示自己的变态么？那个细嫩的肌肤就让我刻点什么上去吧！」',
        );
      }
      await print_w('金红桃微笑着，举起毫不留情的剑刺过来了！');
    }
  }

  // === キャラ追加 ===
  const KNIGHTS = {
    0: { preset: 22, weapon: 40 + 9000 + 900000 }, // 東 黑方片：剑·強度9·暗黑
    1: { preset: 23, weapon: 41 + 9000 + 600000 }, // 西 白梅花：法杖·強度9·寒冰
    2: { preset: 21, weapon: 44 + 7000 + 300000 }, // 南 银黑桃：手里剑·強度7·致命（由+9平滑至+7，避免武器强化与先制叠加过猛）
    3: { preset: 20, weapon: 50 + 10000 + 400000 }, // 北 金红桃：细剑·強度10·强击
  };
  const knight = KNIGHTS[tmp_arcana];
  const a_arcana = knight.preset;
  if (y_arcana === a_arcana) {
    await print_w(
      `${name_of(a_arcana)}无法出战讨伐镇守此门的幻影分身，请改派其他战力出征。`,
    );
    return 0;
  }
  const already_owned =
    era.getAddedCharacters().includes(a_arcana) &&
    (era.get(`cflag:${a_arcana}:1`) || 0) !== 2;
  const saved_knight = already_owned ? snapshot_chara(a_arcana) : null;
  if (!already_owned) {
    era.addCharacter(a_arcana);
  }

  let battle_result = 0;
  try {
    await add_chara_ex(a_arcana);
    chara(a_arcana).chara.加入时名字 = name_of(a_arcana);
    if (tmp_arcana === 1) {
      chara(a_arcana).train.自慰中毒 = 1;
      chara(a_arcana).dungeon.自慰经验 = 30;
      chara(a_arcana).chara.特别服装类型 = 83;
    }
    if (tmp_arcana === 2) {
      chara(a_arcana).dungeon.自慰经验 = 10;
    }
    if (tmp_arcana === 3) {
      chara(a_arcana).dungeon.私处经验 = 20;
      if ((era.get('flag:558') || 0) === 0 || (era.get('flag:558') || 0) === 2) {
        chara(a_arcana).dungeon.性交经验 = chara(a_arcana).dungeon.私处经验;
      }
      chara(a_arcana).train.初体验对象 = 105;
    }
    chara(a_arcana).chara.武装 = knight.weapon;
    chara(a_arcana).chara.随机名编号 = rand(80);

    apply_preset_stats(a_arcana);

    // === 衣装与身体 ===
    wearing_cloth_able(a_arcana);
    char_body_generate_wapped(a_arcana, rand);

    // === レベルアップ処理（0.6.0 为 flag:60 额外成长设 25 级封顶，防止后期属性无限膨胀）===
    const level_ups = Math.min(era.get('flag:60') || 0, 25);
    for (let i = 0; i < level_ups; i += 1) {
      st_up(a_arcana, rand);
    }

    // 体力/气力回满
    chara(a_arcana).dungeon.体力 = era.get(`maxbase:${a_arcana}:0`) || 0;
    chara(a_arcana).dungeon.气力 = era.get(`maxbase:${a_arcana}:1`) || 0;

    // === 戦闘 ===
    battle_result = await arcana_battle(y_arcana, a_arcana, rand, move_ctx);

    // === 勝ち ===
    if (battle_result === 2) {
      era.drawLine();
      era.print(`圣灵骑士${name_of(a_arcana)}战败了……`);
      const gain = 1000 * (era.get(`cflag:${a_arcana}:9`) || 0);
      era_flag.money += gain;
      era_exflag.legit_money += gain;
      era.print(`获得了${gain}G！`);
      await era.waitAnyKey();
      const gate_age = { 0: 21, 1: 27, 2: 24, 3: 18 }[tmp_arcana];
      const gate_texts = {
        0: ['获得了黑方片持有的【方片A】牌。', '「我居然输了……」'],
        1: [
          '获得了白梅花持有的【梅花A】牌。',
          '「战败也是我的命运么？……我那无法解读的预言，见到了魔王的话，会明白吗……」',
        ],
        2: ['获得了银黑桃持有的【黑桃A】牌。', '「真是的……放开我！」'],
        3: [
          '获得了金红桃持有的【红桃A】牌。',
          '「怎么这样……狂王大人！救救我啊！」',
        ],
      }[tmp_arcana];
      await print_w(`而且${gate_texts[0]}`);
      if (already_owned) {
        await print_w(
          `${name_of(a_arcana)}早已在你的队伍中（保留全部已有等级、属性与调教数据，不再重复初始化）。`,
        );
      } else {
        await print_w(`然后，被俘虏了的${name_of(a_arcana)}被带到你的地下城了……`);
        await print_w(gate_texts[1]);
        chara(a_arcana).invasion.状态 = 0;
      }
      era_flag.arcana_fort_stage = stage | { 0: 1, 1: 4, 2: 2, 3: 8 }[tmp_arcana];
      await rescue_ntr_captives_on_fort_clear(a_arcana);
      try {
        await require('#/system/quest-bus').quest_report('trap_catch');
        await require('#/system/quest-bus').quest_state_daily();
      } catch (_) {
        log_caught_error('invasion/invasion-arcana-fort:arcana_fort', _);
      }
      if (!already_owned) {
        const size = char_size_generate(a_arcana, gate_age, 0, rand);

        if (((settings >> 12) & 1) === 1 || ((settings >> 15) & 1) === 1) {
          chara(a_arcana).chara.年龄 = size[0];
          chara(a_arcana).chara.种族年龄 = size[1];
          chara(a_arcana).chara.身高 = size[2];
          chara(a_arcana).chara.体重 = size[3];
          chara(a_arcana).chara.胸围 = size[4];
          chara(a_arcana).chara.腰围 = size[5];
          chara(a_arcana).chara.臀围 = size[6];
        }
      }
    } else if (battle_result === 0) {
      // === 負け ===
      if ((settings & 128) !== 0) {
        if (game.event.上次调教对象 === y_arcana) {
          game.event.上次调教对象 = -1;
        }
        if (game.event.上次助手 === y_arcana) {
          game.event.上次助手 = -1;
        }
      }
      if (!already_owned) {
        party_char_del(a_arcana);
        era.removeCharacter(a_arcana);
        cn_rebuild();
      }
    }
  } finally {
    // 战后自动清空内存态一次性军需品
    consume_war_prep_buffs();
    // 【2026-11-29 二周目防洗点兜底】无论胜负/撤退/异常，已在队骑士必须 100% 无损还原战前全部数据
    if (already_owned && saved_knight) {
      restore_chara(a_arcana, saved_knight);
    }
  }

  era.drawLine();
  return 1;
}

module.exports = {
  arcana_fort,
  is_candidate,
  rescue_ntr_captives_on_fort_clear,
  get_arcana_garrison_status,
  get_fort_garrison_gate_of,
  FORT_GARRISON_GATES,
  FORT_GARRISON_STATE,
};
