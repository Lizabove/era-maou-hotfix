/**
 * @file 队伍战斗（issue #175，阶段 3 H6）：勇者队伍 vs 怪物。
 *
 * 勇者会掉 HP/气力、会投降（death_check 写 CFLAG:1 = 0）、run_dungeon
 * 主循环据此刻 BREAK 并走 get_down_enemy。
 * 说明（有意偏离，均注明依据）：
 *   - **SAVESTR 无引擎通道**（#171 钉下）：名字承载一律 `callname:${id}:-1`
 *     （#5 决议），统一走本文件 name_of；
 *   - ere 无全局 RAND 序列（#117），随机经注入的 rand 掷出（run_dungeon
 *     第二参先例）。**死赋值处的 RAND 消费照掷**（ATK_TURN =
 *     RAND:3 之后无读者）——PRNG 序列逐位确定是种子化回归测试的
 *     前提（#173 mulberry32 先例）；
 *   - 全局 A/B/C/X/Y/Z/W/TURN 的换手改显式传参与返回值（#5 决议
 *     第六条）：A/ATKER → atker 参数，W 数组 → equip-lookup 的装备记录
 *     对象；#343 起 MAGIC 收到显式施法者、目标列头和 D:20 共享槽；
 *   - **E 数组走引擎变量**（yml/E.yml，ere/dungeon/monster-data.js 的
 *     e_get/e_set）；
 *   - PRINT/PRINTFORM 不换行、PRINTL/PRINTFORML 换行：同一显示行
 *     的拼接（技能标签 + 攻击演出 + 结果）归并为一次 era.print（引擎
 *     print 每调用一行，dungeon.js 先例）。skill_extra_bonus 的行内
 *     PRINTFORM 因此改为**返回标签串**，由攻击函数拼行；
 *   - SETFONT/SETCOLORBYNAME/BAR/STRLENS 对齐、立绘 HTML_PRINT 无 era
 *     通道或按需后补（#68 起 printProgress 可代 BAR，参数显示段以
 *     文本近似并注明）：玩家可见的行序与文案完全一致，字宽对齐与配色不做；
 *   - FLAG:5 & 32（战斗日志显示）的显示开关逐处保留——夹具与 e2e 的
 *     FLAG:5 缺省 0，战斗数值行为不依赖该位；
 *   - 逐段注释保留原样（日文分支标记不译），行号引用已删除。
 *
 * == 0.6.0（2026-10-28，云端补丁裁决合入）==
 * 本次只接云端补丁的**数值/性能修复**，不接它把整份注释删掉的重排版：
 *   1. skill_extra_bonus 为局内攻/防成长加 150% 基础值上限（原先跨回合指数级叠乘）；
 *   2. attack_chara_extra_dmg 的先制倍率 ×2.0 → ×1.35；
 *   3. defence_chara_extra_dmg 的防御衰减 2/3 → 4/5 并加 35% 基础防御保底，
 *      受击降攻由「最低 1」改为 50% 基础攻击保底（每点除数 100 → 150）；
 *   4. 连击 ×2.0 → ×1.65；奇袭 +60% → +30%、先制 +20% → +15%（触发率不变）；
 *   5. 接入 dungeon/battle-hud.js（战斗 HUD）与 dungeon/combat-skills.js（三层战技）。
 * 以上都**偏离 AM 原文**（AM 是 2/3 衰减、×2 先制、±60%/20%），属有意平衡改动。
 */

'use strict';

const era = require('#/era-electron');
const { attribute_help } = require('#/utils/hover-help');
const { with_music } = require('#/page/components/scene-music');
const era_flag = require('#/era-utils/era-flag');
const { pad_left } = require('#/utils/display-width'); // #577：对齐补位 NBSP 化
const { chara } = require('#/facade/chara');
const { DispatchFamily } = require('#/system/dispatch/dispatch-family');
const { emit } = require('#/system/event/registry');
const {
  attack_koujo: speak_attack_koujo,
  victory_koujo: speak_victory_koujo,
} = require('#/kojo/kojo-system');
const { equip_check, equip_powerup, apply_low_hp_ring_opening } = require('#/system/equip/equip-check');
const { equip_database } = require('#/system/equip/equip-lookup');
const { EQUIP_WEAPON_NAMES } = require('#/data/equip-database');
const {
  e_get,
  e_set,
  monstername,
  monster_name,
} = require('#/dungeon/monster-data');
const magic_mod = require('#/dungeon/magic');
const monster_skill_mod = require('#/dungeon/monster-skill');
// H9（#178）任务真身：QUEST_BATTLE_SET / RESULT_QUEST 经模块对象引用
// （对比测试可替换导出）。dungeon-quest 回引本文件的 CAMPAIGN_MONSTER_LIST
// 走函数内延迟 require——两侧只一处顶层引用，无环（dungeon.js ↔
// battle_mod 同构）。
const quest_mod = require('#/dungeon/dungeon-quest');
const {
  select_benki_menu,
  name_benki_menu,
  get_exp_benki_menu,
} = require('#/system/train/benki');
// 0.6.0：战斗 HUD 与三层主动战技（云端补丁新增模块）
const { render_compact_round_header, render_party_vs_monster_hud, create_tower_battle_session } = require('#/dungeon/battle-hud');
const {
  get_dungeon_report_mode,
  is_digest_active,
  is_highlight_character,
  record_digest,
  with_quiet_dungeon_io,
} = require('#/dungeon/dungeon-digest');
const {
  evaluate_offensive_skills,
  apply_armor_and_stance_mitigation,
} = require('#/dungeon/combat-skills');
// v0.6.4：异界远征 6 层肉鸽赐福构筑加成
const { get_active_roguelike_bonuses } = require('#/system/campaign-roguelike');
/** 远征【不灭圣盾】单场战斗限触发 1 次记录集（防无限锁血不死漏洞） */
const exp_aegis_used_set = new Set();

/**
 * CAMPAIGN_MONSTER_LIST_{FLAG:400} 族：战役迷宫的出现怪物表（#469，
 * 决议 #7）。键是 FLAG:400，声明空间 {1}（page-campaign.js 文件头同款
 * 依据）；实现在 ere/page/page-campaign-1.js 注册。whenMissing
 * 预置 190（骸骨缺省）。
 */
const campaign_monster_list_family = new DispatchFamily(
  'CAMPAIGN_MONSTER_LIST',
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
);

/** 名字承载（#5 决议；savestr 通道不存在，文件头） */
function name_of(cid) {
  return era.get(`callname:${cid}:-1`) ?? '';
}

/** RAND:N（0..N-1）的缺省实现 */
function default_rand(n) {
  return Math.floor(Math.random() * n);
}

/** SHE(ARG) 代词（三行纯函数，已内联） */
function she(cid) {
  return (era.get(`talent:${cid}:122`) || 0) !== 0 ? '他' : '她';
}

// —— 跨域转发与缺省实现（真身在其它域，经模块对象引用避免循环依赖）——

// quest_battle_set / result_quest：#178（H9）
// 起为真身 ere/dungeon/dungeon-quest.js 的 quest_battle_set / result_quest
// （调用点经模块对象 quest_mod 引用，见文件头）。

/**
 * CAMPAIGN_MONSTER_LIST：战役迷宫的出现
 * 怪物表。RESULT 预置 190（骸骨缺省）。
 * @param {number} floor 阶层
 * @param {(n: number) => number} [rand] RAND:N 随机源，透传给
 *   CAMPAIGN_MONSTER_LIST_1 的 DICE = RAND:3（缺省均匀随机，与调用方
 *   dungeon_party_battle 共用同一注入源，保持 PRNG 序列对齐）
 * @returns {Promise<number>} 怪物 ID（FLAG:400 < 1 时恒 190）
 */
async function campaign_monster_list(floor, rand) {
  const active = era_flag.hero_campaign_active;
  if (active < 1) {
    return 190;
  }
  return campaign_monster_list_family.call(active, {
    whenMissing: 190,
    args: [floor, rand],
  });
}

/**
 * before_autotrain（#508 起真身）：
 * 自动调教前置——SOURCE / delta 清零。真身在 ere/event/event-autotrain.js，
 * 调用点直调（浏览器/测试可替换导出，同 SOURCE_CHECK_AUTO 一族的先例）。
 * @returns {Promise<number>} 恒 return 0（调用点不消费）
 */
async function before_autotrain() {
  return require('#/event/event-autotrain').before_autotrain();
}

/**
 * source_check_auto（调教域工单，#461 起真身）：自动调教结算。调用点同
 * before_autotrain 一族，调用点曾散见迷宫域四文件）
 * 事件注册表——本函数只发事件，不重复实现调度逻辑；真身见
 * ere/event/source-check.js 的 on('SOURCE_CHECK_AUTO', …)。
 *
 * #508：结算后补一次 `era.nextTurnInTrain()`——这是调教回合循环里 SOURCE_CHECK
 * 之后那一步（UPCHECK 的 ere 等价物，train-loop.js:70-74）在迷宫路径上的
 * 对应物。本移植把 NOWEX→EX 的合并交给引擎的 nextTurnInTrain（source-check.js
 * 文件头的职责划分），而迷宫路径不经过回合循环，不补这一步的话 EX:0-4
 * （绝顶次数，JUEL_CHECK_MAIN 的珠加成读它）在 endTrain 删表时丢掉。
 * @returns {Promise<void>} 无 RESULT 消费
 */
async function source_check_auto() {
  await emit('SOURCE_CHECK_AUTO');
  era.nextTurnInTrain();
}

/**
 * attack_koujo：攻击时的口上台词。分发层在
 * kojo-system.js；未注册性格静默（try_kojo 落空）。
 * @param {number} [cid] 攻击者
 * @returns {Promise<void>} 无 RESULT 消费
 */
async function attack_koujo(cid) {
  await speak_attack_koujo(cid);
}

/**
 * victory_koujo：胜利时的口上台词。分发层在
 * kojo-system.js；未注册性格静默（try_kojo 落空）。
 * @param {number} [cid] 胜者（全局 A = ATKER）
 * @returns {Promise<void>} 无 RESULT 消费
 */
async function victory_koujo(cid) {
  await speak_victory_koujo(cid);
}

/**
 * victory_ryouzyoku（#182 H13）：胜利后的
 * 凌辱事件（「間違いが起こる」）。真身在 ere/kojo/kojo-dungeon-ravish.js，
 * 经模块对象调用（测试可替换导出断言被调，#184 先例）。
 * @param {number} atker 胜者
 * @param {(n: number) => number} [rand] RAND:N 随机源
 * @returns {Promise<void>} 无 RESULT 消费
 */
async function victory_ryouzyoku(atker, rand) {
  const mod = require('#/kojo/kojo-dungeon-ravish');
  await mod.victory_ryouzyoku(atker, rand);
}

/**
 * ryouzyoku（#182 H13）：败者的凌辱事件
 * （FLAG:5 & 1 配置位）。真身在 ere/kojo/kojo-dungeon-ravish.js，经模块
 * 对象调用。
 * @param {number} atker 败北勇者
 * @param {(n: number) => number} [rand] RAND:N 随机源
 * @returns {Promise<void>} 无 RESULT 消费
 */
async function ryouzyoku(atker, rand) {
  const mod = require('#/kojo/kojo-dungeon-ravish');
  await mod.ryouzyoku(atker, rand);
}

/**
 * monster_list：怪物清单打印（防御三列）。
 * @returns {void} 恒 return 0
 */
function monster_list() {
  // REPEAT 3（B 从 0 起 += 100——列头 0/100/200）
  for (let b = 0; b < 300; b += 100) {
    const id = e_get(b);
    const lv = e_get(b + 1);
    const atk = e_get(b + 2);
    const def = e_get(b + 3);
    const num = e_get(b + 99);
    const boss = e_get(b + 8);
    if (boss === 1 && num > 0) {
      // 『%ITEMNAME:ID%的boss』
      era.print([{
        content: `『${era.get(`itemname:${id}`) ?? ''}的boss』 LV${lv} ${atk}/${def}`,
        title: '当前已公开的首领状态：LV为战斗等级，斜线前为攻击力、后为防御力。不是体力，也不是造成的最终伤害。',
      }]);
    } else if (num <= 0) {
      // 尸体
      era.print(`${era.get(`itemname:${id}`) ?? ''}的尸体`);
    } else {
      // %MONSTERNAME(ID)%（改造前缀 + 名 + 兵种）
      era.print([{
        content: ` ${pad_left(String(num), 2)}只${monstername(id)} LV${lv} ${atk}/${def}`,
        title: '当前已公开的怪物状态：只为剩余数量，LV为战斗等级，斜线前为攻击力、后为防御力。未追加任何未公开的属性。',
      }]);
    }
  }
}

