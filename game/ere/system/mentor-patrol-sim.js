/**
 * @file 助手暗室托教（3日代训）无头原生指令巡航引擎（v1.0.11）。
 *
 * 核心设计：
 *   1. 真·原生指令执行：每半日开启独立无头调教会话（era.beginTrain -> scan_usable_commands
 *      -> 四阶段状态机 + 效用打分器 -> execute_command_round -> juel_check_main -> well_used_talents
 *      -> era.endTrain），以 era_flag.assiplay = 1、player = mentor 身份真实运行指令与结算。
 *   2. 四大执教流派（严厉主导派 / 温柔循诱派 / 魅惑老手派 / 冷静学院派）：根据助手现有素质
 *      动态映射，同时驱动选招偏好、热身阈值、消耗品倾向与三段式地文口吻。
 *   3. 定价挂钩助手身价：复用 stronghold/sale.js 的 estimate_chara(mentor).price 换算 3 日导师津贴，
 *      其中 30% 实打实入助手私房钱（cflag:580）；巡航消耗品优先扣库存、不足时由实验室按原价代垫
 *      并于期满战报统一批量结算。
 *   4. 代入感铁律：
 *      - 反抗刻印绝不在代训中削去，出关战报的一键能力提升也强制跳过反抗刻印；
 *      - 倾心侍奉 / 堕落开发课通过「耳濡目染」软封顶至好感 900（距 1000 留临门一脚由魔王亲手收尾）；
 *      - 堕落开发课在异常经验 < 3 时限时开启受控进阶体验池，达标即收紧；
 *      - 默认保护初体验标记，非勾选放开绝不调用侵入类指令。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { chara } = require('#/facade/chara');
const { chara_callname } = require('#/utils/callname-utils');
const { with_style } = require('#/utils/text-style');
const { has_maou_talent } = require('#/chara/maou-sovereign-talent');
const { estimate_chara } = require('#/system/stronghold/sale');
const { log_caught_error } = require('#/utils/safe-catch');
const {
  is_headless_virgin_loss_allowed,
  set_headless_virgin_loss_allowed,
} = require('#/system/train/headless-patrol-state');

class SilencedInputError extends Error {
  constructor(message = 'run_silenced 拦截到未预期的 era.input() 交互调用') {
    super(message);
    this.name = 'SilencedInputError';
  }
}

// ── PortCFlag 持久化键名（game/yml/PortCFlag.yml id 77-84） ──
const KEY_PATROL_MODE = '特训·代训课题';
const KEY_PATROL_OPTS = '特训·托教选项';
const KEY_PATROL_STEPS = '特训·累计步数';
const KEY_PATROL_ORGASMS = '特训·累计绝顶';
const KEY_PATROL_BILL = '特训·补给账单';
const KEY_PATROL_ITEMS = '特训·道具计数';
const KEY_PATROL_AFFECTION = '特训·累计好感';
const KEY_PATROL_INIT_JUEL = '特训·初始宝珠';

const OPT_PROTECT_VIRGIN = 1 << 0; // bit0: 保护初体验（默认开启）
const OPT_ALLOW_CREDIT = 1 << 1; // bit1: 允许实验室原价代垫消耗品（默认开启）

const AFFECTION_SOFT_CAP = 900; // 耳濡目染好感软上限，留最后 100 给魔王亲自收尾

// ── 6 项暗室托教课题定义 ──
const PATROL_COURSES = [
  {
    mode: 1,
    key: 'affection',
    name: '倾心侍奉课',
    short: '倾心侍奉',
    target_desc: '主练恭顺、习得与侍奉技艺，课后传达魔王恩威以铺垫倾心基础（好感软封顶 900）',
    need_lube: false,
    allow_aphro: false,
    allow_abn: false,
    focus_juel: [4, 6, 7],
  },
  {
    mode: 2,
    key: 'lust',
    name: '堕落开发课',
    short: '堕落开发',
    target_desc: '动态补齐四点感觉短板并拉升欲情，异常经验不足 3 时限时启用受控进阶课题',
    need_lube: true,
    allow_aphro: true,
    allow_abn: true,
    focus_juel: [0, 1, 2, 3, 5],
  },
  {
    mode: 3,
    key: 'c_focus',
    name: '阴核专攻课',
    short: 'C感专攻',
    target_desc: '集中开发阴核/阴茎快感轴与相关器具适应，高效累积快C宝珠',
    need_lube: false,
    allow_aphro: true,
    allow_abn: false,
    focus_juel: [0, 5],
  },
  {
    mode: 4,
    key: 'v_focus',
    name: '私处专攻课',
    short: 'V感专攻',
    target_desc: '集中开发私处敏感度与润滑反应，高效累积快V宝珠（支持初体验保护开关）',
    need_lube: true,
    allow_aphro: true,
    allow_abn: false,
    focus_juel: [1, 5],
    female_only: true,
  },
  {
    mode: 5,
    key: 'a_focus',
    name: '后庭专攻课',
    short: 'A感专攻',
    target_desc: '配合润滑循序渐进开发后庭敏感度，高效累积快A宝珠',
    need_lube: true,
    allow_aphro: true,
    allow_abn: false,
    focus_juel: [2, 5],
  },
  {
    mode: 6,
    key: 'b_focus',
    name: '双乳专攻课',
    short: 'B感专攻',
    target_desc: '集中刺激胸部与乳头神经并搭配器具开发，高效累积快B宝珠',
    need_lube: false,
    allow_aphro: true,
    allow_abn: false,
    focus_juel: [3, 5],
  },
];

function get_patrol_course(mode) {
  return PATROL_COURSES.find((c) => c.mode === mode) || null;
}

// ── 4 大助手执教流派 ──
const ARCHETYPES = {
  strict: {
    id: 'strict',
    label: '严厉主导派',
    warmup_lust: 1000,
    hp_floor: 550,
    repeat_decay: 0.72,
    use_aphro_bias: 1.15,
    affection_mult: 0.9,
    equip_bonus: 35,
    open_line: (m, s, c) =>
      `${m}冷笑着收拢教鞭与器具袋，单手扣住${s}的手腕将她带入隔音暗室，宣告接下来的三日「${c.name}」容不得半点敷衍。`,
    mid_lines: [
      (m, s) => `${m}在暗室中毫不留情地纠正着${s}的姿势，每当她稍有迟疑便加重几分攻势`,
      (m, s) => `隔音门后传出器具启动的低鸣与${s}短促的喘息，${m}正严格按课表压榨着每一分敏感反应`,
    ],
    close_line: (m, s, c) =>
      `${m}推开暗室铁门，神情冷峻而满意地将双腿发软的${s}押至王座前单膝跪下，简明扼要地呈上了三日「${c.name}」的实绩账册。`,
  },
  gentle: {
    id: 'gentle',
    label: '温柔循诱派',
    warmup_lust: 1600,
    hp_floor: 620,
    repeat_decay: 0.68,
    use_aphro_bias: 0.7,
    affection_mult: 1.25,
    equip_bonus: 15,
    open_line: (m, s, c) =>
      `${m}轻声安抚着略显紧张的${s}，牵着她的手走入点满暖色香薰的暗室，约定这三日的「${c.name}」会循序渐进地细心教导。`,
    mid_lines: [
      (m, s) => `${m}放缓了步调，一边柔声低语一边手把手引导${s}体会侍奉与亲近的要领`,
      (m, s) => `暗室里飘出温润的草药香，${m}在课间为${s}拭去汗珠，轻声述说着魔王城里的种种旧事`,
    ],
    close_line: (m, s, c) =>
      `${m}牵着面颊微红、神态温顺了许多的${s}走出暗室，朝王座欠身行礼，柔声汇报了三日「${c.name}」的点滴进展。`,
  },
  alluring: {
    id: 'alluring',
    label: '魅惑老手派',
    warmup_lust: 1200,
    hp_floor: 570,
    repeat_decay: 0.58,
    use_aphro_bias: 1.3,
    affection_mult: 1.05,
    equip_bonus: 28,
    open_line: (m, s, c) =>
      `${m}眼波流转地勾起${s}的下巴，提着备齐秘药与润滑液的提箱款步迈入暗室，笑称三日后的「${c.name}」定会让王座眼前一亮。`,
    mid_lines: [
      (m, s) => `${m}游刃有余地交替变换着手法与器具，在暗室里将${s}的感官一步步挑逗至浪尖`,
      (m, s) => `门缝间隐约漏出${m}带着笑意的低语与${s}压抑不住的娇吟，多点交替的调教正渐入佳境`,
    ],
    close_line: (m, s, c) =>
      `${m}盈盈笑着掀开门帘，身旁衣衫微乱、眼尾泛起潮红的${s}乖巧垂首行礼，三日「${c.name}」的成果一览无余。`,
  },
  scholar: {
    id: 'scholar',
    label: '冷静学院派',
    warmup_lust: 1400,
    hp_floor: 600,
    repeat_decay: 0.65,
    use_aphro_bias: 0.85,
    affection_mult: 1.0,
    equip_bonus: 22,
    open_line: (m, s, c) =>
      `${m}合上手中的调教记录簿，确认完器具与耗材清单后示意${s}步入暗室，准备严格按照阶段指标执行三日「${c.name}」。`,
    mid_lines: [
      (m, s) => `${m}有条不紊地记录着${s}的呼吸频率与敏感阈值，按最优配比推进下一组课题`,
      (m, s) => `暗室内的节奏稳健而克制，${m}精准避开了无谓消耗，把每一分体力都落在了有效开发上`,
    ],
    close_line: (m, s, c) =>
      `${m}捧着工整的记录册领着${s}步出暗室，将三日「${c.name}」的各项增幅与耗材明细逐条呈报于王座之前。`,
  },
};

/**
 * 按助手现有素质动态判定执教流派。
 * @param {number} aid
 */
