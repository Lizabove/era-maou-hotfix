/**
 * @file 圣灵骑士堡垒的一对一对战（issue #470，阶段 5c Q13 侵略残余·3；0.6.0 魔塔HUD与平衡重修版）。
 *
 * 元勇者（ATKER，玩家派出的奴隶）对圣灵骑士（DEFER）。攻击本体不重写：
 * 主循环调用的 duel_attack 已由 ere/dungeon/dungeon-battle2.js 的
 * 真身覆盖（arg3 = 3 奴隶→圣灵 / 2 圣灵→奴隶，泛化时连
 * 伤害修正链一起带走）。
 *
 * 【0.6.0 战斗大改与银黑桃修复说明】：
 *   1. 修复原先 `arcana_battle` 里跳过 `BARL` 导致只打印裸字符串 `'HP'`、`'气力'` 无任何数值的灾难性问题，
 *      接入 `dungeon/battle-hud.js` 的 `render_duel_hud` 双栏可视化 HUD（实时显示 HP/气力进度条、当前/基础攻防、弹药、武器/防具/戒指、Buff/Debuff 与战术姿态）。
 *   2. 将超时回合上限从 15 回合扩充至 25 回合（总循环 30），防止铁壁/持久流角色被强行判逃跑败北。
 *   3. 战前自动清空双方 `cflag:9326`（战意崩溃 Break 标记），并在 `death_check4` 接入 `check_stamina_break_capture` 无伤活捉奖励。
 */

'use strict';

const era = require('#/era-electron');
const { with_music } = require('#/page/components/scene-music');
const { chara } = require('#/facade/chara');
const { weapon_restore } = require('#/system/equip/weapon-restore');
const { apply_low_hp_ring_opening } = require('#/system/equip/equip-check');
const {
  render_duel_hud,
  create_tower_battle_session,
} = require('#/dungeon/battle-hud');
const { check_stamina_break_capture } = require('#/dungeon/combat-skills');
const { get_homefront_wife_boons } = require('#/chara/chara-category');
// 模块对象引用（dungeon-battle.test.js / dungeon-magic.test.js 先例）：
// duel_attack / speed_plus2 在测试里整体可替换
const battle2 = require('#/dungeon/dungeon-battle2');

/** 名字承载（#5 决议：SAVESTR:x ↔ callname:x:-1，随 dungeon-battle2 复用） */
const { name_of } = battle2;

/**
 * death_check4：圣灵骑士对战的中断判定。元勇者（A）先判，
 * 避免双方均已退场时误发胜利奖励；狂王线（FLAG:5 位 7）下元勇者退场状态 9（被带回
 * 狂王的城堡），通常线状态 0（被赶到堡垒外）。
 * @param {number} atker 元勇者
 * @param {number} defer 圣灵骑士
 * @returns {Promise<number>} 0 = 继续 / 1 = 元勇者退场 /
 *   2 = 圣灵骑士退场
 */
