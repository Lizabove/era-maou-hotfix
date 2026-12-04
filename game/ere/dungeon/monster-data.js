/**
 * @file 怪物状态生成与改造。issue #175（阶段 3 H6）实现 monster_data、
 *     骷髅兵和怪物名；issue #340（阶段 5a L9）补齐怪物改造菜单与判定。
 *
 * **为什么随 H6 实现（隐性硬前置，SOP §2 判断条件）**：H6 工单内容只有两个
 * 战斗文件的 22 个函数，但 dungeon_party_battle 的怪物全靠本函数写进 E
 * 数组（本文件是 E 数组的唯一写者）——本函数缺位的后果（实测推演）：
 * E 全空 → death_check 的怪物侧 ALIVE == 0 → RETURN 1 → 勇者每战
 * 必胜且 monster_attack 因 MEMBER == 0 直接返回，**勇者不掉血**，这张工单
 * 「让勇者会被打退」的核心交付落空。与 #169 把 chara-make.js 拉进阶段 3 成
 * 为 H1 是同一形式。怪物属性数据在 ere/data/monster-database.js（#168
 * 结论 6 先例）。
 *
 * 说明（有意偏离，均注明依据）：
 *   - **E 数组走引擎变量**（yml/E.yml 建桶，见该文件头注）：数字下标寻址
 *     `era.get/set('e:N')`，读写统一经帮手 e_get/e_set（getter 一律 || 0
 *     取默认值——E 全区初始 0，ere 侧未写槽读 undefined）；
 *   - ere 无全局 RAND 序列（#117），随机经注入的 rand 掷出（缺省
 *     Math.random——run_dungeon 第二参先例）；
 *   - 88 个怪物函数 → 数据表查表（MONSTER_DATABASE）；skeleton 的
 *     动态等级保留为函数；
 *   - GROUP 战用段（GROUP != -1 分支）无调用方传 GROUP
 *     （全库调用 monster_data 均 4 参以内），结构保留、注释标注；
 *   - 名字拼接（monstername 的 #FUNCTIONS 与 monster_name 的 PRINT 链）
 *     改为返回字符串，由调用方并入一次 era.print（引擎 print 每调用一行，
 *     同显示行归并先例）；
 *   - ITEM:INUM（怪物所持数，经济的怪物库存）经 `item:${inum}` 寻址
 *     （ere 侧 game-stronghold.js 等先例；ITEM = data.item.hold）。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { select_yes_no } = require('#/utils/button-grid');
const { MONSTER_DATABASE } = require('#/data/monster-database');
const { log_caught_error } = require('#/utils/safe-catch');

/** RAND:N（0..N-1）的缺省实现 */
function default_rand(n) {
  return Math.floor(Math.random() * n);
}

/**
 * v0.6.4：远征猎场（向着世界之外）10 阶梯推荐等级：
 * 战役 1 ~ 10 依次对应 Lv.50 ~ Lv.500（每阶 +50 级，必须通关前一阶方可解锁下一阶）。
 */
function campaign_dungeon_lv() {
  const campaign = era.get('flag:400') || 0; // FLAG:400 当前战役编号
  if (campaign >= 1 && campaign <= 10) {
    return campaign * 50;
  }
  return 0;
}

/**
 * enemy_data_check 与 crusader 段：ARG 被声明成形参，却漏了 INUM/TOP 的
 * 赋值，两个入口字面执行都恒 0；#333 结论不修复，因此这里保留无操作行为。
 */
function enemy_data_check(inum, top) {
  void inum;
  void top;
  return 0;
}

/** E 数组读：未写槽取 0（全局数组初始 0 的等价物） */
function e_get(i) {
  return era.get(`e:${i}`) || 0;
}

/** E 数组写 */
function e_set(i, v) {
  era.set(`e:${i}`, v);
}

/** 怪物名（Item.yml 的登记名；%ITEMNAME:ID%） */
function item_name(id) {
  return era.get(`itemname:${id}`) ?? '';
}

/**
 * skeleton：骷髅兵——等级随掷点或阶层动态，所以不进
 * 数据表。ARG:1 < 0 时 RAND:9+1，否则用 ARG:1 的当前阶层（CFLAG:501）。
 * @param {number} top 列头
 * @param {number} arg1 怪物持有者的角色号（-1 = 无）
 * @param {(n: number) => number} rand RAND:N 随机源
 */
