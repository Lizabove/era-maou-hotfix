/**
 * @file 迎击派遣：intercept（issue #397 / N13 段 3；0.6.0 战术姿态增强版）。
 *
 * 调用点：page/page-shop.js 的 usershop [104] 分支。
 *
 * 三个子画面逐一移植：角色列表（$INPUT_LOOP_MAIN0）→ 迎击设定
 * （$INPUT_LOOP_MAIN，派遣对象、出发阶层、随行行动、道具补给、战斗战术姿态、出击）
 * → 出发阶层设定（$INPUT_LOOP_4）与行动设定（$INPUT_LOOP_3）。
 */

'use strict';
/* eslint-disable no-irregular-whitespace -- 迎击设定的按钮正文里的全角空格对齐 */

const era = require('#/era-electron');
const { call_handler } = require('#/system/event-bus-lite');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { add_ex_item } = require('#/dungeon/ex-item');
const { chara } = require('#/facade/chara');
const { gohoubi_request } = require('#/system/stronghold/gohoubi-request');
const { life_list_item, resolve_life_list_cid } = require('#/page/page-life-list');
const { roster_numbers, sort_by_number } = require('#/chara/chara-portcflag');
const { sort_unique_first, is_non_combatant_wife, get_homefront_wife_boons } = require('#/chara/chara-category');
const { change_screen } = require('#/page/components/screen-change');
const { chara_callname } = require('#/utils/callname-utils');
const { quest_report } = require('#/system/quest-bus');
const { ptj_dispatch_state } = require('#/system/bank-ptj');
const { getbit } = require('#/kojo/kojo-dungeon-bitch-log');
const { with_style } = require('#/utils/text-style');
const {
  get_tactical_stance,
  cycle_tactical_stance,
  format_equip_line,
} = require('#/dungeon/battle-hud');

/** 每页行数（`#DIM NUM_PAGE = 26`） */
const NUM_PAGE = 26;
/** 派遣费用（v1.0.7：从 6000 下调至 1000，鼓励常态化迎击练级与防线值守） */
const DISPATCH_COST = 1000;
/** 道具补给 / 设施扩张的费用（固定 2000） */
const EQUIP_COST = 2000;
/** 出发阶层的可取值范围（`(1-9)`） */
const FLOOR_MIN = 1;
const FLOOR_MAX = 9;
/** 出击时写入的固定值（`CFLAG:SELECT:502 = 90`、505 = 0） */
const DISPATCH_DURATION = 90;
/** 行动设定各档（渲染与检查共用一处） */
const WORK_GATES = [
  { work: 1, level: 10, label: '卖淫' },
  { work: 2, level: 20, label: '补充陷阱' },
  { work: 3, level: 30, label: `扩建设施（需${EQUIP_COST}G）` },
  { work: 4, level: 40, label: '潜入工作' },
  { work: 5, level: 50, label: '训练' },
];
/**
 * 迎击设定的行动说明（六档）。
 */
const WORK_TEXTS = {
  ...Object.fromEntries(WORK_GATES.map((gate) => [gate.work, gate.label])),
  4: '潜入敌方',
  5: '训练',
};
/** 设施扩张的判定（两处 +10 与上限 3） */
const ROOM_ID_BASE = 349;
const ROOM_LEVEL_OFFSET = 10;
const ROOM_LEVEL_MAX = 3;
/** SETCOLORBYNAME DarkSeaGreen */
const DARK_SEA_GREEN = '#8fbc8f';
/** SETCOLOR 80,80,80 */
const GRAY = '#505050';

/** 默认随机源（[0, n) 整数）；测试注入定值序 */
const default_rand = (n) => Math.floor(Math.random() * n);

/** CFLAG 读数缺省处理（#13） */
function cflag(cid, idx) {
  return era.get(`cflag:${cid}:${idx}`) || 0;
}

/** TALENT 读数缺省处理 */
function talent(cid, idx) {
  return era.get(`talent:${cid}:${idx}`) || 0;
}

/** EX_TALENT 读数缺省处理 */
function ex_talent(cid, idx) {
  return era.get(`ex_talent:${cid}:${idx}`) || 0;
}

/**
 * 派遣资格判断（同一段七条 filter，输入检查逐条镜像）。返回原因码；0 = 可派遣。
 * @param {number} cid 角色 ID
 * @returns {number|string} 0 或原因码
 */
