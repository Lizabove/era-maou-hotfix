/**
 * @file 主循环与转场状态机（决议 #6，实现于 issue #20）。
 *
 * 本模块是主循环与 BEGIN 转场机制的等价物（决议 #6）；
 * 机制出处与语义证据见决议 #6 的评论。
 *
 * 游戏阶段由 BEGIN 切换；ere 侧的两条路径在本模块统一成状态机的边：
 *
 *   - 事件链内的 BEGIN：由 emit() 在处理器
 *     边界捕获并暂存，链跑完后作为返回值交给本模块（system/event/registry.js）；
 *   - 非事件函数内的 BEGIN（如商店页发起的 BEGIN TRAIN）：
 *     BeginSignal 一路上抛，由本模块的 enter_state 接住。
 *
 * 初始状态固定 TITLE（启动即进标题页；ere 侧把入口也
 * 收进状态机，STATE.TITLE 是本地扩展，见 begin-signal.js）。
 *
 * 已接入的状态：TITLE / FIRST / SHOP / SHOP_AFTER_LOAD（贯通验证与读档路径）
 * 与 TRAIN / AFTERTRAIN / TURNEND（#44——调教完整流程「主菜单 → 调教 →
 * 回合结算 → 回主菜单」）。**枚举共七种**，与下方 STATE_HANDLERS 的七个键
 * 一一对应；其中 TITLE 与 SHOP_AFTER_LOAD 是 ere 侧本地扩展、不是 BEGIN 关键字。
 *
 * 【硬约束 #6】本模块的 catch 已按约定首行放行 BeginSignal；业务代码新写
 * 任何 try/catch 都必须同样处理（见 begin-signal.js 文件头）。
 */

const { BeginSignal, is_begin_signal, STATE } = require('#/system/flow/begin-signal');
const { emit } = require('#/system/event/registry');
const { set_music } = require('#/page/components/scene-music');
const run_title_page = require('#/page/page-title');
const { run_shop } = require('#/page/page-shop');
const { run_train, run_aftertrain } = require('#/system/train/train-loop');
// 【#802】状态边界清空着色上下文（UI 不继承对白色）+ 【0.8.5】换日全链路 0.7s 自动轮播
const { reset_styles, with_style, with_turnend_auto_pace } = require('#/utils/text-style');
const { log_caught_error } = require('#/utils/safe-catch');
require('#/event/event-first');
require('#/event/event-train');
require('#/event/event-train-normal');
require('#/event/event-com');
require('#/event/event-comend');
require('#/event/event-comend-normal');
require('#/event/event-end');
require('#/event/event-turnend');
require('#/event/event-turnend-later');
require('#/event/source-check');
require('#/page/page-train');
require('#/page/page-usercom');
require('#/system/train/com-caress');
require('#/system/train/com-sex');
require('#/system/train/com-service');
require('#/system/train/com-sm');
require('#/system/train/com-hardcore');
require('#/system/train/com-special');
require('#/system/train/com-cloth');
require('#/system/train/com-assistant');
require('#/system/train/com-colosseum');
require('#/system/train/com-urethra');
require('#/system/train/com-bath');
require('#/system/train/com-pushdown');
require('#/system/train/com-toy');
require('#/system/train/com-advanced');
require('#/system/train/com-tentacle');
require('#/system/turnend-settle');
require('#/system/quest-bus');
require('#/system/achievement-bus');
require('#/system/atelier-homestead');
require('#/system/guide-main');
require('#/system/campaign-roguelike');
require('#/event/event-execution-common');
require('#/data/pushdown-lines');
require('#/page/page-campaign-1');
require('#/page/page-campaign-2');
require('#/page/page-campaign-3');
require('#/page/page-campaign-4');
require('#/page/page-campaign-5');
require('#/page/page-campaign-6');
require('#/page/page-campaign-7');
require('#/page/page-campaign-8');
require('#/page/page-campaign-9');
require('#/page/page-campaign-10');
require('#/kojo/kojo-system');
require('#/kojo/kojo-k0-tender');
require('#/kojo/kojo-k2-timid');
require('#/kojo/kojo-k3-noble');
require('#/kojo/kojo-k5-mao');
require('#/kojo/kojo-k1-confident');
require('#/kojo/kojo-k4-stoic');
require('#/kojo/kojo-k6-wicked');
require('#/kojo/kojo-k7-heart');
require('#/kojo/kojo-k8-spade');
require('#/kojo/kojo-k9-diamond');
require('#/kojo/kojo-k10-club');
require('#/kojo/kojo-k11-lily');
require('#/kojo/kojo-k13-protector');
require('#/kojo/kojo-k14-nobleman');
require('#/kojo/kojo-k15-clever');
require('#/kojo/kojo-k12-intellectual');
require('#/kojo/kojo-k16-pious');
require('#/kojo/kojo-k17-haughty');
require('#/kojo/kojo-k18-obsessed');
require('#/kojo/kojo-k20-tsundere');
require('#/kojo/kojo-k21-kuudere');
require('#/kojo/kojo-k22-genki');
require('#/kojo/kojo-k23-lazy');
require('#/kojo/kojo-k903-garde');
require('#/kojo/kojo-k19-fia');
require('#/kojo/kojo-k904-fia');
require('#/kojo/kojo-k34-double');
require('#/kojo/kojo-monster-follower');
require('#/kojo/kojo-offspring-opening');
try {
  require('#/kojo/kojo-k901-qiong');
} catch (_) {
  /* K901（琼）容错 */
  log_caught_error('system/flow/main-loop:top', _);
}
try {
  require('#/kojo/kojo-k902-princeth');
} catch (_) {
  /* K902（普林希斯）容错 */
  log_caught_error('system/flow/main-loop:top', _);
}
try {
  require('#/kojo/kojo-k905-lulum');
} catch (_) {
  /* K905（露露姆）容错 */
  log_caught_error('system/flow/main-loop:top', _);
}