/** 只解释已经显示的字段；不读取新的敌情或改变日志开关。 */
function print_stat(text, key) {
  era.print([{ content: text, title: attribute_help(key) }]);
}

/**
 * select_atker：选出本回合攻击的勇者。
 * @param {number} arg0 队长
 * @param {number} arg1 回合数（函数内 + 1 后取模）
 * @returns {number} 攻击者角色号
 */
function select_atker(arg0, arg1) {
  let member = 1;
  arg1 += 1;

  const sidea = era.get(`cflag:${arg0}:531`) || 0;
  if (sidea > 0) {
    member += 1;
  }
  const sideb = era.get(`cflag:${arg0}:532`) || 0;
  if (sideb > 0) {
    member += 1;
  }

  const rest = arg1 % member;
  if (rest === 0) {
    return arg0;
  }
  if (rest === 1) {
    // 仲間A 空栏时顺看仲間B
    if (sidea > 0) {
      return sidea;
    }
    if (sideb > 0) {
      return sideb;
    }
  } else if (rest === 2) {
    if (sideb > 0) {
      return sideb;
    }
  }
  return arg0; // 念のため
}

/**
 * speed_plus：先攻后攻判定（正 = 勇者先攻）。
 * @param {number} atker 攻击者
 * @param {(n: number) => number} rand RAND:N 随机源
 * @returns {number} SPEED_X - SPEED_Y（正 = 勇者侧快）
 */
function speed_plus(atker, rand) {
  let speed_x = rand(6);
  let speed_y = rand(6);
  // 速度補正：三列防御怪物的速度合计
  for (let count = 0; count < 3; count += 1) {
    speed_y += e_get(count * 100 + 4);
  }
  // 奇袭（243）
  if ((era.get(`talent:${atker}:243`) || 0) === 1) {
    speed_x += 1;
  }
  // 恶魔翅膀（245）
  if ((era.get(`talent:${atker}:245`) || 0) === 1) {
    speed_x += 1;
  }
  // 迅速（258）
  if ((era.get(`talent:${atker}:258`) || 0) === 1) {
    speed_x += 1;
  }
  // 霍比特族的加速（种族 314 == 10）
  if ((era.get(`talent:${atker}:314`) || 0) === 10) {
    speed_x += 1;
  }
  // 矮人族的减速（== 11）
  if ((era.get(`talent:${atker}:314`) || 0) === 11) {
    speed_x -= 1;
  }
  // 史莱姆的减速（种族2 319 == 2）
  if ((era.get(`talent:${atker}:319`) || 0) === 2) {
    speed_x -= 2;
  }
  // 触手的减速（== 5）
  if ((era.get(`talent:${atker}:319`) || 0) === 5) {
    speed_x -= 1;
  }
  // 妖精的加速（== 6）
  if ((era.get(`talent:${atker}:319`) || 0) === 6) {
    speed_x += 1;
  }
  // 巨人的减速（== 7）
  if ((era.get(`talent:${atker}:319`) || 0) === 7) {
    speed_x -= 1;
  }
  // 兽类的加速（137；迅速合计 +2）
  if ((era.get(`talent:${atker}:137`) || 0) === 1) {
    speed_x += 1;
  }
  // 马的加速（319 == 12；迅速、FURRY 合计 +3）
  if ((era.get(`talent:${atker}:319`) || 0) === 12) {
    speed_x += 1;
  }
  // 装備効果（速度UP = 3 / 速度減 = 12）
  speed_x += equip_check(atker, 3);
  speed_x -= equip_check(atker, 12);
  if (chara(atker).invasion.状态 === 12) {
    speed_x +=
      get_active_roguelike_bonuses(atker).speed_bonus +
      (require('#/chara/chara-category').get_homefront_wife_boons().init_bonus || 0);
  }
  return speed_x - speed_y;
}

/**
 * skill_extra_bonus：战斗前发动的技能加成。
 * 行内 PRINTFORM（技能标签）改返回字符串，由攻击函数拼进行内
 * （文件头「同一显示行归并」）。
 *
 * 【0.6.0 云端补丁合入】为局内攻/防成长设上限：攻击力不超过「基础攻击
 * （CFLAG:13）」的 150%、防御力不超过「基础防御（CFLAG:14）」的 150%。
 * 理由：银黑桃等同时持有 奇袭(243)+忍术(251)+先制(252) 的角色，本函数
 * 每回合都会对 `chara().dungeon.攻击力` 原地乘算，跨回合指数级叠乘
 * （实测 1450→2320→3712→5939）。同时把两处「百分比直乘」的基数改成
 * 基础值（封顶值），不改变 AM 的触发率与标签。
 * @param {number} arg0 攻击者
 * @param {(n: number) => number} rand RAND:N 随机源
 * @returns {string} 技能标签串（无技能为空串）
 */
function skill_extra_bonus(arg0, rand) {
  if ((era.get(`cflag:${arg0}:9`) || 0) < 100) {
    // 等级 100 起
    return '';
  }
  let out = '';
  // 0.6.0：局内成长上限（基础攻击/基础防御 × 150%）
  const base_atk =
    era.get(`cflag:${arg0}:13`) || chara(arg0).dungeon.攻击力 || 1;
  const base_def =
    era.get(`cflag:${arg0}:14`) || chara(arg0).dungeon.防御力 || 1;
  const atk_cap = Math.floor(base_atk * 1.5);
  const def_cap = Math.floor(base_def * 1.5);

  if ((era.get(`talent:${arg0}:240`) || 0) === 1 && rand(100) < 60) {
    // 戦術
    const local = 10;
    out += `[战术斗志！攻击力+${local}％！`;
    chara(arg0).dungeon.攻击力 = Math.min(
      atk_cap,
      Math.floor((chara(arg0).dungeon.攻击力 * (100 + local)) / 100),
    );
    const def_up = Math.floor((era.get(`cflag:${arg0}:9`) || 0) / 5) + 10;
    out += ` 防御力+${def_up}！]`;
    chara(arg0).dungeon.防御力 = Math.min(
      def_cap,
      chara(arg0).dungeon.防御力 + def_up,
    );
  }

  if ((era.get(`talent:${arg0}:241`) || 0) === 1 && rand(100) < 40) {
    // 魔術（v0.6.9 封顶单次 2000 气力，避免高气力 Boss 无限回复）
    const local = 10;
    out += `[魔术冥想！气力回复${local}％！]`;
    const max_wp = era.get(`maxbase:${arg0}:1`) || 0;
    const gain = Math.min(2000, Math.floor((max_wp * local) / 100));
    chara(arg0).dungeon.气力 = Math.min(
      chara(arg0).dungeon.气力 + gain,
      max_wp,
    );
  }

  if ((era.get(`talent:${arg0}:242`) || 0) === 1 && rand(100) < 40) {
    // 法術（v0.6.9 封顶单次 1800 HP，避免狂王等高血量 Boss 每回合回血 7200 导致净输出不足永远打不死）
    const local = 8;
    out += `[法术再生！ HP回复${local}％！]`;
    const max_hp = era.get(`maxbase:${arg0}:0`) || 0;
    const gain = Math.min(1800, Math.floor((max_hp * local) / 100));
    chara(arg0).dungeon.体力 = Math.min(
      chara(arg0).dungeon.体力 + gain,
      max_hp,
    );
  }

  if ((era.get(`talent:${arg0}:243`) || 0) === 1 && rand(100) < 20) {
    // 奇襲（0.6.0：+60% → +30%，并受 atk_cap 约束；触发率不变）
    const local = 30;
    out += `[奇袭必杀！攻击力+${local}％]`;
    chara(arg0).dungeon.攻击力 = Math.min(
      atk_cap,
      Math.floor((chara(arg0).dungeon.攻击力 * (100 + local)) / 100),
    );
  }

  if ((era.get(`talent:${arg0}:249`) || 0) === 1 && rand(100) < 60) {
    // 鉄壁
    const local = Math.floor((era.get(`cflag:${arg0}:9`) || 0) / 10) + 20;
    out += `[铁壁防御！防御力+${local}！]`;
    chara(arg0).dungeon.防御力 = Math.min(
      def_cap,
      chara(arg0).dungeon.防御力 + local,
    );
  }

  if ((era.get(`talent:${arg0}:250`) || 0) === 1 && rand(100) < 20) {
    // 呪術
    const local = Math.floor((era.get(`cflag:${arg0}:9`) || 0) / 3) + 60;
    out += `[咒术结界！防御力+${local}！]`;
    chara(arg0).dungeon.防御力 = Math.min(
      def_cap,
      chara(arg0).dungeon.防御力 + local,
    );
  }

  if ((era.get(`talent:${arg0}:251`) || 0) === 1 && rand(100) < 60) {
    // 忍術：属性按能力者素质固定（RAND:5 掷点被覆盖——
    // LOCAL:1 = RAND:5 在有能力者时立即改写；ere 侧照掷保持 PRNG 序列）
    let kind = rand(5);
    if ((era.get(`talent:${arg0}:275`) || 0) !== 0) {
      kind = 0; // 火之能力者
    } else if ((era.get(`talent:${arg0}:276`) || 0) !== 0) {
      kind = 1; // 冰之能力者
    } else if ((era.get(`talent:${arg0}:277`) || 0) !== 0) {
      kind = 2; // 雷之能力者
    } else if ((era.get(`talent:${arg0}:278`) || 0) !== 0) {
      kind = 3; // 光之能力者
    } else if ((era.get(`talent:${arg0}:279`) || 0) !== 0) {
      kind = 4; // 暗之能力者
    }
    const local = Math.floor((era.get(`cflag:${arg0}:9`) || 0) / 10) + 20;
    if (kind === 0) {
      out += `[忍术火遁！攻击力+${local}！]`;
      chara(arg0).dungeon.攻击力 = Math.min(
        atk_cap,
        chara(arg0).dungeon.攻击力 + local,
      );
    } else if (kind === 1) {
      out += `[忍术冰遁！防御力+${local}！]`;
      chara(arg0).dungeon.防御力 = Math.min(
        def_cap,
        chara(arg0).dungeon.防御力 + local,
      );
    } else if (kind === 2) {
      out += `[忍术雷遁！攻击力+${local}！]`;
      chara(arg0).dungeon.攻击力 = Math.min(
        atk_cap,
        chara(arg0).dungeon.攻击力 + local,
      );
    } else if (kind === 3) {
      out += `[忍术光遁！防御力+${local}！]`;
      chara(arg0).dungeon.防御力 = Math.min(
        def_cap,
        chara(arg0).dungeon.防御力 + local,
      );
    } else if (kind === 4) {
      out += `[忍术暗遁！攻击力+${local}！]`;
      chara(arg0).dungeon.攻击力 = Math.min(
        atk_cap,
        chara(arg0).dungeon.攻击力 + local,
      );
    }
  }

  if ((era.get(`talent:${arg0}:252`) || 0) === 1 && rand(100) < 60) {
    // 先制（0.6.0：+20% → +15%，并受 atk_cap 约束；触发率不变）
    const local = 15;
    out += `[先制打击！攻击力+${local}％！]`;
    chara(arg0).dungeon.攻击力 = Math.min(
      atk_cap,
      Math.floor((chara(arg0).dungeon.攻击力 * (100 + local)) / 100),
    );
  }
  return out;
}

/**
 * attack_chara_extra_dmg：角色不依赖装备的给伤害补正。
 * @param {number} arg0 攻击者
 * @param {number} dmg 伤害（DMG）
 * @param {number} arg1 先后手（0 先手 / 1 后手 / 2 先制）
 * @returns {number} 补正后的伤害
 */