function reject_reason(cid) {
  if ((era.get(`base:${cid}:0`) || 0) < 1) return 'BASE';
  if (cid === 0) return 'MASTER';
  if (cflag(cid, 9392) > 0) return 'BUSY';
  if (cflag(cid, 9343) === 1) return 'LIVING_DOLL';
  if (is_non_combatant_wife(cid)) return 'NON_COMBAT_WIFE';
  if (cflag(cid, 1) !== 0) return 'BUSY';
  if (ptj_dispatch_state(cid).active) return 'PTJ';
  if (cflag(cid, 0) === 0 && talent(cid, 254) === 0 && talent(cid, 220) === 0 && cid !== 37 && ex_talent(cid, 2) === 0 && !(cid >= 201 && cid <= 210) && cid !== 100) {
    return 'UNTAMED';
  }
  if (talent(cid, 153) === 1 && getbit(era.get('flag:5') || 0, 10) === 0) {
    return 'PREGNANT';
  }
  if (ex_talent(cid, 1) !== 0 && ex_talent(cid, 2) === 0) return 'GUARD';
  if (
    ex_talent(cid, 1) !== 0 &&
    ex_talent(cid, 2) !== 0 &&
    getbit(era.get('exflag:9000') || 0, 1) === 0 &&
    cflag(cid, 9352) !== 1 &&
    cflag(cid, 9352) !== 2 &&
    cflag(cid, 9355) !== 1
  ) {
    return 'CHILD';
  }
  return 0;
}

/**
 * 可派遣的角色 ID（专属角色与魔界眷属优先置顶）
 * @returns {number[]}
 */
function dispatchable_ids() {
  const numbers = roster_numbers();
  return sort_unique_first(
    sort_by_number(
      era.getAddedCharacters().filter((cid) => reject_reason(cid) === 0),
      numbers,
    ),
  );
}

/** 拒因对应的提示 */
const REJECT_MESSAGES = {
  MASTER: () => '魔王大人，亲自迎击的话，这几天就不能爱爱了哦！才不要！',
  UNTAMED: (cid) => `${chara_callname(cid)}还未被驯服，拒绝你的命令了。`,
  PREGNANT: (cid) =>
    `${chara_callname(cid)}怀孕了，派孕妇打仗是违反月内瓦条约的～`,
  GUARD: () => '待着身边的才叫近卫嘛。',
  CHILD: () => '毕竟是自己的孩子，怎么忍心随意放手嘛。',
  PTJ: (cid) => `${chara_callname(cid)}还在外面打工，赶不回来。`,
  NON_COMBAT_WIFE: (cid) => `${chara_callname(cid)}并非战斗人员，留在魔王城后方打理内务，为您提供营地支援才是最适合她的位置。`,
  LIVING_DOLL: (cid) => `${chara_callname(cid)}已被改造为四肢截除的人彘玩偶，无法派往地下城迎击。`,
};

/** 校验类提示 */
async function print_wait(text) {
  era.print(text);
  await era.waitAnyKey();
}

// 先按所有已选项目核验最大支出，补给三次都未取得物品时不收补给费。
function dispatch_cost(cid, work, item_get) {
  return (cflag(cid, 0) === 0 ? DISPATCH_COST : 0) +
    (work === 3 ? EQUIP_COST : 0) + (item_get ? EQUIP_COST : 0);
}

/**
 * 迎击设定的绘制（0.6.0 新增 [3] 战斗战术姿态切换与当前战斗装备预览）。
 * @param {number} select 派遣对象
 * @param {number} floor 出发阶层
 * @param {number} work 随行行动
 * @param {number} item_get 道具补给标志
 */