function classify_mentor_archetype(aid) {
  const tal = (id) => (era.get(`talent:${aid}:${id}`) || 0) !== 0;
  const sadism = era.get(`abl:${aid}:20`) || 0;
  const tech = era.get(`abl:${aid}:12`) || 0;
  if (tal(374) || tal(83) || tal(15) || sadism >= 3) {
    return ARCHETYPES.strict;
  }
  if (tal(63) || tal(118) || tal(117) || (tal(85) && !tal(76) && !tal(87))) {
    return ARCHETYPES.gentle;
  }
  if (tal(87) || tal(91) || tal(76) || tal(213) || tech >= 5) {
    return ARCHETYPES.alluring;
  }
  return ARCHETYPES.scholar;
}

/**
 * 依据助手身价（复用 stronghold/sale.js estimate_chara）计算 3 日导师津贴。
 * 越极品的助手指导能力越强、津贴也越高；受魔王霸权天赋 2B 享 75 折。
 * @param {number} aid
 */
function calc_mentor_allowance(aid) {
  let sale_price = 20000;
  try {
    const est = estimate_chara(aid);
    if (est && Number.isFinite(est.price) && est.price > 0) {
      sale_price = est.price;
    }
  } catch (err) {
    log_caught_error('system/mentor-patrol-sim:calc_mentor_allowance', err);
  }
  const raw_fee = Math.round(sale_price * 0.15);
  const clamped = Math.max(3000, Math.min(30000, raw_fee));
  const discount = has_maou_talent('2B') ? 0.75 : 1.0;
  const final_fee = Math.max(2000, Math.floor(clamped * discount));
  const share = Math.floor(final_fee * 0.3);
  return {
    sale_price,
    base_fee: clamped,
    final_fee,
    share,
    discounted: discount < 1,
  };
}

