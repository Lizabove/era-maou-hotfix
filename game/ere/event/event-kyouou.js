/**
 * @file 狂王线（2026-10-23，操作者拍板 1C/2C/3A/4A/5A/6B）。
 *
 * 原版 MW 在「四圣灵骑士全倒」之后是断头的（`侵略/ARCANA_FORT.ERB:18`
 * 原文 `;四人倒した以降は未実装`；金红桃线在 `ENDING.ERB:542/549` 标着
 * 「此线剧情尚未做好」；反叛/葵希罗线只有 2816/2815 两个死写入）。
 *
 * 本文件补第一期的最小闭环：
 *   1. 四门全破（FLAG:92 == 15）+ 金红桃在场且已【爱】/【淫乱】→ 次日审问
 *      金红桃，拿到狂王城坐标（FLAG:225 = 1）；
 *   2. 侵略菜单出现「攻略狂王城」：选一名奴隶 → 选强攻/潜入 → 与狂王本体
 *      （角色 36，性别按 FLAG:500）打一场；
 *   3. 胜 → 线值 10、败 → 线值 20、威望耗尽 → 线值 30，由
 *      `event/event-endcheck.js` 分派 END15_1/2/3（`data/ending-scripts.js`）。
 *
 * 与操作者拍板的对应：1C 先打、败走狂王俘虏/NTR 结局；2C 狂王只打倒不收服；
 * 3A 沿用原版「四门 + 金红桃爱/淫乱」；6B 狂王城做成独立剧情副本（不复用
 * 地下城框架），潜入只是战斗前的一次判定。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { chara } = require('#/facade/chara');
const { apply_preset_stats } = require('#/chara/preset-stats');
const { with_style } = require('#/utils/text-style');
const { select_target } = require('#/page/page-select-target');
const { arcana_battle } = require('#/invasion/invasion-arcana-battle');
const { chara_callname } = require('#/utils/callname-utils');
const { snapshot_chara, restore_chara } = require('#/utils/chara-snapshot');
const { log_caught_error } = require('#/utils/safe-catch');

const default_rand = (n) => Math.floor(Math.random() * n);

/** 金红桃（狂王亲卫队长 / 爱人）的预设号 */
const HEART = 20;
/** 狂王本体（Chara36.yml，只在本战加入） */
const CRAZYLORD = 36;
/** 葵希罗（狂王的替身）的预设号 */
const DOUBLE = 34;

/**
 * 狂王线每日检定：四门全破 + 金红桃已爱/淫乱 → 审问戏，开狂王城。
 * @returns {Promise<void>}
 */
async function kyouou_daily() {
  // 【2026-10-30 存档自愈】若旧版因 LINE_STARTERS 误挂 34 号导致狂王城已开放（flag:225==1）却在攻略葵希罗时把 flag:2815 误写成 10/11，自动恢复为 0 使狂王城入口重现
  if (
    era_flag.crazylord_castle === 1 &&
    (era_flag.route_34 === 10 || era_flag.route_34 === 11) &&
    era.getAddedCharacters().includes(DOUBLE) &&
    ((era.get(`talent:${DOUBLE}:85`) || 0) !== 0 || (era.get(`talent:${DOUBLE}:76`) || 0) !== 0) &&
    (era_flag.route_double || 0) >= 10 &&
    (era.get("global:crazylord_truly_beaten") || 0) === 0
  ) {
    era_flag.route_34 = 0;
  }
  if (era_flag.crazylord_castle === 1) return;
  if ((era.get('flag:92') || 0) !== 15) return;
  if (era_flag.route_34 >= 10) return;
  if (!era.getAddedCharacters().includes(HEART)) return;
  const love = era.get(`talent:${HEART}:85`) || 0; // 爱慕
  const lust = era.get(`talent:${HEART}:76`) || 0; // 淫乱
  if (!love && !lust) return;
  if ((era.get(`cflag:${HEART}:1`) || 0) !== 0) return; // 待机中才审得动

  const name = chara_callname(HEART);
  await with_style('narrative', async () => {
    era.println();
    era.drawLine();
    era.print('四座圣灵骑士堡垒接连陷落，四枚骑士团徽记被你一字摊在案上。');
    era.print(`你抬眼看向${name}，只问了一句：「狂王藏在哪儿。」`);
    await era.waitAnyKey();
    if (love) {
      era.print(
        `${name}垂眸扫过案上旧徽记，指尖在北门那枚上停了一瞬，随即按住你的手背。`,
      );
      era.print('「既然已经站在魔王大人这边，旧主的底牌也没什么好瞒的了。」');
      era.print('「我带你去找他。狂王从不把王城真址告诉亲卫，可有一处暗门只有我走过，就在北堡垒底下。」');
    } else {
      era.print(
        `${name}轻笑一声，仰眼迎上你的目光：「狂王？他连真名都没肯告诉过亲卫队，防心重得很呢。」`,
      );
      era.print('「不过，他每个月总要借北堡垒底下的暗门回城一趟，那条暗道我陪着走过几回。」');
      era.print(`「带路没问题。只是事成之后，魔王大人得把这份犒赏好好补给我哦。」`);
    }
    era.print('你收起案上徽记，拿到了通往狂王城的暗门坐标。');
  });
  era_flag.crazylord_castle = 1;
}