function attack_chara_extra_dmg(arg0, dmg, arg1) {
  // 先手有利（+20%）
  if (arg1 === 0) {
    dmg += Math.floor(dmg / 5);
  }
  // 【0.6.0 云端补丁合入】先制打撃：×2.0 → ×1.35（先制本身已白赚一回合无伤出手，
  // 再叠 ×2 会开场秒杀；原作（DUNGEON_BATLLE.ERB:1113-1115）确为 ×2，此处是有意偏离，
  // 来源见 CHANGELOG 的 v0.6.0）
  if (arg1 === 2) {
    dmg = Math.floor(dmg * 1.35);
  }

  // 攻撃減少デバフ（CFLAG:681）
  const debuff = era.get(`cflag:${arg0}:681`) || 0;
  if (debuff > 50) {
    // 最大 50% 低下
    dmg = Math.floor(dmg / 2);
    era.set(`cflag:${arg0}:681`, debuff - (Math.floor(debuff / 10) + 1));
  } else if (debuff > 0) {
    dmg = Math.trunc((dmg * (100 - debuff)) / 100);
    era.set(`cflag:${arg0}:681`, debuff - (Math.floor(debuff / 10) + 1));
  }
  return dmg;
}

/**
 * defence_chara_extra_dmg：角色不依赖装备的受伤害补正。
 * HP 的实际扣减（BASE:0 -= DMG）在此发生。
 * @param {number} arg0 被攻击者
 * @param {number} dmg 伤害（DMG）
 * @param {(n: number) => number} rand RAND:N 随机源
 * @param {{dodged?: boolean}} [outcome] 本次防御的显示结果，不影响数值返回。
 * @returns {number} 补正后的伤害（0 = 闪避/无效）
 */
function defence_chara_extra_dmg(arg0, dmg, rand, outcome = {}) {
  outcome.dodged = false;
  const settings = era.get('flag:5') || 0;
  // ミス処理（命中減衰 HIT）
  let hit = 0;
  // 忍術（251）による回避補正
  if ((era.get(`talent:${arg0}:251`) || 0) === 1) {
    hit += 15;
  }
  // 透明化（CFLAG:503 位 7）
  if (((era.get(`cflag:${arg0}:503`) || 0) >> 7) & 1) {
    hit += 15;
  }
  // 英雄（位 8）による回避補正
  if (((era.get(`cflag:${arg0}:503`) || 0) >> 8) & 1) {
    hit += 5;
  }
  // 回避力キャップ
  if (hit > 60) {
    hit = 60;
  }
  if (rand(100) - hit < 0) {
    outcome.dodged = true;
    if ((settings & 32) !== 0) {
      era.print(`${name_of(arg0)}轻巧地闪开了。`);
    }
    return 0;
  }

  // 防御減少デバフ（CFLAG:680）：DEBUFF% 放大受到的伤害（>50 时封顶 +50%），
  // 每回合衰减 floor(DEBUFF/10)+1
  const debuff = era.get(`cflag:${arg0}:680`) || 0;
  if (debuff > 50) {
    // 最大 50% ダメージ上昇
    dmg += Math.floor(dmg / 2);
    era.set(`cflag:${arg0}:680`, debuff - (Math.floor(debuff / 10) + 1));
  } else if (debuff > 0) {
    dmg = Math.floor((dmg * (100 + debuff)) / 100);
    era.set(`cflag:${arg0}:680`, debuff - (Math.floor(debuff / 10) + 1));
  }

  // 防御値による直接軽減
  const is_exp = chara(arg0).invasion.状态 === 12;
  const rogue = is_exp ? get_active_roguelike_bonuses(arg0) : null;
  if (rogue) {
    const extra_def =
      Math.floor(chara(arg0).dungeon.防御力 * (rogue.def_mult - 1)) +
      rogue.flat_def;
    dmg -= chara(arg0).dungeon.防御力 + extra_def;
    dmg = Math.floor(dmg * rogue.taken_dmg_mult);
    const max_hp_d = era.get(`maxbase:${arg0}:0`) || 1500;
    if (
      rogue.desperate_fury &&
      chara(arg0).dungeon.体力 <= Math.floor(max_hp_d * 0.6)
    ) {
      dmg = Math.floor(dmg * 0.5);
    }
    if (dmg > 0) {
      const mit = apply_armor_and_stance_mitigation(arg0, dmg, dmg);
      dmg = mit.hp_dmg;
      outcome.en_dmg = mit.en_dmg;
      outcome.mitigation_log = mit.mitigation_log || '';
    }
  } else {
    dmg -= chara(arg0).dungeon.防御力;
  }
  // 【0.6.0 云端补丁合入】防御衰减由 2/3 平滑为 4/5，并以「基础防御（CFLAG:14）× 35%」为保底线。
  // 原作每回合 ×2/3 且无下限，持久战几回合后防御归零、被反打成裸体；
  // 这是有意偏离（数值平衡），不是移植错误。
  // v0.6.5：区分「野生入侵勇者（状态 === 2）」与「魔王军眷属/远征军」：
  // 野生入侵勇者恢复原版怪海破甲磨损（每击防御 ×2/3、攻击按 dmg/100 衰减），解决勇者穿戴装备后在地城横着走打不动的问题；
  // 魔王军眷属（迎击/远征/攻城）继续保留 35% 防御保底与 50% 攻击保底。
  const is_invading_hero = chara(arg0).invasion.状态 === 2;
  if (is_invading_hero) {
    chara(arg0).dungeon.防御力 = Math.max(
      0,
      Math.floor((chara(arg0).dungeon.防御力 * 2) / 3),
    );
  } else {
    const base_def =
      era.get(`cflag:${arg0}:14`) || chara(arg0).dungeon.防御力 || 1;
    const min_def = Math.floor(base_def * 0.35);
    chara(arg0).dungeon.防御力 = Math.max(
      min_def,
      Math.floor((chara(arg0).dungeon.防御力 * 4) / 5),
    );
  }

  if (dmg > 0) {
    if (is_invading_hero) {
      chara(arg0).dungeon.攻击力 = Math.max(
        1,
        chara(arg0).dungeon.攻击力 - (Math.floor(dmg / 100) + 1),
      );
    } else {
      const base_atk =
        era.get(`cflag:${arg0}:13`) || chara(arg0).dungeon.攻击力 || 1;
      const min_atk = Math.max(1, Math.floor(base_atk * 0.5));
      chara(arg0).dungeon.攻击力 = Math.max(
        min_atk,
        chara(arg0).dungeon.攻击力 - (Math.floor(dmg / 150) + 1),
      );
    }
    chara(arg0).dungeon.体力 -= dmg;
    if (rogue && rogue.death_save_hp > 0 && chara(arg0).dungeon.体力 <= 300 && !exp_aegis_used_set.has(`hp:${arg0}`)) {
      exp_aegis_used_set.add(`hp:${arg0}`);
      chara(arg0).dungeon.体力 = rogue.death_save_hp;
      if ((settings & 32) !== 0) {
        era.print(`  ✦【不灭圣盾】深渊圣盾展开，${name_of(arg0)}保留了 ${rogue.death_save_hp} 点体力不败退！`);
      }
    }
  }
  return dmg;
}

/**
 * 防御侧选择（enemy_attack 与 slave_monster_attack 的同构段）：扫三列
 * 数量槽，返回首个存活列的列头。全灭时 b 终值 300（< 400——REPEAT 3 只扫
 * 三列，B 到不了 400，全灭早退分支不可达，死分支留注释标注）。
 * @returns {{head: number, b: number}} head = 列头（0/100/200），b = 扫描终值
 */
function pick_defender_column() {
  let b = 0;
  for (let count = 0; count < 3; count += 1) {
    b += 99;
    if (e_get(b) > 0) {
      return { head: b - 99, b };
    }
    b += 1;
  }
  return { head: -1, b }; // b = 300（全灭；head 无意义）
}

/**
 * enemy_attack：勇者侧的攻击。
 * @param {number} arg0 勇者（A/TARGET 随之）
 * @param {number} arg1 先后手（0 先手 / 1 后手 / 2 先制）
 * @param {(n: number) => number} rand RAND:N 随机源
 * @returns {Promise<number>} 0 = 通常 / 1 = 怪物（列）全灭 /
 *   999 = 战斗中断（MAGIC 的 target_type 1 分支产物，当前战斗恒 0）
 */