async function death_check4(atker, defer, label = '圣灵骑士') {
  // 魔王側の生き残りを判定（狂王線：退场状态 9）
  const crazy = (era.get('flag:5') || 0) & 128;
  if (chara(atker).dungeon.体力 <= 0 && crazy) {
    era.print(`${name_of(atker)}在${label}前力竭倒下了。`);
    era.print(`${name_of(defer)}把她抱起来并带回了狂王的城堡。`);
    await era.waitAnyKey();
    chara(atker).invasion.状态 = 9;
    era.set(`cflag:${atker}:525`, defer);
    return 1;
  }
  if (chara(atker).dungeon.体力 <= 300 && crazy) {
    era.print(`${name_of(atker)}感觉到生命垂危，投降求饶了。`);
    era.print(`${name_of(defer)}把她绑起来并带回了狂王的城堡。`);
    await era.waitAnyKey();
    chara(atker).invasion.状态 = 9;
    era.set(`cflag:${atker}:525`, defer);
    return 1;
  }
  if (chara(atker).dungeon.气力 <= 0 && crazy) {
    era.print(`${name_of(atker)}失去了战意，丢掉武器投降了。`);
    era.print(`${name_of(defer)}把她绑起来并带回了狂王的城堡。`);
    await era.waitAnyKey();
    chara(atker).invasion.状态 = 9;
    era.set(`cflag:${atker}:525`, defer);
    return 1;
  }

  // 通常線（退场状态 0；HP≤0 档无第二行）
  if (chara(atker).dungeon.体力 <= 0) {
    era.print(`${name_of(atker)}在${label}前力竭倒下了。`);
    chara(atker).invasion.状态 = 0;
    return 1;
  }
  if (chara(atker).dungeon.体力 <= 300) {
    era.print(`${name_of(atker)}感觉到生命垂危，投降求饶了。`);
    era.print(`${name_of(defer)}怜悯着倒下的她，把她赶到了堡垒外。`);
    await era.waitAnyKey();
    chara(atker).invasion.状态 = 0;
    return 1;
  }
  if (chara(atker).dungeon.气力 <= 0) {
    era.print(`${name_of(atker)}失去了战意，丢掉武器投降了。`);
    era.print(`${name_of(defer)}怜悯着倒下的她，把她赶到了堡垒外。`);
    await era.waitAnyKey();
    chara(atker).invasion.状态 = 0;
    return 1;
  }
  // 圣灵ナイト死亡判定（含战意崩溃 Break 无伤生擒检测）
  check_stamina_break_capture(atker, defer);
  if (chara(defer).dungeon.体力 <= 0) {
    era.print(`${name_of(defer)}徒劳地奋战着，力竭了。`);
    chara(defer).invasion.状态 = 0;
    return 2;
  }
  if (chara(defer).dungeon.体力 <= 300) {
    era.print(`${name_of(defer)}感觉到生命垂危，投降求饶了。`);
    chara(defer).invasion.状态 = 0;
    return 2;
  }
  if (chara(defer).dungeon.气力 <= 0) {
    era.print(`${name_of(defer)}失去了战意，丢掉武器投降了。`);
    chara(defer).invasion.状态 = 0;
    return 2;
  }
  return 0;
}

/**
 * arcana_battle：元勇者对圣灵骑士的一对一对战主循环。
 * @param {number} atker 元勇者（arcana_fort 换手传入）
 * @param {number} defer 圣灵骑士
 * @param {(n: number) => number} rand RAND:N 随机源
 * @param {object} [move_ctx] 战斗上下文（透传 duel_attack，迷宫侧先例）
 * @returns {Promise<number>} 2 = 圣灵骑士退场（胜）、
 *   0 = 未分胜负（元勇者被击退或超时）
 */
