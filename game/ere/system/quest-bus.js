/**
 * @file 魔界议会的悬赏与魔王霸业 · 运行总线（v0.6.4 双轨重构版：12章常驻主线任务 + 66条多维奖励三选一支线悬赏）。
 *
 * 职责：
 *   1. 【魔王霸业·主线进程任务】（MAIN_QUESTS，存 cflag:0:9385，0..12）：
 *      无需手动接取、不可取消，随探索进程常驻追踪，达成当场（或开板/换日时）自动结算并发放【金币+威望/勋章+炼金素材+道具】。
 *   2. 【魔界议会·三选一支线悬赏】（QUESTS，0..89，毕业线 GRADUATE_AT = 100）：
 *      抽卡（三选一）、事件上报、状态类检查、多维复合奖励发放（金币+威望/勋章+炼金素材+秘药/种子/陷阱）、里程碑与毕业。
 *
 * 存储（Flag.yml 500-549, 585-594 + cflag:0:9385, 9400-9415）：
 *   flag:500/501/502 当前三张（quest id + 1，0=空位）
 *   flag:503 已接 quest id + 1（0=未接）
 *   flag:504 进度（event 计数；cmd_set 为 ids 位掩码）
 *   flag:505 累计完成支线单数
 *   flag:506 教程已读章位掩码
 *   flag:507 支线毕业位
 *   flag:508 当前批次已换批次数
 *   flag:510+id (id 0..39)、flag:585+(id-40) (id 40..49)、cflag:0:(9400+id-50) (id 50..65) 各条历史完成次数
 *   cflag:0:9385 当前主线任务章节进度（0..12，12 表示全部 12 章主线已圆满完成）
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { MAIN_QUESTS, QUESTS } = require('#/data/quest-catalog');
const { merit_owned } = require('#/system/merit-rules');
const { call_handler, on, register_handler } = require('#/system/event-bus-lite');
const { log_caught_error } = require('#/utils/safe-catch');

/** 赏金总旋钮（议会包养买断 ×1.5 ＞ 旧 flag:556 ×1.2 ＞ 基础 1.0） */
function quest_rate() {
  if (merit_owned('patron')) return 1.5;
  return era.get('flag:556') ? 1.2 : 1.0;
}

/** 支线悬赏毕业单数（v0.8.3 随题库扩充至 90 道而定为 100 单；50/75 单保留为里程碑） */
const GRADUATE_AT = 100;

function max_rerolls() {
  return merit_owned('vip') ? 6 : 3;
}

/** 里程碑：单数 → 礼金 */
const MILESTONES = { 10: 3000, 30: 7000, 50: 15000, 75: 22000, 100: 35000 };

const F_CARD = 500; // 三张卡 flag 基址（500/501/502）
const F_ACTIVE = 503;
const F_PROGRESS = 504;
const F_DONE = 505;
const F_TUTO_MASK = 506;
const F_GRADUATED = 507;
const F_REROLL = 508;
const F_DONE_BASE = 510;
const F_DONE_EXT = 585; // id 40-49 → flag:585-594
const CFLAG_MAIN_STAGE = 9385;

/** 主线 12 章（stage 0..11）达成时的专属叙事地文与女仆长露露姆贺词 */
const MAIN_QUEST_VIGNETTES = {
  0: [
    '沉寂数百年的调教室再度响起细碎的喘息，随着第一枚宝珠化入体魄，久违的魔力终于顺着指尖流转开来。',
    '露露姆捧着《魔王调教典》，桃心尾巴轻轻一晃：「手感找回来得真快呀，魔王大人♪ 接下来就能放手整顿这座空城了❤」',
  ],
  1: [
    '地下城的第一盏商铺灯火亮起，深处的炼金大釜也升起淡紫色的炉烟，荒废的魔城终于重新活了过来。',
    '露露姆合上账本，笑眯眯地记下第一笔入账：「铺子开门、炉火也续上了，咱们的魔城总算会自己生钱了呢♪」',
  ],
  2: [
    '暗廊里的机关已悄然就位，金库中也攒下了足以支撑长久战事的军资，再来的勇者讨不到半分便宜。',
    '露露姆把账目理得整整齐齐：「机关埋妥了，金库也厚实多了！第一枚霸权天赋印记，露露姆也替您擦亮放好啦❤」',
  ],
  3: [
    '城中终于有了第一位卸下心防的眷属，纯粹的魔力在王座阶前凝成温热的【淫魔精粹】。',
    '露露姆捧着精粹，眼底亮晶晶的：「连心气都交到您手里了呢♪ 往后出门征伐，也有信得过的人替您分忧啦❤」',
  ],
  4: [
    '百只魔物在地下营垒中低吼集结，人间界边境的哨所接连失守，大地已再度记起魔王军的阴影。',
    '露露姆替您理好出征披风：「兵营凑齐阵仗，边防也撕开一道口子了。离踏进人间王都，只差最后一口气哦♪」',
  ],
  5: [
    '人间王都的王旗坠落尘埃，人类皇女菲娅随贡单被送入魔殿，通往三界与异界星门的道路尽数洞开。',
    '露露姆高兴得小翅膀拍个不停：「整个人间界都低头了呢♪ 精灵森林、龙之山脉、天界，还有星门那头的远征猎场，这下全归您挑着打了❤」',
  ],
  6: [
    '千年古树的结界在魔军攻势下崩散，精灵族珍藏的圣女琼卸下圣袍，随败降贡品一同跪伏于王座阶前。',
    '露露姆提笔勾掉清单上的一行：「连一向眼高于顶的精灵圣女都归您管束了，整片秘林的灵脉往后都任您取用啦♪」',
  ],
  7: [
    '龙之山脉的烈焰终于熄灭，身负古龙血脉的皇女普林希斯连同满窟金银一并被押入魔城。',
    '露露姆拨着算盘两眼放光：「连巨龙皇女都训服了，龙穴里那些金山银山看得露露姆尾巴都要翘起来啦❤」',
  ],
  8: [
    '云端之上的天界圣域失守，钦定的下任主神候补嘉德折翼坠入魔殿，地上与云端诸界皆已改旗易帜。',
    '露露姆轻轻吻了吻您的指背：「人间、精灵、巨龙与天界尽数俯首，眼下拦路的，就只剩圣灵骑士团和那位狂王了呢❤」',
  ],
  9: [
    '圣灵骑士团引以为傲的要塞接连易手，昔日高傲的骑士统领与三界降女如今皆已俯身臣服。',
    '露露姆收起战报轻笑：「外头把圣灵骑士吹得天花乱坠，真落到魔王大人手里，还不是乖乖听话的小姑娘♪」',
  ],
  10: [
    '东西南北四座圣灵堡垒全数拔除，四位女统领尽归魔城名册，通往宿敌狂王城的最后屏障已然扫空。',
    '露露姆抱住您的手臂仰起脸：「四门全破！连北门的统领都成了您的部下，接下来就去把狂王的王冠也摘回来吧❤」',
  ],
  11: [
    '旧日的宿敌授首，漫长的枷锁就此粉碎。从人间王都到云端神宫，诸界生灵共尊魔王之名。',
    '露露姆眼眶微红，乖巧地跪伏在王座畔：「四百九十八年的守候，终于等到您重临万界之巅……露露姆想一辈子都陪在您身边❤❤❤」',
  ],
};

 // 主线任务当前章节 (0..12)