function skeleton(top, arg1, rand) {
  let lv;
  if (arg1 < 0) {
    lv = rand(9) + 1;
  } else {
    lv = era.get(`cflag:${arg1}:501`) || 0;
  }
  e_set(top, 190); // 怪物番号
  e_set(top + 1, lv + 1); // 等级
  e_set(top + 2, lv + 1); // 攻击力
  e_set(top + 3, lv + 1); // 防御力
  e_set(top + 4, 0); // 速度
  e_set(top + 5, 0); // 特殊
  e_set(top + 6, 0); // 魔法
  e_set(top + 7, 0); // 凌辱类型
  e_set(top + 10, 0); // 耐性
}

/**
 * 怪物改造位（FLAG:(怪物番号 + 700)）：低两位 = 强化改造、百位段 = 兵种，
 * 拼名与生成都读它（monstername / monster_name / monster_data 共用）。
 * @param {number} id 怪物识别号
 * @returns {number} 改造位（EXTRA）
 */
function monster_extra(id) {
  return era.get(`flag:${id + 700}`) || 0;
}

/**
 * monstername：怪物名拼接（#FUNCTIONS——返回字符串）。
 * 改造前缀（上级/地形适应定语/酸性/猛毒/装甲）+ 怪物名 + 兵种。
 * @param {number} id 怪物识别号
 * @returns {string} 拼接名
 */
function monstername(id) {
  let out = '';
  const extra = monster_extra(id);
  const mod = extra % 100;
  if (mod === 1) {
    out += '上级';
  } else if (mod === 2) {
    // 地形适应定语按该层的房间类型（FLAG:(层 + 349)）
    const room =
      id < 190
        ? era.get(`flag:${Math.trunc((id - 100) / 10) + 1 + 349}`) || 0
        : 0;
    if (room === 500) {
      out += '遗迹街的';
    } else if (room === 501) {
      out += '沼地的';
    } else if (room === 502) {
      out += '饲养的';
    } else if (room === 503) {
      out += '冰封的';
    } else if (room === 504) {
      out += '灼热的';
    } else if (room === 505) {
      out += '迷宫的';
    } else if (room === 506) {
      out += '标本的';
    } else if (room === 507) {
      out += '花街的';
    } else if (room === 508) {
      out += '赌场的';
    } else if (room === 509) {
      out += '魔导的';
    } else if (room === 510) {
      out += '温泉的';
    } else if (room === 511) {
      out += '斗技的';
    }
  } else if (mod === 3) {
    out += '酸性';
  } else if (mod === 4) {
    out += '猛毒';
  } else if (mod === 5) {
    out += '装甲';
  }
  out += item_name(id);
  const troop = Math.floor(extra / 100) % 100;
  if (troop === 1) {
    out += '弓兵';
  } else if (troop === 2) {
    out += '魔导兵';
  } else if (troop === 3) {
    out += '催眠师';
  } else if (troop === 4) {
    out += '肉铠兵';
  }
  return out;
}

/**
 * monster_name：打印型名字拼接。与 monstername 同构
 * （前缀 + 名 + 兵种）；第二参（1 = 空格配置）控制的 STRLENS 半角
 * 字宽对齐段无 era 通道（引擎 print 自适应布局），不移植（注释留痕），
 * 签名相应只留识别号。
 * @param {number} id 怪物识别号
 * @returns {string} 拼接名（供调用方并入一次 era.print）
 */
function monster_name(id) {
  // STRLENS 空格对齐段：ere 无字宽对齐通道，不移植
  return monstername(id);
}

/**
 * monster_setup_able：判定怪物能否选择指定改造或兵种。
 * @param {number} id 怪物识别号
 * @param {number} selection 改造菜单号
 * @param {(n: number) => number} [rand] RAND:N 随机源
 * @returns {number} 1 = 可选，0 = 不可选
 */