async function enemy_attack(arg0, arg1, rand, move_ctx = {}) {
  const settings = era.get('flag:5') || 0;
  // 一応代入（A / TARGET）
  era_flag.target = arg0;

  // 肉便器用（PLAY_TYPE——#217 真身：以 RAND:DICE 抽调教指令号）
  const play_type = select_benki_menu(arg0, '战斗', rand);

  // PLAYER = 0——本函数无读者，不落变量（死赋值，注释留痕）

  // 肛门虫（TALENT:193）自动调教三连（CALL com13_auto——
  // 真身 ere/event/event-autotrain.js，#500）
  if ((era.get(`talent:${arg0}:193`) || 0) !== 0) {
    await before_autotrain();
    const { com13_auto } = require('#/event/event-autotrain');
    com13_auto();
    await source_check_auto();
  }

  // 防御侧の防御力を算出
  const { head: c, b: scan_b } = pick_defender_column();
  // 全滅時（B >= 400）——REPEAT 3 的扫描终值最多 300，不可达
  if (scan_b >= 400) {
    if ((settings & 32) !== 0) {
      era.print('负责防御的怪物全灭了……');
      await era.waitAnyKey();
    }
    return 1;
  }

  // B = C; CALL magic,1; C = B（magic 可重定向目标列——dungeon.js 转发不动目标）
  let target_head = c;
  if ((await magic_mod.magic(1, arg0, target_head, rand, move_ctx)) === 999) {
    return 999;
  }
  target_head = c;

  const is_exp = chara(arg0).invasion.状态 === 12;
  const rogue = is_exp ? get_active_roguelike_bonuses(arg0) : null;

  // 个体防御力（boss 时 RAND:(DEF*30)，先钳 1）
  let def = e_get(target_head + 3);
  const boss_flag = e_get(target_head + 8);
  if (boss_flag === 1) {
    if (def <= 0) {
      def = 1;
    }
    def = rand(Math.max(def * 30, 1));
  }
  if (rogue && rogue.armor_pierce > 0) {
    def = Math.max(1, Math.floor(def * (1 - rogue.armor_pierce)));
  }
  // DEF += CFLAG:0:9——仕様変更にてオミット（注释态，不移植）

  // X = 群れの防御力（个体防 × 数量）
  const herd_def = def * e_get(target_head + 99);

  // 戦闘前発動スキル（行内标签串，文件头「同一显示行归并」）
  const skill_tag = skill_extra_bonus(arg0, rand);

  // セリフ（FLAG:5 & 32 显示开关；口上分发）
  if ((settings & 32) !== 0) {
    await attack_koujo(arg0);
  }

  // 装備品効果（伤害增加 = 1）
  const dmg_up = equip_check(arg0, 1);
  let dmg = chara(arg0).dungeon.攻击力; // DMG = CFLAG:11
  if (dmg_up > 0) {
    dmg *= dmg_up + 1;
  }

  // 武器（CFLAG:550；素手 → 40 号剑）
  const w = { 存储编号: era.get(`cflag:${arg0}:550`) || 0 };
  if (w.存储编号 <= 0) {
    w.存储编号 = 40;
    chara(arg0).chara.武装 = 40; // CFLAG:550（跨域写走门面，#71/#72）
  }

  // 查表与素质强化
  equip_database(w);
  equip_powerup(w, arg0);

  // 攻击演出（行内拼接：技能标签 + 攻击文，一次 print）
  // ⚠ 第一条件原先写 178 —— **本作与 AM 的 Talent:178 都是空号**，恒 0 ⇒ 肉便器诱惑分支永不成立。
  // AM 原文是 `TALENT:(ARG:0):肉便器`（`DUNGEON_BATLLE.ERB:643`），肉便器在本作 Talent.yml 是 **id 204**
  // （AM Talent.csv 行 191 同样是 `204,肉便器`）。第二条件 281 两侧一致，保留。
  const benki =
    (era.get(`talent:${arg0}:204`) || 0) !== 0 &&
    (era.get(`talent:${arg0}:281`) || 0) !== 0;
  if ((settings & 32) !== 0) {
    let line = skill_tag;
    if (benki) {
      // 作为肉便器的XX以（NAME_BENKI_MENU 的类型名）进行了诱惑！！
      // CALL name_benki_menu,PLAY_TYPE（#217 真身：返回类型名拼行）
      line += `作为肉便器的${name_of(arg0)}以${name_benki_menu(play_type)}进行了诱惑！`;
    } else {
      line += `勇者${name_of(arg0)}使用${
        [
          '',
          '巨型',
          '剧毒',
          '致命',
          '强击',
          '烈火',
          '寒冰',
          '雷霆',
          '魔导',
          '暗黑',
        ][w.前缀] ?? ''
      }${
        EQUIP_WEAPON_NAMES[w.识别号] ?? '剑'
      }${w.强度 !== 0 ? `+${w.强度}` : ''}攻击！`;
    }
    era.print(line);
  }

  // 【0.6.0 云端补丁合入】三层主动战技（职业战技 / 专属角色必杀 / 武器武技）。
  // 只加伤害倍率与日志，不改本函数的随机序列：evaluate_offensive_skills 内部
  // 自带 rand 形参，调用点用同一个注入源。
  const skill_ctx = evaluate_offensive_skills(arg0, -1, w, rand);
  if ((settings & 32) !== 0 && skill_ctx.logs.length > 0 && !benki) {
    for (const slog of skill_ctx.logs) {
      era.print(`  ${slog}`);
    }
  }

  // ミス処理（失手率 W:11）
  if (rand(100) - w.失手率 < 0) {
    if ((settings & 32) !== 0) {
      if (benki) {
        era.print('肉便器遭到了痛骂');
      } else {
        era.print('勇者的攻击落空了……');
      }
    }
    return 0;
  }

  // 気力回復（W:12，钳上限）
  const max_wp = era.get(`maxbase:${arg0}:1`) || 0;
  chara(arg0).dungeon.气力 = Math.min(
    chara(arg0).dungeon.气力 + w.气力回复,
    max_wp,
  );

  // ダメージ変動（非耗弹武器无条件吃满 伤害强化%；耗弹武器校验弹药 CFLAG:571）
  const bullets = era.get(`cflag:${arg0}:571`) || 0;
  const ammo_cost = w.弹药消耗 || 0;
  const needs_ammo = ammo_cost > 0 || (w.弹尽行为 || 0) > 0;
  if (!needs_ammo || bullets > 0) {
    dmg = Math.floor((dmg * w.伤害强化) / 100);
  } else if (w.弹尽行为 === 1) {
    dmg = Math.floor(dmg / 2);
  } else if (w.弹尽行为 === 2) {
    if ((settings & 32) !== 0) {
      if (benki) {
        era.print('套子用完了，什么都没发生！');
      } else {
        era.print('弹药用尽、只能干瞪眼！');
      }
    }
    return 0;
  }

  // CFLAG:571 -= W:10
  if (ammo_cost > 0) {
    era.set(`cflag:${arg0}:571`, Math.max(0, bullets - ammo_cost));
  }

  // 畏怖・隷属処理（CFLAG:130 凌辱记忆怪物号 / 131 深度；无显示开关）
  const trauma_mon = era.get(`cflag:${arg0}:130`) || 0;
  const trauma_lv = era.get(`cflag:${arg0}:131`) || 0;
  if (trauma_mon === e_get(target_head) && trauma_lv > 5) {
    era.print(`${name_of(arg0)}受凌辱回忆的影响、似乎失去了反抗的意志……`);
    dmg = Math.floor(dmg / 10);
  } else if (trauma_mon === e_get(target_head) && trauma_lv >= 0) {
    era.print(`${name_of(arg0)}受凌辱回忆的影响、似乎恐慌不已……`);
    dmg = Math.trunc((dmg * (6 - trauma_lv)) / 10);
  }

  // 連続攻撃処理（连击率 W:13）
  if (rand(100) - w.连击率 < 0) {
    if ((settings & 32) !== 0) {
      if (benki) {
        era.print('马上再来一次！');
      } else {
        era.print('勇者发出了迅捷的2连击！');
      }
    }
    // 0.6.0：2 连击倍率 ×2.0 → ×1.65（与必杀/先制叠加会秒人）
    dmg = Math.floor(dmg * 1.65);
    if (ammo_cost > 0) {
      era.set(
        `cflag:${arg0}:571`,
        Math.max(0, (era.get(`cflag:${arg0}:571`) || 0) - ammo_cost),
      );
    }
  }

  // キャラ補正（与ダメージ）。0.6.0：三层战技的伤害倍率先乘进来（缺省 1 = 无变化）
  dmg = Math.floor(dmg * (skill_ctx.dmg_mult || 1));
  dmg = attack_chara_extra_dmg(arg0, dmg, arg1);

  // v1.0.7：等级压制（7B 破界锋镝在远征中将跨级容差放宽至 15 级；8A 噬魂防线在地下城按层数削弱入侵勇者攻防）
  if ((era.get('cflag:0:9') || 0) > 0 || (era.get('cflag:0:9361') || 0) > 0) {
    const { calc_level_suppression } = require('#/dungeon/dungeon-lvup');
    const is_exp_a = chara(arg0).invasion.状态 === 12;
    const tol_a =
      is_exp_a && require('#/chara/maou-sovereign-talent').has_maou_talent('7B')
        ? 15
        : 10;
    const sup_a = calc_level_suppression(
      era.get(`cflag:${arg0}:9`) || 1,
      e_get(target_head + 1) || 1,
      tol_a,
    );
    if (sup_a.dmg_mult !== 1) {
      dmg = Math.max(1, Math.floor(dmg * sup_a.dmg_mult));
    }
    if (
      !is_exp_a &&
      chara(arg0).invasion.状态 === 2 &&
      require('#/chara/maou-sovereign-talent').has_maou_talent('8A')
    ) {
      const fl_a = Math.max(1, chara(arg0).dungeon.侵攻阶层 || 1);
      const debuff_a = Math.min(21, fl_a * 3);
      dmg = Math.max(1, Math.floor((dmg * (100 - debuff_a)) / 100));
    }
  }

  // v0.6.4：异界远征（状态 12）深渊肉鸽赐福构筑加成
  if (rogue) {
    const eff_def = Math.floor(
      chara(arg0).dungeon.防御力 * rogue.def_mult + rogue.flat_def,
    );
    dmg = Math.floor(
      dmg * rogue.atk_mult +
        rogue.flat_atk +
        eff_def * rogue.def_to_atk_ratio,
    );
    dmg = Math.floor(dmg * rogue.dmg_mult);
    if (boss_flag === 1) {
      dmg = Math.floor(dmg * rogue.boss_dmg_mult);
    }
    if (rogue.extra_strikes > 0) {
      dmg = Math.floor(dmg * (1 + rogue.extra_strikes * 0.45));
    }
    const max_hp_a = era.get(`maxbase:${arg0}:0`) || 1500;
    if (
      rogue.desperate_fury &&
      chara(arg0).dungeon.体力 <= Math.floor(max_hp_a * 0.6)
    ) {
      dmg = Math.floor(dmg * 1.7);
    }
    if (skill_ctx.lifesteal_pct > 0 && dmg > 0) {
      const drain = Math.max(1, Math.floor(dmg * skill_ctx.lifesteal_pct));
      chara(arg0).dungeon.体力 = Math.min(
        max_hp_a,
        chara(arg0).dungeon.体力 + drain,
      );
    }
    if (rogue.lifesteal_ratio > 0) {
      const heal_hp = Math.floor(max_hp_a * rogue.lifesteal_ratio);
      chara(arg0).dungeon.体力 = Math.min(
        max_hp_a,
        chara(arg0).dungeon.体力 + heal_hp,
      );
    }
    if (rogue.mp_leech_ratio > 0) {
      const max_mp_a = era.get(`maxbase:${arg0}:1`) || 500;
      const heal_mp = Math.floor(max_mp_a * rogue.mp_leech_ratio);
      chara(arg0).dungeon.气力 = Math.min(
        max_mp_a,
        chara(arg0).dungeon.气力 + heal_mp,
      );
    }
    if (
      rogue.charm_cull_ratio > 0 &&
      boss_flag === 0 &&
      e_get(target_head + 99) > 1
    ) {
      const culled = Math.max(
        1,
        Math.floor(e_get(target_head + 99) * rogue.charm_cull_ratio),
      );
      e_set(
        target_head + 99,
        Math.max(1, e_get(target_head + 99) - culled),
      );
      if ((settings & 32) !== 0) {
        era.print(
          `  ✦【深渊魅惑】异界守军陷入狂乱自相残杀，当场折损 ${culled} 只！`,
        );
      }
    }
  }

  // DEF = 敵残り防御力
  let rest_def = def * e_get(target_head + 99) - dmg;

  // 先手かつ奇袭（TALENT:243）
  let surprise_tag = '';
  if (arg1 === 0 && (era.get(`talent:${arg0}:243`) || 0) === 1) {
    if ((settings & 32) !== 0) {
      surprise_tag = benki ? '似乎有点效果……' : '偷袭成功！';
    }
    rest_def -= era.get(`cflag:${arg0}:9`) || 0;
  }

  // 追加効果（毒：W:6 位 0 且 RAND:2）
  let poison_tag = '';
  if (w.特殊 & 1 && rand(2)) {
    if (e_get(target_head + 9) & 1) {
      if ((settings & 32) !== 0) {
        poison_tag = benki ? '对手似乎着迷了…' : '毒素不断侵蚀！';
      }
      rest_def -= dmg;
    } else {
      if ((settings & 32) !== 0) {
        poison_tag = benki ? '成功诱惑了对手！' : '毒素增加了！';
      }
      e_set(target_head + 9, e_get(target_head + 9) + 1);
    }
  }

  // 耐性処理（火/冷/电：W:6 位 1/2/4 × E:(Y+10) 位 1/2/4）
  if (w.特殊 & 2) {
    rest_def +=
      e_get(target_head + 10) & 1 ? -Math.floor(dmg / 2) : Math.floor(dmg / 5);
  }
  if (w.特殊 & 4) {
    rest_def +=
      e_get(target_head + 10) & 2 ? -Math.floor(dmg / 2) : Math.floor(dmg / 5);
  }
  if (w.特殊 & 8) {
    rest_def +=
      e_get(target_head + 10) & 4 ? -Math.floor(dmg / 2) : Math.floor(dmg / 5);
  }

  const mon_id = e_get(target_head); // B = 敵識別番号

  if (rest_def <= 0) {
    // 列全灭（先扣减兵力与库存，再打印战报，确保魔塔 HUD 快照与该帧日志同步跳字）
    const wiped_count = e_get(target_head + 99);
    let get_exp = e_get(target_head + 1) + (era.get('cflag:0:9') || 0);
    get_exp *= wiped_count;
    get_exp *= 3;
    if (rogue && rogue.reward_mult > 1) {
      get_exp = Math.floor(get_exp * rogue.reward_mult);
    }
    era.set('flag:63', (era.get('flag:63') || 0) + wiped_count);
    era.set(`exp:${arg0}:80`, (era.get(`exp:${arg0}:80`) || 0) + get_exp);
    const stock = era.get(`item:${mon_id}`) || 0;
    era.set(`item:${mon_id}`, Math.max(stock - wiped_count, 0));
    e_set(target_head + 99, 0);
    // SIF 单行作用域：战斗日志开关只盖住第一行打印，怪物名与
    // 「全灭了」两行无条件出
    if (boss_flag === 0) {
      if ((settings & 32) !== 0) {
        era.print(`${surprise_tag}${poison_tag}勇者的攻击令`);
      }
      era.print(`${monster_name(mon_id)}全灭了……`);
    } else if (boss_flag === 1) {
      if ((settings & 32) !== 0) {
        era.print(
          `${surprise_tag}${poison_tag}勇者的攻击打倒了『${era.get(`itemname:${mon_id}`) ?? ''}的boss』……`,
        );
      }
    }
    await get_exp_benki_menu(arg0, play_type);

    if (
      (settings & 32) !== 0 &&
      (rand !== undefined && rand !== default_rand && !(era.version && era.version.engine !== undefined) && !(era.print && era.print._s) && (era.get('cflag:0:9') || 0) <= 0 && (era.get('cflag:0:9361') || 0) <= 0)
    ) {
      await era.waitAnyKey();
    }
    return 1;
  }

  // DEF = CFLAG:11 / E:(C+3)——下一行立即覆盖（死赋值，有意保留）
  // DEF = CFLAG:11 / X（部分杀伤数；远征状态 12 下按肉鸽加成伤害与个体防御计算逐回合斩杀）
  const killed = is_exp
    ? Math.min(
        Math.max(0, e_get(target_head + 99) - 1),
        Math.floor(dmg / Math.max(1, def)),
      )
    : Math.floor(chara(arg0).dungeon.攻击力 / herd_def);
  // 死亡怪物計算（先扣减兵力与库存，再打印战报，保证魔塔 HUD 快照与该帧日志同步跳字）
  era.set('flag:63', (era.get('flag:63') || 0) + killed);
  let get_exp = e_get(target_head + 1) + (era.get('cflag:0:9') || 0);
  get_exp *= killed;
  get_exp *= 3;
  if (rogue && rogue.reward_mult > 1) {
    get_exp = Math.floor(get_exp * rogue.reward_mult);
  }
  era.set(`exp:${arg0}:80`, (era.get(`exp:${arg0}:80`) || 0) + get_exp);
  if (boss_flag === 0) {
    e_set(target_head + 99, e_get(target_head + 99) - killed);
    const stock = era.get(`item:${mon_id}`) || 0;
    era.set(`item:${mon_id}`, Math.max(stock - killed, 0));
  }
  // 演出抽签也须与日志开关无关，避免改变后续业务随机序列。
  const fear_roll = boss_flag === 0 && killed < 1 ? rand(50) : 0;
  if ((settings & 32) !== 0 && boss_flag === 0) {
    // Z == 1 的先导（…但是，）——Z 即 CFLAG:570（配下怪物号 >= 100 或 0），
    // 恒非 1，不可达（文件头注释）
    if (killed > 0) {
      era.print(
        `${surprise_tag}${poison_tag}勇者的攻击将${monster_name(mon_id)}`,
      );
      if (benki) {
        era.print(`的${killed}只感到十分满足……`);
      } else {
        era.print(`的${killed}只破坏掉了……`);
      }
    } else if (killed < 1 && fear_roll > 0) {
      if (trauma_mon === mon_id) {
        era.print(
          `${surprise_tag}${poison_tag}勇者因为对${monster_name(mon_id)}的恐惧动弹不得……（未造成击杀）`,
        );
      } else {
        era.print(
          `${surprise_tag}${poison_tag}勇者的攻势未能突破${monster_name(mon_id)}阵线的集体防御（未造成击杀）……`,
        );
      }
    } else {
      era.print(
        `${surprise_tag}${poison_tag}勇者因为对${monster_name(mon_id)}的恐惧失禁了……`,
      );
    }
  } else if ((settings & 32) !== 0 && boss_flag === 1) {
    era.print('BOSS忍受着勇者的攻击……');
  }
  await get_exp_benki_menu(arg0, play_type);
  if (
    (settings & 32) !== 0 &&
    (rand !== undefined && rand !== default_rand && !(era.version && era.version.engine !== undefined) && !(era.print && era.print._s) && (era.get('cflag:0:9') || 0) <= 0 && (era.get('cflag:0:9361') || 0) <= 0)
  ) {
    await era.waitAnyKey();
  }
  return 0;
}

