/**
 * @file 处刑事件公共结算（issue #348）。
 *
 */

'use strict';

const era = require('#/era-electron');
// 【悬赏 2026-10-24 P1】事件上报
// 【实绩 2026-10-24 P2】图鉴/计数上报
const { call_handler, emit_async, register_handler } = require('#/system/event-bus-lite');
const { name_reset } = require('#/chara/char-make');
const { template_no_of } = require('#/chara/chara-pregnancy');
const { party_char_del } = require('#/dungeon/dungeon-party');
const { equip_get } = require('#/system/equip/equip-lookup');
const { video_maturo } = require('#/system/stronghold/sell-video');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { chara_callname } = require('#/utils/callname-utils');
const { log_caught_error } = require('#/utils/safe-catch');

function get(name) {
  return era.get(name) || 0;
}

function she(cid) {
  return get(`talent:${cid}:122`) ? '他' : '她';
}

/**
 * 推迟除名登记表（见 dispose_character 的 `defer_remove` 选项）。
 *
 * == 为什么需要它（2026-10-22 实机崩栈定位）==
 *
 * 引擎 `endTrain()` 的收尾是：
 *   `getCharactersInTrain()` → 对每个**调教列**里的角色
 *   `Object.entries(this.data.gotjuel[cid]).forEach(([t, r]) => this.data.juel[cid][t] += r)`
 * 而 `removeCharacter()` 只删角色表（base/cflag/juel/…），**不删调教列的
 * tequip / gotjuel / palam 等桶**——调教列是 `beginTrain` 建、`endTrain` 删的。
 *
 * ⇒ 在 `beginTrain` 与 `endTrain` **之间**除名，会留下
 * 「tequip 里还有她、juel 已被删掉」的半张表；`endTrain` 读
 * `juel[cid][0]` 就抛 `Cannot read properties of undefined (reading '0')`，
 * 整档结算中断。`system/train/train-end.js` 文件头记的官方 0.1.5 修复
 * （死亡目标除名排到 `endTrain` 之后）是同一条约束。
 *
 * EVENTTURNEND 结算档从 `turnend-settle.js:94` 的 beginTrain 一直开到 `:590`
 * 的 endTrain，而**勇者自动处刑**（FLAG:5 位 3）就发生在窗口内——这是本文件
 * 必须走推迟路径的唯一调用点。窗口关闭后由该档调 `flush_pending_removals()`
 * 补做除名。
 */
const pending_removals = [];

/**
 * 「除名一律推迟」窗口深度。自动处刑现在会走与手动处刑完全相同的一组
 * 处置分支（流放/公开/博物馆/猎奇/肉便器/士兵化/示众/释放），其中 0-4 号
 * 分支由各 handler 自己调 `dispose_character`——它们并不知道自己是在
 * EVENTTURNEND 的调教窗口里跑的。故由 turnend-settle 在自动处刑前后开/关
 * 这个窗口，期间任何 `dispose_character` / `remove_character_later` 都只
 * 登记、不真删（见 pending_removals 的注释）。
 */
let defer_window = 0;

/** 打开「除名一律推迟」窗口（EVENTTURNEND 自动处刑期间由 turnend-settle 调用）。 */
function begin_defer_window() {
  defer_window += 1;
}

/** 关闭该窗口（与 begin_defer_window 成对；真正的补做由 flush 负责）。 */
function end_defer_window() {
  defer_window = Math.max(0, defer_window - 1);
}

/** 当前是否处于「除名一律推迟」窗口。 */
function removal_deferred() {
  return defer_window > 0;
}

/**
 * remove_character_later：除名 + 名字表重建；推迟窗口内只登记。
 * 供**不走 `dispose_character`** 的收尾点使用（目前只有博物馆的
 * `event-museum.js` 自己 `removeCharacter` + `name_reset`）。
 * @param {number} cid 角色 ID
 * @returns {Promise<number>} 0
 */