function monster_setup_able(id, selection, rand = default_rand) {
  // 无改造、上级化对全种族可用；土地适应只限常规怪物。
  if (selection === 0 || selection === 1) return 1;
  if (selection === 2 && id < 190) return 1;

  // 怪物种族与法术取自 monster_data 的第 0 防卫列。
  monster_data(id, 0, -1, -1, -1, rand);
  const type = e_get(7); // E:7 = 凌辱类型（怪物种族）
  const magic = e_get(6); // E:6 = 怪物固有魔法

  if ((type === 2 || type === 5) && selection === 3) return 1;
  if (type !== 2 && selection === 5) return 1;

  const humanoid = [1, 6, 7, 8, 9].includes(type);
  if (humanoid) {
    if ([50, 51, 54].includes(selection)) return 1;
    if (selection === 52 && magic !== 3) return 1;
    if (selection === 53 && magic !== 2) return 1;
  } else if (selection === 4) {
    return 1;
  }
  return 0;
}

/** 改造菜单正文 */
const MONSTER_MOD_LABELS = Object.freeze({
  0: '无改造',
  1: '上级化',
  2: '土地适应',
  3: '酸性化',
  4: '猛毒化',
  5: '装甲化',
});

/** 兵种菜单正文 */
const MONSTER_TROOP_LABELS = Object.freeze({
  50: '普通兵',
  51: '弓兵',
  52: '魔导兵',
  53: '催眠师',
  54: '肉铠兵',
});

/**
 * monster_setup：怪物改造菜单。选择可用改造、确认并支付
 * 1000 资金后更新 FLAG:(怪物号+700)，随后留在菜单继续选择。
 *
 * KAI_LIST 是调用方部下一览的死回传（赋值后无读者，dungeon 信息页已随
 * #685 删除）；ere 调用方同样不消费，因此所有退出路径统一返回 0。
 * @param {number} id 怪物识别号（100-199）
 * @param {(n: number) => number} [rand] RAND:N 随机源
 * @returns {Promise<number>} 0；非法识别号返回 999
 */
async function monster_setup(id, rand = default_rand) {
  // 错误值直接退回。
  if (id === 999 || id < 100 || id > 199) return 999;

  const floor = id < 190 ? Math.trunc((id - 100) / 10) + 1 : 0;
  const room = floor > 0 ? era.get(`flag:${floor + 349}`) || 0 : 0;

  for (;;) {
    const extra = monster_extra(id); // FLAG:(ARG + 700) = 改造位
    era.print(`${monster_name(id)}的改造`);
    era.print(`所持金 ${era_flag.money}`);
    era.print(
      room >= 500 && room < 512 ? `设施：${item_name(room)}` : '设施：道路',
    );

    const selected_mod = extra % 100;
    for (let selection = 0; selection < 10; selection += 1) {
      const able = monster_setup_able(id, selection, rand);
      const label = MONSTER_MOD_LABELS[selection];
      if (label !== undefined && able === 1) {
        era.printButton(
          `${label}${selected_mod === selection ? ' *' : ''}`,
          selection,
        );
      }
    }

    // 只有人形五种族显示兵种菜单。
    monster_data(id, 0, -1, -1, -1, rand);
    if ([1, 6, 7, 8, 9].includes(e_get(7))) {
      era.print('--- 兵种 ---');
      const selected_troop = (Math.trunc(extra / 100) % 100) + 50;
      for (let selection = 50; selection < 60; selection += 1) {
        const able = monster_setup_able(id, selection, rand);
        const label = MONSTER_TROOP_LABELS[selection];
        if (label !== undefined && able === 1) {
          era.printButton(
            `${label}${selected_troop === selection ? ' *' : ''}`,
            selection,
          );
        }
      }
    }

    era.drawLine();
    era.printButton('返回', 999);
    // PRINT 菜单 + INPUT 是自由输入；按钮只改善可点击性，不收紧输入集。
    const selection = await era.input({ useRule: false });
    if (selection === 999) return 0;
    if (monster_setup_able(id, selection, rand) === 0) return 0;

    era.print('改造需要1000资金');
    if (era_flag.money < 1000) {
      await era.printAndWait('没钱还是用杂鱼兵吧！');
      return 0;
    }
    if ((await select_yes_no()) === 1) return 0;

    let next_extra;
    if (selection < 50) {
      next_extra = Math.trunc(extra / 100) * 100 + selection;
    } else {
      next_extra =
        Math.trunc(extra / 10000) * 10000 +
        (selection - 50) * 100 +
        (extra % 100);
    }
    era.set(`flag:${id + 700}`, next_extra);
    era_flag.money -= 1000;
    era_exflag.legit_money -= 1000;
  }
}