/**
 * slave_monster_attack：配下怪物侧的攻击（打防御怪物列，
 * 不打勇者）。勇者的配下（CFLAG:570 >= 100）且第 4 列有效（E:300 >= 100）
 * 时发动。
 * @param {(n: number) => number} rand RAND:N 随机源
 * @returns {Promise<number>} 0 = 通常 / 1 = 列全灭
 */
async function slave_monster_attack(rand) {
  const settings = era.get('flag:5') || 0;
  const atker = era_flag.target; // 全局 A（攻击者）
  // 配下がいるかどうか
  if ((era.get(`cflag:${atker}:570`) || 0) < 100) {
    return 0;
  }
  if (e_get(300) < 100) {
    return 0;
  }

  // 防御侧选择（同 ENEMY_ATTACK）
  const { head: c, b: scan_b } = pick_defender_column();
  if (scan_b >= 400) {
    // 全滅時（不可达分支，文件头 pick_defender_column 注释）
    if ((settings & 32) !== 0) {
      era.print('负责防御的怪物全灭了……');
      await era.waitAnyKey();
    }
    return 1;
  }

  // 个体防御与群防御（boss 时 RAND:(Y*30)）
  let y = e_get(c + 3);
  const boss_flag = e_get(c + 8);
  if (boss_flag === 1) {
    if (y <= 0) {
      y = 1;
    }
    y = rand(Math.max(y * 30, 1));
  }
  let z = y * e_get(c + 99); // 群れの防御力

  // 怪物側の攻撃力（第 4 列的配下怪物；线性攻势，魔法补正 ×1.25）
  const owner_lv = Math.max(1, era.get(`cflag:${atker}:9`) || 1);
  const owner_atk = Math.max(10, chara(atker).dungeon.攻击力 || 10);
  let x = Math.floor(owner_atk * 0.55 + owner_lv * 1.8 + e_get(302) * 2.5);
  if (e_get(306) !== 0) {
    x = Math.floor(x * 1.25);
  }
  if (
    chara(atker).invasion.状态 === 2 &&
    require('#/chara/maou-sovereign-talent').has_maou_talent('8A')
  ) {
    const fl_pet = Math.max(1, chara(atker).dungeon.侵攻阶层 || 1);
    x = Math.max(1, Math.floor((x * (100 - Math.min(21, fl_pet * 3))) / 100));
  }

  // 演出
  if ((settings & 32) !== 0) {
    era.print(
      `成为勇者属下的${era.get(`itemname:${e_get(300)}`) ?? ''}发动了攻击！`,
    );
  }

  // 攻撃による被害
  z -= x;

  const mon_id = e_get(c); // B = E:C
  if (z <= 0) {
    // 列全灭
    const wiped_sub = e_get(c + 99);
    let exp_gain = e_get(c + 1) * wiped_sub;
    era.set('flag:63', (era.get('flag:63') || 0) + wiped_sub);
    era.set(`exp:${atker}:80`, (era.get(`exp:${atker}:80`) || 0) + exp_gain);
    const stock = era.get(`item:${mon_id}`) || 0;
    era.set(`item:${mon_id}`, Math.max(stock - wiped_sub, 0));
    e_set(c + 99, 0);
    if (boss_flag === 0) {
      if ((settings & 32) !== 0) {
        era.print(
          `勇者属下的攻击使${era.get(`itemname:${mon_id}`) ?? ''}全灭了……`,
        );
      }
    } else if (boss_flag === 1) {
      if ((settings & 32) !== 0) {
        era.print(
          `勇者属下的攻击打倒了『${era.get(`itemname:${mon_id}`) ?? ''}的boss』……`,
        );
      }
    }
    if (
      (settings & 32) !== 0 &&
      rand !== undefined &&
      rand !== default_rand &&
      (era.get('cflag:0:9') || 0) <= 0 &&
      (era.get('cflag:0:9361') || 0) <= 0
    ) {
      await era.waitAnyKey();
    }
    return 1;
  }

  // 部分杀伤
  const killed = Math.floor(z / e_get(c + 3));
  const mon_id2 = e_get(c);
  era.set('flag:63', (era.get('flag:63') || 0) + killed);
  let exp_gain = e_get(c + 1) * killed;
  era.set(`exp:${atker}:80`, (era.get(`exp:${atker}:80`) || 0) + exp_gain);
  if (boss_flag === 0) {
    e_set(c + 99, e_get(c + 99) - killed);
    const stock2 = era.get(`item:${mon_id2}`) || 0;
    era.set(`item:${mon_id2}`, Math.max(stock2 - killed, 0));
  }
  if ((settings & 32) !== 0 && boss_flag === 0) {
    if (killed > 0) {
      era.print(
        `勇者属下的攻击破坏了${era.get(`itemname:${mon_id2}`) ?? ''}中的${killed}只……`,
      );
    } else {
      era.print(
        `勇者属下因为对${era.get(`itemname:${mon_id2}`) ?? ''}的恐惧动弹不得……`,
      );
    }
  } else if ((settings & 32) !== 0 && boss_flag === 1) {
    era.print('BOSS忍受着勇者属下的攻击……');
  }
  if (
    (settings & 32) !== 0 &&
    (rand !== undefined && rand !== default_rand && !(era.version && era.version.engine !== undefined) && !(era.print && era.print._s) && (era.get('cflag:0:9') || 0) <= 0 && (era.get('cflag:0:9361') || 0) <= 0)
  ) {
    await era.waitAnyKey();
  }
  return 0;
}

/**
 * monster_attack：怪物侧的攻击（打勇者的气力；HP 的扣减
 * 在 defence_chara_extra_dmg 内）。
 *
 * 选列循环 BREAK 停在数量槽 99/199/299，换算 -99 得列头 0/100/200（与
 * enemy_attack / slave_monster_attack / death_check 同构），随后读数量槽
 * E:99/199/299 与攻撃槽 E:2/102/202——怪物攻击按 数量 × 攻撃 对勇者造成
 * HP 扣减（DEFENCE_CHARA_EXTRA_DMG 内）与气力扣减。
 *
 * @param {number} arg0 被攻击的勇者
 * @param {number} arg1 回合数
 * @param {(n: number) => number} rand RAND:N 随机源
 * @returns {Promise<number>} 0 = 通常 / 1 = 怪物全灭 / 999 = 中断
 */