const CFLAG_DONE_50_PLUS = 9400; // id 50-65 → cflag:0:9400-9415

const MAT_LABELS = {
  herb: '月光魔草',
  nectar: '催情花蜜',
  crystal: '深渊魔晶',
  mithril: '秘银矿簇',
  sap: '黄金树液',
  aether: '星辉以太核',
};

const flag = (id) => era.get(`flag:${id}`) || 0;
const set_flag = (id, v) => era.set(`flag:${id}`, v);

const CFLAG_DONE_70_PLUS = 9520; // id 70-89 → cflag:0:9520-9539（避开 9420..9430 与 9500..9503）

function get_done_count(id) {
  if (id < 40) return flag(F_DONE_BASE + id);
  if (id < 50) return flag(F_DONE_EXT + (id - 40));
  if (id < 70) return era.get(`cflag:0:${CFLAG_DONE_50_PLUS + (id - 50)}`) || 0;
  return era.get(`cflag:0:${CFLAG_DONE_70_PLUS + (id - 70)}`) || 0;
}

function inc_done_count(id) {
  const cur = get_done_count(id) + 1;
  if (id < 40) set_flag(F_DONE_BASE + id, cur);
  else if (id < 50) set_flag(F_DONE_EXT + (id - 40), cur);
  else if (id < 70) era.set(`cflag:0:${CFLAG_DONE_50_PLUS + (id - 50)}`, cur);
  else era.set(`cflag:0:${CFLAG_DONE_70_PLUS + (id - 70)}`, cur);
}

function default_rand(n) {
  return Math.floor(Math.random() * n);
}

/** 读一条悬赏定义 */
function quest_of(id) {
  return QUESTS[id];
}

/** 该条剩余可完成次数（历史完成数封顶） */
function remaining(id) {
  const q = QUESTS[id];
  if (!q) return 0;
  return Math.max(0, q.max - get_done_count(id));
}

/** 毕业判定：累计完成数到线即毕业 */
function graduated() {
  return flag(F_GRADUATED) === 1 || flag(F_DONE) >= GRADUATE_AT;
}

/** 引导首单的 quest id（0 号「初次调教」） */
const BEGINNER_QUEST = 0;

function beginner_pending() {
  // 老手点过一键跳过引导（flag:583=1）后不再把 0 号首单强塞进第 1 槽，保持 flag:510=0 仍可随机抽到
  if (flag(583) === 1) return false;
  return remaining(BEGINNER_QUEST) > 0 && get_done_count(BEGINNER_QUEST) === 0;
}

/**
 * 格式化多维奖励文本（供 UI 卡片与主线面板显示）
 * @param {object} r reward 对象
 * @returns {string}
 */
function format_reward_summary(r) {
  if (!r) return '';
  const parts = [];
  const money_amt =
    r.type === 'money' ? r.amount : typeof r.money === 'number' ? r.money : 0;
  if (money_amt > 0) {
    parts.push(`赏金 ${money_amt} 金`);
  }
  const pres_amt =
    r.type === 'prestige'
      ? r.amount
      : typeof r.prestige === 'number'
        ? r.prestige
        : 0;
  if (pres_amt > 0) {
    parts.push(`威望 +${pres_amt}`);
  }
  const medal_amt =
    r.type === 'medal'
      ? r.amount
      : typeof r.medal === 'number'
        ? r.medal
        : 0;
  if (medal_amt > 0) {
    parts.push(`勋章 +${medal_amt}`);
  }
  if (r.mats && typeof r.mats === 'object') {
    const mat_strs = [];
    for (const [k, v] of Object.entries(r.mats)) {
      if (v > 0 && MAT_LABELS[k]) {
        mat_strs.push(`${MAT_LABELS[k]}×${v}`);
      }
    }
    if (mat_strs.length > 0) {
      parts.push(`素材【${mat_strs.join(' · ')}】`);
    }
  }
  if (typeof r.essence === 'number' && r.essence > 0) {
    parts.push(`淫魔精粹×${r.essence}`);
  }
  if (typeof r.intel === 'number' && r.intel > 0) {
    parts.push(`敌情弱点密函×${r.intel}`);
  }
  if (Array.isArray(r.items) && r.items.length > 0) {
    const item_strs = r.items.map((it) => `${it.name}×${it.count}`);
    parts.push(`道具【${item_strs.join(' · ')}】`);
  }
  return parts.join(' ＋ ');
}