/**
 * monster_data：把怪物写进 E 数组的一列。
 *
 * 流程：等级骰 → 数量两骰（GROUP 战取大、常规则取小）→ boss 化 →
 * 查数据表写属性 → 精英随从修正 → 兵种改造补正 → 迷宫等级缩放。
 *
 * @param {number} inum 怪物识别号（可被本函数改写为 190 骷髅）
 * @param {number} line 队列（0-2 防御三列、3 = 勇者(A)配下、
 *   4 = 勇者(T)配下、5 = X 的怪物数据取得；列头 = line * 100）
 * @param {number} [arg2] 勇者A（缺省 -1；LINE == 3 与骷髅战用）
 * @param {number} [arg3] 奴隶的对手勇者T（缺省 -1；LINE == 4 用）
 * @param {number} [group] GROUP 战分组（缺省 -1；全库无调用方
 *   传它，结构保留）
 * @param {(n: number) => number} [rand] RAND:N 随机源（缺省均匀随机）
 * @returns {number} 恒 return 0
 */
function monster_data(inum, line, arg2 = -1, arg3 = -1, group = -1, rand) {
  const rand_n = rand ?? default_rand;
  const top = line * 100; // TOP = 列头

  // —— 怪物生成レベル ——
  let lv;
  if (inum >= 600) {
    // イベント領域のモンスター：campaign_dungeon_lv（战役等级）
    const camp_lv = campaign_dungeon_lv();
    lv = Math.floor(camp_lv / 10) + 2;
    if (rand_n(10) < camp_lv % 10) {
      lv += 1;
    }
  } else {
    const master_lv = era.get('cflag:0:9') || 0; // CFLAG:0:9 魔王等级
    lv = Math.floor(master_lv / 12) + 2;
    if (rand_n(10) < master_lv % 10) {
      lv += 1;
    }
  }

  // —— 数量第一骰 LOCAL:1 ——
  let first_count;
  if (group === -1) {
    if (inum >= 600) {
      first_count = rand_n(10) + 1;
    } else if (line >= 0 && line < 3) {
      const held = era.get(`item:${inum}`) || 0;
      if (held <= 0) {
        // 全滅の場合骷髅兵（数は後の第二骰で小さい方を採用）
        first_count = rand_n(10) + 1;
        inum = 190;
      } else if (held > 10) {
        first_count = rand_n(10) + 1;
      } else {
        first_count = held;
      }
    } else if (line === 3) {
      inum = era.get(`cflag:${arg2}:570`) || 0; // CFLAG:570 配下怪物
      if (inum < 100) {
        e_set(top, 0);
        return 0;
      }
      first_count = 1;
    } else if (line === 4) {
      inum = era.get(`cflag:${arg3}:570`) || 0;
      if (inum < 100) {
        e_set(top, 0);
        return 0;
      }
      first_count = 1;
    } else {
      // LINE == 5（X 的怪物数据取得）
      if (inum < 100) {
        e_set(top, 0);
        return 0;
      }
      first_count = 1;
    }
  } else {
    // GROUP 战用——全库无调用方传 GROUP，结构保留
    if (line >= 0 && line < 3) {
      const held = era.get(`item:${inum}`) || 0;
      if (held <= 100) {
        first_count = rand_n(100) + 200;
        inum = 190;
      } else if (held > 300) {
        first_count = rand_n(100) + 200;
      } else {
        first_count = held;
      }
    } else {
      if (inum < 1000) {
        inum = 1000 + rand_n(10) + 10 * (group - 1);
      }
      first_count = rand_n(100) + 200;
    }
  }

  // —— 魔物图鉴上报（战斗/遭遇即点亮 100-199 魔物）——
  if (inum >= 100 && inum < 200) {
    try {
      require('#/system/event-bus-lite').call_handler('ach:codex_mon', inum);
    } catch (_) {
      /* 图鉴增益层容错 */
    }
  }

  // —— 状態異常初期化 ——
  e_set(top + 9, 0);

  // —— ボス化判定 ——
  // 第二分支（&& GROUP）是第一分支的真子集，恒冗余——保留现状
  if (inum === 190) {
    // 骷髅兵不 boss 化
    e_set(top + 8, 0);
  } else if (first_count <= 1 && line < 3) {
    e_set(top + 8, 1);
  } else {
    e_set(top + 8, 0);
  }

  // —— 数量第二骰 LOCAL:0 ——
  let second_count;
  if (group === -1) {
    if (line >= 0 && line < 3) {
      const held = era.get(`item:${inum}`) || 0;
      if (inum >= 600) {
        second_count = rand_n(10) + 1;
      } else if (held <= 0 || held > 10) {
        second_count = rand_n(10) + 1;
      } else {
        second_count = held;
      }
    } else {
      second_count = 1;
    }
  } else if (line >= 0 && line < 3) {
    const held = era.get(`item:${inum}`) || 0;
    if (held <= 100 || held > 300) {
      second_count = rand_n(100) + 200;
    } else {
      second_count = held;
    }
  } else {
    second_count = rand_n(150) + 100;
  }

  // E:Y+99（その列の怪物の数）
  e_set(top + 99, second_count);

  // —— 怪物函数分发 ——
  const row = MONSTER_DATABASE[inum];
  if (row !== undefined) {
    e_set(top, row.番号);
    e_set(top + 1, row.等级);
    e_set(top + 2, row.攻击力);
    e_set(top + 3, row.防御力);
    e_set(top + 4, row.速度);
    e_set(top + 5, row.特殊);
    e_set(top + 6, row.魔法);
    e_set(top + 7, row.凌辱类型);
    e_set(top + 10, row.耐性);
  } else if (inum >= 1000 && inum < 2000) {
    enemy_data_check(inum, top);
  } else {
    // ELSE 分支：未知识别号 → 骷髅兵（skeleton 的 ARG:1 用勇者A）
    skeleton(top, arg2, rand_n);
  }

  // —— 精英のお供 ——
  if (arg2 === -1) {
    arg2 = 0;
  }
  const is_elite_follower =
    (era.get(`talent:${arg2}:220`) || 0) === 1 && // TALENT:220 精英
    ((era.get(`cflag:${arg2}:0`) || 0) >= 1 || arg2 === 0);
  if (is_elite_follower) {
    // 精英のお供はボス化しない
    e_set(top + 8, 0);
    // 2回の抽選の結果、多い方を採用
    if (second_count < first_count) {
      second_count = first_count;
    }
  } else if (second_count > first_count) {
    // 2回の抽選の結果、少ない方を採用
    second_count = first_count;
  }
  e_set(top + 99, second_count);

  // —— 兵種による特性変化 ——
  const extra = monster_extra(inum);
  const mod = extra % 100;
  if (mod === 1) {
    // 上級化
    e_set(top + 2, e_get(top + 2) + rand_n(Math.floor(lv / 2)) + 1);
    e_set(top + 3, e_get(top + 3) + rand_n(Math.floor(lv / 2)) + 1);
  } else if (mod === 2) {
    // 地形適応
    e_set(top + 5, 17);
    e_set(top + 3, e_get(top + 3) + rand_n(Math.floor(lv / 2)) + 1);
  } else if (mod === 3) {
    // 酸性（鎧破壊）
    e_set(top + 5, 4);
    e_set(top + 2, e_get(top + 2) + rand_n(Math.floor(lv / 2)) + 1);
  } else if (mod === 4) {
    // 猛毒
    e_set(top + 2, e_get(top + 2) + rand_n(lv) + 1);
  } else if (mod === 5) {
    // 装甲
    e_set(top + 3, e_get(top + 3) + rand_n(lv) + 1);
  }
  const troop = Math.floor(extra / 100) % 100;
  if (troop === 1) {
    // 弓兵（射撃）
    e_set(top + 5, 16);
    e_set(top + 2, e_get(top + 2) + rand_n(lv) + 1);
  } else if (troop === 2) {
    // 魔導兵（エナジーボルト）
    e_set(top + 6, 3);
    e_set(top + 2, e_get(top + 2) + rand_n(lv) + 1);
  } else if (troop === 3) {
    // 催眠師（スリープ）
    e_set(top + 6, 2);
    e_set(top + 3, e_get(top + 3) + rand_n(lv) + 1);
  } else if (troop === 4 && (era.get('flag:83') || 0) > 0) {
    // 肉鎧兵（肉鎧；FLAG:83 是肉铠库存）
    e_set(top + 5, 18);
    e_set(top + 3, e_get(top + 3) + rand_n(lv) + 1);
  }

  // —— 怪物ステータス補正 ——
  let local = e_get(top + 1);
  e_set(top + 1, local + 4); // 等级 +4
  local *= 2; // テコ入れ

  // 知識による特定の怪物の強化
  if ((era.get('talent:0:327') || 0) === 1 && e_get(top + 7) === 9) {
    // 淫魔知识：女魔族 1.5 倍
    local += Math.floor(local / 2);
  }
  if ((era.get('talent:0:328') || 0) === 1 && e_get(top + 7) === 3) {
    // 魔虫知识：昆虫 1.5 倍
    local += Math.floor(local / 2);
  }

  // ダンジョンレベルに応じて強化（怪物レベルの分だけダイス）
  let lvup = 0;
  for (let i = 0; i < local; i += 1) {
    lvup += rand_n(lv);
  }

  e_set(top + 2, e_get(top + 2) * 2 + lvup);
  e_set(top + 3, e_get(top + 3) * 2 + lvup);

  // v0.6.4：异界远征（600~609）守军阶梯强化（匹配 Lv.50 ~ Lv.500 十档猎场与 6 层肉鸽赐福构筑）
  // 零额外 rand_n 调用，严格保持原版随机序列确定性
  if (inum >= 600 && line >= 0 && line < 3) {
    const camp_lv = campaign_dungeon_lv();
    const exp_floor =
      arg2 > 0
        ? Math.max(1, Math.min(6, Number(era.get(`cflag:${arg2}:501`) || 1)))
        : Math.max(1, Math.min(6, (Number(era.get('flag:401') || 0) + 1)));
    const floor_scale = 0.8 + exp_floor * 0.1;
    const scaled_lv = Math.max(
      e_get(top + 1),
      Math.floor(camp_lv * (0.75 + exp_floor * 0.06)),
    );
    e_set(top + 1, scaled_lv);
    const atk_boost = Math.floor(camp_lv * 0.72 * floor_scale);
    const def_boost = Math.floor(camp_lv * 0.78 * floor_scale);
    e_set(top + 2, e_get(top + 2) + atk_boost);
    e_set(top + 3, e_get(top + 3) + def_boost);
    if (exp_floor === 6 && line === 0) {
      // 第 6 层首列必为猎场护殿首领（Boss）
      e_set(top + 8, 1);
      e_set(top + 99, 1);
    } else if (e_get(top + 8) === 0) {
      const min_squad = Math.min(
        10,
        3 + Math.floor(exp_floor / 2) + Math.floor(camp_lv / 160),
      );
      if (e_get(top + 99) < min_squad) {
        e_set(top + 99, min_squad);
      }
    }
  }

  // —— 精英のお供を強化 ——
  const follower_lv = era.get(`cflag:${arg2}:9`) || 0;
  if (is_elite_follower) {
    e_set(top + 2, e_get(top + 2) + follower_lv);
    e_set(top + 3, e_get(top + 3) + follower_lv);
    // 精英と怪物が同じ种族なら更に強化（TALENT:319 种族2）
    if ((era.get(`talent:${arg2}:319`) || 0) === e_get(top + 7)) {
      e_set(top + 2, e_get(top + 2) + follower_lv);
      e_set(top + 3, e_get(top + 3) + follower_lv);
    }
  }
  // 【v0.8.1 魔王霸权·噬魂防线(8A)】：地下城守军魔物（非异界远征守军，且不含入侵勇者的从属魔物）攻防 +15%
  const is_invader_follower =
    line === 4 ||
    (line === 3 && arg2 > 0 && (era.get(`cflag:${arg2}:1`) || 0) === 2);
  if (inum < 600 && !is_invader_follower) {
    try {
      if (require('#/chara/maou-sovereign-talent').has_maou_talent('8A')) {
        e_set(top + 2, Math.floor(e_get(top + 2) * 1.15));
        e_set(top + 3, Math.floor(e_get(top + 3) * 1.15));
      }
    } catch (_) {
      log_caught_error('dungeon/monster-data:monster_data', _);
    }
  }
  return 0;
}

module.exports = {
  campaign_dungeon_lv,
  enemy_data_check,
  e_get,
  e_set,
  item_name,
  monster_data,
  monster_setup,
  monster_setup_able,
  skeleton,
  monster_extra,
  monstername,
  monster_name,
};