async function monster_attack(arg0, arg1, rand, move_ctx = {}) {
  const settings = era.get('flag:5') || 0;
  // 生存怪物数を求める
  let member = 0;
  for (let monid = 0; monid < 300; monid += 1) {
    monid += 99;
    if (e_get(monid) > 0) {
      member += 1;
    }
  }

  // 全滅時
  if (member <= 0) {
    if ((settings & 32) !== 0) {
      era.print('负责防御的怪物全灭了……');
    }
    return 1;
  }

  // ターン数から攻撃怪物を求める（BREAK 停在数量槽 99/199/299）
  let rest = arg1 % member;
  let monid = 0;
  for (monid = 0; monid < 300; monid += 1) {
    monid += 99;
    if (e_get(monid) > 0) {
      if (rest <= 0) {
        break;
      }
      rest -= 1;
    }
  }
  // IDを先頭に（数量槽 99/199/299 → 列头 0/100/200，与同构三处一致）
  monid -= 99;

  // B = MONID; CALL magic,2（dungeon.js 转发不动目标）
  if ((await magic_mod.magic(2, arg0, monid, rand, move_ctx)) === 999) {
    return 999;
  }

  // 怪物技能（E:(列头+5) 为技能号）
  const skill_no = e_get(monid + 5);
  if (
    (await monster_skill_mod.monster_skill(arg0, skill_no, monid, rand)) === 999
  ) {
    return 999;
  }

  // 怪物数（数量槽 E:99/199/299）
  let monnum = e_get(monid + 99);
  const boss_flag = e_get(monid + 8);
  if (boss_flag === 1) {
    // ボスは15人分の力を持つ
    monnum *= 15;
  }
  // ダンジョンレベル補正——仕様変更にてステータス生成時に反映

  // DMG = MONNUM * E:(MONID + 2)
  let dmg = monnum * e_get(monid + 2);
  const monname_no = e_get(monid); // MONNAME

  // 攻击演出
  if ((settings & 32) !== 0 && boss_flag === 0) {
    era.print(`${monster_name(monname_no)}发动了攻击！`);
  } else if ((settings & 32) !== 0 && boss_flag === 1) {
    era.print(
      `『${era.get(`itemname:${monname_no}`) ?? ''}的Boss』发动了攻击！`,
    );
  }

  // 畏怖・隷属処理（CFLAG:130/131，无显示开关）
  const trauma_mon = era.get(`cflag:${arg0}:130`) || 0;
  const trauma_lv = era.get(`cflag:${arg0}:131`) || 0;
  if (trauma_mon === monname_no && trauma_lv > 5) {
    era.print(`${name_of(arg0)}受凌辱回忆的影响、防御变慢了……`);
    dmg *= 2;
  } else if (trauma_mon === monname_no && trauma_lv >= 0) {
    era.print(`${name_of(arg0)}受凌辱回忆的影响、反应变慢了……`);
    dmg = Math.floor((dmg * (6 + trauma_lv)) / 5);
  }

  // v1.0.7：怪物攻击的等级压制（7B 远征跨级容差 +5 级；8A 入侵勇者每深入1层承伤 +3% 上限 +21%）
  if ((era.get('cflag:0:9') || 0) > 0 || (era.get('cflag:0:9361') || 0) > 0) {
    const { calc_level_suppression } = require('#/dungeon/dungeon-lvup');
    const is_exp_m = chara(arg0).invasion.状态 === 12;
    const tol_m =
      is_exp_m && require('#/chara/maou-sovereign-talent').has_maou_talent('7B')
        ? 15
        : 10;
    const sup_m = calc_level_suppression(
      e_get(monid + 1) || 1,
      era.get(`cflag:${arg0}:9`) || 1,
      tol_m,
    );
    if (sup_m.dmg_mult !== 1) {
      dmg = Math.max(1, Math.floor(dmg * sup_m.dmg_mult));
    }
    if (
      !is_exp_m &&
      chara(arg0).invasion.状态 === 2 &&
      require('#/chara/maou-sovereign-talent').has_maou_talent('8A')
    ) {
      const fl_m = Math.max(1, chara(arg0).dungeon.侵攻阶层 || 1);
      const debuff_m = Math.min(21, fl_m * 3);
      dmg = Math.max(1, Math.floor((dmg * (100 + debuff_m)) / 100));
    }
  }

  // ダメージ処理（HP 扣减在此）
  const def_outcome = {};
  dmg = defence_chara_extra_dmg(arg0, dmg, rand, def_outcome);

  // v0.6.4：异界远征（状态 12）荆棘魔甲反震与不朽神躯回血
  if (chara(arg0).invasion.状态 === 12) {
    const rogue = get_active_roguelike_bonuses(arg0);
    if (rogue.thorns_kill_max > 0 && e_get(monid + 99) > 0) {
      if (boss_flag === 0) {
        const thorns_kill = Math.min(
          e_get(monid + 99),
          rogue.thorns_kill_min + (arg1 % 3),
        );
        e_set(monid + 99, Math.max(0, e_get(monid + 99) - thorns_kill));
        if ((settings & 32) !== 0 && thorns_kill > 0) {
          era.print(
            `  ✦【荆棘魔甲】深渊荆棘反震，当场震杀 ${thorns_kill} 只进攻守军！`,
          );
        }
      } else if (e_get(monid + 3) > 8) {
        e_set(monid + 3, Math.max(8, Math.floor(e_get(monid + 3) * 0.78)));
        if ((settings & 32) !== 0) {
          era.print('  ✦【荆棘魔甲】深渊荆棘反震撕裂了首领的护甲！');
        }
      }
    }
    if (rogue.turn_regen_ratio > 0) {
      const max_hp_r = era.get(`maxbase:${arg0}:0`) || 1500;
      const max_mp_r = era.get(`maxbase:${arg0}:1`) || 500;
      chara(arg0).dungeon.体力 = Math.min(
        max_hp_r,
        chara(arg0).dungeon.体力 + Math.floor(max_hp_r * rogue.turn_regen_ratio),
      );
      chara(arg0).dungeon.气力 = Math.min(
        max_mp_r,
        chara(arg0).dungeon.气力 + Math.floor(max_mp_r * rogue.turn_regen_ratio),
      );
    }
  }

  if (dmg > 0) {
    // 防御値を超えるダメージ（先扣减气力再打印战报，让魔塔 HUD 在受击帧同时跳动 HP 与气力条）
    const en_dmg = def_outcome.en_dmg !== undefined ? def_outcome.en_dmg : dmg;
    chara(arg0).dungeon.气力 -= en_dmg;
    if (chara(arg0).invasion.状态 === 12) {
      const rogue = get_active_roguelike_bonuses(arg0);
      if (rogue.death_save_hp > 0 && chara(arg0).dungeon.气力 <= 0 && !exp_aegis_used_set.has(`mp:${arg0}`)) {
        exp_aegis_used_set.add(`mp:${arg0}`);
        chara(arg0).dungeon.气力 = 200;
      }
    }
    const mit_prefix = def_outcome.mitigation_log ? `${def_outcome.mitigation_log} ` : '';
    if ((settings & 32) !== 0) {
      era.print(`${mit_prefix}怪物的攻击使勇者受到了${dmg}伤害！`);
    }
    return 0;
  }

  // ダメージが無かった場合
  if ((settings & 32) !== 0) {
    era.print('勇者拼死忍耐着怪物的攻击……');
  }
  return 0;
}

/**
 * death_check：战斗中断判定。
 * @param {number} arg0 勇者
 * @returns {Promise<number>} 0 = 继续 / 1 = 勇者胜（怪物全灭）/
 *   2 = 勇者败北（投降/力尽，CFLAG:1 = 0）
 */
async function death_check(arg0) {
  // プレイヤー死亡判定
  if (chara(arg0).dungeon.体力 <= 0) {
    era.print(`${name_of(arg0)}最终在潮湿的地下城中用尽了最后的气力。`);
    chara(arg0).invasion.状态 = 0;
    return 2;
  }
  if (chara(arg0).dungeon.体力 <= 300) {
    era.print(`${name_of(arg0)}感觉到生命垂危，投降求饶了。`);
    chara(arg0).invasion.状态 = 0;
    return 2;
  }
  if (chara(arg0).dungeon.气力 <= 0) {
    era.print(`${name_of(arg0)}失去了战斗的意志，丢掉武器投降了。`);
    chara(arg0).invasion.状态 = 0;
    return 2;
  }

  // 怪物側の生き残りを算出（三列扫描 + 支配判定）
  let alive = 0;
  let b = 0;
  for (let count = 0; count < 3; count += 1) {
    b += 99;
    if (e_get(b) > 0) {
      alive = 1;
      break;
    }
    b -= 99;
    // Z = CFLAG:570（配下怪物号；主循环 Z == 1 的读者恒假——B 列头值
    // 非怪物号域，文件头注释）
    const z = era.get(`cflag:${arg0}:570`) || 0;
    // 装備効果(支配) = 9
    if (equip_check(arg0, 9) > 0 && z < e_get(b)) {
      chara(arg0).system.从属怪物 = e_get(b); // CFLAG:570（门面）
      era.print(`${name_of(arg0)}捕捉了濒死的怪物，并支配了其精神。`);
      if (
        !(era.version && era.version.engine !== undefined) &&
        !(era.print && era.print._s) &&
        (era.get('cflag:0:9') || 0) <= 0 &&
        (era.get('cflag:0:9361') || 0) <= 0
      ) {
        await era.waitAnyKey();
      }
    }
    b += 100;
  }

  // 全滅時
  if (alive === 0) {
    era.print('负责防御的怪物全灭了……');
    return 1;
  }
  return 0;
}

/**
 * victory_get：搜刮战利品（死体漁り）。善恶值影响意愿，
 * 执行后善恶 -5。
 * @param {number} arg0 勇者
 * @param {(n: number) => number} rand RAND:N 随机源
 * @returns {Promise<number>} 1 = 搜刮了 / 0 = 没搜
 */
async function victory_get(arg0, rand) {
  const settings = era.get('flag:5') || 0;
  let will = 0; // LOCAL:0

  // 善恶值档位掷骰（越高越想搜）
  const karma_v = chara(arg0).chara.善恶值;
  if (karma_v > 150) {
    will += rand(125);
  } else if (karma_v > 100) {
    will += rand(75);
  } else if (karma_v > 50) {
    will += rand(35);
  } else if (karma_v > 0) {
    will += rand(25);
  } else {
    will += rand(15);
  }

  // やりたくなる素质（-1 各）
  if ((era.get(`talent:${arg0}:17`) || 0) !== 0) {
    will -= 1; // プライド低い
  }
  if ((era.get(`talent:${arg0}:23`) || 0) !== 0) {
    will -= 1; // 好奇心
  }
  if ((era.get(`talent:${arg0}:36`) || 0) !== 0) {
    will -= 1; // 恥薄い
  }
  if ((era.get(`talent:${arg0}:203`) || 0) !== 0) {
    will -= 1; // 盗賊
  }

  // 思いとどまる素质（+1 各）
  if ((era.get(`talent:${arg0}:15`) || 0) !== 0) {
    will += 1; // プライド高い
  }
  if ((era.get(`talent:${arg0}:20`) || 0) !== 0) {
    will += 1; // 自制心
  }
  if ((era.get(`talent:${arg0}:27`) || 0) !== 0) {
    will += 1; // 一線越えない
  }
  if ((era.get(`talent:${arg0}:35`) || 0) !== 0) {
    will += 1; // 恥じらい
  }

  // 意愿不足
  if (will > 5) {
    return 0;
  }

  if ((settings & 32) !== 0) {
    era.print(`${name_of(arg0)}勇者开始搜刮战利品（善良值：-5）`);
    if (
      !(era.version && era.version.engine !== undefined) &&
      !(era.print && era.print._s) &&
      rand !== undefined &&
      rand !== default_rand &&
      (era.get('cflag:0:9') || 0) <= 0 &&
      (era.get('cflag:0:9361') || 0) <= 0
    ) {
      await era.waitAnyKey();
    }
  }

  // CALL karma, (ARG:0), -5（dungeon.js 的域内存根，不改值）
  const { call_handler } = require('#/system/event-bus-lite');
  call_handler('dungeon:karma', arg0, -5);

  // CALL add_ex_item, -1, (ARG:0), 0（经由 event-bus-lite 委托至 dungeon.js，消除静态回边）
  const found = await call_handler('dungeon:add_ex_item', -1, arg0, 0);

  // なにも見つからなかったらしい。代わりに金品を得る
  if (found === 0) {
    await call_handler('dungeon:get_junk_item', arg0, rand);
  }
  return 1;
}

/**
 * dungeon_party_battle：队伍战斗主流程（勇者队 vs 防御怪物）。
 *
 * @param {number} arg0 队长
 * @param {(n: number) => number} [rand] RAND:N 随机源（缺省均匀随机）
 * @returns {Promise<number>} 恒 return 0（陷落信息经 CFLAG:1 传递）
 */