// ── 指令安全分类表（严格对齐 yml/TrainCommand.yml） ──

// 含 era.input() 子菜单、极端破坏性、或系统控制指令 —— 严禁无头调用
const HARD_BLACKLIST = new Set([
  41, 42, 44, 46, 47, 48, 49, // 鞭打/针刺/绳子(二级子菜单)/灌肠/拘束衣/践踏/电极
  52, 53, 54, 55, 58, 59, // 利尿/水晶球/野外/放置/浴室/新婚
  62, 64, 65, 66, 68, 71, 72, 73, // 3P与多人/剃毛/拨弄发型(多级子菜单)等
  74, // 拔出（仅必要时）
  80, 81, 82, 83, 85, 87, 88, 89, 90, // 强制口交/拳交/放尿/穿环/兽奸/乳内
  100, 101, 102, 103, 104, 105, 106, 107, 108, 109, // 触手全族
  110, 111, // 穿脱衣/着装子菜单
  120, 121, 122, // 深度G点/子宫口/互捅
  138, 139, 140, 141, 142, 143, 144, 145, 146, 147, 148, 149, 150, 151, // 乳头奸/尿道/局部
  163, 164, 168, // 鼻钩/肛用振动棒选尺寸/尿道口径等子菜单
  201, 207, 208, // 斗技场/触手交互子菜单
  999,
]);

// 会破坏初体验标记（V 侵入类指令）
const V_PENETRATION_COMS = new Set([
  8, 11, 20, 21, 22, 23, 24, 34, 120, 121, 136, 160, 161, 162,
]);

// 持续挂载类器具指令（TEQUIP 对应号等于指令号；挂上后防抖不再重复切换）
const TOGGLE_EQUIP_COMS = new Set([10, 11, 12, 13, 14, 15, 16, 17, 19, 43, 45]);

// 消耗品指令映射
const CONSUMABLE_COMS = {
  50: { item_id: 25, name: '润滑液', price: 300 },
  51: { item_id: 26, name: '媚药', price: 3000 },
};

// 受控进阶体验池（仅堕落开发课且 exp:50 < 3 时限时放行，不造成永久损毁、不含子菜单）
const CONTROLLED_ABN_COMS = new Set([3, 7, 13, 19, 43, 57, 63]);

// 指令属性标签（用于效用打分器）
const COM_TAGS = {
  // 温和/基础/爱抚/沟通
  0: { axes: ['c', 'b', 'love'], base: 34, gentle: true, cost: 8 }, // 爱抚
  1: { axes: ['c', 'lust'], base: 46, gentle: false, cost: 12 }, // 舔阴
  2: { axes: ['a'], base: 40, gentle: false, cost: 12 }, // 肛门爱抚
  3: { axes: ['c', 'lust', 'abn'], base: 42, gentle: false, cost: 14 }, // 自慰
  4: { axes: ['c', 'service'], base: 44, gentle: false, cost: 12 }, // 口交(主)
  5: { axes: ['b', 'love'], base: 42, gentle: true, cost: 10 }, // 胸部爱抚
  6: { axes: ['love', 'service'], base: 44, gentle: true, cost: 8 }, // 接吻
  7: { axes: ['lust', 'abn'], base: 36, gentle: false, cost: 10 }, // 自己扒开
  8: { axes: ['v'], base: 46, gentle: false, cost: 14 }, // 插入手指
  9: { axes: ['a', 'lust'], base: 44, gentle: false, cost: 12 }, // 舔肛
  // 持续器具
  10: { axes: ['c'], base: 48, equip: true, cost: 10 }, // 振动宝石
  11: { axes: ['v'], base: 54, equip: true, cost: 14 }, // 壶虫
  12: { axes: ['c', 'lust'], base: 52, equip: true, cost: 14 }, // 振动杖
  13: { axes: ['a', 'abn'], base: 54, equip: true, cost: 16 }, // 肛门虫
  14: { axes: ['c'], base: 46, equip: true, cost: 10 }, // 阴蒂夹
  15: { axes: ['b'], base: 48, equip: true, cost: 10 }, // 乳头夹
  16: { axes: ['b'], base: 50, equip: true, cost: 14 }, // 榨乳器
  17: { axes: ['c'], base: 48, equip: true, cost: 12 }, // 飞机杯
  18: { axes: ['love'], base: 24, gentle: true, cost: 8 }, // 淋浴
  19: { axes: ['a', 'abn'], base: 48, equip: true, cost: 14 }, // 肛珠
  // V / A 深入体位
  20: { axes: ['v', 'love'], base: 58, cost: 20 }, // 正常位
  21: { axes: ['v', 'lust'], base: 56, cost: 20 }, // 后背位
  22: { axes: ['v', 'love'], base: 58, cost: 18 }, // 对面座位
  23: { axes: ['v', 'b'], base: 54, cost: 18 }, // 背面座位
  24: { axes: ['v', 'lust'], base: 54, cost: 22 }, // 逆强奸
  25: { axes: ['a', 'lust'], base: 54, cost: 22 }, // 逆肛门强奸
  26: { axes: ['a'], base: 56, cost: 22 }, // 正常位肛交
  27: { axes: ['a', 'lust'], base: 56, cost: 22 }, // 后背位肛交
  28: { axes: ['a'], base: 54, cost: 20 }, // 对面座位肛交
  29: { axes: ['a', 'b'], base: 54, cost: 20 }, // 背面座位肛交
  // 侍奉系
  30: { axes: ['service', 'love'], base: 46, gentle: true, cost: 12 }, // 手淫
  31: { axes: ['service', 'love'], base: 52, cost: 14 }, // 口交(奴)
  32: { axes: ['service', 'b'], base: 50, cost: 14 }, // 乳交
  33: { axes: ['service', 'c'], base: 48, cost: 14 }, // 股间性交
  34: { axes: ['v', 'service'], base: 56, cost: 20 }, // 骑乘位
  35: { axes: ['service', 'love'], base: 48, gentle: true, cost: 14 }, // 全身擦洗
  36: { axes: ['a', 'service'], base: 54, cost: 20 }, // 骑乘位肛交
  37: { axes: ['service', 'a'], base: 46, cost: 14 }, // 肛门侍奉
  38: { axes: ['service'], base: 42, cost: 12 }, // 足交
  // 轻度拘束/羞耻/沟通
  40: { axes: ['lust'], base: 28, cost: 16 }, // 打屁股
  43: { axes: ['lust', 'abn'], base: 34, equip: true, cost: 10 }, // 眼罩
  56: { axes: ['love'], base: 38, gentle: true, cost: 6 }, // 交谈
  57: { axes: ['lust', 'abn'], base: 40, cost: 12 }, // 羞耻PLAY
  60: { axes: ['love', 'service'], base: 44, gentle: true, cost: 8 }, // 助手接吻
  61: { axes: ['service', 'c'], base: 46, cost: 12 }, // 强制舔阴
  63: { axes: ['c', 'lust', 'abn'], base: 52, cost: 16 }, // 磨镜
  135: { axes: ['service', 'lust'], base: 44, cost: 12 }, // 自助舔舐
  136: { axes: ['v', 'lust'], base: 56, cost: 20 }, // 开脚屈曲位
  137: { axes: ['a', 'lust'], base: 56, cost: 22 }, // 开脚屈曲位肛交
  152: { axes: ['b', 'service'], base: 50, cost: 14 }, // 双乳间抽插
  153: { axes: ['b', 'love'], base: 48, gentle: true, cost: 10 }, // 胸部爱抚侍奉
  154: { axes: ['b', 'service'], base: 46, gentle: true, cost: 10 }, // 洗面奶
  155: { axes: ['a', 'service'], base: 52, cost: 18 }, // 正常位肛交侍奉
  156: { axes: ['a', 'service'], base: 52, cost: 18 }, // 后背位肛交侍奉
  157: { axes: ['a', 'service'], base: 52, cost: 18 }, // 骑乘位肛交侵犯
  160: { axes: ['v', 'service'], base: 54, cost: 18 }, // 正常位侍奉
  161: { axes: ['v', 'service'], base: 54, cost: 18 }, // 后背位侍奉
  162: { axes: ['v', 'service'], base: 54, cost: 18 }, // 骑乘位侵犯
};

