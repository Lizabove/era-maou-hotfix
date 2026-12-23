/**
 * @file 迷宫主循环（issue #172，阶段 3 H3）：run_dungeon 与附属函数。
 *
 * 局部变量语义（各 H 票共用词汇表）：
 *   ARG:0 / A = 攻略中的角色（队长）     D:20 = 侵攻度    D:1 = 1 时帰還
 *   D:4 = 陷阱试行次数                   D:0  = 欠番（有意跳过，别复用）
 *   TURN = 侵攻计数器   SIDEA / SIDEB = 同伴 A / B   TURNEND = 有人战败而中断
 *   FLOOR = 现在阶层    NO_BATTLE = 不发生战斗       ROOM / MAPC
 *
 * `MAPC` 决定演出用词：默认「地下城」，CFLAG:(ARG:0):1 == 12（战役）时是
 * 「迷宮」。
 *
 * 说明（有意偏离，均注明依据）：
 *   - **SAVESTR 无引擎通道**（#171 引擎实测钉下，钉子在
 *     test/static-table-coverage.test.js「savestr 族不存在」用例）：三段
 *     `savestr:0:1` 完全静默丢弃，直接移植的后果是 88 处演出文本全部空白。
 *     名字承载一律走 `callname:${id}:-1`（#5 决议）；
 *   - equip_check / equip_select 用 #174（H5）真身 ere/system/equip/；
 *   - ere 无全局 RAND 序列（#117），随机经注入的 rand 掷出（缺省
 *     Math.random，测试注入定值序——enter-enemy.js 先例）；
 *   - 全局 A / TARGET / W:8 / RESULT 的换手在 ere 侧显式传参（#5 决议
 *     第六条）：A → 局部 a，W:8 → equip_check 第二参，RESULT → 返回值；
 *   - `X *= 2`（迎击分支的侵攻度累加处）：X 是全局、全库无初始化
 *     （恒 0），*= 2 无副作用——死代码，注释保留不落变量；
 *   - `CALL get_down_enemy, B`：B 由 dungeon_battle2_party 设置
 *     （败者号）；H6（#175）起经返回值 { result, loser } 显式传出
 *     （#5 决议第六条）；
 *   - 跨域写走门面（#71/#72）：CFLAG:1（invasion.状态）、502
 *     （event.侵攻度）、506/507（invasion.新人/回城标志）、521
 *     （invasion.存档点，#172 补名）、50（event.贞操带钥匙，#172 补名）、
 *     151（chara.善恶值）；MONEY → era_flag.money、EX_FLAG:4444 →
 *     era_exflag.legit_money。dungeon 属主的 501/503/505/508/509/514/534/
 *     580/581 与 exp:80、base:1 为域内写，裸寻址即合法（#70）；
 *   - BARL（侵攻度条形图）无 era API 通道，在 FLAG:5 & 32 显示开关内
 *     以注释标记跳过（数值行为不受影响）；
 *   - PRINT/PRINTFORM 不换行、PRINTL/PRINTFORML 换行，同一显示行的
 *     拼接归并为一次 era.print（引擎 print 每调用一行）；PRINTW/PRINTFORMW
 *     是 print + 读键。
 */

const era = require('#/era-electron');
const { karma } = require('#/chara/chara-stats');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { chara } = require('#/facade/chara');
const { DispatchFamily } = require('#/system/dispatch/dispatch-family');
const { equip_check } = require('#/system/equip/equip-check');
const { equip_select } = require('#/system/equip/equip-select');
const { party_del } = require('#/dungeon/dungeon-party');
const dungeon_bitch_mod = require('#/kojo/kojo-dungeon-bitch');
// H6（#175）战斗真身：dungeon-battle / dungeon-battle2 对 dungeon.js 的
// karma 与 EX 道具兼容出口是函数内延迟 require（避开循环初始化）。
// H7（#176）陷阱真身在 ere/dungeon/dungeon-trap.js（其对 dungeon.js 的
// karma 真身是延迟 require，同款防环；dark_juel_trap 唯一调用点）。
// H8（#177）房间与设施真身在 ere/dungeon/dungeon-room.js（其 karma /
// campaign_room 域内存根经延迟 require 复用；EX 道具随 #344 直连真身）。
const battle_mod = require('#/dungeon/dungeon-battle');
const battle2_mod = require('#/dungeon/dungeon-battle2');
const trap_mod = require('#/dungeon/dungeon-trap');
const room_mod = require('#/dungeon/dungeon-room');
// 【悬赏 2026-10-24 P1】事件上报
const { call_handler, register_handler } = require('#/system/event-bus-lite');
const town_mod = require('#/dungeon/dungeon-town');
const ex_item_mod = require('#/dungeon/ex-item');
const {
  SCENE,
  set_scene,
  with_scene,
} = require('#/page/components/scene-background');
const { log_caught_error } = require('#/utils/safe-catch');
const {
  get_dungeon_report_mode,
  is_digest_active,
  is_smart_quiet_mode,
  record_digest,
  with_quiet_dungeon_io,
} = require('#/dungeon/dungeon-digest');

// —— 战役 1「赤蛮咒森」的 DispatchFamily（#469，决议 #7）——
// 键都是 FLAG:400（当前进行中的战役号）；只有 campaign_set_1 存在，
// FLAG:400 在可达状态下只能是 0/1（各调用点先挡 < 1），declaredIds
// 声明 {1} 即可（page-campaign.js 文件头同款依据）。实现在
// ere/page/page-campaign-1.js 注册。

