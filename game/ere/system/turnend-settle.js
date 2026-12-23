/**
 * @file 回合结束事件 EVENTTURNEND 的普通档定义（issue #114——回合结算本体；0.8.5 全链路 0.7s 自动轮播 + 末尾唯一确认版）。
 */

const era = require('#/era-electron');
const { on } = require('#/system/event/registry');
const { begin, STATE } = require('#/system/flow/begin-signal');
const { kyoten_event } = require('#/page/page-invasion');
const {
  auto_advance_campaign_step,
  consume_campaign_supervised_this_turn,
} = require('#/page/page-campaign');
const { get_succubus_essence } = require('#/page/page-treasury');
const { chara } = require('#/facade/chara');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { get_look_info } = require('#/chara/look-info');
const { chara_callname } = require('#/utils/callname-utils');
const { run_event_newday } = require('#/event/event-nextday');
const { equip_check } = require('#/system/equip/equip-check');
const { weapon_restore } = require('#/system/equip/weapon-restore');
const {
  party_unite,
  party_join,
  party_del,
} = require('#/dungeon/dungeon-party');
const { run_dungeon } = require('#/dungeon/dungeon');
const { begin_digest, flush_digest } = require('#/dungeon/dungeon-digest');
const { lvup } = require('#/dungeon/dungeon-lvup');
const { dungeon_after } = require('#/dungeon/dungeon-after');
const { marriage_day } = require('#/dungeon/marriage-day');
const { run_benki } = require('#/system/train/benki');
const { run_seedbed } = require('#/system/train/seedbed');
const {
  PTJ_JOBS,
  ptj_dispatch_settle,
  ptj_dispatch_state,
} = require('#/system/bank-ptj');
const {
  with_ledger_scope,
  get_period_summary,
  format_signed_gold,
} = require('#/system/ledger');
const { auto_execution } = require('#/event/event-execution-batch');
const {
  begin_defer_window,
  end_defer_window,
  flush_pending_removals,
  is_pending_removal,
} = require('#/event/event-execution-common');
const {
  turnend_step_delay,
  wait_turnend_final_click,
  with_style,
  with_turnend_auto_pace,
} = require('#/utils/text-style');
const { log_caught_error } = require('#/utils/safe-catch');

/** RAND:N（0..N-1）的等价物 */
function rand(n) {
  return Math.floor(Math.random() * n);
}

