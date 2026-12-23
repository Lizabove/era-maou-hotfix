/**
 * @file 全局文本着色（#802）：把「地文 / 口上 / 系统回执 / 数值 / 提示」按类染色。
 *
 * == 为什么是「打印层拦截」而不是「改 5 万处调用点」 ==
 *
 * 全库 `era.print*` 约 5.8 万处，其中 5.1 万在 `kojo/*.js`（口上）。逐条加
 * `{ color }` 既不现实、也会把 diff 变成灾难。本模块在**打印这一层**统一
 * 兜底：`install()` 把 `era.print` / `era.printAndWait` 各包一层，**只在调用点
 * 没给 `config.color` 时**，按「当前上下文 + 内容形态」补一个颜色。
 *
 * 两条边界（重要）：
 *   1. **调用点显式给了 `color` 的一律不动** —— 各页面的参数条、过滤钮、
 *      置灰按钮都自己带色，不得被本模块覆盖。
 *   2. **不碰 `setColor`** —— 引擎的 `setColor` 是「默认值」状态，会泄漏到
 *      后续所有输出；本模块改用**逐行 `config.color`**，天然无泄漏。
 *      代价：原有的 `setColor('#ffccff')` 手工块（回忆/强调，128 处）会被
 *      逐行色覆盖 ⇒ 它们改为调用本模块的 `push_manual/pop_manual`（同一色，
 *      不再依赖引擎状态）。
 *
 * == 分类判据（与操作者 2026-10-21 拍板 ①A ②B ③A ④B 对齐） ==
 *
 *   | 类 | 判据 | 色 |
 *   |---|---|---|
 *   | 地文 | `with_style('narrative')` 上下文里**不以引号开头**的行 | `#A9D3FF` |
 *   | 口上 | 同一上下文里以 `「『（(“"《【` 开头的行 | `#FFB069` |
 *   | 判定行 | 文本含 `实行值`（`push_judge_tail` 的收尾段） | `#9A9A9A` |
 *   | 数值结算 | `xx经验+N` / `xx宝珠+N` 这种短行 | `#8CE3B8` |
 *   | 系统提示 | `with_style('warn')` 或调用点显式 `COLORS.warn` | `#FFD75E` |
 *   | 系统回执 | 其余（无上下文、无规则命中） | 引擎默认白 |
 *   | 指令名回显 | 调用点显式 `COLORS.command` | `#E8C97A` |
 *   | 内心/回忆 | `push_manual(COLORS.memory)` | `#FFB3E6` |
 *   | 结局 | `with_style('ending')`（本轮 ②B 先留常量，下一轮接线） | `#FFE9B0` |
 *
 * == 安装时机 ==
 *
 * SDK 的 API 是引擎**注入**的（`era.print._s` 才有真身）；注入前包一层会把
 * 「未注入」的壳当成真身、日后调用会自递归。故 `install()` 要求
 * `era.print._s` 存在，并在 `run_train` 首行调用一次（那时注入早已完成，
 * 本模块也幂等）。注入未完成时 `install()` 返回 false、不装，颜色退回全白
 * ——**失败是安全的**，不会报错、不会卡死。
 */

'use strict';

const era = require('#/era-electron');
const { decorate_content } = require('#/utils/hover-decorate');
const { log_caught_error } = require('#/utils/safe-catch');

/** 各类文本的颜色（**唯一真源**；页面里不要再写字面色值） */
const COLORS = Object.freeze({
  /** 地文/叙述（蓝） */
  narration: '#A9D3FF',
  /** 口上/角色台词（橙） */
  kojo: '#FFB069',
  /** 系统回执（白，引擎默认） */
  system: '#FFFFFF',
  /** 系统提示/警告（黄） */
  warn: '#FFD75E',
  /** 数值结算：经验/点数/参数变化（青绿） */
  number: '#8CE3B8',
  /** 指令名回显（浅金） */
  command: '#E8C97A',
  /** 判定行 `= A < 实行值 V`（灰） */
  judge: '#9A9A9A',
  /** 内心/回忆强调（粉紫，沿用原 #ffccff 语义） */
  memory: '#FFB3E6',
  /** 结局（金白；②B 本轮不接线） */
  ending: '#FFE9B0',
});