/**
 * 实际发放多维复合奖励（支持 金币 + 威望 + 勋章 + 炼金工坊素材 + 道具）
 * @param {object} q 含 reward 属性的任务对象
 * @returns {string}
 */
function pay_reward(q) {
  const r = q && q.reward ? q.reward : q;
  if (!r) return '';
  const parts = [];
  const base_money =
    r.type === 'money' ? r.amount : typeof r.money === 'number' ? r.money : 0;
  if (base_money > 0) {
    const amt = Math.floor(base_money * quest_rate());
    era_flag.money += amt;
    era_exflag.legit_money += amt;
    parts.push(`赏金 ${amt} 金已入账`);
  }
  const pres_amt =
    r.type === 'prestige'
      ? r.amount
      : typeof r.prestige === 'number'
        ? r.prestige
        : 0;
  if (pres_amt > 0) {
    era_exflag.prestige = (era_exflag.prestige || 0) + pres_amt;
    parts.push(`威望 +${pres_amt}`);
  }
  const medal_amt =
    r.type === 'medal'
      ? r.amount
      : typeof r.medal === 'number'
        ? r.medal
        : 0;
  if (medal_amt > 0) {
    era.add('exp:0:81', medal_amt);
    parts.push(`勋章 +${medal_amt}`);
  }
  if (r.mats && typeof r.mats === 'object') {
    const mat_strs = [];
    const MAT_IDX_MAP = {
      herb: 0,
      nectar: 1,
      crystal: 2,
      mithril: 3,
      sap: 4,
      aether: 5,
    };
    try {
      for (const [k, v] of Object.entries(r.mats)) {
        if (v > 0 && MAT_LABELS[k] && MAT_IDX_MAP[k] !== undefined) {
          call_handler('atelier:add_material', MAT_IDX_MAP[k], v);
          mat_strs.push(`${MAT_LABELS[k]}×${v}`);
        }
      }
    } catch (_) {
      /* 兜底 */
      log_caught_error('system/quest-bus:pay_reward', _);
    }
    if (mat_strs.length > 0) {
      parts.push(`炼金素材入库【${mat_strs.join('、')}】`);
    }
  }
  if (typeof r.essence === 'number' && r.essence > 0) {
    era.set('cflag:0:9430', (era.get('cflag:0:9430') || 0) + r.essence);
    parts.push(`获赠【淫魔精粹】×${r.essence}`);
  }
  if (typeof r.intel === 'number' && r.intel > 0) {
    era.set('cflag:0:9425', (era.get('cflag:0:9425') || 0) + r.intel);
    parts.push(`获赠【敌情弱点密函】×${r.intel}`);
  }
  if (Array.isArray(r.items) && r.items.length > 0) {
    const item_strs = [];
    for (const it of r.items) {
      if (it && it.id > 0 && it.count > 0) {
        era.add(`item:${it.id}`, it.count);
        item_strs.push(`${it.name}×${it.count}`);
      }
    }
    if (item_strs.length > 0) {
      parts.push(`获赠道具【${item_strs.join('、')}】`);
    }
  }
  return `${parts.join('，')}。`;
}

/**
 * 抽三张支线悬赏（保证含至少一张一星，若一星池空则全从余池抽）。
 * @param {(n: number) => number} [rand]
 */
/**
 * 检查支线悬赏的前置系统是否已解锁（用于面板前置条件展示与拦截提示）。
 * @param {object} q 悬赏任务对象
 * @returns {{ unlocked: boolean, reason: string }}
 */
function get_quest_prerequisite_status(q) {
  if (!q) return { unlocked: true, reason: '' };
  const id = q.id;
  const shop_spent = flag(595);
  const has_demon_know = (era.get('talent:0:325') || 0) === 1;
  if (id === 15) {
    if ((era.get('item:6') || 0) <= 0 && shop_spent < 25000) {
      return { unlocked: false, reason: '需在道具商店累计消费满 25,000 G 解锁三档货架并购入水晶球' };
    }
  } else if (id === 34) {
    if (!has_demon_know || (era.get('item:90') || 0) <= 0) {
      return { unlocked: false, reason: '需在实验室习得魔界知识，并在商店购入触手生物' };
    }
  } else if (id === 35 || id === 79) {
    if (!has_demon_know && shop_spent < 25000) {
      return { unlocked: false, reason: '需在道具商店累计消费满 25,000 G 解锁实验室' };
    }
  } else if (id === 17) {
    const can_job = castle_members().some(
      (cid) =>
        (era.get(`cflag:${cid}:9`) || 1) >= 50 ||
        (era.get(`talent:${cid}:85`) || 0) === 1 ||
        (era.get(`talent:${cid}:76`) || 0) === 1,
    );
    if (!can_job) {
      return { unlocked: false, reason: '需城内有角色达到 Lv.50，或取得爱慕/淫乱后方可转职' };
    }
  } else if (id === 38) {
    const can_marry = castle_members().some(
      (cid) => (era.get(`talent:${cid}:85`) || 0) === 1 && (era.get(`cflag:${cid}:2`) || 0) >= 1000,
    );
    if (!can_marry && !STATE_CHECKS.married()) {
      return { unlocked: false, reason: '需有角色取得爱慕且好感满 1,000，或已缔结过婚约' };
    }
  } else if (id === 61 || id === 62 || id === 63 || id === 83 || id === 84 || id === 85 || id === 86 || id === 87 || id === 88) {
    if (flag(82) === 0) {
      return { unlocked: false, reason: '需先平定人间界（侵攻度满 10,000），开启三界与异界星门' };
    }
  } else if (id === 89) {
    if ((era.get('cflag:0:9361') || 1) < 2) {
      return { unlocked: false, reason: '需先在炼金工坊将大釜扩建至 Lv.2' };
    }
  }
  return { unlocked: true, reason: '' };
}