async function remove_character_later(cid) {
  chara(cid).invasion.状态 = -1;
  chara(cid).dungeon.体力 = 0;
  era.set(`cflag:${cid}:9343`, 0);
  era.set(`cflag:${cid}:1710`, 0);
  if (game.event.上次调教对象 === cid) game.event.上次调教对象 = -1;
  if (game.event.上次助手 === cid) game.event.上次助手 = -1;
  if (era_flag.target === cid) era_flag.target = game.event.上次调教对象;
  if (era_flag.assi === cid) era_flag.assi = game.event.上次助手;
  if (removal_deferred()) {
    if (!pending_removals.includes(cid)) pending_removals.push(cid);
    return 0;
  }
  era.removeCharacter(cid);
  await name_reset();
  return 0;
}

/** 该角色是否已登记为「待除名」（窗口内被处刑、还没真正删掉）。 */
function is_pending_removal(cid) {
  return pending_removals.includes(cid);
}

/**
 * 在调教窗口关闭之后补做推迟的除名（removeCharacter + name_reset）。
 * @returns {Promise<number>} 本次补做的角色数
 */
async function flush_pending_removals() {
  if (pending_removals.length === 0) {
    return 0;
  }
  const list = pending_removals.splice(0, pending_removals.length);
  for (const cid of list) {
    era.removeCharacter(cid);
    await name_reset();
  }
  return list.length;
}

function apply_prestige(cid) {
  // TALENT:220 = 精英；EX_TALENT:1 = 扣威望的特殊角色。
  if (!get(`talent:${cid}:220`) && !get(`ex_talent:${cid}:1`)) {
    era_exflag.prestige += 2;
    era.print('威望值增加');
  } else {
    era_exflag.prestige -= 10;
    era.print('威望值减少');
  }
}

/**
 * SUISEI_STR（录像书架）的写入槽位（issue #561 第 1 条）：书架按**槽位**
 * 寻址（书架本体在 system/stronghold/sell-video.js 的 video_maturo），
 * 原写法里槽位是该角色在角色数组里的下标——处刑入口的 `A = COUNT`
 * 取自 `REPEAT CHARANUM`，既不是
 * ere 的角色 ID，也不是「逐角色末路记录」。
 *
 * ere 里用 `era.getAddedCharacters()` 的下标代位（引擎与夹具都按角色号升序
 * 返回，见 test/helpers/era-fixture.js 的「角色列表的顺序语义」段）。这是
 * **代位而非同构**：旧实现的下标是数组的插入序（ADDNUM 序，后加入的排在
 * 后面），ere 是**角色号升序**——两者在「插入序 ≠ 角色号序」（例如先有
 * 31 号、之后才加入 1 号）时给出的槽位不同，影响的只是书架内的相对顺序
 * 与覆写落点，不越界也不丢条目。除名造成的下标前移两边同构。
 *
 * 这同时保证槽位恒落在 [0, CHARANUM) 内：写 `videoarchive:<角色 ID>` 会让
 * 后代（ID ≥ FIRST_CHILD_ID）落到 20000 格的书架之外，书架里看不到。
 * @param {number} cid 角色 ID
 * @returns {number} 书架槽位
 */
function archive_slot_of(cid) {
  return era.getAddedCharacters().indexOf(cid);
}

function archive_fate(cid, fate) {
  const title = `${fate}${chara_callname(cid)}`;
  // TSTR:30 = VIDEO_MATURO 的一次性标题；SUISEI_STR 是录像书架，槽位取角色
  // 在已加入列表中的位置（archive_slot_of 的注释）。
  era.set('tstr:30', title);
  era.set(`videoarchive:${archive_slot_of(cid)}`, title);
  video_maturo(cid);
}

function release_equipment(cid) {
  const target_chara = chara(cid);
  for (const [owner, field] of [
    [target_chara.chara, '武装'],
    [target_chara.event, '装饰'],
    [target_chara.event, '装饰2'],
  ]) {
    equip_get({ 存储编号: owner[field] });
    owner[field] = -1;
  }
}