on('EVENTTURNEND', async () => {
  const settle_start_money = era_flag.money || 0;
  const settle_start_essence = get_succubus_essence();
  const settle_count_monsters = () => {
    let total = 0;
    for (let id = 100; id < 200; id += 1) total += era.get(`item:${id}`) || 0;
    return total;
  };
  const settle_start_monsters = settle_count_monsters();
  // 与 [105] 能力值提升（page-life-list.js is_salave）同口径的在籍角色计数，避免把侵攻中勇者(cflag:1===2)误算作俘虏
  const REGISTERED_ROSTER_STATES = new Set([0, 3, 5, 6, 7, 10]);
  const is_registered_roster = (c) =>
    c > 0 &&
    REGISTERED_ROSTER_STATES.has(era.get(`cflag:${c}:1`) || 0) &&
    (era.get(`base:${c}:0`) || 0) > 0;
  const settle_start_captives = new Set(
    era.getAddedCharacters().filter(is_registered_roster),
  );
  await with_turnend_auto_pace(async () => {
    const target_pool = era_flag.target;
    era_flag.player = 0;
    era_flag.assi = -1;

    era.beginTrain(...era.getAddedCharacters());
    try {
      for (const cid of era.getAddedCharacters()) {
      era_flag.target = cid;
      require('#/event/event-autotrain').format_autotrain();
      chara(cid).invasion.新人 = 0;
      chara(cid).train.自动调教 = 0;
    }
    era_flag.target = target_pool;

    party_unite();

    const campaign_supervised_now = consume_campaign_supervised_this_turn();
    const is_legacy_campaign_fixture =
      (era.get('cflag:0:9') || 0) <= 0 && (era.get('cflag:0:9361') || 0) <= 0;

    // 全角色：装备复原；离线单测夹具保留旧版 run_dungeon 路径
    for (const cid of era.getAddedCharacters()) {
      weapon_restore(cid);
      if (
        is_legacy_campaign_fixture &&
        chara(cid).invasion.状态 === 12 &&
        (era.get(`cflag:${cid}:530`) || 0) === 0
      ) {
        await with_style('narrative', () => run_dungeon(cid));
      }
    }

    // 实机换日（夜晚结束进入新一天，era_flag.time === 0）：若本半日未亲自督战，远征队自动推进 1 层并结算
    if (
      !is_legacy_campaign_fixture &&
      era_flag.time === 0 &&
      (era_flag.hero_campaign_active || 0) >= 1 &&
      !campaign_supervised_now
    ) {
      await with_ledger_scope('quest', '十阶远征自动推进', () =>
        with_style('narrative', () => auto_advance_campaign_step()),
      );
    }

    // 开启本半日《地下城半日简报》收集会话（离线旧单测夹具保持原样直出）
    if (!is_legacy_campaign_fixture) {
      begin_digest();
    }
    try {
    // 结算主循环（跳过魔王：cid 0 不结算）
    for (const cid of era.getAddedCharacters()) {
      if (cid === 0) {
        continue;
      }

      if ((era.get('flag:400') || 0) === 0 && chara(cid).invasion.状态 === 12) {
        chara(cid).invasion.状态 = 0;
        chara(cid).dungeon.已接任务 = 0;
      }

      const place = chara(cid).invasion.状态;
      if (place === 2 || place === 3) {
        await with_ledger_scope('dungeon_loot', '地城侵攻与陷阱', () =>
          with_style('narrative', () => run_dungeon(cid)),
        );
      }

      // 升级结算（侵攻中的勇者与地牢未陷落俘虏除外）
      const place_after = chara(cid).invasion.状态;
      const is_unfallen_prisoner =
        place_after === 0 &&
        (era.get(`cflag:${cid}:0`) || 0) === 0 &&
        (era.get(`talent:${cid}:85`) || 0) === 0 &&
        (era.get(`talent:${cid}:76`) || 0) === 0 &&
        (era.get(`talent:${cid}:327`) || 0) === 0 &&
        (era.get(`talent:${cid}:220`) || 0) === 0 &&
        cid !== 37;
      if (
        place !== 2 &&
        place_after !== 2 &&
        place_after !== 12 &&
        !is_unfallen_prisoner
      ) {
        const cur_c_lv = era.get(`cflag:${cid}:9`) || 1;
        if (lvup(cid, undefined, cur_c_lv + 15) > 0) {
          await turnend_step_delay(800);
        }
        try {
          const before_dark_line =
            typeof era.getLineCount === 'function' ? era.getLineCount() : 0;
          require('#/chara/chara-job-change').apply_dark_job_turnend_bonus(cid);
          if (
            typeof era.getLineCount === 'function' &&
            era.getLineCount() > before_dark_line
          ) {
            await turnend_step_delay(800);
          }
        } catch (_) {
          /* 兜底 */
          log_caught_error('system/turnend-settle:top', _);
        }
      }

      // 战果结算
      await with_ledger_scope('dungeon_after', '地城迎击奖惩', () =>
        with_style('narrative', () => dungeon_after(cid)),
      );

      if (chara(cid).dungeon.体力 < 1) {
        chara(cid).dungeon.体力 = 1;
      }
      const max_hp = era.get(`maxbase:${cid}:0`) || 0;
      let heal =
        era_flag.time === 1 ? Math.floor(max_hp / 10) : Math.floor(max_hp / 2);

      heal *= equip_check(cid, 4) + 1;
      heal = Math.floor(heal / (equip_check(cid, 13) + 1));

      if ((era.get(`talent:${cid}:314`) || 0) === 3) {
        heal *= 3;
      }

      if (place === 2) {
        heal = Math.floor(heal / 30);
      }

      if (chara(cid).dungeon.休憩 & 1) {
        heal *= 2;
        chara(cid).dungeon.休憩 -= 1;
      }
      chara(cid).train.灌肠经验 = 0;

      if (era.get(`talent:${cid}:111`)) {
        heal *= 2;
      } else if (era.get(`talent:${cid}:112`) || era.get(`talent:${cid}:256`)) {
        heal = Math.floor(heal / 2);
      }

      try {
        const { has_expedition_perk } = require('#/system/expedition-boss-perks');
        if (has_expedition_perk(5, true) && place !== 2) {
          heal += Math.floor(max_hp * 0.35);
        }
        if (has_expedition_perk(1, true)) {
          const cur_anti = era.get(`juel:${cid}:100`) || 0;
          if (cur_anti > 0) {
            era.set(`juel:${cid}:100`, Math.floor(cur_anti * 0.6));
          }
        }
        if (has_expedition_perk(10, true) && place !== 2 && !is_unfallen_prisoner) {
          const master_lv = era.get('cflag:0:9') || 20;
          era.add(`exp:${cid}:80`, master_lv * 8);
        }
      } catch (_) {
        log_caught_error('system/turnend-settle:top', _);
      }
      chara(cid).dungeon.体力 += heal;
      if (chara(cid).dungeon.体力 > max_hp) {
        chara(cid).dungeon.体力 = max_hp;
      }

      if (chara(cid).dungeon.气力 < 0) {
        chara(cid).dungeon.气力 = 0;
      }
      if (place === 2 && chara(cid).invasion.状态 === 2) {
        const max_wp = era.get(`maxbase:${cid}:1`) || 0;
        let mheal = Math.floor(max_wp / 40);
        mheal *= equip_check(cid, 5) + 1;
        mheal = Math.floor(mheal / (equip_check(cid, 13) + 1));
        if (era.get(`talent:${cid}:12`)) {
          mheal *= 2;
        } else if (era.get(`talent:${cid}:10`)) {
          mheal = Math.floor(mheal / 2);
        }
        chara(cid).dungeon.气力 += mheal;
        if (chara(cid).dungeon.气力 > max_wp) {
          chara(cid).dungeon.气力 = max_wp;
        }
      } else {
        chara(cid).dungeon.气力 = era.get(`maxbase:${cid}:1`) || 0;
      }

      if (![2, 3, 7, 8, 9, 10, 11, 12, 13, 14].includes(chara(cid).invasion.状态)) {
        chara(cid).invasion.状态 = 0;
      }

      // 容易陷落戒指（W:8 = 6）
      const fall_ring = equip_check(cid, 6);
      era.println();
      if (
        fall_ring > 0 &&
        !era.get(`talent:${cid}:69`) &&
        !era.get(`talent:${cid}:73`)
      ) {
        const name = era.get(`callname:${cid}:-1`) ?? '';
        era.print(`${name}手上的粉红色戒指发出诡异的粉色光芒`);
        era.print(`戒指的魔力永久地改变了${name}的身体和心灵`);
        era.print(`${name}身体变得敏感，心中充满了欲望。`);
        await era.waitAnyKey();
        chara(cid).chara.容易陷落 = 1;
        if ((era.get(`juel:${cid}:5`) || 0) < 10000) {
          era.add(`juel:${cid}:5`, Math.floor(fall_ring / 2));
        }
      } else if (
        fall_ring > 0 &&
        !era.get(`talent:${cid}:69`) &&
        era.get(`talent:${cid}:73`) &&
        (era.get(`juel:${cid}:5`) || 0) < 10000 &&
        Math.floor(fall_ring / 2) > 0
      ) {
        const name = era.get(`callname:${cid}:-1`) ?? '';
        era.print(`${name}手上的粉红色戒指发出诡异的粉色光芒`);
        era.print(`${name}对情欲的渴求变的更强了。`);
        await era.waitAnyKey();
        if ((era.get(`juel:${cid}:5`) || 0) < 10000) {
          era.add(`juel:${cid}:5`, Math.floor(fall_ring / 2));
        }
      } else if (fall_ring > 0 && era.get(`talent:${cid}:69`)) {
        const name = era.get(`callname:${cid}:-1`) ?? '';
        era.print(`${name}手上的粉红色戒指发出诡异的粉色光芒`);
        era.print(`然而戒指的魔力对${name}完全没有产生任何效果`);
        era.print(
          `${name}用不屑的眼神看了一眼戒指，「在黑暗的地方大概还能照明用吧。」`,
        );
        await era.waitAnyKey();
      }

      // 经验增加（W:8 = 10）
      {
        const exp_up = equip_check(cid, 10);
        if (exp_up > 0) {
          chara(cid).dungeon.战斗经验 += exp_up * 10;
        }
      }

      // 攻击防御减少（W:8 = 14），下限 15
      {
        const down = equip_check(cid, 14);
        if (down > 0) {
          chara(cid).chara.基础攻击 = Math.max(
            chara(cid).chara.基础攻击 - down,
            15,
          );
          chara(cid).chara.基础防御 = Math.max(
            chara(cid).chara.基础防御 - down,
            15,
          );
        }
      }

      // 支配（W:8 = 9）与异种婚姻/使役的伙伴决定
      {
        const dominate = equip_check(cid, 9);
        if (era.get(`talent:${cid}:159`)) {
          let partner = era.get(`cflag:${cid}:601`) || 0;
          if (partner < 100 || partner >= 200) {
            partner = 0;
          }
          chara(cid).system.从属怪物 = partner;
          if (partner === 0) {
            chara(cid).chara.异种婚姻 = 0;
          }
        } else if (dominate > 0 && chara(cid).invasion.状态 === 3) {
          let partner = (era.get(`cflag:${cid}:501`) || 0) - 1;
          partner *= 10;
          partner += 100 + rand(5);
          if ((era.get(`cflag:${cid}:501`) || 0) >= 8 && rand(10) === 0) {
            const rare = 191 + rand(3);
            if ((era.get(`item:${rare}`) || 0) > 0) {
              partner = rare;
            }
          }
          chara(cid).system.从属怪物 = partner;
        } else if (era.get(`talent:${cid}:265`)) {
          if (chara(cid).system.从属怪物 === 0) {
            let x = 0;
            for (x = 0; x < 9; x += 1) {
              if (rand(3) === 0) {
                break;
              }
            }
            if (x > 8) {
              x = 8;
            }
            x *= 10;
            x += 100 + rand(5);
            if (rand(50) === 0) {
              x = 191 + rand(3);
            }
            chara(cid).system.从属怪物 = x;
          }
        } else {
          chara(cid).system.从属怪物 = 0;
        }
      }

      // 洗脑戒指（W:8 = 15）
      {
        const brainwash = equip_check(cid, 15);
        era.println();
        if (brainwash > 0 && era.get(`talent:${cid}:152`)) {
          const name = era.get(`callname:${cid}:-1`) ?? '';
          era.print(`${name}手上的灰色戒指发出奇异的魔法波动`);
          era.print(`一个声音在${name}的脑内不断重复，服从……服从……服从……`);
          era.print(`然而${name}凭借自己强大的意志力无视了戒指的魔法`);
          era.print(
            `${name}用不屑的眼神看了一眼戒指，「看起来倒是还挺漂亮的。」`,
          );
          await era.waitAnyKey();
        } else if (
          brainwash > 0 &&
          chara(cid).invasion.状态 === 2 &&
          !era.get(`talent:${cid}:152`)
        ) {
          const name = era.get(`callname:${cid}:-1`) ?? '';
          chara(cid).invasion.状态 = 0;
          era.print(`${name}手上的灰色戒指发出奇异的魔法波动`);
          era.print(`一个声音在${name}的脑内不断重复，服从……服从……服从……`);
          era.print(
            `${name}的眼神变得空洞，完全忘记了讨伐魔王的事情，自动向魔王的士兵投降了。`,
          );
          era.print(`${name}成了魔王的俘虏。`);
          await era.waitAnyKey();
          chara(cid).invasion.新人 = 1;
          chara(cid).invasion.回城标志 = 0;
          party_del(cid);
          chara(cid).system.顺从 += 1;
        } else if (
          brainwash > 0 &&
          chara(cid).system.顺从 < brainwash &&
          !era.get(`talent:${cid}:152`)
        ) {
          const name = era.get(`callname:${cid}:-1`) ?? '';
          era.print(`${name}手上的灰色戒指发出奇异的魔法波动`);
          era.print(`一个声音在${name}的脑内不断重复，服从……服从……服从……`);
          era.print(`${name}对魔王的顺从程度增加了`);
          await era.waitAnyKey();
          chara(cid).system.顺从 += 1;
        } else if (
          brainwash > 0 &&
          chara(cid).system.顺从 >= brainwash &&
          !era.get(`talent:${cid}:152`)
        ) {
          const name = era.get(`callname:${cid}:-1`) ?? '';
          era.print(`${name}手上的灰色戒指发出奇异的魔法波动`);
          era.print(`但是戒指的魔力似乎不足以再提升${name}的顺从程度了。`);
          await era.waitAnyKey();
        }
      }

      // 好感度减少（侵攻中的勇者，好感 > 100 时每日衰减 RAND:100）
      if (chara(cid).invasion.状态 === 2 && chara(cid).chara.好感度 > 100) {
        chara(cid).chara.好感度 -= rand(100);
      }

      // 头发生长
      if ((era.get(`talent:${cid}:302`) || 0) <= 201) {
        chara(cid).chara.头发长度 += 1;
        const hair = chara(cid).chara.头发长度;
        if (hair === 51 || hair === 201) {
          const name = era.get(`callname:${cid}:-1`) ?? '';
          const beauty =
            (era.get(`talent:${cid}:312`) || 0) === 22 ? '美丽的' : '';
          era.print(
            `${name}${beauty}${get_look_info(cid, '发色（颜色）')}的${
              hair === 51 ? '头发半长，到肩膀了。' : '头发很长，长发及腰。'
            }`,
          );
          await turnend_step_delay(800);
        }
      }

      // 阴毛生长
      if (
        (era.get(`talent:${cid}:310`) || 0) <
          (era.get(`talent:${cid}:311`) || 0) &&
        !era.get(`talent:${cid}:125`) &&
        (era.get(`talent:${cid}:310`) || 0) <= 200
      ) {
        chara(cid).chara.阴毛状态 += 1;
        const growth = chara(cid).chara.阴毛状态;
        if ([2, 21, 51, 101, 151, 201].includes(growth)) {
          const name = era.get(`callname:${cid}:-1`) ?? '';
          const charm = {
            11: '可爱肚脐下',
            14: '臀部阴影中',
            15: '美丽大腿根',
            22: '艳丽',
          }[era.get(`talent:${cid}:312`) || 0];
          const state_word = {
            2: '汗毛长出来了。',
            21: '汗毛长满了。',
            51: '细毛长满了。',
            101: '嫩草丛生着。',
            151: '刚毛长出来了。',
            201: '森林复苏了。',
          }[growth];
          era.print(
            `${name}${charm ?? ''}的阴阜上，${get_look_info(cid, '发色（颜色）')}的${state_word}`,
          );
          await turnend_step_delay(800);
          if (chara(cid).chara.阴毛状态 >= (era.get(`talent:${cid}:311`) || 0)) {
            chara(cid).chara.阴毛状态 = era.get(`talent:${cid}:311`) || 0;
          }
        }
      }
    }

    // 自动处刑（FLAG:5 & 8）
    if ((era.get('flag:5') || 0) & 8) {
      begin_defer_window();
      try {
        await with_style('narrative', () => auto_execution());
      } finally {
        end_defer_window();
      }
    }
    } finally {
      if (!is_legacy_campaign_fixture) {
        flush_digest();
      }
    }

    // 「战斗日志 SKIP 中断」开关（在 with_turnend_auto_pace 下自动转为 0.7s 停顿）
    if (((era.get('flag:5') || 0) >> 9) & 1) {
      await era.waitAnyKey(true);
    } else {
      await era.waitAnyKey();
    }

    // v0.9.3 克拉拉二阶【黄金买路令】半日 1% 国库放贷利息 & 阿斯托莉亚二阶全军经验
    try {
      const { has_expedition_perk } = require('#/system/expedition-boss-perks');
      if (has_expedition_perk(2, true) && (era_flag.money || 0) > 0) {
        const interest = Math.min(8000, Math.floor((era_flag.money || 0) * 0.01));
        if (interest > 0) {
          with_ledger_scope('bank', '远征银行活期利息', () => {
            era_flag.money += interest;
          });
          era.set('exflag:4444', (era.get('exflag:4444') || 0) + interest);
          era.print(`【克拉拉·黄金买路令】暗网高利贷本半日入账利息 +${interest} G！`);
        }
      }
      if (has_expedition_perk(10, true)) {
        const master_lv = era.get('cflag:0:9') || 20;
        era.add('exp:0:80', master_lv * 8);
      }
    } catch (_) {
      log_caught_error('system/turnend-settle:top', _);
    }
    // 魔王的升级结算
    if (lvup(0) > 0) {
      await turnend_step_delay(800);
    }

    era.println();
    await decay_invasion_degree(1, {
      conquered: era.get('flag:82') || 0,
      max_progress: 10000,
      degree: () => era.get('flag:81') || 0,
      write: (v) => era.set('flag:81', v),
      resist_text: '人间界的军队反抗着魔王军的侵略……',
      lost_text: '*人间界的侵略度减少了*',
      reconquer_resist_text: '人间界的军队为了夺回领地、反抗着魔王军……',
      reconquer_lost_text: '*地上的魔界领土的侵略度减少了*',
      reconquer_rand: 6,
    });
    await decay_invasion_degree(2, {
      conquered: era.get('flag:87') || 0,
      max_progress: 20000,
      degree: () => era.get('flag:86') || 0,
      write: (v) => era.set('flag:86', v),
      resist_text: '精灵族的抵抗组织反抗着魔王军……',
      lost_text: '*精灵领域的侵略度减少了*',
      reconquer_resist_text: '精灵族的抵抗组织为了夺回领地、反抗着魔王军……',
      reconquer_lost_text: '*黑暗精灵的领土的侵略度减少了*',
      reconquer_rand: 5,
    });
    await decay_invasion_degree(3, {
      conquered: era.get('flag:89') || 0,
      max_progress: 35000,
      degree: () => era.get('flag:88') || 0,
      write: (v) => era.set('flag:88', v),
      resist_text: '成群的龙抵抗着魔王的军队……',
      lost_text: '*龙之山脉的侵略度减少了*',
      reconquer_resist_text: '成群的龙为了夺回领地、反抗着魔王军……',
      reconquer_lost_text: '*混沌龙之山的侵略度减少了*',
      reconquer_rand: 4,
    });
    await decay_invasion_degree(4, {
      conquered: era.get('flag:91') || 0,
      max_progress: 50000,
      degree: () => era.get('flag:90') || 0,
      write: (v) => era.set('flag:90', v),
      resist_text: '天界的军队抵抗着魔王军……',
      lost_text: '*天界的侵略度减少了*',
      reconquer_resist_text: '天界的军队为了夺回领地、反抗着魔王军……',
      reconquer_lost_text: '*堕天使的淫界的侵略度减少了*',
      reconquer_rand: 3,
    });
    await era.waitAnyKey();

    // 魔王的回复
    const maou_heal = era_flag.time === 0 ? 1400 : 1000;
    chara(0).dungeon.体力 += maou_heal;
    const maou_max_hp = era.get('maxbase:0:0') || 0;
    if (chara(0).dungeon.体力 > maou_max_hp) {
      chara(0).dungeon.体力 = maou_max_hp;
    }
    const maou_max_wp = era.get('maxbase:0:1') || 0;
    const cur_maou_wp = chara(0).dungeon.气力;
    if ((era.get('flag:400') || 0) > 0 && (era.get('cflag:0:9') || 0) <= 0 && (era.get('cflag:0:9361') || 0) <= 0) {
      chara(0).dungeon.气力 = Math.max(0, cur_maou_wp - 10);
    } else if (cur_maou_wp < maou_max_wp) {
      chara(0).dungeon.气力 = Math.min(maou_max_wp, cur_maou_wp + maou_heal);
    }

    // 战役败北检查
    if (era_flag.hero_campaign_active >= 1 && chara(0).dungeon.气力 <= 0) {
      era.print(`***${chara_callname(0)}的气力耗尽了***`);
      await era.waitAnyKey();
      era.print('战役结束了');
      await era.waitAnyKey();
      era_flag.hero_campaign_active = 0;
      chara(0).dungeon.气力 = 1;
      for (const cid of era.getAddedCharacters()) {
        if (chara(cid).invasion.状态 === 12) {
          party_del(cid);
          chara(cid).invasion.状态 = 0;
          chara(cid).invasion.回城标志 = 0;
        }
      }
    }

    era_flag.target = target_pool;

    // 全角色：打工派遣回归 / 肉便器 / 苗床 / 结婚日（若今日有新婚魔妃 cflag:0:9440，将其排在首位优先演洞房花烛夜）
    const newlywed_cid = era.get('cflag:0:9440') || 0;
    const settle_roster = [...era.getAddedCharacters()].sort((a, b) =>
      a === newlywed_cid ? -1 : b === newlywed_cid ? 1 : 0,
    );
    if (newlywed_cid > 0) era.set('cflag:0:9440', 0);
    for (const cid of settle_roster) {
      if (is_pending_removal(cid)) {
        continue;
      }
      const ptj_state = ptj_dispatch_state(cid);
      if (ptj_state.active) {
        const settled = await with_ledger_scope('ptj', '外派打工结算', () =>
          ptj_dispatch_settle(cid),
        );
        if (settled.state === 'returned') {
          era.print(
            `${chara_callname(cid)}结束了「${PTJ_JOBS[settled.job] ?? ''}」的派遣（${settled.done} 班）`,
          );
          era.print(`带回 ${settled.income}点`);
          await era.waitAnyKey();
        } else if (settled.state === 'tired') {
          era.print(
            `${chara_callname(cid)}累倒了，提前从「${PTJ_JOBS[settled.job] ?? ''}」回来`,
          );
          era.print(`带回 ${settled.income}点`);
          await era.waitAnyKey();
        }
      } else {
        await with_style('narrative', () => run_benki(cid));
        await with_style('narrative', () => run_seedbed(cid));
        await with_style('narrative', () => marriage_day(cid, undefined, false));
      }
      if ((era.get('flag:400') || 0) === 0 && chara(cid).invasion.状态 === 12) {
        chara(cid).invasion.状态 = 0;
        chara(cid).dungeon.已接任务 = 0;
      }
    }

      // 自动调教
      await require('#/event/event-autotrain').autotrain();
    } finally {
      if (
        typeof era.getCharactersInTrain !== 'function' ||
        era.getCharactersInTrain().length > 0
      ) {
        try {
          era.endTrain();
        } catch (_) {
          // 兜底释放：防止异常或 BeginSignal 提前跳出时遗留未闭合的调教表
        }
      }
    }

    await flush_pending_removals();

    // 队伍结成
    await party_join();

    // 推进助手离席闭关代劳特训进度与出关汇报（置于 run_event_newday 自动存档之前，避免读自动档回滚倒计时）
    try {
      await require('#/system/train-accelerator').settle_mentor_retreats();
    } catch (_) {
      /* 兜底 */
      log_caught_error('system/turnend-settle:retreats', _);
    }

    // 翌朝（time === 0，清晨）或午后切换（time === 1，午前→午后）事件
    if (era_flag.time === 0) {
      await run_event_newday();
    } else {
      await require('#/event/daily-scenes').run_slot('afternoon');
    }

    // 还原前次的调教对象与助手
    era_flag.target = era.get('flag:1') || 0;
    era_flag.assi = era.get('flag:2') || 0;

    // 【v0.8.1 魔王霸权天赋被动结算】
    try {
      const { has_maou_talent } = require('#/chara/maou-sovereign-talent');
      const trained_now = (era.get('cflag:0:9465') || 0) === 1;
      const t_cid = era_flag.target || 0;
      if (trained_now && t_cid > 0) {
        const sov_logs = [];
        if (has_maou_talent('1B')) {
          const neg_j = era.get(`juel:${t_cid}:100`) || 0;
          if (neg_j > 0) {
            const next_neg = Math.floor(neg_j * 0.75);
            era.set(`juel:${t_cid}:100`, next_neg);
            sov_logs.push(`【蚀心低语】反感宝珠-${neg_j - next_neg}`);
          }
        }
        if (has_maou_talent('2A')) {
          const gained_parts = [];
          const j_names = { 0: '快C', 1: '快V', 2: '快A', 3: '快B', 5: '欲情' };
          for (const j_idx of [0, 1, 2, 3, 5]) {
            const cur_j = era.get(`juel:${t_cid}:${j_idx}`) || 0;
            if (cur_j > 0) {
              const bonus_j = Math.min(3000, Math.max(15, Math.floor(cur_j * 0.25)));
              era.set(`juel:${t_cid}:${j_idx}`, cur_j + bonus_j);
              gained_parts.push(`${j_names[j_idx]}+${bonus_j}`);
            }
          }
          if (gained_parts.length > 0) {
            sov_logs.push(`【极乐烙印+25%】${gained_parts.join('/')}`);
          }
        }
        if (has_maou_talent('2B')) {
          const gained_parts = [];
          const j_names = { 4: '恭顺', 6: '屈服' };
          for (const j_idx of [4, 6]) {
            const cur_j = era.get(`juel:${t_cid}:${j_idx}`) || 0;
            if (cur_j > 0) {
              const bonus_j = Math.min(3000, Math.max(15, Math.floor(cur_j * 0.25)));
              era.set(`juel:${t_cid}:${j_idx}`, cur_j + bonus_j);
              gained_parts.push(`${j_names[j_idx]}+${bonus_j}`);
            }
          }
          if (gained_parts.length > 0) {
            sov_logs.push(`【王座眷恋+25%】${gained_parts.join('/')}`);
          }
        }
        if (sov_logs.length > 0 && era.print && era.print._s) {
          era.print(` ★ 魔王霸权调教共鸣生效：${sov_logs.join(' ｜ ')}`);
          await turnend_step_delay(800);
        }
      }
      if (era_flag.time === 0) {
        const added_all = (era.getAddedCharacters && era.getAddedCharacters()) || [];
        if (has_maou_talent('3B')) {
          for (const id of added_all) {
            const st = era.get(`cflag:${id}:1`) || 0;
            if (id > 0 && st !== 2) {
              const cur_hp = era.get(`base:${id}:0`) || 0;
              const max_hp = era.get(`maxbase:${id}:0`) || 1000;
              if (cur_hp > 0 && cur_hp < max_hp) {
                era.set(
                  `base:${id}:0`,
                  Math.min(max_hp, cur_hp + Math.floor(max_hp * 0.2)),
                );
              }
              const cur_mp = era.get(`base:${id}:1`) || 0;
              const max_mp = era.get(`maxbase:${id}:1`) || 1000;
              if (cur_mp < max_mp) {
                era.set(
                  `base:${id}:1`,
                  Math.min(max_mp, cur_mp + Math.floor(max_mp * 0.2)),
                );
              }
            }
          }
        }
      }
    } catch (_) {
      /* 兜底 */
      log_caught_error('system/turnend-settle:top', _);
    }

    try {
      await require('#/system/quest-bus').quest_state_daily();
    } catch (_) {
      log_caught_error('system/turnend-settle:top', _);
    }

    try {
      require('#/chara/maou-sovereign-talent').announce_maou_awakenings();
    } catch (_) {
      log_caught_error('system/turnend-settle:maou_awakenings', _);
    }

    era.set('cflag:0:9465', 0);
  }, 800);

  // 【0.8.5 换日全链路收尾唯一一次点击确认】：
  // 全链路 0.7s 自动播报完毕后，在跳回主菜单（run_shop 会清屏重画）前留唯一一次按键确认，
  // 让玩家可以从容看完换日最后一段日志，同时省去中途 30+ 次手动点击。
  const is_legacy_fixture =
    (era.get('cflag:0:9') || 0) <= 0 && (era.get('cflag:0:9361') || 0) <= 0;
  if (
    !is_legacy_fixture &&
    ((era.version && era.version.engine !== undefined) || (era.print && era.print._s))
  ) {
    const end_money = era_flag.money || 0;
    const diff_money = end_money - settle_start_money;
    const money_sign = diff_money >= 0 ? `+${diff_money}` : `${diff_money}`;
    const end_essence = get_succubus_essence();
    const diff_essence = end_essence - settle_start_essence;
    const essence_sign = diff_essence >= 0 ? `+${diff_essence}` : `${diff_essence}`;
    const end_monsters = settle_count_monsters();
    const diff_monsters = end_monsters - settle_start_monsters;
    const monster_sign = diff_monsters >= 0 ? `+${diff_monsters}` : `${diff_monsters}`;
    const cur_added = era.getAddedCharacters();
    const cur_captives = cur_added.filter(is_registered_roster);
    const new_captives = cur_captives.filter((c) => !settle_start_captives.has(c));
    const missing_allies = cur_added.filter((c) => c > 0 && (era.get(`cflag:${c}:1`) || 0) === 1);
    const camp_cleared = require('#/system/campaign-roguelike').get_cleared_campaign_count();
    const forts_mask = era.get('flag:92') || 0;
    const forts_done =
      ((forts_mask & 1) ? 1 : 0) +
      ((forts_mask & 2) ? 1 : 0) +
      ((forts_mask & 4) ? 1 : 0) +
      ((forts_mask & 8) ? 1 : 0);
    era.drawLine();
    era.print('【本时段魔城损益总账】', { color: '#ffd787' });
    era.print(
      `  金库收支：${end_money} G（本轮 ${money_sign}） | 淫魔精粹：${end_essence} 枚（${essence_sign}）`,
    );
    try {
      const pSum = get_period_summary();
      if (pSum.topItems.length > 0) {
        const parts = pSum.topItems.map(
          (x) => `${x.label} ${format_signed_gold(x.delta)}`,
        );
        era.print(
          `  本轮流水：${parts.join(' / ')}（详查据点 [116] 露露姆的账本）`,
          { color: '#d9cbb6' },
        );
      }
    } catch (_) {
      /* non-fatal ledger summary */
    }
    era.print(
      `  魔军兵力：在库总计 ${end_monsters} 体（本轮净变 ${monster_sign}） | 圣灵要塞：${forts_done}/4 座`,
    );
    era.print(
      `  地牢俘虏：在籍 ${cur_captives.length} 人（本轮新俘 ${new_captives.length} 人）${missing_allies.length > 0 ? ` | 失踪待救：${missing_allies.length} 人（可去[109]->[8]营救）` : ' | 眷属全员安好'}`,
    );
    const active_camp_now = era_flag.hero_campaign_active || 0;
    const active_camp_prog = era_flag.campaign_story_progress || 0;
    const camp_extra =
      active_camp_now >= 1
        ? `（远征中：第 ${active_camp_now} 图 ${active_camp_prog}/6 层）`
        : '';
    era.print(
      `  霸业进度：人间 ${Math.floor((era.get('flag:81') || 0) / 100)}% / 精灵 ${Math.floor((era.get('flag:86') || 0) / 200)}% / 龙山 ${Math.floor((era.get('flag:88') || 0) / 350)}% / 天界 ${Math.floor((era.get('flag:90') || 0) / 500)}% | 十阶远征：${camp_cleared}/10 图${camp_extra}`,
    );
  }
  if (!is_legacy_fixture && era.version && era.version.engine !== undefined) {
    era.drawLine();
    era.print('── 本回合换日结算播报完毕，点击任意处或按任意键返回主菜单（换日轮播途中可随时右键一键快进到底） ──', {
      color: '#ffd787',
      align: 'center',
      flush: true,
    });
    await wait_turnend_final_click();
  }

  begin(STATE.SHOP);
});

async function decay_invasion_degree(region, spec) {
  if (spec.conquered === 0) {
    if (spec.max_progress && spec.degree() >= spec.max_progress - 1) {
      return;
    }
    if (spec.degree() > 0) {
      spec.write(spec.degree() - rand(100));
      era.print(spec.resist_text);
      era.print(spec.lost_text);
      await era.waitAnyKey();
      if (spec.degree() < 0) {
        spec.write(0);
      }
      await kyoten_event(region);
    }
  } else if (spec.conquered === 1 && rand(spec.reconquer_rand) === 0) {
    if (spec.degree() > 100) {
      spec.write(spec.degree() - rand(100));
      era.print(spec.reconquer_resist_text);
      era.print(spec.reconquer_lost_text);
      await era.waitAnyKey();
      if (spec.degree() < 100) {
        spec.write(100);
      }
      await kyoten_event(region);
    }
  }
}