function draw_board(rand = default_rand) {
  const one = [];
  const two = [];
  const preview = [];
  const regulars_only = merit_owned('regulars');
  const beginner = beginner_pending();
  for (const q of QUESTS) {
    if (remaining(q.id) <= 0) continue;
    if (beginner && q.id === BEGINNER_QUEST) continue;
    if (regulars_only && q.star === 1) continue;
    const pre = get_quest_prerequisite_status(q);
    if (!pre.unlocked) {
      preview.push(q.id);
    } else if (q.star === 1) {
      one.push(q.id);
    } else {
      two.push(q.id);
    }
  }
  const picked = [];
  const take = (pool) => {
    if (!pool.length || picked.length >= 3) return;
    const idx = rand(pool.length);
    picked.push(pool.splice(idx, 1)[0]);
  };
  if (one.length) take(one);
  // 槽位 [1] & [2] 优先从当前已解锁可做的任务池（one + two）抽取，确保玩家永不卡单；
  // 槽位 [3] 允许混入尚未解锁前置系统的进阶任务（preview），明确展示后续系统与解锁条件。
  while (picked.length < 2 && one.length + two.length > 0) {
    const merged = one.concat(two);
    const id = merged[rand(merged.length)];
    if (!picked.includes(id)) picked.push(id);
    if (one.includes(id)) one.splice(one.indexOf(id), 1);
    else two.splice(two.indexOf(id), 1);
  }
  while (picked.length < 3 && one.length + two.length + preview.length > 0) {
    const merged = one.concat(two).concat(preview);
    const id = merged[rand(merged.length)];
    if (!picked.includes(id)) picked.push(id);
    if (one.includes(id)) one.splice(one.indexOf(id), 1);
    else if (two.includes(id)) two.splice(two.indexOf(id), 1);
    else preview.splice(preview.indexOf(id), 1);
  }
  if (beginner) {
    picked.unshift(BEGINNER_QUEST);
    picked.length = Math.min(picked.length, 3);
  }
  set_flag(F_CARD, picked[0] !== undefined ? picked[0] + 1 : 0);
  set_flag(F_CARD + 1, picked[1] !== undefined ? picked[1] + 1 : 0);
  set_flag(F_CARD + 2, picked[2] !== undefined ? picked[2] + 1 : 0);
}

function ensure_board() {
  if (graduated()) return;
  if (flag(F_ACTIVE)) return;
  const empty = !flag(F_CARD) && !flag(F_CARD + 1) && !flag(F_CARD + 2);
  if (empty) {
    draw_board();
    return;
  }
  // 兼容已有存档：开局 flag:500（狂王性别）残留值在跳过引导后导致 501/502 为空，自动重抽满 3 槽
  if (
    flag(583) === 1 &&
    flag(F_DONE) === 0 &&
    flag(F_REROLL) === 0 &&
    !flag(F_CARD + 1) &&
    !flag(F_CARD + 2)
  ) {
    draw_board();
    return;
  }
  if (beginner_pending()) {
    const shown = [flag(F_CARD), flag(F_CARD + 1), flag(F_CARD + 2)]
      .filter((v) => v > 0)
      .map((v) => v - 1);
    if (!shown.includes(BEGINNER_QUEST)) {
      draw_board();
      return;
    }
  }
  // 局部缺槽兜底：保留已有有效卡位，仅补齐仍为空(0)的槽位
  const regulars_only = merit_owned('regulars');
  const kept = new Set();
  const empty_slots = [];
  for (let i = 0; i < 3; i += 1) {
    const v = flag(F_CARD + i);
    const id = v - 1;
    if (v > 0 && QUESTS[id] && remaining(id) > 0 && !kept.has(id)) {
      kept.add(id);
    } else {
      empty_slots.push(i);
    }
  }
  if (empty_slots.length > 0) {
    const unlocked_pool = [];
    const preview_pool = [];
    for (const q of QUESTS) {
      if (remaining(q.id) <= 0 || kept.has(q.id)) continue;
      if (regulars_only && q.star === 1) continue;
      if (get_quest_prerequisite_status(q).unlocked) unlocked_pool.push(q.id);
      else preview_pool.push(q.id);
    }
    for (const slot of empty_slots) {
      const pool = unlocked_pool.length > 0 ? unlocked_pool : preview_pool;
      if (!pool.length) {
        set_flag(F_CARD + slot, 0);
        continue;
      }
      const idx = default_rand(pool.length);
      const picked_id = pool.splice(idx, 1)[0];
      kept.add(picked_id);
      set_flag(F_CARD + slot, picked_id + 1);
    }
  }
}

/** 当前已接的支线 quest id（未接返回 -1） */
function active_id() {
  return flag(F_ACTIVE) - 1;
}

/** 接单（页面的 [1][2][3]）。返回是否成功。 */
function quest_pick(slot) {
  ensure_board();
  const id = flag(F_CARD + slot) - 1;
  if (id < 0 || remaining(id) <= 0) return false;
  set_flag(F_ACTIVE, id + 1);
  set_flag(F_PROGRESS, 0);
  try {
    call_handler('guide:note_key', 'QUEST_TAKE');
  } catch (_) {
    /* 增益层 */
    log_caught_error('system/quest-bus:quest_pick', _);
  }
  return true;
}

/** 放弃当前（无惩罚）并换一批 */
function quest_abandon() {
  set_flag(F_ACTIVE, 0);
  set_flag(F_PROGRESS, 0);
  if (rerolls_left() <= 0) {
    set_flag(F_CARD, 0);
    set_flag(F_CARD + 1, 0);
    set_flag(F_CARD + 2, 0);
    return false;
  }
  set_flag(F_REROLL, flag(F_REROLL) + 1);
  set_flag(F_CARD, 0);
  set_flag(F_CARD + 1, 0);
  set_flag(F_CARD + 2, 0);
  draw_board();
  return true;
}

/** 本批剩余换批次数 */
function rerolls_left() {
  return Math.max(0, max_rerolls() - flag(F_REROLL));
}