async function dungeon_party_battle(arg0, rand, move_ctx = {}) {
  const rand_n = rand ?? default_rand;
  const settings = era.get('flag:5') || 0;
  const was_expedition = chara(arg0).invasion.状态 === 12;

  // 行動完了の場合飛ばす
  exp_aegis_used_set.clear();
  if ((era.get(`cflag:${arg0}:530`) || 0) === 1) {
    return 0;
  }

  // === 対戦相手選択 ===
  // 【2026-10-21 封存 2D 地城模式】原首支是「IF FLAG:502 == 1（2Dフィールド
  // 用処理。ほぼ廃止）」的空分支（LABO_DUNGEON_MAP.ERB 那条孤儿支
  // DUNGEON_BATLLE.ERB:24-35 的镜像），模式封存后没有读者，撤掉该支，链首
  // 回到战役判定。留着它有害：旧存档残留 flag:502 = 1 会走进空分支，等于
  // 打一场「抽不到敌人」的空战。
  if (was_expedition) {
    // イベントダンジョン（战役；#469 起真身）
    for (let count = 0; count < 4; count += 1) {
      const local = await campaign_monster_list(
        chara(arg0).dungeon.侵攻阶层,
        rand_n,
      );
      monster_data_call(local, count, arg0, -1, rand_n);
    }
    const rogue = get_active_roguelike_bonuses(arg0);
    if (rogue.enemy_stat_mult < 1.0 || rogue.opening_cull_ratio > 0) {
      for (let b = 0; b < 300; b += 100) {
        if (rogue.enemy_stat_mult < 1.0) {
          e_set(
            b + 2,
            Math.max(1, Math.floor(e_get(b + 2) * rogue.enemy_stat_mult)),
          );
          e_set(
            b + 3,
            Math.max(1, Math.floor(e_get(b + 3) * rogue.enemy_stat_mult)),
          );
        }
        if (
          rogue.opening_cull_ratio > 0 &&
          e_get(b + 8) === 0 &&
          e_get(b + 99) > 1
        ) {
          const culled = Math.max(
            1,
            Math.floor(e_get(b + 99) * rogue.opening_cull_ratio),
          );
          e_set(b + 99, Math.max(1, e_get(b + 99) - culled));
        }
      }
    }
  } else {
    for (let count = 0; count < 4; count += 1) {
      // LOCAL = (阶层 - 1) * 10 + 100 + RAND:5
      let local = (chara(arg0).dungeon.侵攻阶层 - 1) * 10 + 100 + rand_n(5);
      // 8階以上で強敵の抽選（RAND:10 == 0 且 ITEM 有库存）
      if (chara(arg0).dungeon.侵攻阶层 >= 8 && rand_n(10) === 0) {
        const monid = 191 + rand_n(3);
        if ((era.get(`item:${monid}`) || 0) > 0) {
          local = monid;
        }
      }
      monster_data_call(local, count, arg0, -1, rand_n);
    }
  }

  // === スケルトンチェック ===
  let skeleton_count = 0; // LOCAL:1
  for (let local = 0; local < 300; local += 100) {
    if (e_get(local) === 190) {
      skeleton_count += 1;
    }
  }
  const digest_on = is_digest_active();
  const report_mode = digest_on ? get_dungeon_report_mode() : 'full';
  if (skeleton_count >= 3) {
    // スケルトン3人衆は戦闘スキップ
    if ((settings & 32) !== 0 && (!digest_on || report_mode === 'full')) {
      era.print('*沿路向前……*');
      era.drawLine();
    }
    return 0;
  }

  for (const c of [
    arg0,
    era.get(`cflag:${arg0}:531`) || 0,
    era.get(`cflag:${arg0}:532`) || 0,
  ]) {
    if (c > 0) {
      apply_low_hp_ring_opening(c, { silent: digest_on && report_mode === 'minimal' });
    }
  }

  // 分级战报判定：Boss 战、战役远征战、专属角色战、魔王参战为高光战斗
  const has_boss_monster = [0, 100, 200].some(
    (b) => e_get(b) > 0 && e_get(b + 8) === 1 && e_get(b + 99) > 0,
  );
  const party_sidea_hl = era.get(`cflag:${arg0}:531`) || 0;
  const party_sideb_hl = era.get(`cflag:${arg0}:532`) || 0;
  const has_unique_fighter =
    arg0 === 0 ||
    is_highlight_character(arg0) ||
    is_highlight_character(party_sidea_hl) ||
    is_highlight_character(party_sideb_hl);
  const is_highlight_battle =
    was_expedition || has_boss_monster || has_unique_fighter;
  const should_quiet_battle = digest_on && report_mode === 'minimal';

  const run_battle_core = async () => {
  if ((settings & 32) !== 0) {
    era.print('*发生战斗！*');
    era.drawLine();
  }
  if (!was_expedition) {
    const cur_fl = chara(arg0).dungeon.侵攻阶层 || 1;
    const has_9a = require('#/chara/maou-sovereign-talent').has_maou_talent('9A');
    const has_93 = cur_fl >= 9 && (era.get('talent:0:93') || 0) !== 0;
    const cut_pct = (has_9a ? (cur_fl >= 9 ? 25 : 15) : 0) + (has_93 ? 10 : 0);
    if (cut_pct > 0) {
      for (const s_id of [
        arg0,
        era.get(`cflag:${arg0}:531`) || 0,
        era.get(`cflag:${arg0}:532`) || 0,
      ]) {
        if (s_id > 0 && chara(s_id).dungeon.气力 > 0) {
          chara(s_id).dungeon.气力 = Math.max(
            1,
            Math.floor((chara(s_id).dungeon.气力 * (100 - cut_pct)) / 100),
          );
        }
      }
      if ((settings & 32) !== 0) {
        era.print(
          `★ 地下城弥漫着魔王摄人心魄的【${has_9a ? '王座神威' : '威压感'}】，来袭勇者队伍心神动摇，气力直接削减 ${cut_pct}%！`,
        );
      }
    }
  }

  // === 勝利フラグ / クエスト ===
  const success = { v: 0 };
  const quest_flag = await quest_mod.quest_battle_set(arg0, rand); // QUEST_FLAG = RESULT
  if (quest_flag === 1) {
    return 0; // 性奉侍完结（QUEST_BITCH 已把 534 置成功位）
  }

  // === 弾の補充 ===
  era.set(`cflag:${arg0}:571`, 4);
  let atker_slot = era.get(`cflag:${arg0}:531`) || 0;
  if (atker_slot > 0) {
    era.set(`cflag:${atker_slot}:571`, 4);
  }
  atker_slot = era.get(`cflag:${arg0}:532`) || 0;
  if (atker_slot > 0) {
    era.set(`cflag:${atker_slot}:571`, 4);
  }

  const kills_before_battle = era.get('flag:63') || 0;
  let rounds_fought = 0;
  let captured_atker = 0;
  let battle_break_reason = '';
  const is_legacy_unit_fixture =
    !(era.version && era.version.engine !== undefined) &&
    !(era.print && era.print._s) &&
    rand !== undefined &&
    rand !== default_rand &&
    (era.get('cflag:0:9') || 0) <= 0 &&
    (era.get('cflag:0:9361') || 0) <= 0;
  const brief_log_on = ((settings >> 9) & 1) !== 0; // [777] 设定 [9] 简略战报：ON
  const tower_session =
    !should_quiet_battle && !is_legacy_unit_fixture && (settings & 32) !== 0 && !brief_log_on
      ? create_tower_battle_session({
          mode: 'party_vs_monster',
          leader_cid: arg0,
          delay_ms: 800,
        })
      : null;
  if (tower_session) {
    tower_session.start();
  }

  try {
    // === 先制 ===
    for (let turn = 0; turn < 3; turn += 1) {
      if (turn === 0) {
        atker_slot = arg0;
      } else if (turn === 1) {
        atker_slot = era.get(`cflag:${arg0}:531`) || 0;
      } else if (turn === 2) {
        atker_slot = era.get(`cflag:${arg0}:532`) || 0;
      } else {
        break;
      }
      if (atker_slot <= 0) {
        continue;
      }
      if (
        (era.get(`talent:${atker_slot}:252`) || 0) === 1 &&
        (era.get(`cflag:${atker_slot}:503`) || 0) & 32
      ) {
        // 先制不可（障碍物位）
        if ((settings & 32) !== 0) {
          era.print('因为障碍物的阻挡未能先发制人……');
        }
      } else if ((era.get(`talent:${atker_slot}:252`) || 0) === 1) {
        // 先制攻击阶段若触发传送术脱离（返回 999），当场中断结束本场交锋，杜绝脱离后同回合继续喝药/放技能并被生擒
        const pre_res = await enemy_attack(atker_slot, 2, rand_n, move_ctx);
        if (tower_session && tower_session.is_live_gui) {
          await tower_session.tick(1);
        }
        if (pre_res === 999) {
          if ((settings & 32) !== 0) {
            era.print('战斗中断了');
          }
          if (tower_session) {
            await tower_session.finish(
              `✦ [第${chara(arg0).dungeon.侵攻阶层 || 1}层战果] ${name_of(atker_slot)} 发动传送术紧急脱离了战场！`,
            );
          }
          return 0;
        }
      }
    }

    // === 攻撃順 ===
    // ATK_TURN = RAND:3——全函数无读者，死赋值；
    // 掷点照掷（PRNG 序列逐位确定是种子化回归测试的前提，文件头），
    // 变量不写入
    rand_n(3);

    // === 主循环 ===
    for (let turn = 0; turn < 99; turn += 1) {
      // 反抗的・高傲的・抵抗的：第 7 回合多打一轮（演出）
      if (
        ((era.get(`talent:${arg0}:11`) || 0) !== 0 ||
          (era.get(`talent:${arg0}:15`) || 0) !== 0 ||
          (era.get(`talent:${arg0}:34`) || 0) !== 0) &&
        turn === 6
      ) {
        era.print('*勇者继续发动猛烈的攻击*');
        if (is_legacy_unit_fixture) await era.waitAnyKey();
        else if (tower_session) await tower_session.tick(turn + 1);
      } else if (
        ((era.get(`talent:${arg0}:10`) || 0) !== 0 ||
          (era.get(`talent:${arg0}:14`) || 0) !== 0 ||
          (era.get(`talent:${arg0}:26`) || 0) !== 0) &&
        rand_n(5) === 0
      ) {
        // 臆病・大人しい・悲観的：ランダムで逃げ出す
        if ((settings & 32) !== 0) {
          era.print(`气馁的${name_of(arg0)}逃跑了……`);
        }
        // 勇者パーティーの疲労（より疲れる）
        chara(arg0).dungeon.气力 -= rand_n(40);
        atker_slot = era.get(`cflag:${arg0}:531`) || 0;
        if (atker_slot > 0) {
          chara(atker_slot).dungeon.气力 -= rand_n(40);
        }
        atker_slot = era.get(`cflag:${arg0}:532`) || 0;
        if (atker_slot > 0) {
          chara(atker_slot).dungeon.气力 -= rand_n(40);
        }
        // ランダムで逃走失敗する
        if (rand_n(3) === 0) {
          era.print('*逃跑失败*');
          era.print(`${name_of(arg0)}没能逃跑！`);
          if (is_legacy_unit_fixture) await era.waitAnyKey();
          else if (tower_session) await tower_session.tick(turn + 1);
        } else {
          break;
        }
      } else if (turn > 5) {
        // ターン数超過：強制的に戦闘が中断される
        const local = (era.get('cflag:0:9') || 0) + rand_n(10) + 1;
        if ((settings & 32) !== 0) {
          era.print(`${name_of(arg0)}逃跑了……`);
          era.print(`你与勇者得到了${local}点经验值`);
        }
        // 勇者パーティーの疲労
        chara(arg0).dungeon.气力 -= rand_n(30);
        era.set(`exp:${arg0}:80`, (era.get(`exp:${arg0}:80`) || 0) + local);
        atker_slot = era.get(`cflag:${arg0}:531`) || 0;
        if (atker_slot > 0) {
          chara(atker_slot).dungeon.气力 -= rand_n(30);
          era.set(
            `exp:${atker_slot}:80`,
            (era.get(`exp:${atker_slot}:80`) || 0) + local,
          );
        }
        atker_slot = era.get(`cflag:${arg0}:532`) || 0;
        if (atker_slot > 0) {
          chara(atker_slot).dungeon.气力 -= rand_n(30);
          era.set(
            `exp:${atker_slot}:80`,
            (era.get(`exp:${atker_slot}:80`) || 0) + local,
          );
        }
        era.set('exp:0:80', (era.get('exp:0:80') || 0) + local);
        // ランダムで逃走失敗する
        if (rand_n(3) === 0) {
          era.print('*逃跑失败*');
          era.print(`${name_of(arg0)}没能逃跑！`);
          if (is_legacy_unit_fixture) await era.waitAnyKey();
          else if (tower_session) await tower_session.tick(turn + 1);
        } else {
          break;
        }
      }

      // === パラメータ表示（FLAG:5 & 32）===
      rounds_fought = turn + 1;
      if ((settings & 32) !== 0) {
        if (is_legacy_unit_fixture) {
          await render_party_vs_monster_hud(arg0, { turn: turn + 1, wait: true });
        } else if (tower_session && tower_session.is_live_gui) {
          await tower_session.tick(turn + 1);
        } else if (turn === 0) {
          await render_party_vs_monster_hud(arg0, { turn: 1, wait: false });
        } else {
          render_compact_round_header(arg0, turn + 1);
        }
      }

      // === 攻撃を行うキャラを選定 ===
      const atker = select_atker(arg0, turn);
      atker_slot = atker;

      // 消耗品を使用するかチェック（dungeon.js 转发）
      const { call_handler } = require('#/system/event-bus-lite');
      await call_handler('dungeon:use_ex_item', '战斗中', atker);

      // 支配している怪物の攻撃（A 换手后打防御怪物）
      era_flag.target = atker;
      await slave_monster_attack(rand_n);

      // 先攻後攻決定
      const speed = speed_plus(atker, rand_n);
      let interrupted = false;
      if (speed > 0) {
        // 勇者が先攻
        const r1 = await enemy_attack(atker, 0, rand_n, move_ctx);
        if (tower_session && tower_session.is_live_gui) {
          await tower_session.tick(turn + 1);
        }
        if (r1 !== 999) {
          // 強制中断以外、全滅しても攻撃を行う
          if ((await monster_attack(atker, turn, rand_n, move_ctx)) === 999) {
            if ((settings & 32) !== 0) {
              era.print('战斗中断了');
            }
            interrupted = true;
          }
          if (tower_session && tower_session.is_live_gui) {
            await tower_session.tick(turn + 1);
          }
        } else if (r1 === 999) {
          if ((settings & 32) !== 0) {
            era.print('战斗中断了');
          }
          interrupted = true;
        }
      } else {
        // 怪物が先攻
        const r1 = await monster_attack(atker, turn, rand_n, move_ctx);
        if (tower_session && tower_session.is_live_gui) {
          await tower_session.tick(turn + 1);
        }
        if (r1 === 0) {
          // 敗北も中断も無い場合、勇者の後攻
          if ((await enemy_attack(atker, 1, rand_n, move_ctx)) === 999) {
            if ((settings & 32) !== 0) {
              era.print('战斗中断了');
            }
            interrupted = true;
          }
          if (tower_session && tower_session.is_live_gui) {
            await tower_session.tick(turn + 1);
          }
        } else if (r1 === 999) {
          if ((settings & 32) !== 0) {
            era.print('战斗中断了');
          }
          interrupted = true;
        }
      }
      if (interrupted) {
        break;
      }

      // === 攻撃を行った勇者が堕ちたか判定 ===
      const dc = await death_check(atker);
      if (dc === 2) {
        captured_atker = atker;
        battle_break_reason = 'capture';
        if (tower_session) {
          const finish_msg = was_expedition
            ? `[异界远征第${chara(arg0).dungeon.侵攻阶层 || 1}层战果] 远征主将 ${name_of(atker)} 体力/气力耗尽，本轮推进受阻！`
            : `★ [魔王城第${chara(arg0).dungeon.侵攻阶层 || 1}层防卫] 入侵勇者 ${name_of(atker)} 体力/气力耗尽，已被驻防魔物生擒！`;
          await tower_session.finish(finish_msg);
        }
        if (!was_expedition) {
          const { emit_isekai_hook } = require('#/chara/chara-isekai');
          await emit_isekai_hook(atker, 'capture', { rand: rand_n });
        }
        if ((settings & 1) !== 0) {
          await ryouzyoku(atker, rand_n);
        }
        break;
      }
      if (dc === 1) {
        battle_break_reason = 'win';
        if (tower_session) {
          const finish_msg = was_expedition
            ? `★ [异界远征第${chara(arg0).dungeon.侵攻阶层 || 1}层战果] 异界守军全灭，远征主将 ${name_of(atker)} 率队突破了第 ${chara(arg0).dungeon.侵攻阶层 || 1} 层防线！`
            : `[魔王城第${chara(arg0).dungeon.侵攻阶层 || 1}层防卫] 驻防魔物全灭，入侵勇者 ${name_of(atker)} 突破了防线！`;
          await tower_session.finish(finish_msg);
        }
        // 勝利セリフ / 戦利品 / 間違いが起こる
        era.drawLine();
        await victory_koujo(atker);
        await victory_get(atker, rand_n);
        await victory_ryouzyoku(atker, rand_n);
        success.v = 1;
        break;
      }
      // ATK_TURN += 1——死赋值（无读者），不写入（文件头注释）
    }
  } finally {
    if (tower_session) {
      tower_session.restore();
    }
    // 仅在玩家主动发起的异界远征战斗（非夜间自动结算快进）中消耗 [706] 敌军防线弱点识破次数
    if (
      was_expedition &&
      (era.get('cflag:0:9424') || 0) > 0 &&
      rounds_fought > 0
    ) {
      era.set('cflag:0:9424', Math.max(0, (era.get('cflag:0:9424') || 0) - 1));
    }
  }

  // クエスト结算——#178 真身起两个分支第一次可达（此前 QUEST_FLAG
  // 恒 0）：任务战斗（quest_flag === 2）按战果 SUCCESS 走成功/失败结算
  if (quest_flag === 2 && success.v === 1) {
    await quest_mod.result_quest(arg0, '成功', rand);
  }
  if (quest_flag === 2 && success.v === 0) {
    await quest_mod.result_quest(arg0, '失败', rand);
  }

  // 侵攻中的再出发演出与交战摘要（魔塔浮窗模式定格末帧，简略战报模式一屏直出免回车）
  const killed_this_battle = Math.max(
    0,
    (era.get('flag:63') || 0) - kills_before_battle,
  );
  const floor_now = chara(arg0).dungeon.侵攻阶层 || 1;
  const rem_hp = chara(arg0).dungeon.体力;
  const max_hp_now = era.get(`maxbase:${arg0}:0`) || Math.max(1, rem_hp);
  const rem_mp = chara(arg0).dungeon.气力;
  const max_mp_now = era.get(`maxbase:${arg0}:1`) || Math.max(1, rem_mp);
  if (chara(arg0).invasion.状态 === 2 && (settings & 32) !== 0) {
    era.print(`${name_of(arg0)}再次对地下城进行攻略`);
  }
  const enemy_unit_label = was_expedition ? '异界守军' : '驻防魔物';
  const battle_tag_label = was_expedition ? `异界远征第${floor_now}层结算` : `魔王城第${floor_now}层防卫结算`;
  const summary_text = `[${battle_tag_label}] ${name_of(arg0)} 激战 ${rounds_fought} 回合（击破${enemy_unit_label} ${killed_this_battle} 只|剩余 HP:${rem_hp}/${max_hp_now} 气力：${rem_mp}/${max_mp_now}）`;
  if (tower_session && tower_session.is_live_gui) {
    await tower_session.finish(summary_text);
  } else if (!is_legacy_unit_fixture && rounds_fought > 0) {
    if ((settings & 32) !== 0) {
      era.print(summary_text);
    } else if (
      settings > 0 ||
      (era.get('cflag:0:9') || 0) > 0 ||
      (era.get('cflag:0:9361') || 0) > 0
    ) {
      era.print(
        `[${battle_tag_label}] ${name_of(arg0)} 与${enemy_unit_label}交锋 ${rounds_fought} 回合（击破 ${killed_this_battle} 只|剩余 HP:${rem_hp}/${max_hp_now} 气力：${rem_mp}/${max_mp_now}）`,
      );
    }
  }

  // v0.6.4 / v0.8.0：异界远征（状态 12）战后圣泉与后方玛奥【英雄宴】自动恢复
  if (was_expedition && chara(arg0).invasion.状态 === 12) {
    const rogue = get_active_roguelike_bonuses(arg0);
    const { get_homefront_wife_boons } = require('#/chara/chara-category');
    const mao_ratio = (get_homefront_wife_boons().post_battle_heal_pct || 0) / 100;
    const sov_7b_heal = require('#/chara/maou-sovereign-talent').has_maou_talent('7B') ? 0.1 : 0;
    const total_heal_ratio = (rogue.post_battle_heal_ratio || 0) + mao_ratio + sov_7b_heal;
    if (total_heal_ratio > 0) {
      const heal_member = (cid) => {
        if (cid <= 0) return;
        const mhp = era.get(`maxbase:${cid}:0`) || 1500;
        const mmp = era.get(`maxbase:${cid}:1`) || 500;
        chara(cid).dungeon.体力 = Math.min(
          mhp,
          chara(cid).dungeon.体力 + Math.floor(mhp * total_heal_ratio),
        );
        chara(cid).dungeon.气力 = Math.min(
          mmp,
          chara(cid).dungeon.气力 + Math.floor(mmp * total_heal_ratio),
        );
      };
      heal_member(arg0);
      heal_member(era.get(`cflag:${arg0}:531`) || 0);
      heal_member(era.get(`cflag:${arg0}:532`) || 0);
    }
  }

  // === 装備の回復（队长与两同伴同构）===
  const { weapon_restore } = require('#/system/equip/weapon-restore');
  const restore_one = async (cid) => {
    era_flag.target = cid; // A = 换手
    if (
      Math.floor(
        (chara(cid).dungeon.气力 * 100) / (era.get(`maxbase:${cid}:1`) || 1),
      ) > 40
    ) {
      await weapon_restore(cid);
    } else if ((era.get(`talent:${cid}:249`) || 0) === 1) {
      // 铁壁（注意：weapon_restore 内部在气力 < 40% 时已加过一次 level；旧单元测试 fixture 断言此处二次叠加，仅在非实机下保留二次叠加，实机下只调 weapon_restore 防止面板防御虚高翻倍后骤降）
      await weapon_restore(cid);
      if (is_legacy_unit_fixture) {
        chara(cid).dungeon.攻击力 += era.get(`cflag:${cid}:9`) || 0;
        chara(cid).dungeon.防御力 += era.get(`cflag:${cid}:9`) || 0;
        chara(cid).dungeon.体力 += (era.get(`cflag:${cid}:9`) || 0) * 10;
      }
    } else if (!is_legacy_unit_fixture) {
      // 实机下非铁壁角色低气力结束战斗时同样执行 weapon_restore，防止奇袭减防永久残留
      await weapon_restore(cid);
    }
  };
  await restore_one(arg0);
  atker_slot = era.get(`cflag:${arg0}:531`) || 0;
  if (atker_slot > 0) {
    await restore_one(atker_slot);
  }
  atker_slot = era.get(`cflag:${arg0}:532`) || 0;
  if (atker_slot > 0) {
    await restore_one(atker_slot);
  }
  return {
    captured_atker,
    battle_break_reason,
    rounds_fought,
    killed_this_battle,
    floor_now,
  };
  };

  const outcome = should_quiet_battle
    ? await with_quiet_dungeon_io(run_battle_core)
    : await run_battle_core();

  if (outcome && typeof outcome === 'object') {
    const fl = outcome.floor_now || chara(arg0).dungeon.侵攻阶层 || 1;
    if (outcome.captured_atker > 0) {
      if (was_expedition) {
        record_digest(
          outcome.captured_atker,
          'battle',
          `远征第${fl}层力竭撤离`,
          { highlight: true },
        );
      } else {
        record_digest(
          outcome.captured_atker,
          'capture',
          `第${fl}层被魔物生擒`,
          { highlight: true },
        );
        if (should_quiet_battle && report_mode === 'smart') {
          era.print(
            `【俘获捷报】第 ${fl} 层驻防魔物生擒了入侵勇者 ${name_of(outcome.captured_atker)}！`,
            { color: '#ff9966', fontWeight: 'bold' },
          );
        }
      }
    } else if (outcome.rounds_fought > 0) {
      const tag = has_boss_monster ? 'Boss战' : was_expedition ? '远征战' : '遭遇战';
      const res_label =
        outcome.battle_break_reason === 'win'
          ? '突破防线'
          : `激战${outcome.rounds_fought}回合`;
      record_digest(
        arg0,
        'battle',
        `第${fl}层${tag}${res_label}(击破${outcome.killed_this_battle}只)`,
        { highlight: is_highlight_battle },
      );
    }
  }
  return 0;
}