/**
 * 狂王城（独立剧情副本）：选人 → 强攻/潜入 → 与狂王本体一战。
 * @param {(n: number) => number} [rand] 随机源
 * @returns {Promise<number>} 1 = 打完了（占一个时段）/ 0 = 撤退或没解锁
 */
async function kyouou_castle(rand = default_rand) {
  if (era_flag.crazylord_castle !== 1) return 0;
  if (era_flag.route_34 >= 10) {
    era.print('狂王城已经攻陷了。');
    return 0;
  }

  await with_style('narrative', async () => {
    era.println();
    era.drawLine();
    era.print('北堡垒底下的暗门一路延伸，尽头便是狂王城敞开的正门。');
    era.print('城垛上空无一人，只有干冷的山风掠过石阶。');
    era.print('狂王独自坐在高台王座上，像早就候着这一刻。');
    era.print(
      '「五百年前封印过你一次的人，是我祖上。」狂王缓缓起身，「这一次，轮到我了。」',
    );
    await era.waitAnyKey();
  });

  const before = era_flag.target;
  await select_target();
  const cid = era_flag.target;
  if (!cid || cid <= 0) {
    era_flag.target = before;
    return 0;
  }
  if (cid === CRAZYLORD) {
    era_flag.target = before;
    await era.printAndWait('狂王无法出战讨伐王座上的另一位自己，请改派其他战力。');
    return 0;
  }

  era.drawLine();
  era.print(`${chara_callname(cid)}站在城门前。`);
  era.printButton('正面强攻', 1);
  era.printButton('暗中潜入', 2);
  era.printButton('撤退', 3);
  const choice = await era.input();
  if (choice === 3) return 0;

  // 狂王本体入场（性别随开局 FLAG:500：1 女 / 0·2 扶她；二周目若已继承 36 号狂王则全表无损快照并在战后还原）
  const crazylord_owned = era.getAddedCharacters().includes(CRAZYLORD);
  const saved_cl = crazylord_owned ? snapshot_chara(CRAZYLORD) : null;
  if (!crazylord_owned) {
    era.addCharacter(CRAZYLORD);
  }

  // 【v0.6.9 狂王终局战战术博弈】保存出战者战前面板，战后还原临时加成
  const orig_atker_atk = chara(cid).dungeon.攻击力;
  const orig_atker_def = chara(cid).dungeon.防御力;
  let result = 0;
  try {
    // 【2026-10-24 等级 C】预设 フラグ 9 不落表（CFlag.yml 空表见引擎 initCharaTable），单补等级。
    // 【2026-10-24 等级 C + 攻防全补】Chara36.yml = 1000 / 12000·11000·10000·10000。
    apply_preset_stats(CRAZYLORD);
    const gender = era.get('flag:558') || 0;
    if (gender === 1) {
      chara(CRAZYLORD).chara.扶她 = 0;
      chara(CRAZYLORD).chara.男人 = 0;
      chara(CRAZYLORD).chara.阴茎的状态 = 0;
    } else {
      chara(CRAZYLORD).chara.扶她 = 1;
      chara(CRAZYLORD).chara.男人 = 0;
    }

    if (choice === 1) {
      // 正面强攻：堂堂正正踏碎王城正门，战意高昂（本场战斗攻击力+12%、防御力+12%）
      era.print(`${chara_callname(cid)}正面轰开王座厅大门，凛冽战意令狂王也不禁敛容迎战！（本战攻防+12%）`);
      chara(cid).dungeon.攻击力 = Math.floor(orig_atker_atk * 1.12);
      chara(cid).dungeon.防御力 = Math.floor(orig_atker_def * 1.12);
      await era.waitAnyKey();
    } else if (choice === 2) {
      // 暗中潜入：技巧 + 露出癖 + 盗贼/忍术/奇袭/俊足加值；成功削狂王 25% 体力、22% 初始护甲并封锁其开局先制
      const stealth_bonus =
        ((era.get(`talent:${cid}:203`) || 0) ? 2 : 0) +
        ((era.get(`talent:${cid}:251`) || 0) ? 2 : 0) +
        ((era.get(`talent:${cid}:243`) || 0) ? 1 : 0) +
        ((era.get(`talent:${cid}:258`) || 0) ? 1 : 0);
      const skill =
        (era.get(`abl:${cid}:12`) || 0) +
        (era.get(`abl:${cid}:17`) || 0) +
        stealth_bonus;
      if (rand(10) < 4 + skill) {
        const hp_cut = Math.floor(chara(CRAZYLORD).dungeon.体力 * 0.25);
        const def_cut = Math.floor(chara(CRAZYLORD).dungeon.防御力 * 0.22);
        era.print(
          `${chara_callname(cid)}从侧廊死角绕至王座背后，致命背刺重创狂王！（狂王体力-${hp_cut}、护甲-${def_cut}、失去先制！）`,
        );
        chara(CRAZYLORD).dungeon.体力 = Math.max(
          1,
          chara(CRAZYLORD).dungeon.体力 - hp_cut,
        );
        chara(CRAZYLORD).dungeon.防御力 = Math.max(
          Math.floor((chara(CRAZYLORD).chara.基础防御 || 2300) * 0.35),
          chara(CRAZYLORD).dungeon.防御力 - def_cut,
        );
        era.set(`talent:${CRAZYLORD}:252`, 0);
      } else {
        const trap_dmg = Math.min(
          4500,
          Math.floor((era.get(`maxbase:${cid}:0`) || 20000) * 0.15),
        );
        era.print(`侧廊里响起了警报。狂王转过身来，先手落了一道剑气！（体力-${trap_dmg}）`);
        chara(cid).dungeon.体力 = Math.max(1, chara(cid).dungeon.体力 - trap_dmg);
      }
      await era.waitAnyKey();
    }

    result = await arcana_battle(cid, CRAZYLORD, rand, {}, '狂王');
  } finally {
    chara(cid).dungeon.攻击力 = orig_atker_atk;
    chara(cid).dungeon.防御力 = orig_atker_def;
    if (crazylord_owned && saved_cl) {
      restore_chara(CRAZYLORD, saved_cl);
    } else {
      try {
        const { call_handler } = require('#/system/event-bus-lite');
        call_handler('ach:codex_chara', CRAZYLORD);
        call_handler('ach:codex_talents', CRAZYLORD);
      } catch (_) {
        /* 增益层 */
        log_caught_error('event/event-kyouou:kyouou_castle', _);
      }
      era.removeCharacter(CRAZYLORD);
    }
  }

  if (result === 0) {
    // 超时/撤退：不算输，狂王城可以再来
    await with_style('narrative', async () => {
      era.drawLine();
      era.print(`${chara_callname(cid)}退出了狂王城。`);
      era.print('城门在身后合上。下一次，得换个打法。');
      await era.waitAnyKey();
    });
    return 0;
  }

  if (result === 2) {
    era_flag.route_34 = 10; // 胜
    era.set('global:crazylord_truly_beaten', 1);
    // 【2026-10-25 1A 修】若打赢狂王城时 34 号替身葵希罗尚未登场入队，
    //   当场将王城地牢里的葵希罗收编入队（贴合 END15_1「葵希罗还在地牢里等着你」的剧本）
    if (!era.getAddedCharacters().includes(DOUBLE)) {
      try {
        const { add_chara_ex } = require('#/chara/chara-ex');
        era.addCharacter(DOUBLE);
        await add_chara_ex(DOUBLE);
        apply_preset_stats(DOUBLE);
        try {
          const { wearing_cloth_able } = require('#/system/train/cloth');
          wearing_cloth_able(DOUBLE);
        } catch (_) {
          log_caught_error('event/event-kyouou:kyouou_castle', _);
        }
        try {
          const { char_body_generate_wapped } = require('#/chara/chara-body');
          char_body_generate_wapped(DOUBLE);
        } catch (_) {
          log_caught_error('event/event-kyouou:kyouou_castle', _);
        }
        era_flag.crazylord_entered = 1;
        chara(DOUBLE).invasion.状态 = 0;
        const { call_handler } = require('#/system/event-bus-lite');
        call_handler('ach:codex_chara', DOUBLE);
        call_handler('ach:codex_talents', DOUBLE);
      } catch (_) {
        /* 增益层 */
        log_caught_error('event/event-kyouou:kyouou_castle', _);
      }
    }
    await with_style('narrative', async () => {
      era.drawLine();
      era.print('狂王倒下了。');
      era.print('王座后面那面镜子裂开，露出当年封印你的那道术式。');
      await era.waitAnyKey();
    });
    return 1;
  }

  // 败：出战者被狂王留下（状态 9），结局走狂王俘虏/NTR 线
  chara(cid).invasion.状态 = 9;
  era_flag.route_34 = 20;
  await with_style('narrative', async () => {
    era.drawLine();
    era.print(`${chara_callname(cid)}被留在了狂王的城里。`);
    era.print('你退出了城门。身后的门，慢慢合上。');
    await era.waitAnyKey();
  });
  return 1;
}