/** 台词/独白的开头（含中文引号、括号、书名号、英文引号） */
const QUOTE_OPEN = /^[「『（(“"《【]/;

/** `xx经验+5` / `xx宝珠+5` 这种结算短行（不含标点的整行） */
const NUMBER_LINE = /^[^，。！？…、；：]{0,18}(?:经验|宝珠|点数|金钱)\s*[+\-]\s*\d+[^\u4e00-\u9fa5]*$/;

/**
 * 系统提示的固定句式（能力提升页/取消提示。`ablup.js` 里 57 处 `printAndWait`
 * 就是这几句，逐条加色会改 57 个调用点，句式判定只认整行相等、误伤面为零）。
 */
const PROMPT_LINE =
  /^(?:需要特殊素质才能继续提升|已达最高级|已达上限[。]?|已达到MAX[。]?|.+感觉已经被封锁了|方可提升当前.+的等级|需要先满足其它条件|这条指令现在做不了)$/;

/** 指令名集合（惰性构建；只读 DECLARED_TRAIN_IDS，避免读未声明序号报错） */
let command_names = null;

/**
 * 「像系统回执」的行：极短行 / 纯数字符号 / `【标题】` / 以冒号收尾的菜单提示。
 *
 * 用在 `narrative` 上下文里 —— 事件/探索是**叙述与结算混排**的大块（战斗伤害、
 * 日期、金钱都在里面），整块染蓝会把它们一起吃掉。这几条判据都很窄：
 * 叙述句几乎不会 ≤4 字、也不会整行只有数字符号、更不会以冒号收尾。
 *
 * @param {string} text
 * @returns {boolean}
 */
function is_system_like(text) {
  const s = text.trim();
  if (s.length === 0) return true;
  if (s.length <= 4) return true;
  if (/^[0-9\s+\-*/=.:,%×（）()\[\]]+$/.test(s)) return true;
  if (/^[【\[]/.test(s)) return true;
  if (/[：:]$/.test(s)) return true;
  return false;
}

/**
 * 这一行是不是**指令名回显**（若干 `com*` 实现会在判定段前先打印指令名
 * 当标题，如 com-caress.js:368 的「爱抚」、`:810` 的「自慰」）。
 *
 * 判据是**全行精确等于**某条指令的静态名 —— 叙述句里不会整行只是一个指令名。
 *
 * @param {string} text
 * @returns {boolean}
 */
function is_command_echo(text) {
  if (command_names === null) {
    command_names = new Set();
    // 惰性 require：本模块在 utils，不想在加载期拉整个 train 域
    const { DECLARED_TRAIN_IDS } = require('#/system/train/com-family');
    for (const id of DECLARED_TRAIN_IDS) {
      const name = era.get(`traincommandname:${id}`);
      if (typeof name === 'string' && name.length > 0) command_names.add(name);
    }
  }
  return command_names.has(text);
}

/** 上下文栈（元素是 `{kind, token}`；**按自身条目出栈**，见 with_style） */
const styles = [];

/** 与 `styles` 平行的调用点记录（排查「谁没弹栈」用；不进逻辑） */
const traces = [];

/** 条目序号（with_style 的身份标记） */
let token_seq = 0;

/** 手工色栈（回忆/强调块；栈顶优先于上下文色） */
const manual = [];

/** 是否已成功包装（幂等） */
let installed = false;

/**
 * 【0.8.5 换日全链路 0.7s 自动轮播控制状态】
 *   - turnend_auto_pace_depth > 0 时处于 EVENTTURNEND 全链路自动播报态：
 *     1) `era.printAndWait` 自动转为 `era.print(..., { flush: true })` + `await era.delay(turnend_pace_ms)`；
 *     2) `era.waitAnyKey` 自动转为 `await era.delay(turnend_pace_ms)`（若自上次停顿以来有新增打印行）；
 *     3) 真正的选项交互 `era.input` 保持 100% 阻塞等待玩家选择，不吞任何分支选项；
 *     4) 换日最末尾（回 SHOP 主菜单前）由 `wait_turnend_final_click()` 留唯一一次按键确认，避免直接跳回主菜单清屏。
 */
let turnend_auto_pace_depth = 0;
let turnend_pace_ms = 800;
let turnend_unpaced_prints = 0;
let raw_engine_waitAnyKey = null;
let raw_engine_input = null;
let raw_engine_delay = null;
let turnend_fast_forward = false;
let turnend_paused = false;
const CAROUSEL_PAUSE_TOKEN = '__PAUSE_TOGGLE__';
const CAROUSEL_STEP_TOKEN = '__STEP_NEXT__';
const CAROUSEL_SKIP_TOKEN = '__FAST_FORWARD__';

/**
 * 读取全局播报滚动模式（global:13）：
 *   0 = 自动轮播·标准（800ms）
 *   1 = 自动轮播·慢速（1500ms）
 *   2 = 自动轮播·快速（350ms）
 *   3 = 手动逐行（侵略同款：点一下出一行，长按右键快进）
 * @returns {0|1|2|3}
 */
function get_carousel_pace_mode() {
  try {
    if (typeof era.get !== 'function') return 0;
    const v = Number(era.get('global:13') || 0);
    if (v === 1 || v === 2 || v === 3) return v;
  } catch (_) {
    // non-fatal fallback
  }
  return 0;
}

/**
 * 按当前全局滚动档位缩放自动轮播延时（毫秒）
 * @param {number} ms
 * @returns {number}
 */
function scale_carousel_ms(ms) {
  const base = Number(ms) || 0;
  if (base <= 0) return 0;
  const mode = get_carousel_pace_mode();
  if (mode === 1) return Math.round(base * 1.875);
  if (mode === 2) return Math.max(120, Math.round(base * 0.4375));
  return base;
}

// 左栏（侧栏）实时同步：这里只留一个刷新钩子，实现体在 utils/hub-ui-payload.js，
// 由它在模块加载时反向注册进来。若在本文件直接依赖 hub-ui-payload 的 payload 构建器，
// 会形成 text-style -> hub-ui-payload -> atelier-homestead -> text-style 的环，
// 触发 V28-B3（Top-SCC / Lazy-SCC 必须为 0）闸门。
let sidebar_refresh_hook = null;

function set_sidebar_refresh_hook(fn) {
  sidebar_refresh_hook = typeof fn === 'function' ? fn : null;
}

function sync_sidebar_if_dirty() {
  if (!sidebar_refresh_hook) return;
  try {
    sidebar_refresh_hook();
  } catch (_) {
    // non-fatal UI sync
  }
}
let active_skip_listener = null;
let wake_active_delay = null;
let pause_active_delay = null;
let force_skip_listener_for_test = false;
let battle_hud_scope_depth = 0;
let deferred_flush_depth = 0;
/**
 * 「当前有几条真正的 `era.input` 正挂在引擎里等玩家」。
 *
 * 引擎 `input()` 只维护**一个** `inputKey` 槽（`resources/app.asar` 里
 * `input(e){ this.inputKey = Date.now().toString(); ... listen(key, ...) }`），
 * 后一次调用会把渲染层的输入框换成新的那个；先挂起的那条的 resolver 再也不会被调用。
 * 所以「快进监听」（`input({any:true,hideInput:true})`）绝不能与真交互输入并发：
 * 一旦并发，渲染层被换成隐藏输入框（鼠标显示 🚫），玩家点击只喂给快进监听，
 * 真正等着的 `era.input` 永远拿不到按键 ⇒ 卡死，只能回标题或重启。
 * 这里用计数器挡住这个方向：有真输入挂着时 `ensure_turnend_skip_listener()` 一律不建监听。
 */
let real_input_depth = 0;
let current_batch_button_ops = [];
let last_completed_button_ops = [];
let force_reprint_buttons_for_test = false;
let clear_in_flight = null;

function is_electron_gui() {
  return Boolean(
    typeof process !== 'undefined' &&
      process &&
      process.versions &&
      process.versions.electron,
  );
}

function consume_current_buttons() {
  if (current_batch_button_ops.length > 0) {
    last_completed_button_ops = current_batch_button_ops.slice();
    current_batch_button_ops = [];
  }
}

/**
 * 按「手工色 → 上下文 → 内容规则」决定这一行该用什么色。
 * @param {unknown} content `era.print` 的第一个参数
 * @param {object|undefined} config 调用点给的配置
 * @returns {string|undefined} undefined = 不改（保持调用点/引擎默认）
 */
/** 混合行内台词切分正则（匹配「...」与『...』） */
const DIALOGUE_SEG_RE = /([「『][^」』]*[」』])/g;

/**
 * 当一行同时包含「地文旁白」与「引号台词（『…』/「…」）」时，将其切分为
 * 地文（COLORS.narration #A9D3FF）与口上（COLORS.kojo #FFB069）的分段 span 数组，
 * 实现单次点击（1 次 printAndWait）同时呈现地文与口上的双色渲染。
 *
 * @param {unknown} content
 * @param {object|undefined} config
 * @returns {Array<{content: string, color: string}>|null}
 */
function split_mixed_narrative_kojo(content, config) {
  if (config && config.color) return null;
  if (manual.length > 0) return null;
  if (typeof content !== 'string' || content.length === 0) return null;
  if (PROMPT_LINE.test(content)) return null;
  if (content.includes('实行值')) return null;
  if (NUMBER_LINE.test(content)) return null;
  if (is_command_echo(content)) return null;
  const kind = styles.length > 0 ? styles[styles.length - 1].kind : undefined;
  if (kind !== 'narrative' && kind !== 'kojo') return null;
  if (is_system_like(content)) return null;
  if (!content.includes('「') && !content.includes('『')) return null;
  const parts = content.split(DIALOGUE_SEG_RE).filter((p) => p.length > 0);
  if (parts.length <= 1) return null;
  let has_quote = false;
  let has_narr = false;
  for (const p of parts) {
    if (/^[「『]/.test(p) && /[」』]$/.test(p)) {
      has_quote = true;
    } else if (p.trim().length > 0) {
      has_narr = true;
    }
  }
  if (!has_quote || !has_narr) return null;
  return parts.map((p) => ({
    content: p,
    color: /^[「『]/.test(p) && /[」』]$/.test(p) ? COLORS.kojo : COLORS.narration,
  }));
}

function pick_color(content, config) {
  if (config && config.color) return undefined; // 调用点显式给色 → 不动
  if (manual.length > 0) return manual[manual.length - 1];
  if (typeof content !== 'string' || content.length === 0) return undefined;
  // 内容规则（与上下文无关，判据窄、误伤低）
  if (PROMPT_LINE.test(content)) return COLORS.warn;
  if (content.includes('实行值')) return COLORS.judge;
  if (NUMBER_LINE.test(content)) return COLORS.number;
  if (is_command_echo(content)) return COLORS.command;
  const kind = styles.length > 0 ? styles[styles.length - 1].kind : undefined;
  if (kind === 'narrative') {
    if (QUOTE_OPEN.test(content)) return COLORS.kojo;
    if (is_system_like(content)) return undefined; // 结算/日期/菜单提示 → 白
    return COLORS.narration;
  }
  if (kind === 'number') return COLORS.number;
  if (kind === 'warn') return COLORS.warn;
  if (kind === 'ending') return COLORS.ending;
  if (kind === 'kojo') return COLORS.kojo;
  return undefined; // 无上下文 → 系统回执，白
}

/**
 * 安装打印层拦截（幂等）。注入未完成时返回 false、不做任何事。
 * @returns {boolean} 是否已装好
 */
const COMPOUND_TA_RE =
  /(其他|他人|他日|他乡|他处|他国|他界|无他|排他|利他|吉他|维他|他法|他用|他途|他物|他事|他山|他意|他心|扶他|その他|他们|他妈)/g;

const NON_MAOU_MALE_CONTEXT_RE =
  /(?:狂王|旧主|兽人|巨人|食脑魔|领主|将军|神官|评议员|财主|少年|同学|昔日的恋人|没办法生他的孩子|叔父|画师|野狗|公狗|小狗狗|魔犬|妖犬|种猪|山羊|野兽|触手|哥布林|史莱姆|怪人|盗贼|山贼|看守|士兵|卫兵|男客|嫖客|恩客|扶她|他（它）|踢了我|生下他|把他护好|下仆的孩子|他的第五个妻子|出卖灵魂投靠了|完美的幼体对他来说|想起了某个重要的人|还在那座城里|留下的这个壳|他的影子|替他挡剑|第一滴是给他的|他那边我照应着|把行李往肩上一甩|跟父王|父王大概|父王，母后|父王、母后|父王和母后|不知道是谁的孩子|干净地回去见他|方才那不是他|他若来要|眼睛是金色的|会去送他的|要走的　就让他走|他哭的节拍|爱情的结晶|这孩子|抱起了孩子|谁来抢|往我身上堆东西|往我身上放东西|谁坐上来|谁敢乱挤|被他抓回去的时候|他的巨根|走穿第九层|打穿第九层|作为冒险者而非勇者的他|教给了他性交|帮他破处|精力增强的魔法让他|触手正在玩弄他的|螺旋状的阴茎|带着肉瘤的触手|飞机杯|阴茎环|我那下流的肉棒|我的肉棒|我的阴茎|人家的肉棒|人家的阴茎|自己的肉棒|自己的阴茎|我这里的肉棒)/;

/** 系统能力/经验/素质/道具专名保护正则（防止把「精液经验」「喜欢精液」「阴茎环」等系统专名误替换） */
const SYSTEM_MALE_TERM_RE =
  /(精液经验|射精经验|精饮绝顶经验|精液中毒|喜欢精液|精爱味觉|吸精体质|射精量强化|射精槽|最大射精量|尿道内射精|阴茎的状态|普通阴茎|短小阴茎|包茎阴茎|马阴茎|阴茎环|阴茎图画|玩弄阴茎|正太的阴茎)/g;

function adapt_female_maou_string(str) {
  if (typeof str !== 'string' || str.length === 0) return str;
  if (str.includes('{OPENER:')) {
    const { maybe_opener } = require('#/kojo/openers');
    const cur_target = Number(era.get('flag:10005') || 0);
    str = str.replace(/\{OPENER:(breath|lashes|cheek|shoulder|profile|gaze):([0-9.]+)\}/g, (_, k, p) =>
      maybe_opener(k, cur_target, Number(p)),
    );
  }
  try {
    if ((era.get('talent:0:122') ?? 1) !== 0) return str;
  } catch (_) {
    return str;
  }
  let out = str;
  if (out.includes('老公大人')) out = out.replaceAll('老公大人', '老婆大人');
  if (out.includes('夫君大人')) out = out.replaceAll('夫君大人', '陛下');
  if (out.includes('我的新夫君')) out = out.replaceAll('我的新夫君', '我的心上人');
  if (out.includes('笨蛋夫君')) out = out.replaceAll('笨蛋夫君', '笨蛋姐姐');
  if (out.includes('是我的夫君')) out = out.replaceAll('我的夫君', '我的心上人');
  if (out.includes('丈夫大人')) out = out.replaceAll('丈夫大人', '老婆大人');
  if (out.includes('父王大人')) out = out.replaceAll('父王大人', '母后大人');
  if (out.includes('父王（魔王）')) out = out.replaceAll('父王（魔王）', '母后（魔王）');
  if (out.includes('不负父王与')) out = out.replaceAll('不负父王与', '不负母后与');
  if (out.includes('父王，请尽情')) out = out.replaceAll('父王，请尽情', '母后，请尽情');
  if (out.includes('父、父王……为什么')) out = out.replaceAll('父、父王……为什么', '母、母后……为什么');
  if (out.includes('父亲大人')) out = out.replaceAll('父亲大人', '母亲大人');
  if (out.includes('他可是个很棒的男人')) out = out.replaceAll('他可是个很棒的男人', '她可是最棒的主人');
  try {
    if ((era.get('talent:0:121') || 0) === 0) {
      const has_pband = (era.get('item:4') || 0) !== 0;
      const rod_word = has_pband ? '假阳具' : '手指';
      if (out.includes('老婆大人的大肉棒')) out = out.replaceAll('老婆大人的大肉棒', `老婆大人的${rod_word}`);
      if (out.includes('魔王大人的大肉棒')) out = out.replaceAll('魔王大人的大肉棒', `魔王大人的${rod_word}`);
      if (out.includes('魔王大人的肉棒')) out = out.replaceAll('魔王大人的肉棒', `魔王大人的${rod_word}`);
      if (out.includes('魔王大人的大鸡巴')) out = out.replaceAll('魔王大人的大鸡巴', `魔王大人的${rod_word}`);
      if (out.includes('魔王大人的阴茎')) out = out.replaceAll('魔王大人的阴茎', `魔王大人的${rod_word}`);
      if (out.includes('主人的大肉棒和精液')) out = out.replaceAll('主人的大肉棒和精液', `主人的${rod_word}和爱液`);
      if (out.includes('主人的大肉棒')) out = out.replaceAll('主人的大肉棒', `主人的${rod_word}`);
      if (out.includes('主人的肉棒')) out = out.replaceAll('主人的肉棒', `主人的${rod_word}`);
      if (out.includes('主人的大鸡巴')) out = out.replaceAll('主人的大鸡巴', `主人的${rod_word}`);
      if (out.includes('主人的阴茎')) out = out.replaceAll('主人的阴茎', `主人的${rod_word}`);
      if (out.includes('您的肉棒')) out = out.replaceAll('您的肉棒', `您的${rod_word}`);
      if (out.includes('你的肉棒') && !out.includes('差劲肉棒')) out = out.replaceAll('你的肉棒', `你的${rod_word}`);
      if (out.includes('您的阳具')) out = out.replaceAll('您的阳具', `您的${rod_word}`);
      if (out.includes('你的阳具')) out = out.replaceAll('你的阳具', `你的${rod_word}`);
      if (out.includes('手指与肉棒')) out = out.replaceAll('手指与肉棒', '手指与舌尖');
      if (out.includes('魔王大人浓稠又滚烫的精液')) out = out.replaceAll('魔王大人浓稠又滚烫的精液', '魔王大人甘甜又滚烫的爱液');
      if (out.includes('榨取魔王大人精液')) out = out.replaceAll('榨取魔王大人精液', '品尝魔王大人爱液');
      if (out.includes('靠魔王精液浇灌')) out = out.replaceAll('靠魔王精液浇灌', '靠魔王爱液浇灌');
      if (out.includes('您浓稠的精液')) out = out.replaceAll('您浓稠的精液', '您甘甜的爱液');
    }
  } catch (_) {
    log_caught_error('utils/text-style:adapt_female_maou_string', _);
  }
  try {
    if ((era.get('talent:0:122') ?? 1) === 0 && (era.get('talent:0:121') || 0) === 0) {
      let target_or_assi_has_penis = false;
      try {
        const tgt = era.get('flag:10005') || 0;
        const assi = era.get('flag:10006') || 0;
        target_or_assi_has_penis =
          (tgt > 0 &&
            ((era.get(`talent:${tgt}:122`) || 0) !== 0 ||
              (era.get(`talent:${tgt}:121`) || 0) !== 0)) ||
          (assi > 0 &&
            ((era.get(`talent:${assi}:122`) || 0) !== 0 ||
              (era.get(`talent:${assi}:121`) || 0) !== 0));
      } catch (_) {
        log_caught_error('utils/text-style:adapt_female_maou_string', _);
      }
      const MALE =
        '男人|男性|少年|勇者|狂王|兽人|巨人|神官|将军|领主|仆从|下仆|野兽|魔犬|妖犬|公狗|狗狗|种猪|山羊|触手|哥布林|史莱姆|盗贼|山贼|士兵|卫兵|男客|嫖客|客人|恩客|扶她|动物';
      const BODY =
        '精液|白浊|肉棒|阴茎|射精|阳具|龟头|鸡巴|鸡鸡|肉柱|巨根|精子|睾丸';
      const male_subject = new RegExp(
        `(?:${MALE})[^。！？\\n]{0,12}(?:${BODY})|(?:${BODY})[^。！？\\n]{0,12}(?:${MALE})`,
      ).test(out);
      if (!target_or_assi_has_penis && !NON_MAOU_MALE_CONTEXT_RE.test(out) && !male_subject) {
        const has_pband = (era.get('item:4') || 0) !== 0;
        const rod_word = has_pband ? '假阳具' : '手指';
        const tip_word = has_pband ? '假阳具顶端' : '敏感的指尖';

        const sys_saved = [];
        out = out.replace(SYSTEM_MALE_TERM_RE, (m) => {
          sys_saved.push(m);
          return `\x00SYS${sys_saved.length - 1}\x00`;
        });

        out = out
          .replaceAll('前端龟头部分', `${tip_word}部分`)
          .replaceAll('前端的龟头', tip_word)
          .replaceAll('前端龟头', tip_word)
          .replaceAll('龟头前端', tip_word)
          .replaceAll('龟头的顶端', tip_word)
          .replaceAll('龟头顶端', tip_word)
          .replaceAll('充血的龟头', has_pband ? '挺立的假阳具顶端' : '温热的指尖与敏感秘处')
          .replaceAll('膨胀的龟头', has_pband ? '硕大的假阳具顶端' : '温热的指尖')
          .replaceAll('滚烫的龟头', has_pband ? '滚烫的假阳具顶端' : '滚烫的指尖')
          .replaceAll('硕大的龟头', has_pband ? '硕大的假阳具顶端' : '弯曲的指节')
          .replaceAll('龟头硬成这样', '那里湿得一塌糊涂')
          .replaceAll('好多精子在等着喷射出来', '好多蜜汁在等着喷涌而出')
          .replaceAll('装满浓稠白浊的避孕套', '沾满温热爱液的指尖')
          .replaceAll('装满白浊的避孕套', '沾满温热爱液的指尖')
          .replaceAll('避孕套里的精液', '指尖的爱液')
          .replaceAll('避孕套里的白浊', '指尖的蜜液')
          .replaceAll('就这样射精……让本宫怀孕吧', '就这样高潮……把您的热流全都灌给本宫吧')
          .replaceAll('射精让', '高潮让')
          .replaceAll('请早点射精吧', '请早点舒服地去吧')
          .replaceAll('很快就要射精了吧', '很快就要高潮了吧')
          .replaceAll('让你射到腿软', '让你舒服到腿软')
          .replaceAll('射出好多精液', '涌出好多爱液')
          .replaceAll('射出精液', '涌出爱液')
          .replaceAll('直接射到我的脸上', '直接浇在我的脸上')
          .replaceAll('射在我们姐妹两人的脸上', '洒在我们姐妹两人的脸上')
          .replaceAll('射在姐姐的嘴里', '流进姐姐的嘴里')
          .replaceAll('射在我的嘴里', '流进我的嘴里')
          .replaceAll('射在嘴里', '流进嘴里')
          .replaceAll('完全勃起的肉棒', has_pband ? '高高挺立的假阳具' : '沾满晶莹爱液的手指')
          .replaceAll('完全勃起了的肉棒', has_pband ? '高高挺立的假阳具' : '沾满晶莹爱液的手指')
          .replaceAll('完全勃起的阴茎', has_pband ? '高高挺立的假阳具' : '沾满晶莹爱液的手指')
          .replaceAll('完全勃起了的阴茎', has_pband ? '高高挺立的假阳具' : '沾满晶莹爱液的手指')
          .replaceAll('勃起的肉棒', has_pband ? '挺立的假阳具' : '修长的手指')
          .replaceAll('勃起的阴茎', has_pband ? '挺立的假阳具' : '修长的手指')
          .replaceAll('勃起的阳具', has_pband ? '挺立的假阳具' : '修长的手指')
          .replaceAll('在嘴巴里勃起了', has_pband ? '在嘴巴里深深顶入了' : '在嘴巴里搅动着')
          .replaceAll('居然那么硬', has_pband ? '居然那么硬' : '居然这么有力')
          .replaceAll('柱身和敏感冠部', has_pband ? '假阳具柱身和顶端' : '修长手指与敏感秘处')
          .replaceAll('滚烫柱身', rod_word)
          .replaceAll('粗大柱身', rod_word)
          .replaceAll('充血柱身', rod_word);

        out = out
          .replaceAll('大肉棒', rod_word)
          .replaceAll('大鸡巴', rod_word)
          .replaceAll('大鸡鸡', rod_word)
          .replace(/(?<!假)阳具/g, rod_word)
          .replaceAll('肉棒', rod_word)
          .replaceAll('阴茎', rod_word)
          .replaceAll('鸡巴', rod_word)
          .replaceAll('小鸡鸡', rod_word)
          .replaceAll('肉柱', rod_word)
          .replaceAll('巨根', rod_word)
          .replaceAll('魔根', rod_word)
          .replaceAll('龟头', `${rod_word}的顶端`)
          .replaceAll('冠状沟', `${rod_word}的边缘`)
          .replaceAll('马眼', '敏感尖端')
          .replaceAll('铃口', '敏感尖端')
          .replaceAll('睾丸', '腿根')
          .replaceAll('玉袋', '腿根')
          .replaceAll('阴囊', '腿根')
          .replaceAll('白浊液', '蜜液')
          .replaceAll('白浊', '蜜液')
          .replaceAll('白灼', '蜜液')
          .replaceAll('精液', '爱液')
          .replaceAll('精子', '爱液')
          .replaceAll('精臭', '甜腻气息')
          .replaceAll('射精', '潮吹');

        if (sys_saved.length > 0) {
          out = out.replace(/\x00SYS(\d+)\x00/g, (_, idx) => sys_saved[Number(idx)]);
        }
      }
    }
  } catch (_) {
    log_caught_error('utils/text-style:adapt_female_maou_string', _);
  }
  if (!out.includes('他')) return out;
  try {
    const tgt = era.get('flag:10005') || 0;
    if (tgt > 0 && (era.get(`talent:${tgt}:122`) || 0) !== 0 && !out.includes('魔王')) {
      return out;
    }
  } catch (_) {
    log_caught_error('utils/text-style:adapt_female_maou_string', _);
  }
  if (NON_MAOU_MALE_CONTEXT_RE.test(out)) return out;
  const saved = [];
  const masked = out.replace(COMPOUND_TA_RE, (m) => {
    saved.push(m);
    return `\x00TA${saved.length - 1}\x00`;
  });
  if (!masked.includes('他')) return out;
  const replaced = masked.replaceAll('他', '她');
  return replaced.replace(/\x00TA(\d+)\x00/g, (_, idx) => saved[Number(idx)]);
}

function adapt_female_maou_content(content) {
  if (typeof content === 'string') return adapt_female_maou_string(content);
  if (Array.isArray(content)) {
    return content.map((item) => {
      if (typeof item === 'string') return adapt_female_maou_string(item);
      if (item && typeof item === 'object' && typeof item.content === 'string') {
        return { ...item, content: adapt_female_maou_string(item.content) };
      }
      return item;
    });
  }
  return content;
}

function install() {
  if (installed) return true;
  if (!era.version || typeof era.version.engine === 'undefined') return false;
  const origin_print = era.print;
  const origin_paw = era.printAndWait;
  const origin_replace = era.replaceText;
  const origin_drawLine = era.drawLine;
  const origin_waitAnyKey = era.waitAnyKey;
  const origin_input = era.input;
  const origin_clear = era.clear;
  const origin_printButton = era.printButton;
  const origin_printMultiColumns = era.printMultiColumns;
  const origin_printInColRows = era.printInColRows;
  // 注入后的真身带 _s；没有就是「未注入的壳」，包了会自递归
  if (typeof origin_print !== 'function' || !origin_print._s) return false;
  if (typeof origin_paw !== 'function' || !origin_paw._s) return false;

  raw_engine_waitAnyKey = origin_waitAnyKey;
  raw_engine_input = origin_input;
  raw_engine_delay = typeof era.delay === "function" ? era.delay : null;

  // 【0.8.5 实时重绘修正】EraElectron 渲染层（app.2b04e26e.js）默认在 config.flush 未传时
  // 只把 print 塞进未提交数组 V，不触发 we() 重绘 DOM，导致紧跟 era.delay(700) 的换日与地城探索
  // 播报在睡眠期间不显示、等回合末才一口气全崩出来。这里对 era.print / era.drawLine 默认
  // 补齐 flush: true（调用方显式传 flush: false 时尊重调用方，供 battle-hud 整帧原子重绘使用）。
  const wrap = (origin, default_flush = false) =>
    function styled_print(raw_content, config) {
      if (turnend_auto_pace_depth > 0) {
        turnend_unpaced_prints += 1;
      }
      const content = adapt_female_maou_content(raw_content);
      const base_cfg =
        default_flush && (!config || config.flush === undefined)
          ? { ...(config || {}), flush: deferred_flush_depth === 0 }
          : config;
      // 若同一行内含「地文 + 「口上」」混合内容，优先按分段切成蓝/橙双色 span，单次点击同屏显示
      const mixed = split_mixed_narrative_kojo(content, config);
      if (mixed !== null) {
        return origin(decorate_content(mixed), base_cfg);
      }
      // 先按原内容判色（判据都是整行字符串，拆成 span 以后判不出来），
      // 再给方括号文本挂悬停说明。
      const color = pick_color(content, config);
      const decorated = decorate_content(content);
      if (color === undefined) {
        return decorated === content
          ? origin(content, base_cfg)
          : origin(decorated, base_cfg);
      }
      return origin(decorated, { ...(base_cfg || {}), color });
    };
  const wrapped_print = wrap(origin_print, true);
  wrapped_print._s = origin_print._s;
  era.print = wrapped_print;

  if (typeof origin_printButton === 'function' && origin_printButton._s) {
    const wrapped_printButton = function styled_printButton(
      content,
      accelerator,
      config,
    ) {
      current_batch_button_ops.push({
        fn: origin_printButton,
        args: [content, accelerator, config],
      });
      return origin_printButton.call(era, content, accelerator, config);
    };
    wrapped_printButton._s = origin_printButton._s;
    era.printButton = wrapped_printButton;
  }

  if (
    typeof origin_printMultiColumns === 'function' &&
    origin_printMultiColumns._s
  ) {
    const wrapped_printMultiColumns = function styled_printMultiColumns(
      columnObjects,
      config,
    ) {
      if (
        Array.isArray(columnObjects) &&
        columnObjects.some((col) => col && col.type === 'button')
      ) {
        current_batch_button_ops.push({
          fn: origin_printMultiColumns,
          args: [columnObjects, config],
        });
      }
      return origin_printMultiColumns.call(era, columnObjects, config);
    };
    wrapped_printMultiColumns._s = origin_printMultiColumns._s;
    era.printMultiColumns = wrapped_printMultiColumns;
  }

  if (typeof origin_printInColRows === 'function' && origin_printInColRows._s) {
    const wrapped_printInColRows = function styled_printInColRows(
      ...columnObjects
    ) {
      const has_btn = columnObjects.some((item) => {
        const cols = Array.isArray(item)
          ? item
          : item && Array.isArray(item.columns)
            ? item.columns
            : [];
        return cols.some((col) => col && col.type === 'button');
      });
      if (has_btn) {
        current_batch_button_ops.push({
          fn: origin_printInColRows,
          args: columnObjects,
        });
      }
      return origin_printInColRows.apply(era, columnObjects);
    };
    wrapped_printInColRows._s = origin_printInColRows._s;
    era.printInColRows = wrapped_printInColRows;
  }

  if (typeof origin_clear === 'function' && origin_clear._s) {
    const wrapped_clear = function styled_clear(lineCount) {
      if (lineCount === undefined) {
        current_batch_button_ops = [];
        last_completed_button_ops = [];
      } else if (Number(lineCount) <= 0) {
        return Promise.resolve(
          typeof era.getLineCount === 'function' ? era.getLineCount() : 0,
        );
      }
      // 局部擦屏（如魔塔战斗 HUD 每帧 era.clear(status_bar_lines)）同样会打断渲染层
      // 挂着的隐藏快进监听；必须同步清掉 active_skip_listener，确保下一帧延时能重挂监听。
      active_skip_listener = null;
      const run_one_clear = () => {
        real_input_depth += 1;
        let p;
        try {
          p = Promise.resolve(origin_clear.call(era, lineCount));
        } catch (err) {
          real_input_depth -= 1;
          return Promise.reject(err);
        }
        const guarded = is_electron_gui()
          ? Promise.race([
              p,
              new Promise((resolve) =>
                setTimeout(
                  () =>
                    resolve(
                      typeof era.getLineCount === 'function'
                        ? era.getLineCount()
                        : 0,
                    ),
                  1500,
                ),
              ),
            ])
          : p;
        return guarded.finally(() => {
          real_input_depth = Math.max(0, real_input_depth - 1);
        });
      };
      if (clear_in_flight === null) {
        const p = run_one_clear();
        const tracked = p.finally(() => {
          if (clear_in_flight === tracked) {
            clear_in_flight = null;
          }
        });
        clear_in_flight = tracked;
        return p;
      }
      const next = clear_in_flight
        .catch(() => {})
        .then(() => run_one_clear());
      const tracked = next.finally(() => {
        if (clear_in_flight === tracked) {
          clear_in_flight = null;
        }
      });
      clear_in_flight = tracked;
      return next;
    };
    wrapped_clear._s = origin_clear._s;
    era.clear = wrapped_clear;
  }

  const base_paw = wrap(origin_paw, false);
  const wrapped_paw = async function styled_printAndWait(raw_content, config) {
    if (
      turnend_auto_pace_depth > 0 &&
      get_carousel_pace_mode() !== 3 &&
      era.version &&
      era.version.engine !== undefined &&
      typeof era.delay === 'function'
    ) {
      const line_no = wrapped_print(raw_content, {
        ...(config || {}),
        flush: true,
      });
      turnend_unpaced_prints = 0;
      await era.delay(turnend_pace_ms);
      return line_no;
    }
    turnend_unpaced_prints = 0;
    active_skip_listener = null;
    consume_current_buttons();
    sync_sidebar_if_dirty();
    real_input_depth += 1;
    try {
      if (is_electron_gui() && typeof origin_waitAnyKey === 'function') {
        const line_no = wrapped_print(raw_content, {
          ...(config || {}),
          flush: true,
        });
        await origin_waitAnyKey.call(era, true);
        return line_no;
      }
      return await base_paw(raw_content, config);
    } finally {
      real_input_depth -= 1;
    }
  };
  wrapped_paw._s = origin_paw._s;
  era.printAndWait = wrapped_paw;

  if (typeof origin_waitAnyKey === 'function' && origin_waitAnyKey._s) {
    const wrapped_wait = async function styled_waitAnyKey(force) {
      if (
        turnend_auto_pace_depth > 0 &&
        get_carousel_pace_mode() !== 3 &&
        era.version &&
        era.version.engine !== undefined &&
        typeof era.delay === 'function'
      ) {
        if (turnend_unpaced_prints > 0) {
          turnend_unpaced_prints = 0;
          await era.delay(turnend_pace_ms);
        }
        return undefined;
      }
      turnend_unpaced_prints = 0;
      active_skip_listener = null;
      consume_current_buttons();
      sync_sidebar_if_dirty();
      real_input_depth += 1;
      try {
        return await origin_waitAnyKey.call(
          era,
          is_electron_gui() ? true : force,
        );
      } finally {
        real_input_depth -= 1;
      }
    };
    wrapped_wait._s = origin_waitAnyKey._s;
    era.waitAnyKey = wrapped_wait;
  }

  if (typeof origin_input === 'function' && origin_input._s) {
    const wrapped_input = async function styled_input(config) {
      turnend_unpaced_prints = 0;
      // 真交互输入开始：把可能还挂着的快进监听摘掉（引擎侧那条会成孤儿，但它已不是
      // 渲染层当前的 inputKey，玩家点击不会喂给它），并计入 real_input_depth，
      // 让整条等待期间不再新加快进监听（否则渲染层被换成隐藏输入框 ⇒ 卡死）。
      active_skip_listener = null;
      let effective_config = config;
      const needs_rule_buttons =
        !config?.any && config?.useRule !== false && !config?.rule;
      if (needs_rule_buttons && current_batch_button_ops.length === 0) {
        if (
          (is_electron_gui() || force_reprint_buttons_for_test) &&
          last_completed_button_ops.length > 0
        ) {
          const ops_to_reprint = last_completed_button_ops.slice();
          for (const op of ops_to_reprint) {
            op.fn.apply(era, op.args);
          }
        } else if (
          (is_electron_gui() || force_reprint_buttons_for_test) &&
          last_completed_button_ops.length === 0
        ) {
          effective_config = { ...(config || {}), useRule: false };
        }
      }
      consume_current_buttons();
      sync_sidebar_if_dirty();
      real_input_depth += 1;
      try {
        turnend_paused = false;
        pause_active_delay = null;
        const res = await origin_input.call(era, effective_config);
        turnend_unpaced_prints = 0;
        turnend_fast_forward = false;
        return res;
      } finally {
        real_input_depth -= 1;
      }
    };
    wrapped_input._s = origin_input._s;
    era.input = wrapped_input;
  }

  if (typeof raw_engine_delay === 'function') {
    const wrapped_delay = async function styled_delay(ms) {
      if (turnend_fast_forward && (turnend_auto_pace_depth > 0 || battle_hud_scope_depth > 0)) {
        return undefined;
      }
      if (
        (turnend_auto_pace_depth > 0 || battle_hud_scope_depth > 0) &&
        (typeof era.raw === 'function' || force_skip_listener_for_test)
      ) {
        // 手动逐行模式（global:13 === 3）：把自动延时转为原生按键推进（左键/回车单步，长按右键快进）
        if (get_carousel_pace_mode() === 3) {
          if (
            typeof raw_engine_waitAnyKey === 'function' &&
            (is_electron_gui() || force_skip_listener_for_test)
          ) {
            turnend_unpaced_prints = 0;
            active_skip_listener = null;
            consume_current_buttons();
            sync_sidebar_if_dirty();
            real_input_depth += 1;
            try {
              await raw_engine_waitAnyKey.call(era, true);
            } finally {
              real_input_depth -= 1;
            }
          }
          return undefined;
        }
        const effective_ms = scale_carousel_ms(ms);
        ensure_turnend_skip_listener();
        if (turnend_fast_forward) return undefined;
        return new Promise((resolve) => {
          let settled = false;
          let timer = null;
          const finish = () => {
            if (settled) return;
            settled = true;
            if (timer !== null) clearTimeout(timer);
            if (wake_active_delay === finish) wake_active_delay = null;
            if (pause_active_delay === pause_timer) pause_active_delay = null;
            resolve();
          };
          const pause_timer = () => {
            if (settled) return;
            if (timer !== null) {
              clearTimeout(timer);
              timer = null;
            }
          };
          wake_active_delay = finish;
          pause_active_delay = pause_timer;
          if (!turnend_paused) {
            timer = setTimeout(finish, effective_ms);
          }
        });
      }
      return raw_engine_delay.call(era, ms);
    };
    wrapped_delay._s = true;
    era.delay = wrapped_delay;
  }

  // 就地改写的那几行同样要能悬停（口上/状态重绘会走 replaceText）
  if (typeof origin_replace === 'function' && origin_replace._s) {
    era.replaceText = function decorated_replace(content, config) {
      return origin_replace(decorate_content(adapt_female_maou_content(content)), config);
    };
  }
  if (typeof origin_drawLine === 'function' && origin_drawLine._s) {
    const wrapped_drawLine = function styled_drawLine(config) {
      const cfg =
        !config || config.flush === undefined
          ? { ...(config || {}), flush: deferred_flush_depth === 0 }
          : config;
      return origin_drawLine(cfg);
    };
    wrapped_drawLine._s = origin_drawLine._s;
    era.drawLine = wrapped_drawLine;
  }
  installed = true;
  return true;
}

/**
 * 在换日全链路（EVENTTURNEND）开启 0.7s 自动轮播上下文：
 * 将中途所有 `printAndWait` 与 `waitAnyKey` 自动转为 `0.7s`（700ms）延时推进，
 * 省去玩家每回合 30+ 次手动点击，同时完整保留 `era.input` 交互式分支选择。
 *
 * @param {() => any} fn
 * @param {number} [ms=700]
 * @returns {Promise<any>}
 */
function ensure_turnend_skip_listener() {
  if (turnend_fast_forward || active_skip_listener !== null) return;
  // 引擎 input 只有单槽：真交互输入挂着时再建监听＝把渲染层换成隐藏输入框，
  // 玩家点击被快进监听吃掉、真输入永不返回（表现为消息不滚 + 鼠标 🚫 卡死）。
  if (real_input_depth > 0) return;
  if (current_batch_button_ops.length > 0) return;
  // 只在播报态（换日轮播 / 战斗 HUD）里挂监听。0.9.0 那次为根治「卡死」曾把真机整段禁掉，
  // 代价是阶段结算再也无法右键/按键快进（玩家只能干等 0.8s × 几十条）。现在改用「按作用域挂」：
  // 播报态之外一律不挂，播报态之内仍然受上面的 real_input_depth / 按钮批两道守卫保护，
  // 阶段收尾时（with_turnend_auto_pace / exit_battle_hud_scope）清引用并复位快进态。
  if (
    turnend_auto_pace_depth === 0 &&
    battle_hud_scope_depth === 0 &&
    !force_skip_listener_for_test
  ) {
    return;
  }
  if (typeof raw_engine_input !== 'function') return;
  if (typeof era.raw !== 'function' && !force_skip_listener_for_test) return;
  try {
    const p = Promise.resolve(
      raw_engine_input.call(era, {
        any: true,
        hideInput: true,
        useRule: false,
        // 右键可能在下一屏按钮已登记、正式 input 尚未到达时推进旧监听。
        // 隐藏的播报输入不应使这一批新按钮过期。
        disableBefore: false,
        pauseCapable: true,
        carouselPaused: turnend_paused,
      }),
    );
    active_skip_listener = p;
    p.then((val) => {
      if (active_skip_listener !== p) return; // 已切到正式输入，忽略迟到的快进回执
      active_skip_listener = null;
      if (
        val === CAROUSEL_PAUSE_TOKEN &&
        (turnend_auto_pace_depth > 0 || battle_hud_scope_depth > 0)
      ) {
        turnend_paused = !turnend_paused;
        if (turnend_paused) {
          if (typeof pause_active_delay === 'function') {
            pause_active_delay();
          }
          ensure_turnend_skip_listener();
        } else if (typeof wake_active_delay === 'function') {
          const wake = wake_active_delay;
          wake_active_delay = null;
          pause_active_delay = null;
          wake();
        }
        return;
      }
      if (
        val === CAROUSEL_STEP_TOKEN &&
        (turnend_auto_pace_depth > 0 || battle_hud_scope_depth > 0)
      ) {
        // 单步提前看下一行：不置 turnend_fast_forward，暂停态下前进一行后仍保持暂停
        if (typeof wake_active_delay === 'function') {
          const wake = wake_active_delay;
          wake_active_delay = null;
          pause_active_delay = null;
          wake();
        }
        return;
      }
      turnend_paused = false;
      pause_active_delay = null;
      if (turnend_auto_pace_depth > 0 || battle_hud_scope_depth > 0) {
        turnend_fast_forward = true;
      }
      if (typeof wake_active_delay === 'function') {
        const wake = wake_active_delay;
        wake_active_delay = null;
        wake();
      }
    }).catch(() => {
      if (active_skip_listener === p) {
        active_skip_listener = null;
      }
    });
  } catch (_) {
    active_skip_listener = null;
  }
}

function is_turnend_fast_forwarding() {
  return Boolean(turnend_fast_forward);
}

function is_turnend_paused() {
  return Boolean(turnend_paused);
}

function trigger_turnend_fast_forward() {
  turnend_paused = false;
  pause_active_delay = null;
  turnend_fast_forward = true;
  if (typeof wake_active_delay === 'function') {
    const wake = wake_active_delay;
    wake_active_delay = null;
    wake();
  }
}

function reset_turnend_fast_forward() {
  turnend_paused = false;
  pause_active_delay = null;
  turnend_fast_forward = false;
  active_skip_listener = null;
  if (typeof wake_active_delay === 'function') {
    const wake = wake_active_delay;
    wake_active_delay = null;
    wake();
  }
}

function enter_battle_hud_scope() {
  install();
  battle_hud_scope_depth += 1;
  if (real_input_depth === 0) {
    active_skip_listener = null;
  }
  if (turnend_auto_pace_depth === 0 && battle_hud_scope_depth === 1) {
    turnend_fast_forward = false;
    turnend_paused = false;
  }
}

function exit_battle_hud_scope() {
  battle_hud_scope_depth = Math.max(0, battle_hud_scope_depth - 1);
  if (turnend_auto_pace_depth === 0 && battle_hud_scope_depth === 0) {
    turnend_fast_forward = false;
    turnend_paused = false;
    pause_active_delay = null;
    // 阶段结束后不留悬挂监听引用：它若仍在引擎里挂着，下一阶段还会被当成「已有一个」而不再新建，
    // 同时也会让 stale 监听在日后某次点击时误触发快进。
    active_skip_listener = null;
  }
}

function set_force_skip_listener_for_test(v) {
  force_skip_listener_for_test = Boolean(v);
}

function set_force_reprint_buttons_for_test(v) {
  force_reprint_buttons_for_test = Boolean(v);
  if (!v) {
    current_batch_button_ops = [];
    last_completed_button_ops = [];
  }
}

async function with_turnend_auto_pace(fn, ms = 800) {
  install();
  turnend_auto_pace_depth += 1;
  const prev_ms = turnend_pace_ms;
  turnend_pace_ms = ms;
  try {
    return await fn();
  } finally {
    turnend_auto_pace_depth = Math.max(0, turnend_auto_pace_depth - 1);
    turnend_pace_ms = prev_ms;
    if (turnend_auto_pace_depth === 0 && battle_hud_scope_depth === 0) {
      // 同上：换日链路收尾后不保留悬挂监听引用，避免它拦住下一轮快进监听或日后误触发。
      turnend_fast_forward = false;
      turnend_paused = false;
      pause_active_delay = null;
      active_skip_listener = null;
    }
  }
}

/**
 * 换日结算模块中原本只调 `era.print` 未带等待的播报块，调用本函数补齐 0.8s 轮播节拍（快进态下 0ms 直过）。
 * @param {number} [ms=800]
 */
async function turnend_step_delay(ms = 800) {
  if (turnend_fast_forward) {
    turnend_unpaced_prints = 0;
    return;
  }
  if (
    era.version &&
    era.version.engine !== undefined &&
    typeof era.delay === 'function'
  ) {
    if (turnend_auto_pace_depth === 0 || turnend_unpaced_prints > 0) {
      turnend_unpaced_prints = 0;
      await era.delay(ms);
    }
  }
}

/**
 * 换日全链路最末尾（回主菜单 `BEGIN SHOP` 之前）保留唯一一次点击确认，
 * 防止主菜单清屏导致玩家看不到换日末尾的结算日志。
 */
async function wait_turnend_final_click() {
  turnend_unpaced_prints = 0;
  turnend_fast_forward = false;
  turnend_paused = false;
  pause_active_delay = null;
  if (active_skip_listener !== null) {
    const pending = active_skip_listener;
    active_skip_listener = null;
    if (!is_electron_gui()) {
      const raced = await Promise.race([
        pending.then(() => 'resolved').catch(() => 'rejected'),
        new Promise((r) => setTimeout(() => r('timeout'), 80)),
      ]);
      turnend_fast_forward = false;
      if (raced !== 'timeout') {
        return undefined;
      }
    }
  }
  if (typeof raw_engine_waitAnyKey === 'function') {
    consume_current_buttons();
    real_input_depth += 1;
    try {
      return await raw_engine_waitAnyKey.call(era, true);
    } finally {
      real_input_depth -= 1;
    }
  }
  if (typeof era.waitAnyKey === 'function') {
    return era.waitAnyKey(true);
  }
  return undefined;
}

function is_turnend_auto_pacing() {
  return turnend_auto_pace_depth > 0;
}

/** @returns {boolean} 是否已装好（探针/排查用） */
function is_installed() {
  return installed;
}

/**
 * 在某个文本类上下文里跑一段（异常也保证出栈）。
 *
 * **按自身条目出栈**（不是无脑 pop）：口上块里常有 `printAndWait`，等待会跨越
 * 回合边界；若在菜单处做过 `reset_styles()`，迟到的 `finally` 再 `pop()` 就会
 * 误删**新一轮**刚压入的上下文。带 token 的条目按身份删除，迟到出栈是 no-op。
 *
 * @param {'narrative'|'number'|'warn'|'ending'|'kojo'} kind
 * @param {() => any} fn
 * @returns {Promise<any>}
 */
async function with_style(kind, fn) {
  install();
  const entry = { kind, token: ++token_seq };
  styles.push(entry);
  traces.push(`${kind} @ ${(new Error().stack || '').split('\n')[2] || '?'}`);
  try {
    return await fn();
  } finally {
    const i = styles.indexOf(entry);
    if (i >= 0) styles.splice(i, 1);
    const j = traces.length - 1;
    if (j >= 0) traces.splice(j, 1);
  }
}

/**
 * 清空上下文栈（**UI 边界**用：每回合 SHOW_STATUS / SHOW_USERCOM 开头各调一次）。
 *
 * 为什么需要：口上块里的 `printAndWait` 把上下文「带」过了回合边界——玩家按键
 * 之后那段代码才继续。菜单/状态栏属于 UI，不该继承上一段对白的颜色；
 * 迟到的 `finally` 因按 token 出栈，不会误删新一轮的条目。
 */
function reset_styles() {
  styles.length = 0;
  traces.length = 0;
  turnend_fast_forward = false;
}

/**
 * 压入一个手工色（回忆/强调块的开头）。
 * @param {string} color
 * @returns {string} 被压入的色（便于对称弹出）
 */
function push_manual(color) {
  install();
  manual.push(color);
  return color;
}

/** 弹出手工色（对应 `push_manual`）。 */
function pop_manual() {
  manual.pop();
}

/** @returns {string|undefined} 当前上下文类（排查用） */
function current_style() {
  return styles.length > 0 ? styles[styles.length - 1].kind : undefined;
}

/** @returns {number} 上下文栈深度（排查用；正常在菜单处应为 0） */
function style_depth() {
  return styles.length;
}

/** @returns {string[]} 未弹栈的调用点（排查用） */
function style_traces() {
  return traces.slice();
}

function with_deferred_flush(fn) {
  deferred_flush_depth += 1;
  let result;
  try {
    result = fn();
  } catch (err) {
    deferred_flush_depth = Math.max(0, deferred_flush_depth - 1);
    throw err;
  }
  if (result && typeof result.then === 'function') {
    return result.finally(() => {
      deferred_flush_depth = Math.max(0, deferred_flush_depth - 1);
    });
  }
  deferred_flush_depth = Math.max(0, deferred_flush_depth - 1);
  return result;
}

module.exports = {
  COLORS,
  QUOTE_OPEN,
  NUMBER_LINE,
  PROMPT_LINE,
  current_style,
  install,
  is_command_echo,
  is_installed,
  is_system_like,
  is_turnend_auto_pacing,
  pick_color,
  split_mixed_narrative_kojo,
  pop_manual,
  push_manual,
  reset_styles,
  enter_battle_hud_scope,
  exit_battle_hud_scope,
  CAROUSEL_PAUSE_TOKEN,
  CAROUSEL_STEP_TOKEN,
  CAROUSEL_SKIP_TOKEN,
  get_carousel_pace_mode,
  scale_carousel_ms,
  is_turnend_fast_forwarding,
  is_turnend_paused,
  reset_turnend_fast_forward,
  set_force_skip_listener_for_test,
  set_force_reprint_buttons_for_test,
  set_sidebar_refresh_hook,
  trigger_turnend_fast_forward,
  style_depth,
  style_traces,
  turnend_step_delay,
  wait_turnend_final_click,
  with_deferred_flush,
  with_turnend_auto_pace,
  adapt_female_maou_content,
  adapt_female_maou_string,
  with_style,
};