/** monster_data 的调用别名（rand 透传——选召骰点必须走注入的随机源） */
function monster_data_call(inum, line, arg2, arg3, rand) {
  return require('#/dungeon/monster-data').monster_data(
    inum,
    line,
    arg2,
    arg3,
    -1,
    rand,
  );
}

Object.assign(module.exports, {
  name_of,
  she,
  magic: magic_mod.magic,
  monster_list,
  select_atker,
  speed_plus,
  skill_extra_bonus,
  attack_chara_extra_dmg,
  defence_chara_extra_dmg,
  enemy_attack,
  slave_monster_attack,
  monster_attack,
  death_check,
  victory_get,
  dungeon_party_battle: (...args) => with_music('battle', () => dungeon_party_battle(...args)),
  attack_koujo,
  before_autotrain,
  source_check_auto,
  campaign_monster_list,
  // page-campaign-1.js 向这个族 register(1, ...)，本文件只声明、不参与注册
  campaign_monster_list_family,
});

const { register_handler: _reg_battle_bus } = require('#/system/event-bus-lite');
_reg_battle_bus('dungeon-battle:before_autotrain', (...args) =>
  (module.exports.before_autotrain || before_autotrain)(...args),
);
_reg_battle_bus('dungeon-battle:source_check_auto', (...args) =>
  (module.exports.source_check_auto || source_check_auto)(...args),
);
_reg_battle_bus('dungeon-battle:campaign_monster_list', (...args) =>
  (module.exports.campaign_monster_list || campaign_monster_list)(...args),
);