const STATE_HANDLERS = {
  [STATE.TITLE]: run_title_page,
  [STATE.FIRST]: async () =>
    (await with_style('narrative', () => emit('EVENTFIRST'))) ?? STATE.SHOP,
  [STATE.SHOP]: run_shop,
  [STATE.SHOP_AFTER_LOAD]: () => run_shop({ skip_eventshop: true }),
  [STATE.TRAIN]: run_train,
  [STATE.AFTERTRAIN]: run_aftertrain,
  // BEGIN TURNEND → EVENTTURNEND 链（0.8.5 起全链路启用 0.7s 自动轮播，省去中途 30+ 次按键确认，仅末尾留 1 次确认）
  [STATE.TURNEND]: async () =>
    await with_turnend_auto_pace(() => emit('EVENTTURNEND'), 800),
};

/**
 * 进入一个状态：跑其处理器，产出下一状态。
 * @param {string} state STATE 枚举取值
 * @returns {Promise<string>} 下一状态
 */
async function enter_state(state) {
  const handler = STATE_HANDLERS[state];
  if (handler === undefined) {
    throw new Error(
      `游戏状态 ${state} 的处理器尚未移植（贯通验证后续票，见 issue #15）`,
    );
  }
  try {
    if (state === STATE.FIRST) set_music('story');
    reset_styles();
    const next = await handler();
    if (next === undefined) {
      throw new Error(`游戏状态 ${state} 结束时没有待跳转状态（缺少 BEGIN）`);
    }
    return next;
  } catch (e) {
    if (is_begin_signal(e)) {
      return e.state;
    }
    throw e;
  }
}

/**
 * 游戏主循环：从标题画面起，沿 BEGIN 转场在状态间推进，永不正常退出
 * （玩家关窗口离开游戏）。
 */
async function run_main_loop() {
  let state = STATE.TITLE;
  for (;;) {
    state = await enter_state(state);
  }
}

module.exports = run_main_loop;
module.exports.enter_state = enter_state;
module.exports.STATE_HANDLERS = STATE_HANDLERS;