/**
 * 葵希罗线每日检定（狂王线二期）。
 *
 * 只有狂王被真正打倒（route_34 === 10）之后才开线：替身失去主人，
 * 才谈得上「她自己怎么活」。按已获得的【爱慕】/【淫乱】分两条；
 * 相处天数（cflag:34:515）到 30 天、且好感/顺从/调教回数（恋慕）
 * 或欲望/调教回数（淫乱）达标 → 交结局（族 16）。
 * @returns {Promise<void>}
 */
async function kyouou_double_daily() {
  const stage = era_flag.route_double || 0;
  if (!era.getAddedCharacters().includes(DOUBLE)) {
    if (stage < 30) era_flag.route_double = 0;
    return;
  }
  if (stage === 0) {
    const r34 = era_flag.route_34 || 0;
    if (r34 !== 10 && r34 !== 11) return; // 狂王还活着（10=刚胜 / 11=END15_1已播）
    const love = era.get(`talent:${DOUBLE}:85`) || 0;
    const lust = era.get(`talent:${DOUBLE}:76`) || 0;
    if (!love && !lust) return;
    era_flag.route_double = love ? 10 : 20;
    await with_style('narrative', async () => {
      era.println();
      era.drawLine();
      era.print('狂王倒下后，葵希罗仍留在城里，斜靠在石廊窗台边把玩着细剑的剑柄。');
      era.print('她明明比那位旧主更棘手，却半点没有逃走的打算，听见脚步声才懒洋洋偏过头来。');
      era.print(
        love
          ? '「那老家伙死了，替身这层壳也算砸烂了。留我在这儿，你真接得住吗，魔王？」'
          : '「狂王那点本事早看腻了。倒是你挺有意思，留下来陪你玩个够也行。」',
      );
      await era.waitAnyKey();
    });
    return;
  }
  if (stage !== 10 && stage !== 20) return;
  const cur_love = era.get(`talent:${DOUBLE}:85`) || 0;
  const cur_lust = era.get(`talent:${DOUBLE}:76`) || 0;
  if (stage === 10 && !cur_love && cur_lust) {
    era_flag.route_double = 20;
  } else if (stage === 20 && cur_love) {
    era_flag.route_double = 10;
  }
  const active_stage = era_flag.route_double;
  const days = (era.get(`cflag:${DOUBLE}:515`) || 0) + 1;
  era.set(`cflag:${DOUBLE}:515`, days);
  const favor = era.get(`cflag:${DOUBLE}:2`) || 0; // 好感度
  const obey = era.get(`abl:${DOUBLE}:10`) || 0; // 顺从
  const train = era.get(`cflag:${DOUBLE}:10`) || 0; // 调教回数
  const lust = era.get(`abl:${DOUBLE}:11`) || 0; // 欲望
  if (active_stage === 10 && days >= 10 && favor >= 8000 && obey >= 7 && train >= 10) {
    era_flag.route_double = 30;
  } else if (active_stage === 20 && days >= 10 && lust >= 8 && train >= 10) {
    era_flag.route_double = 40;
  }
}

module.exports = {
  kyouou_castle,
  kyouou_daily,
  kyouou_double_daily,
};