function draw_settings(select, floor, work, item_get) {
  const stance = get_tactical_stance(select);
  era.print(`${chara_callname(select)}的迎击设定`);
  era.print(`当前装备：${format_equip_line(select)}`);
  const boons = get_homefront_wife_boons();
  if (boons.tags.length > 0) {
    era.print(`后方支援：${boons.tags.join(' | ')}`);
  }
  era.drawLine();
  era.printButton(`出发阶层　　　- ${floor}层`, 0);
  era.printButton(`迎击时顺便　　- ${WORK_TEXTS[work] ?? '城内杂务'}`, 1);
  era.printButton(
    `道具的补给　　- ${item_get === 1 ? `全副整装（需${EQUIP_COST}G）` : '轻装出发（不带补给）'}`,
    2,
  );
  era.printButton(
    `战斗架势设置　- 【${stance.name}】（${stance.desc}）`,
    3,
  );
  era.print(`预计花费 ${dispatch_cost(select, work, item_get)} G，当前持有 ${era_flag.money} G。`);
  era.printButton('下令迎击', 998, { color: DARK_SEA_GREEN });
  era.printButton('返回', 999);
}

/**
 * 出发阶层设定（$INPUT_LOOP_4）：1-9 选择。
 * @param {number} select 派遣对象
 * @returns {Promise<number>} 选定的出发阶层
 */
async function pick_floor(select) {
  for (;;) {
    era.print('出发层设定');
    era.print(`可用魔王的力量把${chara_callname(select)}传送到任意阶层。`);
    era.print('从那一层出发？ (1-9)');
    for (let f = FLOOR_MIN; f <= FLOOR_MAX; f += 1) {
      era.printButton(String(f), f);
    }
    const result = await era.input();
    if (result >= FLOOR_MIN && result <= FLOOR_MAX) {
      return result;
    }
  }
}

/**
 * 设施扩张的两道前置检查。
 * @param {number} floor 层号
 * @returns {Promise<boolean>}
 */
async function facility_expandable(floor) {
  const room = era.get(`flag:${floor + ROOM_ID_BASE}`) || 0;
  if (room < 500 || room > 511) {
    era.print(`${floor}层没有任何设施`);
    await era.waitAnyKey();
    return false;
  }
  const level =
    era.get(`flag:${floor + ROOM_ID_BASE + ROOM_LEVEL_OFFSET}`) || 0;
  if (level >= ROOM_LEVEL_MAX) {
    era.print(
      `${floor}层的${era.get(`itemname:${room}`) ?? ''}已经扩张到极限了。`,
    );
    await era.waitAnyKey();
    return false;
  }
  return true;
}

/**
 * 行动设定（$INPUT_LOOP_3）：0 内职 / 1-5 各档（等级门）。
 * @param {number} select 派遣对象
 * @param {number} floor 出发阶层
 * @returns {Promise<number|null>} 选定的行动（0 = 城内杂务），选择无效返回 null
 */
async function pick_action(select, floor) {
  const master_lv = cflag(0, 9);
  for (;;) {
    era.print('在地下城内的行动为');
    era.drawLine();
    era.printButton('城内杂务', 0);
    for (const gate of WORK_GATES) {
      if (master_lv >= gate.level) {
        era.printButton(gate.label, gate.work);
      } else {
        era.print([{ content: `[---] （魔王等级不足）`, color: GRAY }]);
      }
    }
    era.drawLine();
    const result = await era.input();

    if (result < 0) continue;
    if (WORK_GATES.some((g) => g.work === result && master_lv < g.level)) {
      continue;
    }
    if (result > WORK_GATES.length) continue;

    if (result === 1) {
      await print_wait('得到了在地下城中对怪物们卖淫的许可');
    } else if (result === 2) {
      await print_wait('将进行陷阱的补充作业');
    } else if (result === 3) {
      if (!(await facility_expandable(floor))) {
        return null;
      }
      await print_wait(
        `${floor}层的${era.get(`itemname:${era.get(`flag:${floor + ROOM_ID_BASE}`) ?? 0}`) ?? ''}扩张需要${EQUIP_COST}G资金。`,
      );
      if (era_flag.money < EQUIP_COST) {
        await print_wait('* 魔王大人，你怎么这么穷 *');
        return null;
      }
    } else if (result === 4) {
      await print_wait('对勇者队伍的潜入工作进行中');
    } else if (result === 5) {
      await print_wait('在迎击的过程中进行了训练并得到了经验值');
    } else {
      await print_wait('得到了收入');
    }
    return result;
  }
}

/**
 * intercept：迎击派遣画面。
 * @returns {Promise<number>} 0
 */
