/**
 * @file 明文审核工具 · 游戏侧钩子（配合 `_dev/text-audit/` 工具面板使用）
 *
 * == 它做什么 ==
 *
 * 把「打印层」包一层，记下**每一行上屏文字**的：
 *   1. 原文（content）；
 *   2. 打印时的调用栈（谁、在哪个文件第几行调用的）——这是「这段字在 js 的
 *      哪里」的物理来源，比全库文本搜索可靠得多；
 *   3. 完整参数（重放要用，含按钮回调的函数引用——它们在同进程里还活着）。
 *
 * 另外提供「重放当前屏」：清屏 + 按记录把这一屏重画一遍。游戏状态一律不动。
 *
 * == 通道为什么是 globalThis + inspector（不是 HTTP） ==
 *
 * 引擎把 `fs` / `path` / `http` 这类 Node 内置库对游戏脚本**封了**（实测日志
 * 原话：「游戏在试图加载内置库: fs! 请确认游戏来自安全的来源」），返回的是
 * 空对象。所以游戏侧不能起服务、不能写盘。改用最省事的办法：把台账挂到
 * `globalThis.__TEXT_AUDIT__` 上，工具用 Electron 主进程的 `--inspect` 调试口
 * `Runtime.evaluate` 去读/去发重放命令。游戏侧零依赖、零 IO。
 *
 * == 开关与失败安全 ==
 *
 * 只有游戏以 `TEXT_AUDIT=1` 启动时才装（正常游玩零开销、零副作用）。
 * 任何一步出错都只写进 `__TEXT_AUDIT__.diag`、**不向游戏抛异常**——审核工具
 * 是外挂，不能因为它坏了把游戏带崩。
 *
 * == 与 text-style.js 的关系 ==
 *
 * `utils/text-style.js` 也包了 `era.print` / `era.printAndWait`（给文字上色 +
 * 方括号悬停）。本模块在 `main.js` 里于它**之后**安装，所以链条是：
 *
 *     业务调用 → text-audit(本模块) → text-style → 引擎
 *
 * 本模块记录的是**调用点原样的 content**（未上色、未插 span），与源码字面量
 * 对得上；栈里那条 text-style 的帧在抓取时被过滤掉。
 */

'use strict';
const { log_caught_error } = require('#/utils/safe-catch');

const ENABLED = String(process.env.TEXT_AUDIT || '') === '1';

/** 单屏最多记多少行（防呆：一屏几十行，超过必是某处红屏了） */
const MAX_ROWS = 4000;
/** 保留最近几屏（「刚才那一屏」也能反查） */
const MAX_SCREENS = 6;

/** 会被记录的打印 API（不含 setColor/waitAnyKey 这类无文案的） */
const AUDITED_APIS = [
  'clear',
  'print',
  'printAndWait',
  'printButton',
  'printInColRows',
  'printMultiColumns',
  'printProgress',
  'printWholeImage',
  'printImage',
  'println',
  'replaceText',
];

/** 状态：当前屏 rows + 历史屏 + 安装信息 */
const state = {
  installed: false,
  seq: 0,
  rows: [],
  screens: [],
  startedAt: new Date().toISOString(),
  diag: [],
  lastReplay: null,
  replayCount: 0,
  /** 工具侧同步过来的「显示文本」改动（重放时把这些字替换掉再画） */
  changes: [],
  /** 工具侧同步过来的「分段着色」标记（重放时把某一行拆成彩色 span） */
  paints: [],
};

/** 重放中：包装器不记录（否则自己把自己的台账翻倍） */
let replaying = 0;
/** 防重入计数：外层 API 内部再调底层 print 时不重复记账 */
let recordDepth = 0;

/** 包装器引用（判断是否已被别的层包住） */
const wrappers = Object.create(null);

let era = null;

function diag(where, err) {
  const line = `${where}: ${(err && err.stack) || err}`;
  state.diag.push(line);
  if (state.diag.length > 20) state.diag.shift();
}