function quest_reroll() {
  if (flag(F_ACTIVE)) return false;
  if (rerolls_left() <= 0) return false;
  set_flag(F_REROLL, flag(F_REROLL) + 1);
  set_flag(F_CARD, 0);
  set_flag(F_CARD + 1, 0);
  set_flag(F_CARD + 2, 0);
  draw_board();
  return true;
}

/**
 * 读取当前主线任务阶段（0..12，12 表示全部 12 章主线已完成）
 */
function get_main_quest_stage() {
  return Number(era.get(`cflag:0:${CFLAG_MAIN_STAGE}`) || 0);
}

/**
 * 获取当前正在进行的主线任务定义（全部完成返回 null）
 */
function get_current_main_quest() {
  const st = get_main_quest_stage();
  if (st < 0 || st >= MAIN_QUESTS.length) return null;
  return MAIN_QUESTS[st];
}

/**
 * 自动检查并结算【魔王霸业 · 主线进程任务】（支持连环达成推进）
 */
async function check_and_settle_main_quest() {
  try {
    let settled_any = false;
    while (get_main_quest_stage() < MAIN_QUESTS.length) {
      const cur_stage = get_main_quest_stage();
      const mq = MAIN_QUESTS[cur_stage];
      if (!mq) break;
      const fn = STATE_CHECKS[mq.check_key];
      if (!fn || !fn()) break;

      era.set(`cflag:0:${CFLAG_MAIN_STAGE}`, cur_stage + 1);
      const reward_msg = pay_reward(mq);
      era.drawLine();
      era.print(`【魔王霸业/主线达成】「${mq.title}」（达成条件：${mq.goal}）：${reward_msg}`);
      const vignette = MAIN_QUEST_VIGNETTES[cur_stage];
      if (vignette) {
        for (const line of vignette) era.print(`　${line}`);
      }
      // 主线霸权点最多 3 点（第 3、6、9 章）；终章不再提示不存在的第 4 点。
      if ((cur_stage + 1) % 3 === 0 && cur_stage + 1 <= 9) {
        era.print('　★ 霸业进阶嘉奖：您获得了 +1 点【魔王霸权天赋点】（可在能力显示页中加点）。');
      }
      const next_mq = MAIN_QUESTS[cur_stage + 1];
      if (next_mq) {
        era.print(
          `【开启下一章主线】「${next_mq.title}」目标：${next_mq.goal}`,
        );
      } else {
        era.print(
          '【魔王霸业大成】恭喜！您已圆满完成全部十二章魔王霸业主线任务！',
        );
      }
      settled_any = true;
    }
    if (settled_any) {
      try {
        await era.waitAnyKey();
      } catch (_) {
        /* 增益层 */
        log_caught_error('system/quest-bus:check_and_settle_main_quest', _);
      }
    }
    return settled_any;
  } catch (_) {
    return false;
  }
}

/**
 * 结算当前已接支线悬赏：计数 +1、发赏、里程碑、毕业、刷新三张。
 */
async function settle_current() {
  const id = active_id();
  const q = quest_of(id);
  if (!q) return;
  inc_done_count(id);
  set_flag(F_ACTIVE, 0);
  set_flag(F_PROGRESS, 0);
  set_flag(F_REROLL, 0);
  const done = flag(F_DONE) + 1;
  set_flag(F_DONE, done);
  call_handler('ach:counter_quest', done);
  era.print(`【悬赏完成】「${q.title}」（达成条件：${q.goal}）：${pay_reward(q)}`);
  const bonus = MILESTONES[done];
  if (bonus !== undefined) {
    const amt = Math.floor(bonus * quest_rate());
    era_flag.money += amt;
    era_exflag.legit_money += amt;
    era.print(`【议会嘉奖】累计完成第 ${done} 单，额外礼金 ${amt} 金。`);
  }
  if (done >= GRADUATE_AT) {
    set_flag(F_GRADUATED, 1);
    set_flag(F_CARD, 0);
    set_flag(F_CARD + 1, 0);
    set_flag(F_CARD + 2, 0);
    era.print(
      '【悬赏毕业】魔界议会宣布：此后的赏金，留给更需要它的魔王。告示板就此收起。',
    );
  } else {
    draw_board();
  }
  try {
    await era.waitAnyKey();
  } catch (_) {
    /* 增益层 */
    log_caught_error('system/quest-bus:settle_current', _);
  }
}

/** 上报事件是否命中当前支线悬赏的条件 */
function event_matches(q, event, payload) {
  if (q.cond.kind !== 'event' || q.cond.event !== event) return false;
  const { field, min } = q.cond;
  if (field !== undefined) {
    const v = payload ? payload[field] : undefined;
    if (v === undefined || v < min) return false;
  }
  return true;
}

/**
 * 事件上报（各系统钩子一行接入；同时触发常驻主线任务自动检定）。
 * @param {string} event 事件名
 * @param {object} [payload] 附带值
 */
async function quest_report(event, payload = {}) {
  try {
    if (event === 'ablup') {
      era.set('cflag:0:9378', (era.get('cflag:0:9378') || 0) + 1);
    }
    await check_and_settle_main_quest();
    if (graduated() || active_id() < 0) return;
    const q = quest_of(active_id());
    if (!q) return;
    if (event_matches(q, event, payload)) {
      const p = flag(F_PROGRESS) + 1;
      if (p >= q.cond.count) {
        await settle_current();
      } else {
        set_flag(F_PROGRESS, p);
      }
    } else if (q.cond.kind === 'state') {
      const check = STATE_CHECKS[q.cond.key];
      if (check && check()) {
        await settle_current();
      }
    }
  } catch (_) {
    /* 悬赏是增益层 */
    log_caught_error('system/quest-bus:quest_report', _);
  }
}

/**
 * 指令使用上报（train-loop 每个成功回合调一次）
 */