async function intercept(rand = default_rand) {
  let no_page = 0;
  let max_page = 0;
  let select = 0;
  let floor = 0;
  let work = 0;
  let item_get = 0;

  max_page = Math.ceil(dispatchable_ids().length / NUM_PAGE) - 1;

  main0: for (;;) {
    await change_screen();
    try {
      call_handler('ui:emit_generic_subpage', {
        subpage: 'intercept',
        title: '地下城迎击派遣',
        quickActions: [{ acc: 999, label: '返回据点', isExit: true }],
      });
    } catch (_) {}
    era.drawLine({ isSolid: true });
    const boons = get_homefront_wife_boons();
    era.print(
      `派遣谁前去迎击勇者？（非战斗伴侣${boons.active_wives.length > 0 ? boons.active_wives.join('、') : ''}留守后方提供营地支援）`,
    );
    if (boons.tags.length > 0) {
      era.print(`★ 后方伴侣支援：${boons.tags.join(' | ')}`);
    }
    try {
      const { get_dungeon_threat_summary } = require('#/dungeon/dungeon-lvup');
      const threat = get_dungeon_threat_summary();
      era.print(threat.banner_text, { color: threat.verdict_color, fontWeight: 'bold' });
    } catch (_) {}
    era.print(`<状态若不为[可被卖]、将需要 ${DISPATCH_COST} G 来派遣｜生擒勇者享高额结案经验>`);
    const intercepting_ids = dispatchable_ids().filter((cid) => cflag(cid, 1) === 3);
    if (intercepting_ids.length > 0) {
      era.drawLine();
      for (const icid of intercepting_ids) {
        era.printButton(
          `召回迎击中的 ${chara_callname(icid)}（当前驻防 ${cflag(icid, 501) || 9}F / 点击结束迎击返回待命）`,
          2000 + icid,
        );
      }
    }
    era.drawLine();

    const window_ids = dispatchable_ids().slice(
      no_page * NUM_PAGE,
      (no_page + 1) * NUM_PAGE,
    );
    for (const cid of window_ids) {
      life_list_item(cid);
    }
    for (let row = window_ids.length; row < NUM_PAGE; row += 1) {
      era.print('');
    }
    era.drawLine();
    era.printButton('- 上一页', 1000);
    era.printButton('- 返 回', 999);
    era.printButton('- 下一页', 1001);

    for (;;) {
      const result = await era.input();
      if (result === 999) {
        return 0;
      }
      if (result >= 2000 && result < 3000) {
        const rcid = result - 2000;
        if (cflag(rcid, 1) === 3) {
          require('#/chara/chara-info-actions').chara_info_restore_state(rcid);
          await print_wait(`★ 已将 ${chara_callname(rcid)} 从地下城防线召回魔王城待命。`);
        }
        continue main0;
      }
      if (result === 1000) {
        if (no_page > 0) {
          no_page -= 1;
        }
        continue main0;
      }
      if (result === 1001) {
        if (no_page < max_page) {
          no_page += 1;
        }
        continue main0;
      }

      const picked_cid = resolve_life_list_cid(result);
      let reason = reject_reason(picked_cid);
      if (
        reason === 5 &&
        [17, 24, 35, 37].includes(picked_cid) &&
        (picked_cid === 37 ||
          talent(picked_cid, 85) !== 0 ||
          talent(picked_cid, 76) !== 0 ||
          talent(picked_cid, 327) !== 0)
      ) {
        era.print(
          `${chara_callname(picked_cid)}当前处于【后方营地支援】模式，是否解除留守限制、派她亲自披挂上阵迎击勇者？`,
        );
        era.printButton('披挂出征（切换为前线参战模式并进入迎击配置）', 1);
        era.printButton('继续留守后方（保持营地支援光环）', 0);
        const toggle_ans = await era.input();
        if (toggle_ans === 1) {
          era.set(`cflag:${picked_cid}:9344`, 1);
          reason = reject_reason(picked_cid);
        } else {
          continue main0;
        }
      }
      if (reason !== 0) {
        const message = REJECT_MESSAGES[reason];
        if (message) {
          await with_style('kojo', () => print_wait(message(picked_cid)));
        }
        continue main0;
      }
      if (era_flag.money < dispatch_cost(picked_cid, 0, 0)) {
        await print_wait(`金钱不足，${chara_callname(picked_cid)}无视了你的命令`);
        continue main0;
      }
      select = picked_cid;

      // 默认自动锚定场内入侵勇者所在的最深阶层（无勇者时回退角色原驻层或9F），防漏改楼层跑去9F空转
      const invading_floors = era
        .getAddedCharacters()
        .filter((c) => c > 0 && (era.get(`cflag:${c}:1`) || 0) === 2)
        .map((c) => era.get(`cflag:${c}:501`) || 0)
        .filter((f) => f >= 1 && f <= 9);
      floor =
        invading_floors.length > 0
          ? Math.max(...invading_floors)
          : Math.min(9, Math.max(1, cflag(select, 501) || 9));
      // 旧档可能在召回后仍保留前一次的收费指令，新派遣只接受本次选择。
      work = 0;
      item_get = 0;
      let budget;

      for (;;) {
        await change_screen();
        draw_settings(select, floor, work, item_get);
        const choice = await era.input();
        if (choice === 999) {
          continue main0;
        }
        if (choice === 0) {
          floor = await pick_floor(select);
          if (work === 3 && !(await facility_expandable(floor))) {
            work = 0;
            await print_wait('已取消扩建，随行行动改为城内杂务。');
          }
          continue;
        }
        if (choice === 1) {
          const picked = await pick_action(select, floor);
          if (picked !== null) {
            work = picked;
          }
          continue;
        }
        if (choice === 2 && item_get === 0) {
          if (era_flag.money < dispatch_cost(select, 0, 1)) {
            await print_wait('* 魔王大人，你怎么这么穷 *');
            continue;
          }
          item_get = 1;
          continue;
        }
        if (choice === 2) {
          item_get = 0;
          continue;
        }
        if (choice === 3) {
          cycle_tactical_stance(select);
          continue;
        }
        if (choice !== 998) {
          continue;
        }
        if (!era.getAddedCharacters().includes(select) || reject_reason(select) !== 0) {
          await print_wait('该角色已不可派遣，请重新选择。');
          continue main0;
        }
        const gate = WORK_GATES.find((g) => g.work === work);
        if (!Number.isInteger(floor) || floor < FLOOR_MIN || floor > FLOOR_MAX ||
            (work !== 0 && (!gate || cflag(0, 9) < gate.level))) {
          await print_wait('出发阶层或随行行动已不可用，请重新选择。');
          continue main0;
        }
        if (work === 3 && !(await facility_expandable(floor))) {
          work = 0;
          continue;
        }
        budget = dispatch_cost(select, work, item_get);
        if (era_flag.money < budget) {
          await print_wait(`本次迎击共需 ${budget} G，当前仅有 ${era_flag.money} G。未派遣，请调整设定。`);
          continue;
        }
        break;
      }

      chara(select).invasion.状态 = 3;
      require('#/system/equip/weapon-restore').weapon_restore(select);
      chara(select).stronghold.迷宫内行动 = work;
      chara(select).dungeon.侵攻阶层 = floor;
      chara(select).event.侵攻度 = DISPATCH_DURATION;
      chara(select).dungeon.勇者击破数 = 0;
      let got = 0;
      if (item_get === 1) {
        for (let i = 0; i < 3; i += 1) {
          const gained = await add_ex_item(-1, select, 2, rand);
          if (gained > 0) {
            got += 1;
          }
        }
        if (got === 0) {
          era.print('未取得补给，不收取补给费。');
        }
      }
      const spent = budget - (item_get === 1 && got === 0 ? EQUIP_COST : 0);
      if (spent > 0) {
        era_flag.money -= spent;
        era_exflag.legit_money -= spent;
        era.print(`本次迎击共支付 ${spent} G。`);
      }
      era.print(`*${chara_callname(select)}作为你的爪牙外出迎击了*`);
      await era.waitAnyKey();
      const cur_day_int = (era_flag.day_count || 0) + 1;
      if ((era.get(`cflag:${select}:9318`) || 0) !== cur_day_int) {
        era.set(`cflag:${select}:9318`, cur_day_int);
        await quest_report('intercept');
      }

      await gohoubi_request(select, rand);
      return 0;
    }
  }
}

module.exports = {
  DISPATCH_COST,
  EQUIP_COST,
  NUM_PAGE,
  WORK_GATES,
  intercept,
  reject_reason,
};