/**
 * 静默封装器：临时拦截 era 打印与等待接口，确保无头巡航零刷屏、零阻塞。
 * @param {() => Promise<T>} fn
 * @returns {Promise<T>}
 */
async function run_silenced(fn) {
  const saved = {
    print: era.print,
    println: era.println,
    printAndWait: era.printAndWait,
    waitAnyKey: era.waitAnyKey,
    drawLine: era.drawLine,
    printButton: era.printButton,
    printInColRows: era.printInColRows,
    printMultiColumns: era.printMultiColumns,
    clear: era.clear,
    input: era.input,
  };
  const noop = () => 0;
  const async_noop = async () => 0;
  try {
    era.print = noop;
    era.println = noop;
    era.printAndWait = async_noop;
    era.waitAnyKey = async_noop;
    era.drawLine = noop;
    era.printButton = noop;
    era.printInColRows = noop;
    era.printMultiColumns = noop;
    era.clear = async_noop;
    era.input = async () => {
      throw new SilencedInputError();
    };
    return await fn();
  } finally {
    era.print = saved.print;
    era.println = saved.println;
    era.printAndWait = saved.printAndWait;
    era.waitAnyKey = saved.waitAnyKey;
    era.drawLine = saved.drawLine;
    era.printButton = saved.printButton;
    era.printInColRows = saved.printInColRows;
    era.printMultiColumns = saved.printMultiColumns;
    era.clear = saved.clear;
    era.input = saved.input;
  }
}

/**
 * 统计角色核心 8 轴宝珠总和（用于战报展示精准增量）。
 */
function sum_core_juels(cid) {
  let total = 0;
  for (let i = 0; i <= 7; i += 1) {
    total += era.get(`juel:${cid}:${i}`) || 0;
  }
  return total;
}

/**
 * 为「堕落开发课」找出当前四点感觉最短板的轴。
 */
function find_weakest_sense_axis(cid) {
  const is_male = (era.get(`talent:${cid}:122`) || 0) !== 0;
  const candidates = [
    { axis: 'c', lv: era.get(`abl:${cid}:0`) || 0 },
    { axis: 'b', lv: era.get(`abl:${cid}:1`) || 0 },
    { axis: 'a', lv: era.get(`abl:${cid}:3`) || 0 },
  ];
  if (!is_male) {
    candidates.push({ axis: 'v', lv: era.get(`abl:${cid}:2`) || 0 });
  }
  candidates.sort((x, y) => x.lv - y.lv);
  return candidates[0].axis;
}

/**
 * 效用打分器：从当前合法候选指令中选出最契合课题、阶段与助手流派的指令。
 */