async function dispose_character(
  cid,
  {
    equipment = true,
    experience_message,
    medal = false,
    message = true,
    reset_names = true,
    // 见 pending_removals 的注释：调教窗口内**必须**传 true，除名与 name_reset
    // 都推迟到窗口关闭后由 flush_pending_removals() 补做。
    defer_remove = false,
  } = {},
) {
  const target_chara = chara(cid);
  if (equipment) release_equipment(cid);

  const level = target_chara.chara.等级;
  era_flag.mark_hero_removed(template_no_of(cid));

  // 原写法后续的“注册号大于被删号则减一”依赖 DELCHARA 重排；ere 使用稳定
  // 角色 ID，故只清掉真正指向被删角色的槽位（#21 扁平化结论）。
  if (game.event.上次调教对象 === cid) game.event.上次调教对象 = -1;
  if (game.event.上次助手 === cid) game.event.上次助手 = -1;
  era_flag.target = game.event.上次调教对象;
  era_flag.assi = game.event.上次助手;

  party_char_del(cid);
  chara(cid).invasion.状态 = -1;
  chara(cid).dungeon.体力 = 0;
  era.set(`cflag:${cid}:9343`, 0);
  era.set(`cflag:${cid}:1710`, 0);
  if (defer_remove || removal_deferred()) {
    // 调教窗口内不能真除名（原因见 pending_removals 的注释）：登记即可，除名
    // 与名字表重建由调用方在 endTrain 之后补做。⚠ 调用方必须保证她在 flush
    // 之前不被当成活人处理（EVENTTURNEND 档用 is_pending_removal 跳过逐角色
    // 循环，自动处刑的重扫也跳过她）。
    pending_removals.push(cid);
  } else {
    era.removeCharacter(cid);
    if (reset_names) {
      await name_reset();
    }
  }

  game.event.处刑勇者数 += 1;
  try {
    require('#/chara/maou-sovereign-talent').announce_maou_awakenings();
  } catch (_) {
    log_caught_error('event/event-execution-common:dispose_character', _);
  }
  // 【悬赏】处刑一名
  await call_handler('quest:report', 'execute');
  call_handler('ach:codex_chara', cid); // 【实绩】名鉴保险
  call_handler('ach:codex_talents', cid); // 【实绩二期】素质图鉴保险
  const experience = (level + 1) * 50;
  chara(0).dungeon.战斗经验 += experience;
  if (era.print && era.print._s) {
    const cur_mp = chara(0).dungeon.气力;
    const new_max_mp = (era.get('maxbase:0:1') || 2000) + 20;
    const overcharge_cap = Math.floor(new_max_mp * 1.5);
    era.set('maxbase:0:1', new_max_mp);
    chara(0).dungeon.气力 = Math.min(overcharge_cap, Math.max(cur_mp, cur_mp + 800));
  }
  if (medal) {
    chara(0).event.勋章经验 += 1;
    era.println(); // 空行：勋章播报与前一行隔开
    era.print('得到了用勇者力量形成的勋章');
    era.print('勋章经验+1');
  }
  if (message) {
    const soul_tail = era.print && era.print._s ? '（魔王气力上限永久 +20，当前气力 +800！）' : '';
    await era.printAndWait(
      experience_message?.(experience) ||
        `《封印吸取了勇者的力量，你获得了${experience}点的经验值！${soul_tail}》`,
    );
  }
  era_flag.target = game.event.上次调教对象;
  era_flag.assi = game.event.上次助手;
  return 0;
}

module.exports = {
  apply_prestige,
  archive_fate,
  archive_slot_of,
  begin_defer_window,
  dispose_character,
  end_defer_window,
  flush_pending_removals,
  get,
  is_pending_removal,
  release_equipment,
  removal_deferred,
  remove_character_later,
  she,
};

register_handler('execution:is_pending_removal', is_pending_removal);