function status() {
  return {
    installed: state.installed,
    enabled: ENABLED,
    seq: state.seq,
    rows: state.rows.length,
    screens: state.screens.length,
    startedAt: state.startedAt,
    diag: state.diag.slice(-6),
    lastReplay: state.lastReplay,
    replayCount: state.replayCount,
    changes: state.changes.length,
    paints: state.paints.length,
    pid: process.pid,
  };
}

// ────────────────────────────── 内容摘要 ──────────────────────────────

/**
 * 把 print 系函数的第一个参数压成「上屏纯文本」。
 *
 * content 的形状（SDK 文档）：string | array（每项 string / {content,color,…}）
 * | {content}。按钮的标签在参数或 config 上（两种写法都有，见 page-* 真实
 * 调用），这里都兜住。
 *
 * @param {unknown} content
 * @returns {string}
 */
function text_of(content) {
  if (content === undefined || content === null) return '';
  if (typeof content === 'string') return content;
  if (typeof content === 'number' || typeof content === 'boolean') return String(content);
  if (Array.isArray(content)) return content.map((x) => text_of(x)).join('');
  if (typeof content === 'object') {
    if (content.isBr) return '\n';
    if (typeof content.content === 'string') return content.content;
    if (typeof content.text === 'string') return content.text;
    return '';
  }
  return String(content);
}

/**
 * 一行调用的「可读文本」：print 看第一参；printButton 还要看标签名。
 * @param {string} api
 * @param {unknown[]} args
 * @returns {{text: string, label?: string}}
 */
function describe(api, args) {
  const first = args[0];
  const text = text_of(first);
  if (api === 'printButton') {
    // printButton(content, accelerator, config)：标签既可能是 content，也可能
    // 在 config.label 里
    const cfg = args[2] || args[1];
    const label = (cfg && typeof cfg === 'object' && (cfg.label || cfg.text)) || text || '';
    return { text, label: String(label) };
  }
  return { text };
}

// ────────────────────────────── 悬停说明 ──────────────────────────────

/**
 * 收集一段打印内容里的「方括号悬停条目」。
 *
 * 悬停说明不是上屏文字，是 span 的 `title` 属性（浏览器原生提示），所以既不能
 * 框选、也不会出现在台账的文本里。这里在记录时用同一套拆词函数（纯函数、只读）
 * 把「触发词 + 说明全文」一并记下，面板才能把它们列出来给改。
 *
 * @param {unknown} content
 * @returns {Array<{text: string, title: string}>}
 */