async function quest_report_cmd(cmd_id) {
  try {
    if ((cmd_id >= 50 && cmd_id <= 52) || cmd_id === 168) {
      await quest_report('consumable_use');
    }
    await check_and_settle_main_quest();
    if (graduated() || active_id() < 0) return;
    const q = quest_of(active_id());
    if (!q) return;
    const c = q.cond;
    if (c.kind !== 'cmd_set') return;
    const is_female_maou =
      (era.get('talent:0:122') || 0) === 0 &&
      (era.get('talent:0:121') || 0) === 0;
    const BASE_CMD_ALIAS = {
      59: 100,
      101: 100,
      102: 100,
      103: 100,
      104: 100,
      105: 100,
      106: 100,
      107: 100,
      108: 100,
      109: 100,
      4: 1,
      129: 5,
      131: 5,
      33: 30,
      35: 30,
      37: 31,
      38: 30,
      80: 31,
      151: 31,
      61: 31,
      63: 30,
      66: 64,
      68: 64,
      69: 31,
      70: 64,
      71: 32,
      123: 31,
      124: 31,
      125: 32,
      126: 31,
      127: 31,
      130: 30,
      132: 30,
      152: 32,
      153: 32,
      154: 32,
      159: 64,
      209: 30,
      210: 32,
      212: 30,
      213: 31,
      214: 30,
      215: 31,
      216: 31,
      217: 64,
      ...(is_female_maou
        ? {
            0: 30,
            1: 31,
            5: 32,
            7: 30,
            8: 30,
            62: 64,
            65: 64,
          }
        : {}),
    };
    let idx = c.ids.indexOf(cmd_id);
    if (idx < 0 && BASE_CMD_ALIAS[cmd_id] !== undefined) {
      idx = c.ids.indexOf(BASE_CMD_ALIAS[cmd_id]);
    }
    if (idx < 0) return;
    let mask = flag(F_PROGRESS);
    const bit = 1 << idx;
    if ((mask & bit) !== 0) return;
    mask |= bit;
    if (mask === (1 << c.ids.length) - 1) {
      await settle_current();
    } else {
      set_flag(F_PROGRESS, mask);
    }
  } catch (_) {
    /* 同 quest_report */
    log_caught_error('system/quest-bus:quest_report_cmd', _);
  }
}

// ── 状态类检查表（服务支线状态题与 12 章主线进程任务） ──
const added = () => (era.getAddedCharacters ? era.getAddedCharacters() : []);
/**
 * 城内在册眷属与俘虏列表：
 * 严格排除 0(魔王本人)、>=200(战场临时单位/首领模板)、cflag:1===2(正在闯地下城的敌方勇者)、
 * cflag:1===5(被狂王军掳走) 以及已标记待移除(已售出/已处刑/已释放)的角色。
 */
const castle_members = () => {
  return added().filter((cid) => {
    if (cid <= 0 || (cid >= 200 && !(cid >= 201 && cid <= 210))) return false;
    if (call_handler('execution:is_pending_removal', cid)) return false;
    const st = era.get(`cflag:${cid}:1`) ?? 0;
    // 严格排除：-1(除名) / 1(阵亡) / 2(敌军侵攻中) / 8(广场便器示众) / 9(被狂王军掳走) / 12(外派远征出击中)
    // 注：st === 5 是迎击凯旋待领奖，属于本城在册眷属，不可排除！
    if (st === -1 || st === 1 || st === 2 || st === 8 || st === 9 || st === 12) return false;
    return true;
  });
};
const get_lifetime_earned_pts = () => {
  const tracked = era.get('cflag:0:9500') || 0;
  const cur_money = era_flag.money || 0;
  const shop_spent = flag(595);
  return Math.max(tracked, cur_money + shop_spent);
};
const trap_installed_count = () => {
  let n = 0;
  for (const base of [300, 310, 320]) {
    for (let l = 0; l < 9; l += 1) {
      if (flag(base + l) >= 59) n += 1;
    }
  }
  return n;
};
const monster_stock_sum = () => {
  let sum = 0;
  for (let m = 100; m < 200; m += 1) {
    sum += era.get(`item:${m}`) || 0;
  }
  return sum;
};
const facility_count = () => {
  let n = 0;
  for (let f = 350; f < 359; f += 1) {
    if (flag(f)) n += 1;
  }
  return n;
};
const fallen_count = () =>
  castle_members().filter(
    (cid) =>
      (era.get(`talent:${cid}:85`) || 0) === 1 ||
      (era.get(`talent:${cid}:76`) || 0) === 1,
  ).length;

const TRAINABLE_ABL_IDS = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 20, 21, 22, 23, 24, 30, 31, 32, 33, 37, 39, 40,
];
const has_any_ablup = () =>
  get_done_count(40) > 0 ||
  (era.get('cflag:0:9378') || 0) > 0 ||
  castle_members().some((cid) =>
    TRAINABLE_ABL_IDS.some((aid) => (era.get(`abl:${cid}:${aid}`) || 0) >= 1),
  );