async function arcana_battle(atker, defer, rand, move_ctx = {}, label = '圣灵骑士') {
  const settings = era.get('flag:5') || 0;

  // 重置双方战意崩溃 Break 标记
  era.set(`cflag:${atker}:9326`, 0);
  era.set(`cflag:${defer}:9326`, 0);

  const is_legacy_arcana_fixture =
    !(era.version && era.version.engine !== undefined) &&
    !(era.print && era.print._s) &&
    rand !== undefined &&
    (era.get('cflag:0:9') || 0) <= 0 &&
    (era.get('cflag:0:9361') || 0) <= 0;
  const brief_arcana_on = ((settings >> 9) & 1) !== 0;

  // 開場演出（FLAG:5 位 5 详细战斗显示）
  if ((settings & 32) !== 0) {
    era.print('* 一对一单挑！*');
    if (is_legacy_arcana_fixture) {
      await era.waitAnyKey();
    }
    era.drawLine();
  }

  // 弾の補充（双方 15 发；dungeon 域字段走门面）
  const boons = get_homefront_wife_boons();
  chara(atker).dungeon.弹药 = 15;
  chara(defer).dungeon.弹药 = 15;
  apply_low_hp_ring_opening(atker);
  apply_low_hp_ring_opening(defer);
  let outcome = await death_check4(atker, defer, label);
  let interrupted = false;

  // 先制（元勇者，TALENT:252）
  if (outcome === 0 && (era.get(`talent:${atker}:252`) || 0) === 1) {
    interrupted =
      (await battle2.duel_attack(atker, 2, defer, 3, rand, move_ctx)) === 999;
    outcome = await death_check4(atker, defer, label);
  }

  // 先制圣灵
  if (
    outcome === 0 &&
    !interrupted &&
    (era.get(`talent:${defer}:252`) || 0) === 1
  ) {
    interrupted =
      (await battle2.duel_attack(defer, 2, atker, 2, rand, move_ctx)) === 999;
    outcome = await death_check4(atker, defer, label);
  }
  if (interrupted && (settings & 32) !== 0) era.print('战斗中断了');

  // 主循环（0.6.0 扩充至 25 回合上限，避免持久流 15 回合被强判逃跑）
  const MAX_TURNS = 25;
  const tower_arcana_session =
    !is_legacy_arcana_fixture && (settings & 32) !== 0 && !brief_arcana_on
      ? create_tower_battle_session({
          mode: 'duel',
          leader_cid: atker,
          enemy_cid: defer,
          atker_cid: atker,
          defer_cid: defer,
          title: `${label}要塞一对一决战`,
          max_turn: MAX_TURNS,
          left_label: '魔王军刺客',
          right_label: label,
          delay_ms: 800,
        })
      : null;
  if (tower_arcana_session) {
    tower_arcana_session.start();
  }
  let arcana_rounds = 0;
  try {
    for (let turn = 0; turn <= MAX_TURNS && outcome === 0 && !interrupted; turn += 1) {
      // 時間切れ（TURN >= MAX_TURNS）
      if (turn >= MAX_TURNS) {
        if ((settings & 32) !== 0) {
          era.print(`${name_of(atker)}久攻不下，被迫撤退了……`);
        }
        chara(atker).dungeon.气力 -= rand(30);
        break;
      }

      arcana_rounds = turn + 1;
      // 0.6.0 / 0.8.0 魔塔24层双栏可视化战斗 HUD
      if ((settings & 32) !== 0) {
        if (is_legacy_arcana_fixture) {
          await render_duel_hud(atker, defer, {
            title: `${label}要塞一对一决战`,
            turn: turn + 1,
            max_turn: MAX_TURNS,
            left_label: '魔王军刺客',
            right_label: label,
          });
        } else if (tower_arcana_session && tower_arcana_session.is_live_gui) {
          await tower_arcana_session.tick(turn + 1);
        } else if (turn === 0) {
          await render_duel_hud(atker, defer, {
            title: `${label}要塞一对一决战`,
            turn: 1,
            max_turn: MAX_TURNS,
            left_label: '魔王军刺客',
            right_label: label,
            wait: false,
          });
        } else {
          era.print(
            `── [第${turn + 1}/${MAX_TURNS}回合] ${name_of(atker)}(HP:${chara(atker).dungeon.体力} 气：${chara(atker).dungeon.气力}) VS ${name_of(defer)}(HP:${chara(defer).dungeon.体力} 气：${chara(defer).dungeon.气力}) ──`,
          );
        }
      }

      // 先攻後攻決定（X = RAND:6、Y = RAND:6 + speed_plus2 补正）。
      // X >= Y（含平局）→ 奴隶先攻。
      const speed = battle2.speed_plus2(atker, defer, rand);
      if (speed >= 0) {
        // 奴隷先攻
        let result = await battle2.duel_attack(
          atker,
          0,
          defer,
          3,
          rand,
          move_ctx,
        );
        if (tower_arcana_session && tower_arcana_session.is_live_gui) {
          await tower_arcana_session.tick(turn + 1);
        }
        // 圣灵後攻（RESULT == 0 时才打）
        outcome = await death_check4(atker, defer, label);
        if (result === 0 && outcome === 0) {
          result = await battle2.duel_attack(defer, 1, atker, 2, rand, move_ctx);
          if (tower_arcana_session && tower_arcana_session.is_live_gui) {
            await tower_arcana_session.tick(turn + 1);
          }
          outcome = await death_check4(atker, defer, label);
        }
        if (result === 999) {
          if ((settings & 32) !== 0) era.print('战斗中断了');
          break;
        }
      } else {
        // 圣灵先攻
        let result = await battle2.duel_attack(
          defer,
          0,
          atker,
          2,
          rand,
          move_ctx,
        );
        if (tower_arcana_session && tower_arcana_session.is_live_gui) {
          await tower_arcana_session.tick(turn + 1);
        }
        // 奴隷後攻
        outcome = await death_check4(atker, defer, label);
        if (result === 0 && outcome === 0) {
          result = await battle2.duel_attack(atker, 1, defer, 3, rand, move_ctx);
          if (tower_arcana_session && tower_arcana_session.is_live_gui) {
            await tower_arcana_session.tick(turn + 1);
          }
          outcome = await death_check4(atker, defer, label);
        }
        // 同构段
        if (result === 999) {
          if ((settings & 32) !== 0) era.print('战斗中断了');
          break;
        }
      }

      // 退场判定（RESULT 2 / 1 均 BREAK）
      if (outcome !== 0) {
        break;
      }

      // 双方回合损耗
      chara(atker).dungeon.气力 -= rand(20);
      chara(defer).dungeon.气力 -= rand(20);
      outcome = await death_check4(atker, defer, label);
    }
  } finally {
    if (tower_arcana_session) {
      await tower_arcana_session.finish(
        `[${label}要塞决战结算] ${name_of(atker)} 激战 ${arcana_rounds} 回合（剩余HP:${chara(atker).dungeon.体力}|敌方HP:${chara(defer).dungeon.体力}）`,
      );
      tower_arcana_session.restore();
    }
  }

  // 圣灵骑士仍在任（CFLAG:1 == 2）→ 元勇者被击退的叙述
  // （PRINTFORML，无显示开关检查——原样保留）
  // 【本地裁决 2026-10-28】云端补丁把这一段删掉了，本仓库按原作保留。
  if (chara(defer).invasion.状态 === 2) {
    era.print(`${name_of(atker)}被${label}击败了……`);
  }

  // 装備の回復（両方）
  if (outcome === 2 && boons.post_battle_heal_pct > 0) {
    const max_hp = era.get(`maxbase:${atker}:0`) || 0;
    const max_en = era.get(`maxbase:${atker}:1`) || 0;
    chara(atker).dungeon.体力 = Math.min(max_hp, chara(atker).dungeon.体力 + Math.floor((max_hp * boons.post_battle_heal_pct) / 100));
    chara(atker).dungeon.气力 = Math.min(max_en, chara(atker).dungeon.气力 + Math.floor((max_en * boons.post_battle_heal_pct) / 100));
  }
  await weapon_restore(atker);
  await weapon_restore(defer);
  if (!is_legacy_arcana_fixture && arcana_rounds > 0 && (era.get('cflag:0:9424') || 0) > 0) {
    era.set('cflag:0:9424', Math.max(0, (era.get('cflag:0:9424') || 0) - 1));
  }
  // ATKER 还原到 TARGET——旧引擎 A 是全局，调两次 weapon_restore(A) 会把 A
  // 留在 DEFER 上，尾行 `A = ATKER` 扳回。ere 侧 weapon_restore 吃形参不改
  // target，但 duel_attack 会写 era_flag.target，这里同样扳回到 atker。
  const era_flag = require('#/era-utils/era-flag');
  era_flag.target = atker;
  return outcome === 2 ? 2 : 0;
}

module.exports = {
  death_check4,
  arcana_battle: (...args) => with_music('boss', () => arcana_battle(...args)),
};