function pick_next_command({
  usable,
  student_cid,
  mentor_cid,
  course,
  archetype,
  opts,
  step_idx,
  used_lube,
  used_aphro,
  used_abn_this_shift,
  prev_com,
  prev2_com,
  blocked_coms = null,
}) {
  const protect_virgin =
    (opts & OPT_PROTECT_VIRGIN) !== 0 && (era.get(`talent:${student_cid}:0`) || 0) !== 0;
  const allow_credit = (opts & OPT_ALLOW_CREDIT) !== 0;
  const palam_lube = era.get(`palam:${student_cid}:3`) || 0;
  const palam_lust = era.get(`palam:${student_cid}:5`) || 0;
  const exp_abn = era.get(`exp:${student_cid}:50`) || 0;

  // ── Phase 0：开场预处理（第 0~1 步检查润滑液与增效消耗品） ──
  if (step_idx <= 1) {
    if (course.need_lube && !used_lube && palam_lube < 1000) {
      const has_stock = (era.get('item:25') || 0) > 0;
      if (usable.includes(50) || (allow_credit && !has_stock)) {
        return { com: 50, need_credit: !has_stock };
      }
    }
    if (
      course.allow_aphro &&
      !used_aphro &&
      palam_lust < 1200 &&
      archetype.use_aphro_bias >= 1.1 &&
      (era.get('item:26') || 0) > 0 &&
      usable.includes(51)
    ) {
      return { com: 51, need_credit: false };
    }
  }

  // ── 三层硬过滤 ──
  const need_abn =
    course.allow_abn && !used_abn_this_shift && exp_abn < 3 && palam_lust >= archetype.warmup_lust;
  const in_warmup = palam_lust < archetype.warmup_lust;
  const weakest_axis = course.mode === 2 ? find_weakest_sense_axis(student_cid) : null;
  const mentor_serv = era.get(`abl:${mentor_cid}:16`) || 0;
  const mentor_tech = era.get(`abl:${mentor_cid}:12`) || 0;

  const is_full_moon = (era_flag.date || 0) === 15;
  const mentor_virgin = (era.get(`talent:${mentor_cid}:0`) || 0) !== 0;

  let best_com = -1;
  let best_score = -Infinity;

  for (const id of usable) {
    if (HARD_BLACKLIST.has(id)) continue;
    if (blocked_coms && blocked_coms.has(id)) continue;
    if (id === 50 || id === 51) continue; // 消耗品仅在 Phase 0 受控使用
    if (is_full_moon && (id === 11 || id === 13)) continue; // 满月避免弹出产卵确认与未经同意产卵
    if (mentor_virgin && id === 24) continue; // 避免弹出逆强奸处女确认并保护导师初体验
    if (protect_virgin && V_PENETRATION_COMS.has(id)) continue;

    // 持续器具防抖：已挂载就不再点（否则会摘下）
    if (TOGGLE_EQUIP_COMS.has(id) && (era.get(`tequip:${student_cid}:${id}`) || 0) > 0) {
      continue;
    }

    const meta = COM_TAGS[id];
    if (!meta) continue;

    // 异常经验池门控：非受控窗口屏蔽纯异常系指令
    if (CONTROLLED_ABN_COMS.has(id) && !need_abn && course.mode === 1) {
      continue;
    }

    let score = meta.base;

    // Phase 1 热身期：偏爱温和/低耗指令
    if (in_warmup) {
      if (meta.gentle) score += 28;
      else if (meta.cost >= 18) score -= 22;
    }

    // 课题主轴加权
    if (course.mode === 1) {
      // 倾心侍奉课
      if (meta.axes.includes('love')) score += 36;
      if (meta.axes.includes('service')) score += 34;
      if (meta.gentle) score += 14;
      if (meta.axes.includes('abn')) score -= 35;
    } else if (course.mode === 2) {
      // 堕落开发课
      if (meta.axes.includes('lust')) score += 32;
      if (weakest_axis && meta.axes.includes(weakest_axis)) score += 34;
      if (need_abn && CONTROLLED_ABN_COMS.has(id)) score += 45;
    } else if (course.mode === 3) {
      if (meta.axes.includes('c')) score += 46;
      else score -= 18;
    } else if (course.mode === 4) {
      if (meta.axes.includes('v')) score += 48;
      else if (protect_virgin && meta.axes.includes('c')) score += 24;
      else score -= 18;
    } else if (course.mode === 5) {
      if (meta.axes.includes('a')) score += 48;
      else score -= 18;
    } else if (course.mode === 6) {
      if (meta.axes.includes('b')) score += 48;
      else score -= 18;
    }

    // 器具首次挂载一次性加分
    if (meta.equip) {
      score += archetype.equip_bonus;
    }

    // 助手流派与自身特长契合
    if (archetype.id === 'gentle' && meta.gentle) score += 14;
    if (archetype.id === 'strict' && !meta.gentle && meta.cost >= 14) score += 12;
    if (archetype.id === 'alluring' && meta.axes.includes('lust')) score += 14;
    if (mentor_serv >= 3 && meta.axes.includes('service')) score += 10;
    if (mentor_tech >= 4 && meta.base >= 48) score += 8;

    // 体力性价比微调
    score -= meta.cost * 0.4;

    // 重复疲劳衰减
    if (id === prev_com) {
      score *= archetype.repeat_decay;
    } else if (id === prev2_com) {
      score *= 0.85;
    }

    if (score > best_score) {
      best_score = score;
      best_com = id;
    }
  }

  return best_com >= 0 ? { com: best_com, need_credit: false } : null;
}

/**
 * 为一对正在进行「暗室托教」的导师与学员执行 1 个半日的无头原生调教巡航。
 * 假定当前不在外层 beginTrain 会话中（turnend-settle.js 已于 :639 结束主调教窗）。
 *
 * @param {number} student_cid
 * @param {number} mentor_cid
 * @param {number} mode 1..6
 * @returns {Promise<{steps: number, orgasms: number, supply_bill: number, lube_used: number, aphro_used: number, affection_gain: number, blocked: boolean}>}
 */