const STATE_CHECKS = {
  // ── 原有支线状态检查 ──
  obedience_2: () =>
    castle_members().some((cid) => (era.get(`abl:${cid}:10`) || 0) >= 2),
  desire_3: () =>
    castle_members().some((cid) => (era.get(`abl:${cid}:11`) || 0) >= 3),
  service_3: () =>
    castle_members().some((cid) => (era.get(`abl:${cid}:16`) || 0) >= 3),
  mark_joy_2: () =>
    castle_members().some((cid) => (era.get(`mark:${cid}:1`) || 0) >= 2),
  mark_yield_2: () =>
    castle_members().some(
      (cid) =>
        (era.get(`mark:${cid}:2`) || 0) >= 2 ||
        (era.get(`mark:${cid}:0`) || 0) >= 2,
    ),
  prestige_80: () => (era_exflag.prestige || 0) >= 80,
  prestige_100: () => (era_exflag.prestige || 0) >= 100,
  trap_1: () => trap_installed_count() >= 1,
  trap_3: () => trap_installed_count() >= 3,
  invasion_3000: () => [81, 86, 88, 90].some((f) => flag(f) >= 3000),
  facility_any: () => facility_count() >= 1,
  facility_3: () => facility_count() >= 3,
  train_total_100: () => {
    let sum = 0;
    for (const cid of castle_members()) {
      sum += era.get(`cflag:${cid}:10`) || 0;
      if (sum >= 100) return true;
    }
    return false;
  },
  train_one_30: () =>
    castle_members().some((cid) => (era.get(`cflag:${cid}:10`) || 0) >= 30),
  love_or_lust: () => fallen_count() >= 1,
  monster_stock_100: () => monster_stock_sum() >= 100,
  married: () =>
    added().some((cid) => cid > 0 && cid < 200 && (era.get(`cflag:${cid}:601`) || 0) !== 0),
  tutorial_all: () => {
    // 与 page-tutorial.js / guide-main.js 同源：掩码宽度随章节数动态计算（15 章 = 0x7fff），
    // 不得再写死 14 位掩码，否则第 15 章未读也会判定「通读全书」
    const full_mask = (1 << require('#/data/help-topic-catalog').CHAPTERS.length) - 1;
    return (flag(F_TUTO_MASK) & full_mask) === full_mask;
  },

  // ── v0.6.4 新增支线（50..65）状态检查 ──
  atelier_crafted_1: () =>
    (era.get('cflag:0:9369') || 0) >= 10 ||
    (era.get('cflag:0:9368') || 0) >= 1 ||
    (era.get('cflag:0:9361') || 1) >= 2 ||
    (era.get('cflag:0:9362') || 1) >= 2 ||
    (era.get('cflag:0:9363') || 1) >= 2 ||
    (era.get('cflag:0:9364') || 0) >= 1 ||
    (era.get('cflag:0:9365') || 0) >= 1 ||
    (era.get('cflag:0:9367') || 0) > 0 ||
    (era.get('cflag:0:9377') || 0) > 0 ||
    castle_members().some((cid) => (era.get(`cflag:${cid}:9395`) || 0) === 1),
  atelier_crafted_5: () => (era.get('cflag:0:9369') || 0) >= 100,
  atelier_garden_up: () =>
    (era.get('cflag:0:9362') || 1) > 1 ||
    (era.get('cflag:0:9363') || 1) > 1 ||
    (era.get('cflag:0:9364') || 0) >= 1 ||
    (era.get('cflag:0:9365') || 0) >= 1,
  atelier_manager_set: () =>
    (era.get('cflag:0:9367') || 0) > 0 || (era.get('cflag:0:9377') || 0) > 0,
  atelier_cauldron_2: () => (era.get('cflag:0:9361') || 1) >= 2,
  interrogate_done_any: () =>
    castle_members().some(
      (cid) =>
        (era.get(`cflag:${cid}:9310`) || 0) > 0 ||
        (era.get(`cflag:${cid}:9311`) || 0) > 0,
    ),
  theater_done_any: () =>
    (era.get('global:dsc_theater_last') || 0) > 0 ||
    castle_members().some((cid) => (era.get(`cflag:${cid}:9315`) || 0) > 0),
  lure_doctrine_active: () => (era.get('cflag:0:9360') || 0) > 0,
  new_facility_built: () => {
    for (let f = 350; f < 359; f += 1) {
      const r = flag(f);
      if (r >= 508 && r <= 511) return true;
    }
    return false;
  },
  bait_used_or_active: () =>
    (era.get('cflag:0:9300') || 0) > 0 ||
    (era.get('cflag:0:9309') || 0) > 0 ||
    [9301, 9302, 9303, 9304, 9305, 9306, 9307].some((s) => (era.get(`cflag:0:${s}`) || 0) !== 0),
  living_mod_or_lactation: () =>
    castle_members().some(
      (cid) =>
        (era.get(`cflag:${cid}:9341`) || 0) > 0 ||
        (era.get(`cflag:${cid}:9342`) || 0) > 0 ||
        (era.get(`cflag:${cid}:9343`) || 0) > 0 ||
        (era.get(`talent:${cid}:130`) || 0) === 1,
    ),
  dynasty_or_pregnant: () =>
    (era.get('cflag:0:9506') || 0) > 0 ||
    castle_members().some(
      (cid) =>
        (era.get(`talent:${cid}:153`) || 0) !== 0 ||
        (era.get(`talent:${cid}:154`) || 0) !== 0 ||
        (era.get(`ex_talent:${cid}:2`) || 0) !== 0 ||
        (era.get(`cflag:${cid}:9351`) || 0) !== 0,
    ),
  expedition_progressed: () =>
    (era.get('flag:401') || 0) >= 1 ||
    require('#/system/campaign-roguelike').get_cleared_campaign_count() >= 1,
  roguelike_synergy_active: () => {
    try {
      const synergies = call_handler('campaign:active_synergies');
      return (
        (Array.isArray(synergies) && synergies.length > 0) ||
        require('#/system/campaign-roguelike').get_cleared_campaign_count() >= 1
      );
    } catch (_) {
      return false;
    }
  },
  expedition_cleared_any: () =>
    require('#/system/campaign-roguelike').get_cleared_campaign_count() >= 1,
  chara_equipped_any: () =>
    (era.get('cflag:0:9386') || 0) >= 1 ||
    castle_members().some(
      (cid) =>
        (era.get(`cflag:${cid}:1`) || 0) !== 1 &&
        ((era.get(`cflag:${cid}:550`) || 0) > 40 ||
          (era.get(`cflag:${cid}:553`) || 0) >= 60 ||
          (era.get(`cflag:${cid}:551`) ?? -1) >= 0 ||
          (era.get(`cflag:${cid}:552`) ?? -1) >= 0),
    ),

  // ── 12 章【魔王霸业 · 主线进程任务】检查（mq_stage_0 .. mq_stage_11） ──
  mq_stage_0: () =>
    (get_done_count(0) > 0 ||
      castle_members().some((cid) => (era.get(`cflag:${cid}:10`) || 0) >= 1)) &&
    has_any_ablup(),
  mq_stage_1: () =>
    facility_count() >= 1 &&
    ((era.get('cflag:0:9369') || 0) >= 10 ||
      (era.get('cflag:0:9368') || 0) >= 1 ||
      (era.get('cflag:0:9361') || 1) >= 2 ||
      (era.get('cflag:0:9362') || 1) >= 2 ||
      (era.get('cflag:0:9363') || 1) >= 2 ||
      (era.get('cflag:0:9364') || 0) >= 1 ||
      (era.get('cflag:0:9365') || 0) >= 1 ||
      (era.get('cflag:0:9367') || 0) > 0 ||
      (era.get('cflag:0:9377') || 0) > 0 ||
      castle_members().some((cid) => (era.get(`cflag:${cid}:9395`) || 0) === 1)),
  // v0.8.2新增 80..89 后期/终局状态悬赏检查
  fallen_3: () => fallen_count() >= 3,
  fallen_6: () => fallen_count() >= 6,
  conquered_human: () => flag(82) !== 0,
  conquered_elf: () => flag(87) !== 0,
  conquered_dragon: () => flag(89) !== 0,
  conquered_heaven: () => flag(91) !== 0,
  arcana_fort_1: () => (flag(92) & 15) !== 0,
  arcana_fort_all: () => flag(92) === 15,
  expedition_cleared_3: () =>
    require('#/system/campaign-roguelike').get_cleared_campaign_count() >= 3,
  atelier_cauldron_3: () => (era.get('cflag:0:9361') || 1) >= 3,

  // v0.8.2 调整：原 trap_installed_count() >= 3 && castle_members().length >= 3 移除名册3人限制，改为通过任意手段累计获得 20,000 pts.
  mq_stage_2: () => trap_installed_count() >= 3 && get_lifetime_earned_pts() >= 20000,
  mq_stage_3: () =>
    fallen_count() >= 1 ||
    castle_members().some(
      (cid) =>
        (era.get(`cflag:${cid}:9310`) || 0) > 0 ||
        (era.get(`cflag:${cid}:9311`) || 0) > 0,
    ),
  mq_stage_4: () => monster_stock_sum() >= 100 && flag(81) >= 3000,
  mq_stage_5: () => flag(82) !== 0,
  mq_stage_6: () => flag(87) !== 0,
  mq_stage_7: () => flag(89) !== 0,
  mq_stage_8: () => flag(91) !== 0,
  mq_stage_9: () => {
    const fort_mask = flag(92);
    const fort_cnt =
      (fort_mask & 1 ? 1 : 0) +
      (fort_mask & 2 ? 1 : 0) +
      (fort_mask & 4 ? 1 : 0) +
      (fort_mask & 8 ? 1 : 0);
    const goddess_fallen = [31, 32, 33].some(
      (cid) =>
        (era.get(`talent:${cid}:85`) || 0) === 1 ||
        (era.get(`talent:${cid}:76`) || 0) === 1,
    );
    return fort_cnt >= 2 && goddess_fallen;
  },
  mq_stage_10: () => flag(92) === 15,
  // EX_FLAG:2801 是周目日程（读档时至少为 10），不是胜利标记。
  // 天神宫与救援战使用同一双槽进度；保留在册角色、十图远征两种替代路径。
  mq_stage_11: () =>
    era_exflag.shrine_progress() >= 50000 ||
    castle_members().includes(34) ||
    castle_members().includes(36) ||
    require('#/system/campaign-roguelike').get_cleared_campaign_count() >= 10,
};