function collect_titles(content) {
  const out = [];
  let split;
  try {
    // 惰性 require：只在启用审核时才会走到，正常游玩不加载这张大表
    split = require('#/utils/hover-decorate').split_bracket;
  } catch (_) {
    return out;
  }
  const scan = (str) => {
    if (!str) return;
    let parts;
    try {
      parts = split(str);
    } catch (_) {
      return;
    }
    if (!parts) return;
    for (const p of parts) {
      if (p && typeof p === 'object' && p.title) out.push({ text: String(p.content || ''), title: String(p.title) });
    }
  };
  const walk = (v) => {
    if (typeof v === 'string') scan(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object' && typeof v.content === 'string') scan(v.content);
  };
  walk(content);
  return out;
}

// ────────────────────────────── 调用栈 ──────────────────────────────

/** 本文件与装饰层在栈里的文件名标记（过滤掉） */
const SKIP_FRAME = /text-audit\.js|text-style\.js/;

/**
 * 抓调用栈并解析成「文件:行:列」帧，去掉本模块与装饰层。
 * @returns {{frames: Array<{file:string,line:number,col:number,fn:string}>, raw: string}}
 */
function capture_stack() {
  const raw = (new Error().stack) || '';
  const frames = [];
  for (const line of raw.split('\n').slice(1)) {
    const m = /^\s*at\s+(?:(.*?)\s+\()?(.+?):(\d+):(\d+)\)?$/.exec(line);
    if (!m) continue;
    const file = m[2];
    if (file.startsWith('node:') || file === '<anonymous>' || file === 'eval') continue;
    if (SKIP_FRAME.test(file)) continue;
    frames.push({ fn: (m[1] || '').replace(/^async\s+/, ''), file, line: Number(m[3]), col: Number(m[4]) });
    if (frames.length >= 8) break;
  }
  return { frames, raw };
}

/**
 * 从栈帧里挑出「游戏源码」的那一帧（`game/ere/...`）。
 * @param {Array<{file:string,line:number,col:number,fn:string}>} frames
 */
function pick_source_frame(frames) {
  for (const f of frames) {
    const normalized = f.file.replace(/\\/g, '/');
    if (normalized.includes('/game/ere/')) return f;
  }
  return frames[0] || null;
}

// ────────────────────────────── 台账 ──────────────────────────────

/**
 * 记一行。
 * @param {string} api
 * @param {unknown[]} args
 */
let lastOrderText = '';

function detect_source_layer(frames) {
  for (const f of frames || []) {
    const file = String(f.file || '').replace(/\\/g, '/').toLowerCase();
    const fn = String(f.fn || '').toLowerCase();
    if (file.includes('/kojo/openers.js')) return 'opener';
    if (file.includes('-thicken.js')) {
      if (fn.includes('append')) return 'thicken-append';
      return 'thicken-play';
    }
    if (file.includes('kojo-newplay-')) return 'newplay';
    if (file.includes('/kojo/kojo-k')) return 'kojo-main';
    if (file.includes('/system/train/com-') || file.includes('train-message')) return 'narrative';
  }
  return '';
}

function palam_lv(val) {
  const v = Number(val) || 0;
  if (v >= 10000) return 4;
  if (v >= 3000) return 3;
  if (v >= 1000) return 2;
  if (v >= 100) return 1;
  return 0;
}

function capture_train_snapshot() {
  if (!era || typeof era.get !== 'function') return null;
  const safeGet = (k) => {
    try { return era.get(k); } catch (_) { return undefined; }
  };
  try {
    const tc = typeof era.getCharactersInTrain === 'function' ? era.getCharactersInTrain() : [];
    const inTrain = Array.isArray(tc) && tc.length > 0;
    const target = inTrain
      ? (safeGet('flag:当前调教对象') || safeGet('flag:target') || tc.find((id) => id !== 0) || tc[0])
      : null;
    if (!inTrain || !target) return null;

    const snap = {
      inTrain: true,
      charaId: target,
      charaName: safeGet(`callname:${target}:0`) || safeGet(`callname:${target}:实际名`) || `角色#${target}`,
      selectcom: safeGet('flag:selectcom'),
      isIsekai: Boolean(safeGet(`cflag:${target}:999`)),
      fallenTags: [],
      marks: [],
      abls: [],
      palams: [],
      hp: null,
      sp: null,
      orderLine: lastOrderText || '',
    };

    if (safeGet(`talent:${target}:0`)) snap.fallenTags.push('处女');
    if (safeGet(`talent:${target}:85`)) snap.fallenTags.push('爱慕');
    if (safeGet(`talent:${target}:76`)) snap.fallenTags.push('淫乱');
    if (safeGet(`talent:${target}:9`)) snap.fallenTags.push('崩坏');

    const markDefs = [[2, '屈服'], [3, '反抗'], [1, '快乐'], [0, '苦痛'], [5, '淫纹']];
    for (const [id, label] of markDefs) {
      const v = Number(safeGet(`mark:${target}:${id}`) || 0);
      if (v > 0) snap.marks.push(`${label}Lv${v}`);
    }

    const ablDefs = [[10, '顺从'], [11, '欲望'], [12, '技巧'], [16, '侍奉']];
    for (const [id, label] of ablDefs) {
      const v = Number(safeGet(`abl:${target}:${id}`) || 0);
      if (v > 0) snap.abls.push(`${label}${v}`);
    }

    const palamDefs = [[5, '欲情'], [4, '恭顺'], [6, '屈服'], [3, '润滑'], [11, '反感'], [10, '恐怖']];
    for (const [id, label] of palamDefs) {
      const lv = palam_lv(safeGet(`palam:${target}:${id}`));
      if (lv > 0) snap.palams.push(`${label}Lv${lv}`);
    }

    const hp = safeGet(`base:${target}:0`), maxHp = safeGet(`maxbase:${target}:0`);
    if (typeof hp === 'number' && typeof maxHp === 'number' && maxHp > 0) snap.hp = `${hp}/${maxHp}`;
    const sp = safeGet(`base:${target}:1`), maxSp = safeGet(`maxbase:${target}:1`);
    if (typeof sp === 'number' && typeof maxSp === 'number' && maxSp > 0) snap.sp = `${sp}/${maxSp}`;

    return snap;
  } catch (_) {
    return null;
  }
}

function record(api, args) {
  if (state.rows.length >= MAX_ROWS) return;
  const desc = describe(api, args);
  if (api === 'print' && !desc.text && args[1] && args[1].__ui) return;
  const { frames } = capture_stack();
  const src = pick_source_frame(frames);
  if (desc.text && (desc.text.includes('实行值') || desc.text.includes('実行値'))) {
    lastOrderText = desc.text.trim().slice(0, 100);
  }
  const layer = detect_source_layer(frames);
  const snapshot = capture_train_snapshot();
  state.rows.push({
    layer,
    snapshot,
    n: state.rows.length,
    api,
    text: desc.text,
    label: desc.label,
    source: src
      ? { file: src.file.replace(/\\/g, '/'), line: src.line, col: src.col, fn: src.fn }
      : null,
    stack: frames.slice(0, 5),
    // 悬停说明（触发词 + 说明全文）：面板据此列出可改的悬停文案
    titles: collect_titles(args[0]),
    args, // 原始引用：重放要用，不序列化
    ts: Date.now(),
    screen: state.seq,
  });
}

/** 新的一屏：当前 rows 归档进历史，再清空 */
function begin_screen() {
  if (state.rows.length > 0) {
    state.screens.push({ seq: state.seq, at: Date.now(), rows: state.rows });
    if (state.screens.length > MAX_SCREENS) state.screens.shift();
  }
  state.seq += 1;
  state.rows = [];
  lastOrderText = '';
}

// ────────────────────────────── 安装 ──────────────────────────────

/** 引擎函数是否「已注入」（真身） */
function is_injected(fn) {
  return typeof fn === 'function' && fn._s === true;
}

/**
 * 安装（幂等）。
 * @returns {boolean} 是否已装好
 */
function install() {
  if (!ENABLED) return false;
  if (state.installed) {
    const alive = era && wrappers.print && era.print === wrappers.print;
    if (alive) return true;
  }
  try {
    if (!era) era = require('#/era-electron');
    if (!era || !is_injected(era.print)) {
      // 注入未完成：不装（失败是安全的），下一次 install 再试
      diag(
        'install:not-injected',
        `era=${typeof era} print=${typeof (era && era.print)} s=${!!(era && era.print && era.print._s)}`,
      );
      return false;
    }
    for (const name of AUDITED_APIS) {
      const current = era[name];
      if (typeof current !== 'function') continue;
      if (!is_injected(current)) continue; // 未注入的壳，不包
      if (current.__ta === true) continue; // 已是我们的包装
      const origin = current;
      const wrapped = function audited_api(...args) {
        const shouldRecord = !replaying && recordDepth === 0;
        if (shouldRecord) {
          try {
            if (name === 'clear') {
              if (args[0] === undefined) begin_screen();
              else state.rows.length = Math.max(0, state.rows.length - Number(args[0]));
            } else {
              record(name, args);
            }
          } catch (err) {
            diag(`record:${name}`, err);
          }
        }
        recordDepth += 1;
        try {
          return origin.apply(this, args);
        } finally {
          recordDepth -= 1;
        }
      };
      wrapped._s = true;
      wrapped.__ta = true;
      wrapped.__origin = origin;
      era[name] = wrapped;
      wrappers[name] = wrapped;
    }
    state.installed = true;
    return true;
  } catch (err) {
    diag('install', err);
    return false;
  }
}

// ────────────────────────────── 对外接口 ──────────────────────────────

/** dump：给工具面板的快照（不含 args——函数不可序列化） */
function dump(opts = {}) {
  const with_history = opts && opts.history === true;
  const rows = state.rows.map((r) => ({
    n: r.n,
    api: r.api,
    layer: r.layer || '',
    snapshot: r.snapshot || null,
    text: r.text,
    label: r.label,
    source: r.source,
    stack: r.stack,
    titles: (r.titles || []).map((t) => ({ text: t.text, title: t.title })),
    screen: r.screen,
  }));
  const out = { ...status(), rows };
  if (with_history) {
    out.history = state.screens.map((s) => ({
      seq: s.seq,
      at: s.at,
      rows: s.rows.map((r) => ({ n: r.n, api: r.api, text: r.text, label: r.label, source: r.source })),
    }));
  }
  return out;
}

/**
 * 递归替换参数里的显示文本。
 *
 * 重放用的是当初打印进来的参数对象（字符串是「旧文案」），改完源码后如果
 * 原样重放，屏幕上还是旧字。所以在重放前把 args 里的字符串按工具侧同步的
 * 「旧显示文本 → 新显示文本」做一次替换——这是「改完按 F5 立刻看到新字」的
 * 实现方式。对象里的函数引用原样保留（按钮回调必须还能点）。
 *
 * @param {unknown} value
 * @returns {unknown}
 */
function apply_display_changes(value) {
  const list = state.changes;
  if (!list || list.length === 0) return value;
  if (typeof value === 'string') {
    let out = value;
    for (const c of list) {
      if (c && c.old && c.new && out.includes(c.old)) out = out.split(c.old).join(c.new);
    }
    return out;
  }
  if (Array.isArray(value)) return value.map((v) => apply_display_changes(v));
  if (value && typeof value === 'object') {
    const out = Array.isArray(value) ? [] : { ...value };
    for (const key of Object.keys(value)) {
      const v = value[key];
      if (typeof v === 'function') continue; // 回调原样保留
      out[key] = apply_display_changes(v);
    }
    return out;
  }
  return value;
}

/**
 * 按标记把一行文字拆成彩色 span。
 *
 * @param {string} text 这一行的显示文本
 * @param {Array<{at:number,len:number,color:string}>} marks
 * @returns {Array<string|object>}
 */
function split_painted(text, marks) {
  const sorted = marks.slice().sort((a, b) => a.at - b.at);
  const out = [];
  let cur = 0;
  for (const m of sorted) {
    const at = Math.max(cur, Math.min(Number(m.at) || 0, text.length));
    const end = Math.max(at, Math.min(at + (Number(m.len) || 0), text.length));
    if (at > cur) out.push(text.slice(cur, at));
    if (end > at) out.push({ content: text.slice(at, end), color: m.color });
    cur = end;
  }
  if (cur < text.length) out.push(text.slice(cur));
  return out;
}

/**
 * 给参数里的字符串套上「分段着色」（只处理与标记文本一致的那一行）。
 * @param {unknown} value
 * @returns {unknown}
 */
function apply_paints(value) {
  const list = state.paints;
  if (!list || list.length === 0) return value;
  if (typeof value === 'string') {
    for (const p of list) {
      if (p && p.text === value && Array.isArray(p.marks) && p.marks.length) {
        return split_painted(value, p.marks);
      }
    }
    return value;
  }
  if (Array.isArray(value)) return value.map((v) => apply_paints(v));
  if (value && typeof value === 'object') {
    const out = { ...value };
    for (const key of Object.keys(value)) {
      if (typeof value[key] === 'function') continue;
      out[key] = apply_paints(value[key]);
    }
    return out;
  }
  return value;
}

/**
 * 每个打印 API 的「config 参数在第几位」。
 *
 * 渲染层收到 `config.flush === true` 时会把这一行**立刻**并进已显示行并重绘
 * （app.js `ue(e,t)`：`V.push(...), (A || t) && we()`）。不加 flush 的行会留在
 * 缓冲里，等玩家下一次输入才提交——这就是「重放看不到」的根因。
 *
 * 注意：`printInColRows` 与 `println` 在渲染层注册时没有传 flush（引擎自己的
 * 疏漏），对它们加了也没用。
 */
const FLUSH_CONFIG_ARG = {
  print: 1,
  printAndWait: 1,
  printButton: 2,
  printMultiColumns: 1,
  printProgress: 3,
  printWholeImage: 1,
};

/** 给一次调用的 config 补上 flush:true，让渲染层立即提交这一行 */
function with_flush(name, args, shouldFlush = true) {
  const idx = FLUSH_CONFIG_ARG[name];
  if (idx === undefined) return args;
  const out = args.slice();
  const cfg = out[idx] && typeof out[idx] === 'object' ? out[idx] : {};
  out[idx] = { ...cfg, flush: Boolean(shouldFlush) };
  return out;
}

/**
 * 重放当前屏：清屏后按台账重画一遍。
 *
 * - 调用的是**当前的 era 函数**（不是 install 时留的 origin），这样仍然经过
 *   text-style 的上色与悬停装饰——重画出来的画面与原来一致；
 * - `printAndWait` 降级为 `print`：等待已经发生过了，重放不能再多等一次键；
 * - 重放期间包装器不记账，避免台账自我翻倍；
 * - 重放用的参数先过一遍 `apply_display_changes`，保证「改完刷新就看到新字」。
 *
 * @returns {Promise<{ok: boolean, rows: number, error?: string}>}
 */
async function replay() {
  if (!state.installed) return { ok: false, rows: 0, error: 'not installed' };
  const snapshot = state.rows.slice();
  replaying += 1;
  try {
    // 悬停说明是惰性缓存；不清掉的话，刚改完的说明在重放里仍是旧文案
    try {
      const hover = require('#/utils/hover-help');
      if (typeof hover.reset_cache === 'function') hover.reset_cache();
    } catch (_) {
      /* 悬停表没加载过就不用清 */
      log_caught_error('utils/text-audit:replay', _);
    }
    await era.clear();
    for (let idx = 0; idx < snapshot.length; idx += 1) {
      const row = snapshot[idx];
      const name = row.api === 'printAndWait' ? 'print' : row.api;
      const fn = era[name];
      if (typeof fn !== 'function') continue;
      const isLast = idx === snapshot.length - 1;
      const args = with_flush(name, apply_paints(apply_display_changes(row.args)), isLast);
      try {
        await fn.apply(era, args);
      } catch (err) {
        diag(`replay:${name}`, err);
      }
      // 台账同步成「屏幕上实际显示的字」，别让面板指着旧文案
      try {
        const desc = describe(name, args);
        row.text = desc.text;
        row.label = desc.label;
      } catch (_) {
        /* ignore */
        log_caught_error('utils/text-audit:replay', _);
      }
    }
    state.replayCount += 1;
    state.lastReplay = { at: Date.now(), rows: snapshot.length, ok: true };
    return { ok: true, rows: snapshot.length };
  } catch (err) {
    diag('replay', err);
    state.lastReplay = { at: Date.now(), ok: false, error: String(err) };
    return { ok: false, rows: 0, error: String(err) };
  } finally {
    replaying -= 1;
  }
}

/**
 * 工具侧把改动清单同步进来（重放时按它替换文字）。
 * @param {Array<{old:string,new:string,file?:string}>} list
 * @returns {{ok: boolean, count: number}}
 */
function refresh_rows_display() {
  for (const row of state.rows) {
    try {
      const args = apply_display_changes(row.args);
      const desc = describe(row.api, args);
      row.text = desc.text;
      row.label = desc.label;
    } catch (_) {
      /* ignore */
    }
  }
}

function apply_changes(list) {
  state.changes = Array.isArray(list)
    ? list
        .filter((c) => c && typeof c.old === 'string' && typeof c.new === 'string' && c.old)
        .map((c) => ({ old: c.old, new: c.new, file: c.file }))
    : [];
  refresh_rows_display();
  return { ok: true, count: state.changes.length };
}

/**
 * 工具侧把「分段着色」标记同步进来。
 * @param {Array<{text:string, marks:Array}>} list
 * @returns {{ok: boolean, count: number}}
 */
function apply_paint_marks(list) {
  state.paints = Array.isArray(list)
    ? list
        .filter((p) => p && typeof p.text === 'string' && Array.isArray(p.marks) && p.marks.length)
        .map((p) => ({ text: p.text, marks: p.marks.map((m) => ({ at: Number(m.at) || 0, len: Number(m.len) || 0, color: String(m.color || '') })) }))
    : [];
  return { ok: true, count: state.paints.length };
}

/** 工具侧的调试接口（挂在 globalThis，供 inspector 调用） */
const api = {
  get enabled() {
    return ENABLED;
  },
  install,
  replay,
  dump,
  status,
  apply_changes,
  text_of,
  /**
   * 覆盖一条悬停说明（工具写回说明文字后调用，让本轮重放立刻用新文案）。
   * @param {string} name 方括号里的触发词
   * @param {string} text 新说明
   */
  patch_hover(name, text) {
    try {
      const help = require('#/utils/hover-help');
      if (typeof help.set_override !== 'function') return { ok: false, error: 'set_override 不可用' };
      help.set_override(name, text);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.stack) || err) };
    }
  },
  /** 诊断：拆词 / 查说明各走一遍，返回中间结果（仅自检用） */
  debug_titles(sample) {
    try {
      const deco = require('#/utils/hover-decorate');
      const help = require('#/utils/hover-help');
      const token = String(sample || '').replace(/^[[]/, '').replace(/[]]$/, '');
      const parts = deco.split_bracket(String(sample || ''));
      return {
        ok: true,
        parts,
        help: typeof help.bracket_help === 'function' ? help.bracket_help(token) : 'no bracket_help',
        keys: Object.keys(deco),
      };
    } catch (err) {
      return { ok: false, error: String((err && err.stack) || err) };
    }
  },
  /** 打印一段文字（仅供工具自检；正常游玩不会调） */
  async test_print(text, config) {
    try {
      // 不要 String()：span 数组会被转成 "[object Object]"（探针自己踩过）
      await era.print(text, config);
      return { ok: true, rows: state.rows.length };
    } catch (err) {
      return { ok: false, error: String(err) };
    }
  },
  /** 当前屏的纯文本行走廊（对齐用） */
  lines() {
    return state.rows.map((r) => r.text);
  },
};

if (ENABLED && typeof globalThis !== 'undefined') {
  globalThis.__TEXT_AUDIT__ = api;
}

module.exports = {
  install,
  replay,
  dump,
  status,
  apply_changes,
  apply_paint_marks,
  collect_titles,
  text_of,
  is_enabled: () => ENABLED,
};

// 尽早安装：引擎在「加载脚本 → 注入 sdk → 打印『加载成功』→ 等任意键 → 调
// main()」这条链上会给事件循环让出若干次。main() 之前的打印（加载提示、标题
// 页首屏）只有这件事做对了才记得到。装不上就安静地每 50ms 再试，最多 4 秒，
// 之后由 main.js 那次调用兜底。
if (ENABLED) {
  let tries = 0;
  const tick = () => {
    try {
      if (state.installed) return;
      if (install()) return;
    } catch (err) {
      diag('early-install', err);
    }
    tries += 1;
    if (tries < 80) setTimeout(tick, 50);
  };
  setTimeout(tick, 0);
}