/** CAMPAIGN_ROOM_{FLAG:400} 族：战役迷宫的房间类型 */
const campaign_room_family = new DispatchFamily('CAMPAIGN_ROOM', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
/** CAMPAIGN_QUEST_{FLAG:400} 族：战役中的踏破判定 */
const campaign_quest_family = new DispatchFamily('CAMPAIGN_QUEST', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
/** CAMPAIGN_STORY_{FLAG:400} 族：踏破推进时插播的剧情文本 */
const campaign_story_family = new DispatchFamily('CAMPAIGN_STORY', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
/** CAMPAIGN_ENDING_{FLAG:400} 族：战役终局演出 */
const campaign_ending_family = new DispatchFamily('CAMPAIGN_ENDING', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

/** 名字承载（#5 决议；savestr 通道不存在，文件头） */
function name_of(cid) {
  return era.get(`callname:${cid}:-1`) ?? '';
}

/** RAND:N（0..N-1）的缺省实现 */
function default_rand(n) {
  return Math.floor(Math.random() * n);
}

// —— 已换真身的跨域入口（工单 #172 十组 + 附属）——

// H6（#175）起三处战斗入口接真身：dungeon_spy / dungeon_party_battle /
// dungeon_battle2_party 见 ere/dungeon/dungeon-battle2.js 与
// ere/dungeon/dungeon-battle.js（调用点经模块对象引用，对比测试可替换）。
// H7（#176）起 dungeon_trap 接真身：ere/dungeon/dungeon-trap.js
// （调用点经模块对象引用 trap_mod，同款可替换）。
// H8（#177）起 dungeon_room 接真身：ere/dungeon/dungeon-room.js
// （调用点经模块对象引用 room_mod，同款可替换；RESULT 语义与 D:20 ctx
// 透传见调用点）。
// H9（#178）起 dungeon_town 接真身：ere/dungeon/dungeon-town.js
// （调用点经模块对象引用 town_mod，同款可替换；其余反向引用用函数内
// 延迟 require 防环）。
// S7（#548）起 bedroom_battle_male 接真身（本文件
// bedroom_battle_male）。

// dungeon_town：#178（H9）起为真身
// ere/dungeon/dungeon-town.js（撤到迷宫外时的城镇事件——
// 补给 / 任务 / 娼馆，CFLAG:580 所持金的消费端）。

/**
 * campaign_quest：战役中的踏破判定，含
 * 楼层推进剧情（内嵌 campaign_story 族派发）。
 * RESULT：1 = 攻略成功 / 0 = 失败被赶回。
 * @param {number} cid 队长（ARG:0）
 * @returns {Promise<number>} RESULT（FLAG:400 < 1 时恒 0）
 */
async function campaign_quest(cid) {
  const active = era_flag.hero_campaign_active;
  if (active < 1) {
    return 0;
  }
  // 楼层（CFLAG:cid:501）超过剧情进度（FLAG:401）时：先进行该层 3选1 深渊肉鸽赐福，再推进剧情
  if (chara(cid).dungeon.侵攻阶层 > era_flag.campaign_story_progress) {
    await require('#/system/campaign-roguelike').prompt_floor_blessing_choice(
      chara(cid).dungeon.侵攻阶层,
      default_rand,
    );
    era.print('―STORY―');
    await (era.version && era.version.engine !== undefined && typeof era.delay === 'function' ? era.delay(800) : era.waitAnyKey(true)); // FORCEWAIT
    await campaign_story_family.call(active, { whenMissing: 0, args: [] });
    era_flag.campaign_story_progress += 1;
  }
  return campaign_quest_family.call(active, { whenMissing: 0, args: [cid] });
}

/**
 * campaign_ending：战役终局演出。
 *
 * 角色复位循环无条件跑（不受 FLAG:400 < 1 早退约束，
 * FOR 循环放在 SIF 之前）：即使调用点已经用 `FLAG:400 > 0` 挡过一层，
 * 函数体自身仍保留这个无条件动作。
 *
 * 调用点传 ARG:0（队长），但函数体自身不使用，CAMPAIGN_ENDING_{n} 也不接收
 * 参数——故本移植不设形参。
 * @returns {Promise<number>} 家族调用的 RESULT（FLAG:400 < 1 时恒 0）
 */
async function campaign_ending() {
  // 全员取消战役派遣（与 CAMPAIGN_GAMEOVER 同构，各自独立保留）
  for (const cid of era.getAddedCharacters()) {
    if (chara(cid).invasion.状态 === 12) {
      party_del(cid);
      chara(cid).invasion.状态 = 0;
      chara(cid).invasion.回城标志 = 0;
    }
  }
  const active = era_flag.hero_campaign_active;
  if (active < 1) {
    return 0;
  }
  const result = await campaign_ending_family.call(active, {
    whenMissing: 0,
    args: [],
  });
  require('#/system/campaign-roguelike').reset_roguelike_run();
  era_flag.hero_campaign_active = 0; // FLAG:400 = 0 战役结束清零
  return result;
}

/**
 * campaign_room：战役迷宫的房间类型。
 * @param {number} floor 阶层（ARG:0）
 * @returns {Promise<number>} 房间类型（FLAG:400 < 1 时恒 0）
 */
async function campaign_room(floor) {
  const active = era_flag.hero_campaign_active;
  if (active < 1) {
    return 0;
  }
  return campaign_room_family.call(active, { whenMissing: 0, args: [floor] });
}

/**
 * bedroom_battle_male：男魔王寝室战
 * （冒险者 TALENT:122 四分之一概率挑战、且魔王欲望条件满足时）。
 *
 * MODE 组成：TALENT:0:122（魔王男人位）非 0 → +2；
 * ABL:0:11（欲望）> 8 → 再 +1。CASE 1/2/3 三支文案相同（同文三写，
 * 归并为一支）；CASE 0 独有「从睡梦中醒了过来」。CASEELSE 无输出（MODE
 * 只能落在 0-3，不可达）。#DIM SWITCH 死变量（写 0 后全库无读者），
 * 不落。
 *
 * **本函数不打印，返回该行的后半句**（#548 订正）：调用方的
 * `PRINTFORM %SAVESTR:0%察觉到了…的气息。` 与本体的
 * `PRINTFORM …` 都不换行，两句拼在同一显示行，由调用方合成一次输出
 * （同行合并的写法见 event-nextday.js:966 / source-check.js:3185）。
 *
 * 它之后的行缓冲：`D:20 = 0` 起继续走设施与陷阱
 * 两段，行一直开着——那两段的输出若发生，会接在同一行上。本项目
 * 按文件头「一次 print 一行」的约定让各段各自成行（既有取舍，非本函数
 * 引入；设施段通常无输出，实际显示与「两句一行」一致）。
 *
 * @param {number} cid 挑战者（ARG:0）
 * @returns {Promise<string>} 该行后半句（MODE 0 与 MODE 1-3 两种文案）
 */
async function bedroom_battle_male(cid) {
  let mode = 0; // MODE = 0（SIF 恒等写，省）
  if (era.get('talent:0:122')) {
    mode = 2;
  }
  if ((era.get('abl:0:11') || 0) > 8) {
    mode += 1;
  }
  // SELECTCASE MODE（CASE 1/2/3 同文归并）
  return mode === 0
    ? `${name_of(0)}从睡梦中醒了过来。`
    : `${name_of(0)}察觉到了${name_of(cid)}的气息。`;
}

/**
 * run_dungeon：迷宫攻略主循环。每次调用推进一「回合」（FOR TURN
 * 0..4 在 TURN > 0 即 BREAK——平衡调整，实际单轮），回合内按
 * 侵攻度 D:20 决定踏破 / 撤退 / 滞留，再走设施、陷阱、战斗、伤势判定与
 * 撤退决议。本函数曾有同名旧版（首个加载生效会遮蔽本版）——以本文件为准，
 * 旧版不再保留。
 *
 * @param {number} arg0 攻略中的角色·队长（ARG:0）
 * @param {(n: number) => number} [rand] RAND:N 随机源（缺省均匀随机）
 * @returns {Promise<number>} 恒 return 0
 */
/**
 * v1.2.0：硬核模式（exflag:9031 === 3）下入侵勇者突破到达第 9 层（王座厅）时，
 * 直接打印硬核失败演出并触发既有 Game Over 结局机制（避免继续游玩）。
 * @param {number} arg0 入侵勇者队长
 * @param {string} leader_name 队长名称
 * @returns {Promise<number>}
 */
async function trigger_hardcore_throne_gameover(arg0, leader_name) {
  era_flag.target = arg0;
  era.drawLine();
  era.print('【硬核模式 · 王座厅陷落】', { color: '#ff5555', fontWeight: 'bold' });
  era.print(
    `警钟响彻魔城！入侵勇者${leader_name}已经突破所有防线，踏入了第 9 层王座厅！`,
  );
  era.print('在硬核模式下，王座厅一旦被勇者踏足即宣告防线彻底失守……');
  era.drawLine();
  await call_handler('ending:ending_2', { killer_name: leader_name });
  return 0;
}

async function run_dungeon(arg0, rand) {
  set_scene(SCENE.DUNGEON);
  const rand_n = rand ?? default_rand;
  const leader_name = name_of(arg0);

  // MAPC：演出用词（战役是「迷宮」，其余「地下城」）
  const mapc = chara(arg0).invasion.状态 === 12 ? '迷宫' : '地下城';

  // 行動完了の場合飛ばす（CFLAG:530 == 1 本日行动已完）
  if ((era.get(`cflag:${arg0}:530`) || 0) === 1) {
    // 迎撃中の場合、潜入行動（CFLAG:1 == 3）——H6（#175）真身
    if (chara(arg0).invasion.状态 === 3) {
      await with_scene(SCENE.BATTLE, () =>
        battle2_mod.dungeon_spy(arg0, rand_n),
      );
    }
    return 0;
  }

  // SIDEA / SIDEB = 仲間A / 仲間B（CFLAG:531 / 532）
  let sidea = era.get(`cflag:${arg0}:531`) || 0;
  let sideb = era.get(`cflag:${arg0}:532`) || 0;
  // TARGET = ARG:0（进击了要）
  era_flag.target = arg0;
  // D:20 = CFLAG:502（侵攻度；event 属主，走门面）
  let walk20 = chara(arg0).event.侵攻度;
  // FLOOR = 现在阶层（#DIM 函数级变量——循环外战后段的「階層を反映」
  // 仍读它，声明随之外提）
  let floor = chara(arg0).dungeon.侵攻阶层;
  // D:1 = 0（帰還フラグ——全函数无读者，撤退判定实走 CFLAG:507，
  // 注释保留、不落变量）

  // FLAG:5 & 32（战斗日志显示）时的开场演出
  const settings = era.get('flag:5') || 0;
  const digest_on = is_digest_active();
  const report_mode = digest_on ? get_dungeon_report_mode() : 'full';
  const quiet_routine = is_smart_quiet_mode();
  // 恢复迎击是状态变化，与战斗记录显示开关无关。
  const resumed_intercept =
    chara(arg0).invasion.状态 === 3 &&
    chara(arg0).invasion.回城标志 === 1 &&
    Math.floor(
      (chara(arg0).dungeon.体力 * 100) /
        (era.get(`maxbase:${arg0}:0`) || 0),
    ) > 80 &&
    Math.floor(
      (chara(arg0).dungeon.气力 * 100) /
        (era.get(`maxbase:${arg0}:1`) || 0),
    ) > 80;
  if (resumed_intercept) {
    chara(arg0).invasion.回城标志 = 0;
  }
  if (quiet_routine) {
    if (resumed_intercept) {
      record_digest(arg0, 'move', '体力恢复，重启迎击');
    }
  } else if ((settings & 32) !== 0) {
    era.println(); // PRINTL（空行）
    era.drawLine();
    if (resumed_intercept) {
      era.print(`体力恢复了的${leader_name}，再次开始迎击勇者！`);
    } else if (
      chara(arg0).invasion.状态 === 3 &&
      chara(arg0).invasion.回城标志 === 0
    ) {
      // 迎击开始
      era.print(`${leader_name}的队伍，开始迎击勇者了！`);
    } else if (
      chara(arg0).invasion.状态 === 3 &&
      chara(arg0).invasion.回城标志 === 1
    ) {
      era.print(`${leader_name}仍然在恢复体力。`);
    } else if (chara(arg0).invasion.回城标志 === 1) {
      // 撤退中
      era.print(`${leader_name}的队伍，想要逃离${mapc}。`);
    } else {
      // 攻略开始
      era.print(`${leader_name}的队伍开始攻略${mapc}！！`);
    }
    era.drawLine();
    era.println();
    // 实机下无论是魔塔动态浮窗（位9=0）还是简略战报（位9=1），开场均不强制阻断按键（仅旧单测夹具保留等待）
    if (era.version && era.version.engine !== undefined && typeof era.delay === 'function') {
      await era.delay(800);
    } else if (
      !(era.print && era.print._s) &&
      rand !== undefined &&
      rand !== default_rand &&
      (era.get('cflag:0:9') || 0) <= 0 &&
      (era.get('cflag:0:9361') || 0) <= 0
    ) {
      await era.waitAnyKey();
    }
  }

  // フラグオフ（CFLAG:503 休憩标志复位，队长与同伴）
  chara(arg0).dungeon.休憩 = 0;
  if (sidea > 0) {
    chara(sidea).dungeon.休憩 = 0;
  }
  if (sideb > 0) {
    chara(sideb).dungeon.休憩 = 0;
  }

  // FOR TURN, 0, 5——バランス調整のため侵攻は一回で終了
  for (let turn = 0; turn < 5; turn += 1) {
    if (turn > 0) {
      break;
    }

    // 戦闘が発生しないフラグ初期化（NO_BATTLE）
    let no_battle = 0;

    // PRINTFORM %SAVESTR%%MAPC%——与 PRINTL 同一显示行
    // （拼接见文件头），此处仅在有开关演出时随其归并

    // WALK = RAND:20 + 6 × RAND:10（速度UP）
    let walk = rand_n(20);
    for (let i = 0; i < 6; i += 1) {
      walk += rand_n(10);
    }
    // 引き返す（撤退中 CFLAG:507 != 0 → 反向两倍速）
    if (chara(arg0).invasion.回城标志 !== 0) {
      walk *= -2;
    }

    // 装備効果(侵攻)（W:8 = 17，#174 真身）
    if (equip_check(arg0, 17) > 0) {
      walk *= 2;
    }
    // 装備効果(試練)（W:8 = 19）
    if (equip_check(arg0, 19) > 0) {
      walk = Math.floor(walk / 2);
    }

    // 迷惑状態（CFLAG:509 == 1）：RAND:3 == 0 时解除，否则 WALK = 0
    if ((era.get(`cflag:${arg0}:509`) || 0) === 1) {
      if (rand_n(3) === 0) {
        // たまに回復（ハメを防ぐため先に判定する）
        era.set(`cflag:${arg0}:509`, 0);
      } else {
        walk = 0;
      }
    }

    // FLOOR = CFLAG:501（现在阶层——每轮从 CFLAG 重读，声明已外提）
    floor = chara(arg0).dungeon.侵攻阶层;
    // v1.2.0：硬核模式（exflag:9031 === 3）下入侵勇者已到达第 9 层王座厅直接触发 Game Over
    if (
      chara(arg0).invasion.状态 === 2 &&
      (era.get('exflag:9031') || 0) === 3 &&
      floor >= 9
    ) {
      return await trigger_hardcore_throne_gameover(arg0, leader_name);
    }
    // 房间类型：战役（FLAG:400）走 CAMPAIGN_ROOM，否则
    // FLAG:(FLOOR + 349) 的逐层房间表
    let room;
    if ((era.get('flag:400') || 0) !== 0 && chara(arg0).invasion.状态 === 12) {
      room = await campaign_room(floor); // イベントダンジョン（仅限状态===12远征队）
    } else {
      room = era.get(`flag:${floor + 349}`) || 0;
    }

    // 房间停步先结算，日志仅决定是否显示原有演出。
    const staying_in_room = room === 507 && (era.get(`talent:${arg0}:180`) || 0);
    if (staying_in_room) {
      walk = 0;
    }
    // FLAG:5 & 32 时的推进演出（与开场演出拼接为同一显示行）
    if (quiet_routine) {
      if (staying_in_room) {
        record_digest(arg0, 'move', `第${floor}层滞留`);
      } else if (walk <= -1) {
        record_digest(arg0, 'move', `第${floor}层撤退中`);
      } else if (walk === 0) {
        record_digest(arg0, 'move', `第${floor}层迷路`);
      }
    } else if ((settings & 32) !== 0) {
      if (staying_in_room) {
        // 娼館街かつ娼婦（TALENT:180 妓女）
        era.print(`${leader_name}${mapc}挑选着客人……`);
      } else if (walk >= 1) {
        era.print(`${leader_name}${mapc}前进着。`);
      } else if (walk <= -1) {
        era.print(`${leader_name}${mapc}急速撤退着。`);
      } else {
        era.print(`${leader_name}${mapc}迷路了。`);
      }
      if (
        !(era.version && era.version.engine !== undefined) &&
        (((settings >> 9) & 1) !== 0 ||
          (rand !== undefined &&
            rand !== default_rand &&
            (era.get('cflag:0:9') || 0) <= 0 &&
            (era.get('cflag:0:9361') || 0) <= 0))
      ) {
        await era.waitAnyKey(); // WAIT
      }
      era.print('----------------------');
      era.print(`\u00A0\u00A0\u00A0${mapc}深处`); // PRINTFORML（内容空格 3，#577 起 NBSP）
      era.print('----------------------');
      era.print(`第${floor}阶层`); // PRINTFORM
      if (era.version && era.version.engine !== undefined && typeof era.delay === 'function') { await era.delay(800); }
    }

    // 侵攻度累加：侵攻/战役（2/12）前进，其余（迎击 3）倒退。
    // X *= 2 是全局 X（全库无初始化恒 0）的死代码，不落变量
    if (chara(arg0).invasion.状态 === 2 || chara(arg0).invasion.状态 === 12) {
      walk20 += walk;
    } else {
      walk20 -= walk;
    }
    // BARL D:20,100,50（侵攻度条形图）——无 era API 通道，跳过

    // === 侵攻度检查（三分支）===
    if (walk20 >= 100) {
      // 階層滞在カウントをリセット（CFLAG:514）
      era.set(`cflag:${arg0}:514`, 0);
      if (chara(arg0).invasion.状态 === 2 || chara(arg0).invasion.状态 === 12) {
        // —— 勇者分支 ——
        if (
          (era.get('flag:400') || 0) !== 0 &&
          chara(arg0).invasion.状态 === 12
        ) {
          // イベント中は踏破できるか判定がある（战役踏破判定）
          const cleared = await campaign_quest(arg0);
          if (cleared) {
            era.print(`${leader_name}踏破这一层了！`); // 攻略成功
          } else {
            // 攻略失敗。追い返される
            era.print(`${leader_name}放弃探索，开始回头了。`);
            chara(arg0).invasion.回城标志 = 1; // CFLAG:507 = 1
            walk20 = 95;
          }
        } else {
          if (!quiet_routine) {
            era.print(`${leader_name}踏破这一层了！`);
          }
          record_digest(arg0, 'move', `踏破第${floor}层`);
        }

        // 搜刮战利品中…
        const run_floor_loot = async () => {
          if ((settings & 32) !== 0) {
            era.print('搜刮战利品中……');
          }
          // CALL ADD_EX_ITEM, -1, ARG:0, 0（战利品；RESULT == 0 没找到）
          const loot = await ex_item_mod.add_ex_item(-1, arg0, 0, rand_n);
          if ((settings & 32) !== 0 && loot === 0) {
            era.print('没找到什么有用的。');
          }
        };
        if (quiet_routine) {
          await with_quiet_dungeon_io(run_floor_loot);
        } else {
          await run_floor_loot();
        }

        if ((era.get('flag:400') || 0) > 0 && chara(arg0).invasion.状态 === 12 && floor >= 6) {
          // 戦役的盡頭（战役终局；#469 起 campaign_ending 为真身）
          era.print(`到达了${mapc}的尽头……`);
          await campaign_ending(arg0);
          walk20 = 0;
          break;
        } else if (floor >= 9) {
          // v1.2.0：硬核模式下无论男女勇者突破王座厅一律直接触发 Game Over
          if (
            chara(arg0).invasion.状态 === 2 &&
            (era.get('exflag:9031') || 0) === 3
          ) {
            return await trigger_hardcore_throne_gameover(arg0, leader_name);
          }
          // 魔王的房间——这张工单的贯通终点（高光事件①：smart 模式下保留现场实况，minimal 折叠）
          if ((era.get(`talent:${arg0}:122`) || 0) === 0) {
            era.print('这里是魔王的房间……');
            // 真勇者（非冒险者）→ JUMP ending_2（#173 H4；
            // QUIT 后不返回，以 RETURN 收尾）
            await call_handler('ending:ending_2', { killer_name: leader_name });
            return 0;
          } else if (era.get(`talent:${arg0}:122`)) {
            const run_throne_challenge = async () => {
              era.print('这里是魔王的房间……');
              // 冒险者（TALENT:122 非零）：深知无法击败魔王
              era.print('作为冒险者而非勇者的他深知自己无法击败魔王。');
              if (rand_n(4) === 0) {
                // 四分之一概率发起挑战
                era.print(`但${leader_name}仍是向魔王发起了挑战。`);
                // 女魔王且欲望大于3、男魔王欲望3基3、欲求不满的欲望6
                // （ABL:11 欲望 / ABL:23；TALENT:MASTER:122 男人位）
                if (
                  ((era.get('talent:0:122') || 0) === 0 &&
                    (era.get('abl:0:11') || 0) > 3) ||
                  ((era.get('abl:0:11') || 0) > 3 &&
                    era.get('talent:0:122') &&
                    (era.get('abl:0:23') || 0) > 3) ||
                  (era.get('abl:0:11') || 0) > 6
                ) {
                  // 两句 PRINTFORM 都不换行 → 拼成同一显示行
                  //（本函数返回后半句，一次 print 落行；#548 订正）
                  era.print(
                    `${name_of(0)}察觉到了${leader_name}的气息。` +
                      (await bedroom_battle_male(arg0)),
                  );
                  record_digest(arg0, 'battle', '闯入魔王寝室', {
                    highlight: true,
                  });
                } else {
                  // 挑战失败成为奴隶
                  era.print(
                    `可想而知${leader_name}失败了，成为了${mapc}里众多奴隶的一员。`,
                  );
                  chara(arg0).invasion.状态 = 0; // CFLAG:1 = 0
                  record_digest(arg0, 'capture', '挑战魔王战败被俘', {
                    highlight: true,
                  });
                }
              } else {
                // 放弃英雄梦回头（挫折阶层记忆）
                era.print(`${leader_name}放弃了成为英雄的念头，开始回头了。`);
                era.print('再次鼓起勇气来到这里可能会花些时间了。');
                chara(arg0).invasion.回城标志 = 1; // CFLAG:507 = 1
                chara(arg0).dungeon.再起点 = 7; // CFLAG:508 = 7
                chara(arg0).invasion.存档点 = 7; // CFLAG:521 = 7
                chara(arg0).dungeon.目标阶层 = 8; // CFLAG:520 = 8
                record_digest(arg0, 'move', '止步魔王房前回撤', {
                  highlight: true,
                });
              }
            };
            if (digest_on && report_mode === 'minimal') {
              await with_quiet_dungeon_io(run_throne_challenge);
            } else {
              await run_throne_challenge();
            }
          } else {
            era.print('这里是魔王的房间……');
          }
          walk20 = 0;
        } else {
          // 体力有富余时再冒险一层
          // CFLAG:520 目標階層（到达阶层记忆；dungeon 属主域内裸寻址）
          if (floor > (era.get(`cflag:${arg0}:520`) || 0)) {
            let tired = 0; // LOCAL = 0
            const max_hp = era.get(`maxbase:${arg0}:0`) || 0;
            const max_wp = era.get(`maxbase:${arg0}:1`) || 0;
            if (Math.floor((chara(arg0).dungeon.体力 * 100) / max_hp) < 90) {
              tired += 1;
            } else if (
              Math.floor((chara(arg0).dungeon.气力 * 100) / max_wp) < 90
            ) {
              tired += 1;
            } else if (
              sidea > 0 &&
              Math.floor(
                (chara(sidea).dungeon.体力 * 100) /
                  (era.get(`maxbase:${sidea}:0`) || 0),
              ) < 90
            ) {
              tired += 1; // 仲間Aの体調も見る
            } else if (
              sidea > 0 &&
              Math.floor(
                (chara(sidea).dungeon.气力 * 100) /
                  (era.get(`maxbase:${sidea}:1`) || 0),
              ) < 90
            ) {
              tired += 1;
            } else if (
              sideb > 0 &&
              Math.floor(
                (chara(sideb).dungeon.体力 * 100) /
                  (era.get(`maxbase:${sideb}:0`) || 0),
              ) < 90
            ) {
              tired += 1; // 仲間Bの体調も見る
            } else if (
              sideb > 0 &&
              Math.floor(
                (chara(sideb).dungeon.气力 * 100) /
                  (era.get(`maxbase:${sideb}:1`) || 0),
              ) < 90
            ) {
              tired += 1;
            }
            if (tired === 0) {
              // 状態良好→向更深阶层发起挑战
              if (!quiet_routine) {
                era.print(`状态良好的${leader_name}的队伍、向更深阶层发起挑战……`);
              }
              era.set(`cflag:${arg0}:520`, floor); // CFLAG:520 = FLOOR
            }
          }

          if (floor > (era.get(`cflag:${arg0}:520`) || 0)) {
            // 放弃探索回头（到达阶层未及，挫折阶层记忆）
            if (!quiet_routine) {
              era.print(`${leader_name}放弃探索，开始回头了。`);
            }
            record_digest(arg0, 'move', `第${floor}层折返`);
            chara(arg0).invasion.回城标志 = 1; // CFLAG:507 = 1
            // 到達階層を記憶（CFLAG:521 存档点）
            if (floor > chara(arg0).invasion.存档点) {
              chara(arg0).invasion.存档点 = floor;
            }
            walk20 = 95;
          } else {
            // 下潜一层
            chara(arg0).dungeon.侵攻阶层 += 1; // CFLAG:501 += 1
            chara(arg0).dungeon.再起点 += 1; // CFLAG:508 += 1
            floor += 1;
            if (!quiet_routine) {
              era.print(`${leader_name}向第${floor}阶层发起挑战。`);
            }
            record_digest(arg0, 'move', `深入第${floor}层`);
            walk20 = 0;
            // v1.2.0：硬核模式下入侵勇者突破到达第 9 层（王座厅）直接触发 Game Over
            if (
              chara(arg0).invasion.状态 === 2 &&
              (era.get('exflag:9031') || 0) === 3 &&
              floor >= 9
            ) {
              return await trigger_hardcore_throne_gameover(arg0, leader_name);
            }
          }
        }
      } else {
        // —— 迎击分支：侵攻度满 100 时迎击方推到魔王房间 ——
        if (floor >= 9) {
          if (!quiet_routine) {
            era.print(`${leader_name}返回了魔王的房间。`);
          }
          walk20 = 100;
          chara(arg0).invasion.回城标志 = 0; // CFLAG:507 = 0
        } else {
          chara(arg0).dungeon.侵攻阶层 += 1; // CFLAG:501 += 1
          floor += 1;
          if (!quiet_routine) {
            era.print(`${leader_name}回到了第${floor}阶层。`);
          }
          walk20 = 10;
        }
        // 深处滞在休憩 +1（队长与同伴；CFLAG:503）
        chara(arg0).dungeon.休憩 += 1;
        if (sidea > 0) {
          chara(sidea).dungeon.休憩 += 1;
        }
        if (sideb > 0) {
          chara(sideb).dungeon.休憩 += 1;
        }
        break;
      }
    } else if (walk20 <= 0) {
      // === 撤退分支 ===
      // 階層滞在カウントをリセット
      era.set(`cflag:${arg0}:514`, 0);
      if (chara(arg0).invasion.状态 === 2 || chara(arg0).invasion.状态 === 12) {
        // —— 勇者撤出 ——
        if (floor === 5) {
          floor = 1; // 第 5 层直接回到 1（中转层设计）
        }
        if (floor <= 1) {
          if (!quiet_routine) {
            era.print(`${leader_name}回到了${mapc}外面。`);
          }
          walk20 = 0;
          if (chara(arg0).invasion.状态 === 12) {
            if (!quiet_routine) {
              era.print(
                `${leader_name}在异界裂隙前线营地重整态势，恢复了体力与气力后再度进发！`,
              );
            }
            record_digest(arg0, 'move', '前线营地重整再进发');
            const max_hp_c = era.get(`maxbase:${arg0}:0`) || 1500;
            const max_mp_c = era.get(`maxbase:${arg0}:1`) || 500;
            chara(arg0).dungeon.体力 = Math.min(
              max_hp_c,
              chara(arg0).dungeon.体力 + Math.floor(max_hp_c * 0.45),
            );
            chara(arg0).dungeon.气力 = Math.min(
              max_mp_c,
              chara(arg0).dungeon.气力 + Math.floor(max_mp_c * 0.45),
            );
            chara(arg0).invasion.回城标志 = 0;
          } else {
            // 街でのイベント（城镇事件——#178 真身：恢复/筹钱/
            // 借贷/采购/计划/受注/宴会）
            if (quiet_routine) {
              await with_quiet_dungeon_io(() =>
                town_mod.dungeon_town(arg0, rand_n),
              );
            } else {
              await town_mod.dungeon_town(arg0, rand_n);
            }
            record_digest(arg0, 'move', '撤出地城回镇补给');
          }
          // 補给购买段是注释状态（;CALL add_ex_item -3），不移植
          break;
        } else {
          chara(arg0).dungeon.侵攻阶层 -= 1; // CFLAG:501 -= 1
          floor -= 1;
          if (!quiet_routine) {
            era.print(`${leader_name}回到了第${floor}阶层。`);
          }
          record_digest(arg0, 'move', `撤回第${floor}层`);
          walk20 = 90;
        }
        // 休憩 +1（队长与同伴）
        chara(arg0).dungeon.休憩 += 1;
        if (sidea > 0) {
          chara(sidea).dungeon.休憩 += 1;
        }
        if (sideb > 0) {
          chara(sideb).dungeon.休憩 += 1;
        }
      } else {
        // —— 迎击方被推出 ——
        if (!quiet_routine) {
          era.print(`${leader_name}踏破了这一层！`);
        }

        // 拡張任務の失敗判定（CFLAG:500 == 3）
        if ((era.get(`cflag:${arg0}:500`) || 0) === 3) {
          if (!quiet_routine) {
            era.print(`${leader_name}企图扩张设施，失败了……`);
            era.print(`${leader_name}使用回城魔法回来了。`);
          }
          record_digest(arg0, 'move', '设施扩张失败回城');
          chara(arg0).invasion.状态 = 6; // CFLAG:1 = 6
          return 0;
        }

        if (floor <= 1) {
          // 走出迷宫（回城标志 CFLAG:505 决定状态 5 或 6）
          if (!quiet_routine) {
            era.print(`再往前走就走出${mapc}了……`);
            era.print(`${leader_name}使用回城魔法回来了。`);
          }
          record_digest(arg0, 'move', '巡防结束回城');
          if ((era.get(`cflag:${arg0}:505`) || 0) > 0) {
            chara(arg0).invasion.状态 = 5;
          } else {
            chara(arg0).invasion.状态 = 6;
          }
          return 0;
        } else {
          chara(arg0).dungeon.侵攻阶层 -= 1; // CFLAG:501 -= 1
          floor -= 1;
          if (!quiet_routine) {
            era.print(`${leader_name}向夺回第${floor}阶层发起挑战。`);
          }
          walk20 = 90;
        }
      }
    } else {
      // === 滞留分支：0 < D:20 < 100，无阶层移动 ===
      // 階層滞在カウントを+1（CFLAG:514）
      era.set(`cflag:${arg0}:514`, (era.get(`cflag:${arg0}:514`) || 0) + 1);

      // 奴隷の場合カウントが溜まると帰還する（迎击奴隶滞留 > 15）
      if (
        chara(arg0).invasion.状态 === 3 &&
        (era.get(`cflag:${arg0}:514`) || 0) > 15
      ) {
        if (!quiet_routine) {
          era.print(`${leader_name}在此长期滞留感到十分疲乏……`);
          era.print(`${leader_name}使用了归还魔法回程了。`);
        }
        record_digest(arg0, 'move', '长期滞留疲乏回程');
        if ((era.get(`cflag:${arg0}:505`) || 0) > 0) {
          chara(arg0).invasion.状态 = 5;
        } else {
          chara(arg0).invasion.状态 = 6;
        }
        era.set(`cflag:${arg0}:514`, 0);
        return 0;
      }
    }

    // === 设施効果：1/3 の確率で受けるキャラが変わる ===
    let a; // 全局 A（设施/陷阱的受者）
    if (rand_n(3) === 0 && sidea > 0) {
      a = sidea;
    } else if (rand_n(2) === 0 && sideb > 0) {
      a = sideb;
    } else {
      a = arg0;
    }
    // CALL dungeon_room, A——戦闘无なら1が加算される（RESULT → NO_BATTLE）
    // H8（#177）起真身 ere/dungeon/dungeon-room.js。D:20（侵攻度）与陷阱
    // 侧共享同一 ctx 槽（全局 D 槽，dungeon_mase 写、teleport_trap 写、
    // one_way_trap/shoot_trap 读），房间与陷阱两段之间本变量无读者——单槽即
    // 等价
    const move_ctx = { d20: walk20 };
    no_battle += await room_mod.dungeon_room(a, rand_n, move_ctx);
    walk20 = move_ctx.d20;

    // === 陷阱処理：受者另行 1/3 掷选 ===
    let trap_target;
    if (rand_n(3) === 0 && sidea > 0) {
      trap_target = sidea;
    } else if (rand_n(2) === 0 && sideb > 0) {
      trap_target = sideb;
    } else {
      trap_target = arg0;
    }

    // D:4 = 陷阱试行次数（全局 D 槽；装备「陷阱誘発」的强度——真身
    // （#176）的输入）。D:20 与陷阱共享（teleport_trap 写、one_way_trap/shoot_trap 读），
    // 经 ctx 对象回写（全局 D 槽，#5 决议第六条；房间段已建 move_ctx，
    // 此处复用同一槽）
    const trap_ctx = move_ctx;
    const is_exp_trap_immune =
      chara(arg0).invasion.状态 === 12 &&
      require('#/system/campaign-roguelike').get_active_roguelike_bonuses(arg0)
        .trap_immune;
    if (!is_exp_trap_immune) {
      // 装備効果(陷阱誘発)（W:8 = 20）
      if (equip_check(trap_target, 20) > 0) {
        await trap_mod.dungeon_trap(
          trap_target,
          equip_check(trap_target, 20),
          rand_n,
          trap_ctx,
        );
      } else {
        // 装備効果(陷阱避け)（W:8 = 16）：RESULT < RAND:10 时触发
        if (equip_check(trap_target, 16) < rand_n(10)) {
          await trap_mod.dungeon_trap(trap_target, 0, rand_n, trap_ctx);
        }
      }
    }
    // teleport_trap 的 D:20 写回——移動反映段的 CFLAG:502 = D:20 用它
    walk20 = trap_ctx.d20;

    // シュートでPTが分断された時のためにここで一度SIDEA・SIDEBを
    // 再定義（ちょっと乱暴だけど…ハズ）
    a = arg0;
    sidea = era.get(`cflag:${arg0}:531`) || 0;
    sideb = era.get(`cflag:${arg0}:532`) || 0;

    // === 戦闘フェイズ（三分支）===
    if (chara(arg0).invasion.状态 === 2) {
      // —— 侵攻勇者 ——
      // v0.6.4：迎击防线教条（cflag:0:9360：1=1~2层诱敌放行，2=1~4层诱敌放行）
      const lure_mode = era.get('cflag:0:9360') || 0;
      const lure_cap = lure_mode === 1 ? 2 : lure_mode === 2 ? 4 : 0;
      if (lure_cap > 0 && (settings & 16) === 0 && floor <= lure_cap) {
        no_battle += 1;
        if (!quiet_routine && (settings & 32) !== 0) {
          era.print(
            `【诱敌防线】第 ${floor} 层驻军按兵不动，诱使${leader_name}在浅中层尽情消费并深入陷阱区……`,
          );
        }
      }
      if ((settings & 16) !== 0 || no_battle > 0) {
        // 无敌人开关（FLAG:5 & 16）或战斗未发生：
        // 経験値増加（CFLAG:MASTER:9 魔王等级，MASTER 恒角色 0）
        if (!quiet_routine && (settings & 32) !== 0) {
          era.print('因为没有敌人所以进行了训练。（经验值增加）');
          if (era.version && era.version.engine !== undefined && typeof era.delay === 'function') {
            await era.delay(800);
          } else if (
            rand !== undefined &&
            rand !== default_rand &&
            (era.get('cflag:0:9') || 0) <= 0 &&
            (era.get('cflag:0:9361') || 0) <= 0
          ) {
            await era.waitAnyKey();
          }
        }
        chara(arg0).dungeon.战斗经验 += era.get('cflag:0:9') || 0;
        if (sidea > 0) {
          chara(sidea).dungeon.战斗经验 += era.get('cflag:0:9') || 0;
        }
        if (sideb > 0) {
          chara(sideb).dungeon.战斗经验 += era.get('cflag:0:9') || 0;
        }
        await room_mod.run_hero_idle_encounter(arg0, floor, rand_n);
      } else {
        // 戦闘（H6（#175）真身：勇者会掉 HP/气力、会投降）
        let turnend = 0; // TURNEND：誰かが敗北して冒険が中断される
        await with_scene(SCENE.BATTLE, () =>
          battle_mod.dungeon_party_battle(arg0, rand_n, move_ctx),
        );
        walk20 = move_ctx.d20; // magic/teleport_magic 的 D:20 写回
        // 陥落したか否か（队长）
        if (
          chara(arg0).invasion.状态 !== 2 &&
          chara(arg0).invasion.状态 !== 3
        ) {
          await get_down_enemy(arg0); // （复活，依据 #103）
          // 善悪値が低いと、仲間を売って助かろうとする（<= -50）
          if (chara(arg0).chara.善恶值 <= -50 && (sidea > 0 || sideb > 0)) {
            era.print(`${leader_name}背叛了同伴，开始透露她们的位置。`);
            era.print('带着谄媚的神情出卖着同伴，拼死地乞求着饶命……');
            await (era.version && era.version.engine !== undefined && typeof era.delay === 'function' ? era.delay(800) : era.waitAnyKey());
            if (sidea > 0 && chara(sidea).invasion.状态 === 2) {
              chara(sidea).invasion.状态 = 0;
            }
            if (sideb > 0 && chara(sideb).invasion.状态 === 2) {
              chara(sideb).invasion.状态 = 0;
            }
          }
          party_del(arg0);
          turnend += 1;
        }

        // 仲間Aが陥落したかどうか
        if (
          sidea > 0 &&
          chara(sidea).invasion.状态 !== 2 &&
          chara(sidea).invasion.状态 !== 3
        ) {
          await get_down_enemy(sidea);
          party_del(sidea);
          turnend += 1;
        }
        // 仲間B
        if (
          sideb > 0 &&
          chara(sideb).invasion.状态 !== 2 &&
          chara(sideb).invasion.状态 !== 3
        ) {
          await get_down_enemy(sideb);
          party_del(sideb);
          turnend += 1;
        }
        if (turnend > 0 || (chara(arg0).invasion.回城标志 || 0) !== 0) {
          await call_handler('quest:report', 'intercept', { win: 1 });
        }
        if (turnend > 0) {
          break;
        }
      }

      // TURNEND = 0——循环体单轮（平衡调整），复位无后读，不落

      // 善悪値によっては魔王に寝返る（<= -150 且 CFLAG:1 == 2）
      if (chara(arg0).chara.善恶值 <= -150 && chara(arg0).invasion.状态 === 2) {
        chara(arg0).invasion.状态 = 0;
        await get_down_enemy(arg0);
        if (sidea > 0 || sideb > 0) {
          era.print(`${leader_name}背叛了同伴，开始透露她们的位置。`);
          era.print('似乎想把同伴当成投诚的礼物……');
          await (era.version && era.version.engine !== undefined && typeof era.delay === 'function' ? era.delay(800) : era.waitAnyKey());
          if (sidea > 0 && chara(sidea).invasion.状态 === 2) {
            chara(sidea).invasion.状态 = 0;
          }
          if (sideb > 0 && chara(sideb).invasion.状态 === 2) {
            chara(sideb).invasion.状态 = 0;
          }
        }
        party_del(arg0);

        // 仲間Aが陥落したかどうか（寝返り连锁）
        if (
          sidea > 0 &&
          chara(sidea).invasion.状态 !== 2 &&
          chara(sidea).invasion.状态 !== 3
        ) {
          await get_down_enemy(sidea);
          chara(sidea).invasion.状态 = 0;
        }
        // 仲間B
        if (
          sideb > 0 &&
          chara(sideb).invasion.状态 !== 2 &&
          chara(sideb).invasion.状态 !== 3
        ) {
          await get_down_enemy(sideb);
          chara(sideb).invasion.状态 = 0;
        }
        // TURNEND += 1 → BREAK
        break;
      }

      // SIDEA 善悪 <= -150 且 == 2
      if (
        sidea > 0 &&
        chara(sidea).chara.善恶值 <= -150 &&
        chara(sidea).invasion.状态 === 2
      ) {
        await get_down_enemy(sidea);
        party_del(sidea);
        break; // TURNEND += 1 → BREAK
      }
      // SIDEB
      if (
        sideb > 0 &&
        chara(sideb).chara.善恶值 <= -150 &&
        chara(sideb).invasion.状态 === 2
      ) {
        await get_down_enemy(sideb);
        party_del(sideb);
        break;
      }
    } else if (chara(arg0).invasion.状态 === 12) {
      // —— 戦役（イベントダンジョン）——
      if (no_battle > 0) {
        // 戦闘未発生フラグ
        if (!quiet_routine && (settings & 32) !== 0) {
          era.print('因没有敌人而自己进行了训练（经验值增加）');
          await (era.version && era.version.engine !== undefined && typeof era.delay === 'function' ? era.delay(800) : era.waitAnyKey());
        }
        chara(arg0).dungeon.战斗经验 += era.get('cflag:0:9') || 0;
        if (sidea > 0) {
          chara(sidea).dungeon.战斗经验 += era.get('cflag:0:9') || 0;
        }
        if (sideb > 0) {
          chara(sideb).dungeon.战斗经验 += era.get('cflag:0:9') || 0;
        }
      } else {
        let turnend = 0;
        await with_scene(SCENE.BATTLE, () =>
          battle_mod.dungeon_party_battle(arg0, rand_n, move_ctx),
        );
        walk20 = move_ctx.d20; // magic/teleport_magic 的 D:20 写回
        // 陥落したか否か（队长）
        if (
          chara(arg0).invasion.状态 !== 2 &&
          chara(arg0).invasion.状态 !== 3 &&
          chara(arg0).invasion.状态 !== 12
        ) {
          era.print(
            `${leader_name}在异界迷宫中力竭重伤，被魔王的紧急空间法阵召回了据点！`,
          );
          chara(arg0).invasion.回城标志 = 0;
          party_del(arg0);
          turnend += 1;
        }
        // 仲間A
        if (
          sidea > 0 &&
          chara(sidea).invasion.状态 !== 2 &&
          chara(sidea).invasion.状态 !== 3 &&
          chara(sidea).invasion.状态 !== 12
        ) {
          era.print(
            `${name_of(sidea)}在异界迷宫中力竭重伤，被魔王的紧急空间法阵召回了据点！`,
          );
          chara(sidea).invasion.回城标志 = 0;
          party_del(sidea);
          turnend += 1;
        }
        // 仲間B
        if (
          sideb > 0 &&
          chara(sideb).invasion.状态 !== 2 &&
          chara(sideb).invasion.状态 !== 3 &&
          chara(sideb).invasion.状态 !== 12
        ) {
          era.print(
            `${name_of(sideb)}在异界迷宫中力竭重伤，被魔王的紧急空间法阵召回了据点！`,
          );
          chara(sideb).invasion.回城标志 = 0;
          party_del(sideb);
          turnend += 1;
        }
        if (turnend > 0) {
          break;
        }
      }
    } else {
      // —— 勇者と元勇者の戦闘（迎击 3）——H6（#175）真身：
      // RESULT 与败者号 B 经返回值显式传出（#5 决议第六条，文件头）
      const { result: battle2r, loser: b } = await with_scene(
        SCENE.BATTLE,
        () => battle2_mod.dungeon_battle2_party(arg0, rand_n, move_ctx),
      );
      walk20 = move_ctx.d20; // MAGIC/TELEPORT_MAGIC 的 D:20 写回
      // 【悬赏】迎击胜利（battle2r 1=击退 / 2=抓获 / 3=20回合拦截击退）
      if (battle2r === 1 || battle2r === 2 || battle2r === 3) {
        await call_handler('quest:report', 'intercept', { win: 1 });
      }
      if (battle2r === 2) {
        // 迎击方的 B 被打倒
        await get_down_enemy(b); // （复活，依据 #103）
        // CFLAG:505 勇者撃破数 += 1（dungeon 属主域内）
        era.set(`cflag:${arg0}:505`, (era.get(`cflag:${arg0}:505`) || 0) + 1);
        party_del(b);
      } else if (battle2r === 3) {
        // v1.2.0：20 回合平局判定【拦截击退】——勇者受阻停滞/退回一层，拦截穿层
        if (b > 0) {
          const e_sidea = era.get(`cflag:${b}:531`) || 0;
          const e_sideb = era.get(`cflag:${b}:532`) || 0;
          const cur_efl = chara(b).dungeon.侵攻阶层 || 1;
          const next_efl = cur_efl > 1 ? cur_efl - 1 : 1;
          for (const e_cid of [b, e_sidea, e_sideb]) {
            if (e_cid > 0 && chara(e_cid).invasion.状态 === 2) {
              chara(e_cid).event.侵攻度 = 0;
              chara(e_cid).dungeon.侵攻阶层 = next_efl;
            }
          }
          if (!quiet_routine) {
            era.print(
              cur_efl > 1
                ? `[拦截击退] 勇者${name_of(b)}的攻势被强行阻断，被迫退回第${next_efl}阶层！`
                : `[拦截击退] 勇者${name_of(b)}在第1阶层受阻停滞，无法突破防线！`,
            );
          }
        }
        // 若我方守将残血已由 dungeon_battle2_party 免费切回状态 0 回城休整，则直接结束本轮迎击
        if (chara(arg0).invasion.状态 === 0) {
          party_del(arg0);
          era_flag.target = -1;
          return 0;
        }
      } else if (battle2r === 1) {
        // 勇者被击退
        chara(arg0).invasion.回城标志 = 0;
        if (chara(arg0).invasion.状态 === 0) {
          if ((era.get(`cflag:${arg0}:505`) || 0) > 0) {
            chara(arg0).invasion.状态 = 5;
          } else {
            chara(arg0).invasion.状态 = 6;
          }
        }
        // NTRれたなら勇者討伐数を０に（CFLAG:1 == 9）
        if (chara(arg0).invasion.状态 === 9) {
          era.set(`cflag:${arg0}:505`, 0);
        }
        party_del(arg0);
        era_flag.target = -1; // TARGET = -1
        return 0;
      }
    }

    // === 迎击训练 ===
    if (
      chara(arg0).invasion.状态 === 3 &&
      (settings & 16) !== 0 &&
      (era.get('cflag:0:9') || 0) > 0
    ) {
      if (!quiet_routine && (settings & 32) !== 0) {
        era.print(`${leader_name}和怪物们进行了训练（经验值增加）`);
        await (era.version && era.version.engine !== undefined && typeof era.delay === 'function' ? era.delay(800) : era.waitAnyKey());
      }
      chara(arg0).dungeon.战斗经验 += era.get('cflag:0:9') || 0;
      // 訓練行動と合わせて1.5倍に増加（CFLAG:500 == 5）
      if ((era.get(`cflag:${arg0}:500`) || 0) === 5) {
        chara(arg0).dungeon.战斗经验 += Math.floor(
          (era.get('cflag:0:9') || 0) / 2,
        );
      }
    } else if (
      chara(arg0).invasion.状态 === 3 &&
      (era.get(`cflag:${arg0}:500`) || 0) === 5 &&
      (era.get('cflag:0:9') || 0) > 0
    ) {
      // 迎撃時の訓練行動
      if (!quiet_routine && (settings & 32) !== 0) {
        era.print(`${leader_name}和怪物们进行了训练（经验值增加）`);
        await (era.version && era.version.engine !== undefined && typeof era.delay === 'function' ? era.delay(800) : era.waitAnyKey());
      }
      chara(arg0).dungeon.战斗经验 += era.get('cflag:0:9') || 0;
    }

    // === 貞操帯のカギを探す（迎击者 CFLAG:49 == 1 且未找到）===
    const run_key_search = async () => {
    if (
      chara(arg0).invasion.状态 === 3 &&
      (era.get(`cflag:${arg0}:49`) || 0) === 1 &&
      (era.get(`cflag:${arg0}:50`) || 0) === 0
    ) {
      era.println();
      era.print(
        `探索${mapc}的时候，在洞穴角落里发现了发光的东西。${leader_name}在意地把它捡起来了。`,
      );
      await (era.version && era.version.engine !== undefined && typeof era.delay === 'function' ? era.delay(800) : era.waitAnyKey());
      // ELSEIF 链（RAND:2 掷选，首个命中后短路）——每个分支条件
      // 字面相同（RAND:2 == 0），ere 侧以顺序 if + 提前收尾等价改写：掷中
      // 即打印读键并结束，未掷中继续掷下一分支（与 ELSEIF 短路同语义）
      if (rand_n(2) === 0) {
        era.print(
          `……是个旧奖章么，这种东西没有价值啊。${leader_name}把它丢掉了。`,
        );
        await (era.version && era.version.engine !== undefined && typeof era.delay === 'function' ? era.delay(800) : era.waitAnyKey());
      } else {
        if (rand_n(2) === 0) {
          era.print(
            `……是个被压坏了的戒指么，想必是哪个被怪物袭击的牺牲者的吧。${leader_name}把它丢掉了。`,
          );
          await (era.version && era.version.engine !== undefined && typeof era.delay === 'function' ? era.delay(800) : era.waitAnyKey());
        } else {
          if (rand_n(2) === 0) {
            era.print(
              `……罐头的盖子么，这种东西没有价值啊。${leader_name}把它丢掉了。`,
            );
            await (era.version && era.version.engine !== undefined && typeof era.delay === 'function' ? era.delay(800) : era.waitAnyKey());
          } else {
            if (rand_n(2) === 0) {
              era.print(
                `……金属片啊，想必是铠甲或者盾牌的碎片吧。${leader_name}把它丢掉了。`,
              );
              await (era.version && era.version.engine !== undefined && typeof era.delay === 'function' ? era.delay(800) : era.waitAnyKey());
            } else {
              if (rand_n(2) === 0) {
                era.print('……注意到有细细的线连着诱导陷阱的机关！');
                await (era.version && era.version.engine !== undefined && typeof era.delay === 'function' ? era.delay(800) : era.waitAnyKey());
                era.print(
                  `但是机关却没有发动，似乎是时间久远已经坏掉了。${leader_name}咒骂着把它丢掉了。`,
                );
                await (era.version && era.version.engine !== undefined && typeof era.delay === 'function' ? era.delay(800) : era.waitAnyKey());
              } else {
                if (rand_n(2) === 0) {
                  era.print(
                    `……是脏了的钻戒吗。但是对${leader_name}来说，完全是多余的东西。`,
                  );
                  await (era.version && era.version.engine !== undefined && typeof era.delay === 'function' ? era.delay(800) : era.waitAnyKey());
                } else {
                  era.print(
                    `……没有看错，是那时候被${name_of(0)}丢掉的贞操带钥匙。${leader_name}终于找到了贞操带钥匙！`,
                  );
                  await (era.version && era.version.engine !== undefined && typeof era.delay === 'function' ? era.delay(800) : era.waitAnyKey());
                  era.print(
                    `${leader_name}带着陶醉的神情，郑重地把它放到怀里了……（${leader_name}拿着贞操带钥匙）`,
                  );
                  await (era.version && era.version.engine !== undefined && typeof era.delay === 'function' ? era.delay(800) : era.waitAnyKey());
                  chara(arg0).event.贞操带钥匙 = 1; // CFLAG:50 = 1（event 属主门面）
                  record_digest(arg0, 'idle', '寻获贞操带钥匙', { highlight: true });
                }
              }
            }
          }
        }
      }
    }
    };
    if (quiet_routine) {
      await with_quiet_dungeon_io(run_key_search);
    } else {
      await run_key_search();
    }

    // === 冒険の疲れ：气力 - RAND:6，队长与同伴 ===
    chara(arg0).dungeon.气力 -= rand_n(6);
    if (sidea > 0) {
      chara(sidea).dungeon.气力 -= rand_n(6);
    }
    if (sideb > 0) {
      chara(sideb).dungeon.气力 -= rand_n(6);
    }

    // === 状态判定（CALL check_status, ARG:0）===
    const run_status_and_retreat = async () => {
    const status = await check_status(arg0);

    // === 帰還するかどうか（撤退决议）===
    if (chara(arg0).invasion.回城标志 === 1) {
      // すでに帰還中である
      era.print(`${leader_name}在${mapc}内撤退（现在第${floor}层）`);
    } else {
      // 帰還フラグを立て、挫折した階層を記憶する
      const set_retreat = (target_floor) => {
        chara(arg0).invasion.回城标志 = 1; // CFLAG:507 = 1
        era.set(`cflag:${arg0}:520`, target_floor); // CFLAG:520 = …
      };
      if (sidea > 0 && sideb > 0) {
        // 双同伴队
        if (status[3] >= 1) {
          era.print(`有人濒死，${leader_name}决定后退。（现在第${floor}层）`);
          set_retreat(floor - 2);
        } else if (status[2] >= 2) {
          era.print(
            `大部分人重伤，${leader_name}决定后退。（现在第${floor}层）`,
          );
          set_retreat(floor - 2);
        } else if (status[1] >= 3) {
          era.print(`全员轻伤，${leader_name}决定后退。（现在第${floor}层）`);
          set_retreat(floor - 1);
        } else if (status[5] >= 2) {
          era.print(
            `全员身体状况不佳，${leader_name}决定后退。（现在第${floor}层）`,
          );
          set_retreat(floor - 1);
        } else {
          // 攻略を続ける
          era.print(
            `${leader_name}决定继续在${mapc}内前进……（现在第${floor}层）`,
          );
        }
      } else if (sidea > 0 || sideb > 0) {
        // 单同伴队
        if (status[3] >= 1) {
          era.print(`有人濒死，${leader_name}决定后退。（现在第${floor}层）`);
          set_retreat(floor - 2);
        } else if (status[2] >= 1 && status[1] >= 1) {
          era.print(`各种伤势，${leader_name}决定后退。（现在第${floor}层）`);
          set_retreat(floor - 2);
        } else if (status[5] >= 2) {
          era.print(
            `全员身体状况不佳，${leader_name}决定后退。（现在第${floor}层）`,
          );
          set_retreat(floor - 1);
        } else {
          era.print(
            `${leader_name}决定继续在${mapc}内前进……（现在第${floor}层）`,
          );
        }
      } else {
        // 单人队：本次返回的伤势档 × 素质，不读取任务槽 CFLAG:534。
        const injury_grade =
          status[3] || status[6]
            ? 4
            : status[2] || status[5]
              ? 3
              : status[1] || status[4]
                ? 2
                : 1;
        if (
          injury_grade >= 2 &&
          (era.get(`talent:${arg0}:10`) || 0) === 1
        ) {
          // 胆小的（TALENT:10）轻伤即撤
          era.print(
            `胆小的${leader_name}虽然只是受到轻伤，依然决定撤退。（现在第${floor}层）`,
          );
          set_retreat(floor - 1);
        } else if (injury_grade >= 3) {
          // 重伤了
          era.print(`${leader_name}重伤了，决定撤退。（现在第${floor}层）`);
          set_retreat(floor - 1);
        } else if (
          injury_grade === 4 &&
          ((era.get(`talent:${arg0}:12`) || 0) === 1 ||
            (era.get(`talent:${arg0}:161`) || 0) === 1)
        ) {
          // 坚毅的（TALENT:12 刚强 / 161）濒死才撤
          era.print(
            `坚毅的${leader_name}陷入濒死，迫不得已决定撤退了。（现在第${floor}层）`,
          );
          set_retreat(floor - 1);
        } else {
          era.print(
            `${leader_name}决定继续在${mapc}内前进……（现在第${floor}层）`,
          );
        }
      }

      // 防止后退过度（CFLAG:520 为 0 时钳到 1）
      if ((era.get(`cflag:${arg0}:520`) || 0) === 0) {
        era.set(`cflag:${arg0}:520`, 1);
      }
    }
    if (era.version && era.version.engine !== undefined && typeof era.delay === 'function') { await era.delay(800); }
    };
    if (quiet_routine) {
      await with_quiet_dungeon_io(run_status_and_retreat);
    } else {
      await run_status_and_retreat();
    }
  }
  // —— FOR TURN 循环结束（NEXT）——

  // === 戦闘後探索：1/3 の確率で受けるキャラが変わる ===
  let after_target;
  if (rand_n(3) === 0 && sidea > 0) {
    after_target = sidea;
  } else if (rand_n(2) === 0 && sideb > 0) {
    after_target = sideb;
  } else {
    after_target = arg0;
  }

  const run_post_explore = async () => {
  await dungeon_bitch_mod.dungeon_bitch(after_target, rand_n); // （真身 #184；rand_n 透传，迷宫与卖春共用随机源。模块对象不解构——测试可替换导出断言被调，enter-enemy 先例）
  await get_junk_item(after_target, rand_n); // （rand_n 透传；#469 e2e 确定性——缺省会落回 Math.random）

  // === 宝箱を見つける（侵攻中 2 且 RAND:4 == 0，各自判定）===
  if (chara(arg0).invasion.状态 === 2 && rand_n(4) === 0) {
    await equip_select(arg0, rand_n); // CALL equip_select（#174 真身）
  }
  if (sidea > 0 && chara(sidea).invasion.状态 === 2 && rand_n(4) === 0) {
    await equip_select(sidea, rand_n);
  }
  if (sideb > 0 && chara(sideb).invasion.状态 === 2 && rand_n(4) === 0) {
    await equip_select(sideb, rand_n);
  }

  // === アイテムの使用（CALL use_ex_item,"战斗后"）===
  await ex_item_mod.use_ex_item('战斗后', arg0, rand_n); // （A = ARG:0）
  if (sidea > 0) {
    await ex_item_mod.use_ex_item('战斗后', sidea, rand_n); // （A = SIDEA）
  }
  if (sideb > 0) {
    await ex_item_mod.use_ex_item('战斗后', sideb, rand_n); // （A = SIDEB）
  }

  // === 移動を反映（CFLAG:502 = D:20，队长与同伴）===
  chara(arg0).event.侵攻度 = walk20;
  if (sidea > 0) {
    chara(sidea).event.侵攻度 = walk20;
  }
  if (sideb > 0) {
    chara(sideb).event.侵攻度 = walk20;
  }

  // === 階層を反映（CFLAG:SIDE?:501 = FLOOR）===
  floor = chara(arg0).dungeon.侵攻阶层;
  if (sidea > 0) {
    chara(sidea).dungeon.侵攻阶层 = floor;
  }
  if (sideb > 0) {
    chara(sideb).dungeon.侵攻阶层 = floor;
  }

  // === 休憩フェイズ ===

  // 勇者に紛れ込んだ奴隷が暗躍します（同伴是迎击奴隶 3 时，
  // 熟睡后对同伴降善恶值）
  if (sidea > 0 && chara(sidea).invasion.状态 === 3) {
    era.print(
      `${name_of(sidea)}在大家都熟睡后开始了奇妙的仪式……（同伴的善良值-1）`,
    );
    await (era.version && era.version.engine !== undefined && typeof era.delay === 'function' ? era.delay(800) : era.waitAnyKey());
    karma(arg0, -1);
    if (sideb > 0) {
      karma(sideb, -1);
    }
  }
  if (sideb > 0 && chara(sideb).invasion.状态 === 3) {
    era.print(
      `${name_of(sideb)}在大家都熟睡后开始了奇妙的仪式……（同伴的善良值-1）`,
    );
    await (era.version && era.version.engine !== undefined && typeof era.delay === 'function' ? era.delay(800) : era.waitAnyKey());
    karma(arg0, -1);
    if (sidea > 0) {
      karma(sidea, -1);
    }
  }

  // 装備効果(キャンプ)（W:8 = 18）：RESULT > 0 且休憩位 0 → +1
  // （队长与同伴各自 equip_check；0 = 空槽，IF SIDEA > 0）
  for (const camper of [arg0, sidea, sideb]) {
    if (camper <= 0) {
      continue;
    }
    if (equip_check(camper, 18) > 0) {
      if (!(chara(camper).dungeon.休憩 & 1)) {
        chara(camper).dungeon.休憩 += 1;
      }
    }
  }

  // 装備効果(キャンプ禁止)（W:8 = 19）：休憩位 1 且 RESULT > 0 → -1
  for (const camper of [arg0, sidea, sideb]) {
    if (camper <= 0) {
      continue;
    }
    if (chara(camper).dungeon.休憩 & 1 && equip_check(camper, 19) > 0) {
      chara(camper).dungeon.休憩 -= 1;
    }
  }

  // 休憩演出（侵攻中 2、休憩位 1、FLOOR > 1）
  if (
    chara(arg0).invasion.状态 === 2 &&
    chara(arg0).dungeon.休憩 & 1 &&
    floor > 1
  ) {
    if ((settings & 32) !== 0) {
      era.println();
      era.drawLine();
      era.print(`${leader_name}躲起来休息。`); // PRINTFORMW
      await (era.version && era.version.engine !== undefined && typeof era.delay === 'function' ? era.delay(800) : era.waitAnyKey());
      era.drawLine();
      era.println();
    }
  }
  if ((settings & 32) !== 0) {
    era.println();
  }
  };
  if (quiet_routine) {
    await with_quiet_dungeon_io(run_post_explore);
  } else {
    await run_post_explore();
  }
  if (digest_on) {
    const end_fl = chara(arg0).dungeon.侵攻阶层 || 1;
    const st = chara(arg0).invasion.状态;
    if (st === 2 || st === 3 || st === 12) {
      record_digest(
        arg0,
        'move',
        chara(arg0).invasion.回城标志 === 1
          ? `第${end_fl}层撤退`
          : `第${end_fl}层探索`,
      );
    }
  }
  era_flag.target = -1; // TARGET = -1
  return 0;
}

/**
 * check_status 的单人判定段（队长 / 仲間A / 仲間B 的同构链）：
 * 按 HP/MP 百分比从严重到轻微返回 STATUS 槽位。
 * 伤势只用于本次队伍判定，不覆盖 CFLAG:534 的已接任务状态。
 *
 * @param {number} cid 角色
 * @param {number} mode MODE（非 0 时静默不打印）
 * @returns {number} STATUS 槽位（0 元气满满；1-6 为伤势档）
 */
function check_status_one(cid, mode) {
  const name = name_of(cid);
  const hp_pct = Math.floor(
    (chara(cid).dungeon.体力 * 100) / (era.get(`maxbase:${cid}:0`) || 0),
  );
  const wp_pct = Math.floor(
    (chara(cid).dungeon.气力 * 100) / (era.get(`maxbase:${cid}:1`) || 0),
  );
  // 阈值（S1_HP 60 / S1_MP 50 / S2_HP 35 / S2_MP 30 / S3_HP 20 /
  // S3_MP 10）保持不变；同一严重档先判 HP，再判 MP。
  if (hp_pct < 20) {
    if (!mode) {
      era.print(`${name}濒死。`);
    }
    return 3;
  }
  if (wp_pct < 10) {
    if (!mode) {
      era.print(`${name}气绝。`);
    }
    return 6;
  }
  if (hp_pct < 35) {
    if (!mode) {
      era.print(`${name}重伤。`);
    }
    return 2;
  }
  if (wp_pct < 30) {
    if (!mode) {
      era.print(`${name}头脑发昏。`);
    }
    return 5;
  }
  if (hp_pct < 60) {
    if (!mode) {
      era.print(`${name}轻伤。`);
    }
    return 1;
  }
  if (wp_pct < 50) {
    if (!mode) {
      era.print(`${name}身体抱恙。`);
    }
    return 4;
  }
  if (!mode) {
    era.print(`${name}元气满满。`);
  }
  return 0;
}

/**
 * check_status：队伍伤势判定。
 *
 * 从队长记忆（CFLAG:533）解析三人（自己是队长读自己的 531/532；自己是
 * 同伴则读队长的，且若自己占了同伴A 位则视角换成队长），对侵攻 / 迎击中
 * （CFLAG:1 == 2 || 3）的三人各走判定链，产出 8 槽 STATUS 数组。
 *
 * @param {number} arg0 队长（ARG:0）
 * @param {number} [mode] MODE（缺省 0；非 0 静默）
 * @returns {Promise<number[]>} RETURN STATUS,STATUS:1..STATUS:7（8 值）：
 *   [0]=STATUS:0（无消费）、[1]轻伤数、[2]重伤数、[3]濒死数、[4]身体抱恙
 *   数、[5]头脑发昏数、[6]气绝数、[7]评级
 */
async function check_status(arg0, mode = 0) {
  let sidea;
  let sideb;
  if ((era.get(`cflag:${arg0}:533`) || 0) === arg0) {
    // 自己是队长
    sidea = era.get(`cflag:${arg0}:531`) || 0;
    sideb = era.get(`cflag:${arg0}:532`) || 0;
  } else {
    // 视角换队长；自己占同伴位时把自己换成队长号
    const leader = era.get(`cflag:${arg0}:533`) || 0;
    sidea = era.get(`cflag:${leader}:531`) || 0;
    sideb = era.get(`cflag:${leader}:532`) || 0;
    if (sidea === arg0) {
      sidea = leader;
    }
    if (sideb === arg0) {
      sideb = leader;
    }
  }

  // varset STATUS
  const status = [0, 0, 0, 0, 0, 0, 0, 0];

  const place = chara(arg0).invasion.状态;
  if (place === 2 || place === 3) {
    // 队长
    status[check_status_one(arg0, mode)] += 1;
    // 仲間A
    if (sidea > 0) {
      status[check_status_one(sidea, mode)] += 1;
    }
    // 仲間B
    if (sideb > 0) {
      status[check_status_one(sideb, mode)] += 1;
    }
  }

  // 队伍当前状态评级：基础分0|元气满满+0|轻伤+1|身体抱恙+1|
  // 重伤+3|头脑发昏+2|濒死+4|气绝+4
  status[7] =
    status[1] +
    status[2] +
    status[3] * 4 +
    status[4] * 3 +
    status[5] * 2 +
    status[6] * 4;
  // RETURN STATUS,STATUS:1..STATUS:7
  return status;
}

/**
 * get_junk_item：换金财物入手。
 *
 * 计算式：100 + 等级 × RAND(√(魔王等级 + 等级 + 1))；素质补正
 * （好奇心 +10 / 为钱而来 +20 / 霍比特·矮人 +30 / 盗贼 1.5 倍）后乘当前
 * 阶层（CFLAG:501），下限 1，累入 CFLAG:581（掠夺的换金前金品）。
 *
 * @param {number} cid 角色（ARG）
 * @param {(n: number) => number} [rand] RAND:N 随机源（缺省均匀随机）
 * @returns {Promise<number>} 恒 return 0
 */
async function get_junk_item(cid, rand) {
  const rand_n = rand ?? default_rand;
  // CFLAG:MASTER:9 魔王等级（MASTER 恒角色 0）；SQRT 整数平方根
  const master_lv = era.get('cflag:0:9') || 0;
  const lv = era.get(`cflag:${cid}:9`) || 0;
  let local = 100 + lv * rand_n(Math.floor(Math.sqrt(master_lv + lv + 1)));

  // 好奇心ボーナス（TALENT:23）
  if (era.get(`talent:${cid}:23`)) {
    local += 10;
  }
  // 金のためボーナス（TALENT:316 成为勇者的契机 == 2）
  if ((era.get(`talent:${cid}:316`) || 0) === 2) {
    local += 20;
  }
  // ホビット（種族 TALENT:314 == 10）・ドワーフ（== 11）+30
  if (
    (era.get(`talent:${cid}:314`) || 0) === 10 ||
    (era.get(`talent:${cid}:314`) || 0) === 11
  ) {
    local += 30;
  }
  // 盗賊は収入が多い（1.5倍；TALENT:203）
  if (era.get(`talent:${cid}:203`)) {
    local += Math.floor(local / 2);
  }

  // LOCAL *= CFLAG:ARG:501（阶层）
  local *= chara(cid).dungeon.侵攻阶层;

  // SIF LOCAL < 1 → 1
  if (local < 1) {
    local = 1;
  }
  if (((era.get('flag:5') || 0) & 32) !== 0) {
    era.print(`${name_of(cid)}找到了价值${local}的财物。`);
    if (era.version && era.version.engine !== undefined && typeof era.delay === 'function') { await era.delay(800); }
  }

  // CFLAG:ARG:581 += LOCAL（dungeon 属主域内）
  era.set(`cflag:${cid}:581`, (era.get(`cflag:${cid}:581`) || 0) + local);
  return 0;
}

/**
 * get_down_enemy：勇者陷落时的初始化与资金入手。
 *
 * 本函数曾被同名旧版主入口遮蔽而不可达——**判定为复制粘贴事故、决定复活**
 * （判断依据：旧版恰缺 2015 三轮补丁特征，含本函数消费的 CFLAG:580/581/582
 * 勇者资产的完整链路）。已接上全部 9 处调用点。
 *
 * @param {number} arg0 陷落的勇者（ARG:0）
 * @returns {Promise<number>} 恒 return 0
 */
async function get_down_enemy(arg0) {
  // 【悬赏】抓获一名闯入者（陷阱/设施/迎击战等所有来源共用本函数）
  await call_handler('quest:report', 'trap_catch');
  // 【实绩】打倒勇者跨周目持久累计（覆盖地下城魔物/陷阱/设施与迎击 battle2r===2）
  call_handler('ach:counter_win', 1);
  // 善悪値 <= -150 且侵攻中 → 投诚；否则被抓住
  const is_defected =
    chara(arg0).chara.善恶值 <= -150 && chara(arg0).invasion.状态 === 2;
  const g_digest_on = is_digest_active();
  const g_mode = g_digest_on ? get_dungeon_report_mode() : 'full';
  // 充公随身所持金（CFLAG:580）+ 地下城未换金财物（CFLAG:581）：
  // 默认没收 50%（total>=1 保底 1G），持有霸权天赋 5A【销金魔窟】时 100% 全额没收。
  let full_loot = false;
  try {
    if (require('#/chara/maou-sovereign-talent').has_maou_talent('5A')) {
      full_loot = true;
    }
  } catch (_) {
    log_caught_error('dungeon/dungeon:get_down_enemy', _);
  }
  const cash = Math.max(0, chara(arg0).dungeon.所持金 || 0);
  const junk = Math.max(0, era.get(`cflag:${arg0}:581`) || 0);
  const total_assets = cash + junk;
  const gain =
    total_assets <= 0
      ? 0
      : full_loot
        ? total_assets
        : Math.max(1, Math.floor(total_assets * 0.5));
  if (gain > 0) {
    era_flag.money += gain;
    era_exflag.legit_money += gain;
  }
  if (!g_digest_on || g_mode === 'full') {
    if (is_defected) {
      era.print(`${name_of(arg0)}背叛了使命，向魔王军投诚了……`);
    } else {
      era.print(`${name_of(arg0)}被抓住了……`);
    }
    if (gain > 0) {
      era.print(`没收了其随身财物，获得${gain}G！`);
    } else {
      era.print('但从其身上没搜出任何值钱的财物。');
    }
    if (era.version && era.version.engine !== undefined && typeof era.delay === 'function') { await era.delay(800); }
  } else if (g_mode === 'smart') {
    const loot_str = gain > 0 ? `充公 ${gain}G！` : '身无分文。';
    era.print(
      is_defected
        ? `【投诚】${name_of(arg0)}背叛了使命向魔王军投诚，${loot_str}`
        : `【俘获】${name_of(arg0)}被生擒押入地牢，${loot_str}`,
      { color: '#ff9966', fontWeight: 'bold' },
    );
  }
  record_digest(
    arg0,
    'capture',
    is_defected
      ? gain > 0 ? `投诚魔王军(充公${gain}G)` : '投诚魔王军(身无分文)'
      : gain > 0 ? `被生擒(充公${gain}G)` : '被生擒(身无分文)',
    { highlight: true },
  );
  // 资产双槽复位与新人标志
  chara(arg0).dungeon.所持金 = 0; // CFLAG:580 = 0
  era.set(`cflag:${arg0}:581`, 0); // CFLAG:581 = 0
  chara(arg0).invasion.新人 = 1; // CFLAG:506 = 1
  chara(arg0).invasion.回城标志 = 0; // CFLAG:507 = 0
  return 0;
}

module.exports = {
  run_dungeon,
  bedroom_battle_male,
  check_status,
  check_status_one,
  get_junk_item,
  get_down_enemy,
  // 三支战斗侧消费的域内存根（#175 起 dungeon-battle/-battle2 经模块对象
  // 引用——本文件单点导出）。#177 起增补
  // campaign_room（dungeon-room.js 战役分支的延迟 require 同款）
  karma,
  add_ex_item: ex_item_mod.add_ex_item,
  use_ex_item: ex_item_mod.use_ex_item,
  campaign_room,
  campaign_quest,
  campaign_ending,
  // 战役 1「赤蛮咒森」的族实例（#469）：page-campaign-1.js 向这四个族
  // register(1, ...)，本文件只声明、不参与注册
  campaign_room_family,
  campaign_quest_family,
  campaign_story_family,
  campaign_ending_family,
};

register_handler('dungeon:check_status', check_status);
register_handler('dungeon:campaign_room', (...args) =>
  (module.exports.campaign_room || campaign_room)(...args),
);
register_handler('dungeon:karma', (...args) =>
  (module.exports.karma || karma)(...args),
);
register_handler('dungeon:add_ex_item', (...args) =>
  (module.exports.add_ex_item || ex_item_mod.add_ex_item)(...args),
);
register_handler('dungeon:use_ex_item', (...args) =>
  (module.exports.use_ex_item || ex_item_mod.use_ex_item)(...args),
);
register_handler('dungeon:get_junk_item', (...args) =>
  (module.exports.get_junk_item || get_junk_item)(...args),
);