/**
 * 每日状态检查（同时检定常驻主线任务与当前已接的状态类支线悬赏）。
 */
async function quest_state_daily() {
  try {
    await check_and_settle_main_quest();
    if (graduated() || active_id() < 0) return;
    const q = quest_of(active_id());
    if (!q) return;
    if (q.cond.kind === 'state') {
      const check = STATE_CHECKS[q.cond.key];
      if (check && check()) {
        await settle_current();
      }
    } else if (q.id === 2 && flag(F_TUTO_MASK) > 0) {
      await settle_current();
    }
  } catch (_) {
    /* 悬赏是增益层 */
    log_caught_error('system/quest-bus:quest_state_daily', _);
  }
}

/**
 * 教程章读毕上报（page-tutorial 调）：记掩码 + 走事件上报。
 * @param {number} index 章序（0 起）
 */
async function quest_report_tutorial(index) {
  try {
    set_flag(F_TUTO_MASK, flag(F_TUTO_MASK) | (1 << index));
    await quest_report('tutorial_chapter');
  } catch (_) {
    /* 同上 */
    log_caught_error('system/quest-bus:quest_report_tutorial', _);
  }
}

module.exports = {
  MAIN_QUESTS,
  QUESTS,
  BEGINNER_QUEST,
  GRADUATE_AT,
  STATE_CHECKS,
  QUEST_REWARD_RATE: quest_rate,
  active_id,
  beginner_pending,
  check_and_settle_main_quest,
  draw_board,
  ensure_board,
  format_reward_summary,
  get_current_main_quest,
  get_lifetime_earned_pts,
  get_main_quest_stage,
  get_quest_prerequisite_status,
  trap_installed_count,
  graduated,
  max_rerolls,
  pay_reward,
  quest_abandon,
  quest_of,
  quest_pick,
  quest_report,
  quest_report_cmd,
  quest_report_tutorial,
  quest_reroll,
  quest_state_daily,
  remaining,
  rerolls_left,
};

on('quest:report', quest_report);
on('quest:state_daily', quest_state_daily);
on('quest:report_cmd', quest_report_cmd);
register_handler('quest:report', quest_report);
register_handler('quest:state_daily', quest_state_daily);
register_handler('quest:report_cmd', quest_report_cmd);