async function run_patrol_halfday_shift(student_cid, mentor_cid, mode) {
  const course = get_patrol_course(mode);
  if (!course) {
    return {
      steps: 0,
      orgasms: 0,
      supply_bill: 0,
      lube_used: 0,
      aphro_used: 0,
      affection_gain: 0,
      blocked: true,
    };
  }

  const archetype = classify_mentor_archetype(mentor_cid);
  const opts = era.get(`portcflag:${student_cid}:${KEY_PATROL_OPTS}`) || 0;
  const max_hp = era.get(`maxbase:${student_cid}:0`) || 2000;
  const hp_floor = Math.max(archetype.hp_floor, Math.floor(max_hp * 0.3));
  const mentor_tech = era.get(`abl:${mentor_cid}:12`) || 0;
  const max_steps = Math.min(16, 10 + mentor_tech);

  // 保存全局上下文，确保无痕还原
  const saved = {
    target: era_flag.target,
    assi: era_flag.assi,
    player: era_flag.player,
    assiplay: era_flag.assiplay,
    prevcom: era_flag.prevcom,
    nextcom: era_flag.nextcom,
    selectcom: era_flag.selectcom,
    rebel_mark: era.get(`mark:${student_cid}:3`) || 0,
    cloth_mask: era.get(`cflag:${student_cid}:40`) || 0,
    condom_pref_student: era.get(`cflag:${student_cid}:61`) || 0,
    condom_pref_master: era.get('cflag:0:61') || 0,
  };

  let steps = 0;
  let orgasms = 0;
  let supply_bill = 0;
  let lube_used = 0;
  let aphro_used = 0;
  let blocked = false;

  const { scan_usable_commands, execute_command_round } = require('#/system/train/train-loop');
  const { call_handler } = require('#/system/event-bus-lite');
  const { well_used_talents } = require('#/system/train/well-used-talents');
  const passout_state = require('#/system/train/passout-state');

  await run_silenced(async () => {
    era_flag.target = student_cid;
    era_flag.assi = mentor_cid;
    era_flag.player = mentor_cid;
    era_flag.assiplay = 1;
    era_flag.prevcom = -1;
    era_flag.nextcom = -1;
    era_flag.selectcom = -1;

    // 暗室宽衣（收工时原样恢复着衣掩码，避免衣着阻挡部位开发）
    era.set(`cflag:${student_cid}:40`, 0);
    // 临时抑制用套交互确认，收工时原样恢复
    era.set(`cflag:${student_cid}:61`, 2);
    era.set('cflag:0:61', 2);
    set_headless_virgin_loss_allowed((opts & OPT_PROTECT_VIRGIN) === 0);
    // 开启独立无头调教会话
    era.beginTrain(0, mentor_cid, student_cid);
    try {
      // 对齐 run_train 的开场初始化（STAIN / 失神复位 / EX 清零）
      era.set('tflag:189', 0);
      for (const id of [0, mentor_cid, student_cid]) {
        era.set(`stain:${id}:2`, 2);
        era.set(`stain:${id}:3`, 1);
        era.set(`stain:${id}:4`, 8);
        passout_state.set(0, id);
        for (const k of [0, 1, 2, 3, 4, 5, 6, 7, 13, 17]) {
          era.set(`ex:${id}:${k}`, 0);
          era.set(`nowex:${id}:${k}`, 0);
        }
      }
      // 常时发情开场润滑/欲情
      if (era.get(`talent:${student_cid}:271`)) {
        era.set(`palam:${student_cid}:3`, Math.max(era.get(`palam:${student_cid}:3`) || 0, 3000));
        era.set(`palam:${student_cid}:5`, Math.max(era.get(`palam:${student_cid}:5`) || 0, 3000));
      }

      let used_lube = false;
      let used_aphro = false;
      let used_abn = false;
      let prev_com = -1;
      let prev2_com = -1;
      const session_blocked = new Set();

      for (let s = 0; s < max_steps; s += 1) {
        const cur_hp = era.get(`base:${student_cid}:0`) || 0;
        const cur_mp = era.get(`base:${student_cid}:1`) || 0;
        if (cur_hp <= hp_floor) break;
        if (cur_mp <= 80 && s >= 4) break;

        const usable = await scan_usable_commands();
        const pick = pick_next_command({
          usable,
          student_cid,
          mentor_cid,
          course,
          archetype,
          opts,
          step_idx: s,
          used_lube,
          used_aphro,
          used_abn_this_shift: used_abn,
          prev_com,
          prev2_com,
          blocked_coms: session_blocked,
        });
        if (!pick) {
          if (steps === 0) blocked = true;
          break;
        }

        // 若需实验室原价代垫消耗品，先补 1 份供原生 COM 扣除并记账
        const cons = CONSUMABLE_COMS[pick.com];
        if (cons && pick.need_credit) {
          era.add(`item:${cons.item_id}`, 1);
          supply_bill += cons.price;
        }

        era_flag.selectcom = pick.com;
        let res;
        try {
          res = await execute_command_round(pick.com);
        } catch (err) {
          if (err instanceof SilencedInputError) {
            log_caught_error(`system/mentor-patrol-sim:silenced_input:com${pick.com}`, err);
            session_blocked.add(pick.com);
            if (cons && pick.need_credit) {
              era.add(`item:${cons.item_id}`, -1);
              supply_bill -= cons.price;
            }
            continue;
          }
          throw err;
        }
        if (!res || res.missing || res.cancelled || res.pending !== undefined) {
          // 若是赊账补的消耗品但指令取消了，退回库存与账单
          if (cons && pick.need_credit) {
            era.add(`item:${cons.item_id}`, -1);
            supply_bill -= cons.price;
          }
          // 防止死循环：换下一步跳过当前指令
          prev2_com = prev_com;
          prev_com = pick.com;
          continue;
        }

        steps += 1;
        if (pick.com === 50) {
          used_lube = true;
          lube_used += 1;
        } else if (pick.com === 51) {
          used_aphro = true;
          aphro_used += 1;
        }
        if (CONTROLLED_ABN_COMS.has(pick.com)) {
          used_abn = true;
        }
        prev2_com = prev_com;
        prev_com = pick.com;
      }

      // 统计本场真实绝顶总次数
      for (const k of [0, 1, 2, 3]) {
        orgasms += era.get(`ex:${student_cid}:${k}`) || 0;
      }

      // 原生收尾协议：先 juel_check_main（宝珠入账并清 gotjuel），再 well_used_talents
      if (steps > 0) {
        call_handler('train:juel_check_main', student_cid);
        try {
          well_used_talents(student_cid);
        } catch (err) {
          log_caught_error('system/mentor-patrol-sim:well_used_talents', err);
        }
      }
    } finally {
      era.endTrain();
      era_flag.target = saved.target;
      era_flag.assi = saved.assi;
      era_flag.player = saved.player;
      era_flag.assiplay = saved.assiplay;
      era_flag.prevcom = saved.prevcom;
      era_flag.nextcom = saved.nextcom;
      era_flag.selectcom = saved.selectcom;
      // 恢复入室前着衣掩码与无头保护状态
      set_headless_virgin_loss_allowed(false);
      era.set(`cflag:${student_cid}:61`, saved.condom_pref_student);
      era.set('cflag:0:61', saved.condom_pref_master);
      era.set(`cflag:${student_cid}:40`, saved.cloth_mask);
      // 严守代入感铁律：代训绝不消去反抗刻印
      if ((era.get(`mark:${student_cid}:3`) || 0) < saved.rebel_mark) {
        era.set(`mark:${student_cid}:3`, saved.rebel_mark);
      }
    }
  });

  // ── 耳濡目染：倾心侍奉 / 堕落开发课的课后好感铺垫（软封顶 900，不越俎代庖） ──
  let affection_gain = 0;
  if (steps > 0 && (mode === 1 || mode === 2)) {
    const cur_aff = era.get(`cflag:${student_cid}:2`) || 0;
    if (cur_aff < AFFECTION_SOFT_CAP) {
      const base_gain = mode === 1 ? 55 : 35;
      const tech_bonus = mentor_tech * 6;
      const love_bonus = (era.get(`talent:${mentor_cid}:85`) || 0) !== 0 ? 15 : 0;
      const raw_gain = Math.round((base_gain + tech_bonus + love_bonus) * archetype.affection_mult);
      affection_gain = Math.min(raw_gain, AFFECTION_SOFT_CAP - cur_aff);
      if (affection_gain > 0) {
        era.add(`cflag:${student_cid}:2`, affection_gain);
      }
    }
  }

  // 累加战报持久化账本
  era.add(`portcflag:${student_cid}:${KEY_PATROL_STEPS}`, steps);
  era.add(`portcflag:${student_cid}:${KEY_PATROL_ORGASMS}`, orgasms);
  era.add(`portcflag:${student_cid}:${KEY_PATROL_BILL}`, supply_bill);
  era.add(`portcflag:${student_cid}:${KEY_PATROL_ITEMS}`, lube_used * 100 + aphro_used);
  era.add(`portcflag:${student_cid}:${KEY_PATROL_AFFECTION}`, affection_gain);

  // 导师自身获得少量调教实战经验
  if (steps > 0 && mentor_cid > 0) {
    era.add(`exp:${mentor_cid}:12`, Math.max(2, Math.floor(steps / 3)));
  }

  return {
    steps,
    orgasms,
    supply_bill,
    lube_used,
    aphro_used,
    affection_gain,
    blocked,
  };
}

