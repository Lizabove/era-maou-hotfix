/**
 * @file 回合结束事件 EVENTTURNEND 的 #PRI 档定义（issue #114 真身；#44 曾以
 * 壳承载调教收尾的出口；#401 补齐体外调用）。
 */

const era = require('#/era-electron');
const { on, TIER } = require('#/system/event/registry');
const { begin, STATE } = require('#/system/flow/begin-signal');
const { check_sellassiable } = require('#/system/stronghold/sale');
const { check_specialskil } = require('#/event/get-specialtalent');
const { run_event_nextday } = require('#/event/event-nextday');
const { run_event_nextmonth } = require('#/event/event-nextmonth');
const enter_enemy_mod = require('#/event/enter-enemy');
const enter_enemy_narrative = () =>
  with_style('narrative', () => enter_enemy_mod.enter_enemy(0));
const { game } = require('#/facade/game');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { tick_yin } = require('#/system/train/wish-mark');
const {
  turnend_step_delay,
  with_style,
  with_turnend_auto_pace,
} = require('#/utils/text-style');
const {
  conception_check_all,
  conception_check_extra,
  conception_check_kyouou_to_t,
  conception_check_ntrd_to_t,
  in_vagina_all,
  in_vagina_extra,
  in_vagina_kyouou_to_t,
  in_vagina_ntrd_to_t,
} = require('#/event/event-pregnancy');

/**
 * auto_buying：回合结束时按开关位自动购入三类道具。
 * @returns {Promise<number>} 恒 0
 */
async function auto_buying() {
  const flags = era.get('flag:34') || 0;

  // 润滑液（ITEM:25，200 点，最多一个）
  if ((flags & 1) !== 0 && era_flag.money >= 200 && game.train.润滑液 === 0) {
    game.train.润滑液 += 1;
    era_flag.money -= 200;
    era_exflag.legit_money -= 200;
  }

  // 水晶球魔力源（ITEM:28，500 点，最多一个）
  if (
    (flags & 2) !== 0 &&
    era_flag.money >= 500 &&
    (era.get('item:6') || 0) !== 0 &&
    game.train.水晶球魔力源 === 0
  ) {
    game.train.水晶球魔力源 += 1;
    era_flag.money -= 500;
    era_exflag.legit_money -= 500;
  }

  // 安全套（ITEM:24，100 点，最多存到 10）
  if ((flags & 8) !== 0) {
    for (let i = 0; i < 10; i += 1) {
      if (era_flag.money >= 100 && game.train.安全套 < 10) {
        game.train.安全套 += 1;
        era_flag.money -= 100;
        era_exflag.legit_money -= 100;
      }
    }
  }
  return 0;
}

on(
  'EVENTTURNEND',
  async () =>
    with_turnend_auto_pace(async () => {
      const saved_target = era_flag.target;
      const notices = new Map();
      for (const cid of era.getAddedCharacters()) {
        era_flag.target = cid;
        await check_sellassiable(cid);
        if (cid > 0) {
          await check_specialskil(cid);
        }
        in_vagina_all(undefined, saved_target, notices);
        conception_check_all(undefined, saved_target);
      }
      era_flag.target = saved_target;

      era.set('flag:0', 0);

      if (era_flag.time === 1) {
        await tick_yin();

        const local = era_flag.target;
        for (const cid of era.getAddedCharacters()) {
          era_flag.target = cid;
          in_vagina_extra(undefined, notices);
          conception_check_extra();
          in_vagina_kyouou_to_t(undefined, notices);
          conception_check_kyouou_to_t();
          in_vagina_ntrd_to_t(undefined, notices);
          conception_check_ntrd_to_t();
        }
        era_flag.target = local;
      }

      for (const { line } of notices.values()) era.print(line);
      if (era_flag.time === 1) {
        await with_style('narrative', () => run_event_nextday());

        era_flag.day_count += 1;
        era_flag.date += 1;
        if (era_flag.date > 28) {
          await with_style('narrative', () => run_event_nextmonth());
          await turnend_step_delay(800);
        }
        era_flag.weekday += 1;
        if (era_flag.weekday > 6) {
          era_flag.weekday = 0;
        }

        era_flag.time = 0;

        await enter_enemy_narrative();

        const ex_flag_9012 = era_exflag.crystal_ball_popularity;
        const day = era_flag.day_count;
        let sengen;
        let sengenmax;
        if (day >= 70 || (era.get("flag:89") || 0) !== 0) {
          sengen = ex_flag_9012 - 4;
          sengenmax = 12 - 4;
        } else if (day >= 45 || (era.get("flag:87") || 0) !== 0) {
          sengen = ex_flag_9012 - 3;
          sengenmax = 12 - 3;
        } else if (day >= 20 || (era.get("flag:82") || 0) !== 0) {
          sengen = ex_flag_9012 - 2;
          sengenmax = 12 - 2;
        } else {
          sengen = ex_flag_9012 - 2;
          sengenmax = 12 - 1;
        }
        if (sengen >= sengenmax) {
          sengen = sengenmax;
        }
        if (day >= 20 || (era.get("flag:82") || 0) !== 0) {
          await enter_enemy_narrative();
        }
        if (day >= 45 || (era.get("flag:87") || 0) !== 0) {
          await enter_enemy_narrative();
        }
        if (day >= 70 || (era.get("flag:89") || 0) !== 0) {
          await enter_enemy_narrative();
        }
        if (sengen <= 0 && ex_flag_9012 > 0) {
          sengen = 1;
        }
        if (ex_flag_9012 === 0) {
          sengen = 0;
        }
        for (let effect = 0; effect < sengen; effect += 1) {
          await enter_enemy_narrative();
        }
      } else {
        era_flag.time = 1;
      }

      await auto_buying();

      era_flag.target = -1;
      era_flag.assi = -1;

      begin(STATE.SHOP);
    }, 800),
  TIER.PRI,
);

module.exports = {
  auto_buying,
};