/**
 * 清空角色身上的托教持久化字段（期满或提前召回时调用）。
 * @param {number} cid
 */
function clear_patrol_fields(cid) {
  if (cid <= 0) return;
  era.set(`portcflag:${cid}:${KEY_PATROL_MODE}`, 0);
  era.set(`portcflag:${cid}:${KEY_PATROL_OPTS}`, 0);
  era.set(`portcflag:${cid}:${KEY_PATROL_STEPS}`, 0);
  era.set(`portcflag:${cid}:${KEY_PATROL_ORGASMS}`, 0);
  era.set(`portcflag:${cid}:${KEY_PATROL_BILL}`, 0);
  era.set(`portcflag:${cid}:${KEY_PATROL_ITEMS}`, 0);
  era.set(`portcflag:${cid}:${KEY_PATROL_AFFECTION}`, 0);
  era.set(`portcflag:${cid}:${KEY_PATROL_INIT_JUEL}`, 0);
}

/**
 * 出关期满战报渲染 + 补给批量扣款 + 可选一键能力升级（强制跳过反抗刻印）。
 * @param {number} student_cid
 * @param {number} mentor_cid
 * @param {number} mode
 */
async function present_patrol_graduation_report(student_cid, mentor_cid, mode) {
  const course = get_patrol_course(mode) || PATROL_COURSES[0];
  const archetype = classify_mentor_archetype(mentor_cid);
  const s_name = chara_callname(student_cid);
  const m_name = mentor_cid > 0 ? chara_callname(mentor_cid) : '导师';

  const total_steps = era.get(`portcflag:${student_cid}:${KEY_PATROL_STEPS}`) || 0;
  const total_orgasms = era.get(`portcflag:${student_cid}:${KEY_PATROL_ORGASMS}`) || 0;
  const supply_bill = era.get(`portcflag:${student_cid}:${KEY_PATROL_BILL}`) || 0;
  const item_pack = era.get(`portcflag:${student_cid}:${KEY_PATROL_ITEMS}`) || 0;
  const lube_cnt = Math.floor(item_pack / 100);
  const aphro_cnt = item_pack % 100;
  const aff_gain = era.get(`portcflag:${student_cid}:${KEY_PATROL_AFFECTION}`) || 0;
  const init_juel = era.get(`portcflag:${student_cid}:${KEY_PATROL_INIT_JUEL}`) || 0;
  const juel_gain = Math.max(0, sum_core_juels(student_cid) - init_juel);

  // 批量结清实验室代垫补给账单
  let paid_bill = 0;
  if (supply_bill > 0) {
    paid_bill = Math.min(era_flag.money || 0, supply_bill);
    era_flag.money -= paid_bill;
  }

  // 清理托教持久化账本
  clear_patrol_fields(student_cid);
  if (mentor_cid > 0) clear_patrol_fields(mentor_cid);

  // 顺势复检特殊素质（若原本好感已达标且本次补齐其他前置，出关即觉醒）
  try {
    await require('#/event/get-specialtalent').check_specialskil(student_cid);
  } catch (err) {
    log_caught_error('system/mentor-patrol-sim:check_specialskil', err);
  }

  const cur_aff = era.get(`cflag:${student_cid}:2`) || 0;
  const cur_rebel = era.get(`mark:${student_cid}:3`) || 0;
  const cur_abn = era.get(`exp:${student_cid}:50`) || 0;

  era.drawLine({ isSolid: true });
  await with_style('narrative', async () => {
    era.print(` ★ 【暗室托教期满 / 战报呈献】 ${archetype.close_line(m_name, s_name, course)}`);
  });
  era.drawLine();
  era.print(
    ` ▌受训对象：${s_name}　|　执教导师：${m_name}（${archetype.label}）　|　课题：【${course.name}】`,
  );
  era.print(
    ` ▌实训统计：累计调教 ${total_steps} 步 / 触发绝顶 ${total_orgasms} 次 / 净获核心宝珠 +${juel_gain}`,
  );
  if (aff_gain > 0) {
    const cap_note =
      cur_aff >= AFFECTION_SOFT_CAP && cur_aff < 1000
        ? '（已达耳濡目染上限，由魔王大人亲自召见即可突破）'
        : '';
    era.print(` ▌敬慕铺垫：好感度 +${aff_gain}（当前 ${cur_aff}）${cap_note}`);
  }
  if (mode === 2) {
    era.print(` ▌堕落进度：当前异常经验 ${cur_abn}/3，四点感觉 LV.${era.get(`abl:${student_cid}:0`) || 0}/${era.get(`abl:${student_cid}:2`) || 0}/${era.get(`abl:${student_cid}:3`) || 0}/${era.get(`abl:${student_cid}:1`) || 0}`);
  }
  if (lube_cnt > 0 || aphro_cnt > 0 || supply_bill > 0) {
    const used_parts = [];
    if (lube_cnt > 0) used_parts.push(`润滑液×${lube_cnt}`);
    if (aphro_cnt > 0) used_parts.push(`媚药×${aphro_cnt}`);
    const bill_text =
      supply_bill > 0
        ? `实验室代垫补给已统一结清 -${paid_bill} G`
        : '全部取自现有库存，无额外补给费';
    era.print(` ▌耗材结算：${used_parts.join('、') || '无消耗'}（${bill_text}）`);
  } else {
    era.print(' ▌耗材结算：本次托教未消耗额外道具。');
  }
  if (cur_rebel > 0) {
    era.print(` ▌状态备注：${s_name}仍存有【反抗刻印 LV.${cur_rebel}】，反抗之心唯待魔王大人亲自折服。`);
  }
  era.drawLine();

  // 出关后保留「一键提升能力（不消反抗刻印）」与「仅收下战报」双选项
  // 在纯非交互自动化测试环境下若无输入则自动安全退出
  if (era.version && era.version.engine === undefined && !(era.print && era.print._s)) {
    return;
  }
  era.printButton(`一键提升 ${s_name} 的能力等级（消耗宝珠，保留反抗刻印）`, 1);
  era.printButton('仅收下战报，稍后自行分配宝珠', 0);
  const ans = await era.input();
  if (ans === 1) {
    try {
      const { one_click_ablup } = require('#/system/train/ablup');
      const up_cnt = await one_click_ablup(student_cid, { skip_rebel_mark: true });
      await era.printAndWait(
        up_cnt > 0
          ? ` ★ 已为 ${s_name} 一键完成 ${up_cnt} 次能力提升！（两人已回归城内待命队列）`
          : ` ${s_name} 当前宝珠尚未达到下一级能力门槛，宝珠已完整保留。（两人已回归城内待命队列）`,
      );
    } catch (err) {
      log_caught_error('system/mentor-patrol-sim:one_click_ablup', err);
    }
  } else {
    await era.printAndWait(` ★ 战报已归档，${m_name} 与 ${s_name} 已回归城内待命队列。`);
  }
}

module.exports = {
  KEY_PATROL_MODE,
  KEY_PATROL_OPTS,
  KEY_PATROL_STEPS,
  KEY_PATROL_ORGASMS,
  KEY_PATROL_BILL,
  KEY_PATROL_ITEMS,
  KEY_PATROL_AFFECTION,
  KEY_PATROL_INIT_JUEL,
  OPT_PROTECT_VIRGIN,
  OPT_ALLOW_CREDIT,
  AFFECTION_SOFT_CAP,
  PATROL_COURSES,
  ARCHETYPES,
  HARD_BLACKLIST,
  SilencedInputError,
  is_headless_virgin_loss_allowed,
  get_patrol_course,
  classify_mentor_archetype,
  calc_mentor_allowance,
  sum_core_juels,
  pick_next_command,
  run_silenced,
  run_patrol_halfday_shift,
  clear_patrol_fields,
  present_patrol_graduation_report,
};
