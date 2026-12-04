/**
 * @file 鼠标悬停时弹出的说明文字。只读：不改任何状态。
 */
'use strict';

const era = require('#/era-electron');
const {
  ABILITY_HELP,
  ATTRIBUTE_HELP,
  COMMAND_DESC,
  COMMAND_ITEM,
  EX_TALENT_HELP,
  FACILITY_HELP,
  ITEM_HELP,
  MARK_HELP,
  RING_HELP,
  STATUS_HELP,
  TALENT_ALIAS,
  TALENT_HELP,
  TRAP_HELP,
  UI_HELP,
} = require('#/data/hover-descriptions');
const { log_caught_error } = require('#/utils/safe-catch');

/**
 * era.get 的保护版：静态表里没有的序号，引擎会**抛错**（不是返回 undefined）。
 * 典型场景：调教菜单的升格号 123-134 / 208 不在 TrainCommand.yml，
 * `traincommandname:<号>` 一读就炸——悬停是只读装饰，不能让它把菜单带崩。
 * @param {string} key
 * @returns {any}
 */
function safe_get(key) {
  try {
    return era.get(key);
  } catch (error) {
    return undefined;
  }
}

/** 统一尾注：想看整套玩法去哪儿。 */
const GUIDE = '整套玩法说明：据点 [998] 教程。';

/**
 * 方括号文本的说明表（素质 / 刻印 / 状态标签，惰性合并一次）。
 * 键是界面上方括号里的原文；别名指回正式项。
 * @type {Map<string, string>|null}
 */
let bracket_map = null;

/**
 * 建方括号说明表：先收正式项，再收别名（别名不覆盖正式项），
 * 最后按名字补上道具 / 陷阱 / 戒指 / 设施与调教指令（各自在界面上的显示名）。
 * @returns {Map<string, string>}
 */
function get_bracket_map() {
  if (bracket_map !== null) return bracket_map;
  bracket_map = new Map();
  for (const [name, text] of Object.entries(TALENT_HELP)) {
    bracket_map.set(name, text);
  }
  for (const [name, text] of Object.entries(ABILITY_HELP)) {
    bracket_map.set(name, text);
  }
  for (const [name, text] of Object.entries(EX_TALENT_HELP)) {
    bracket_map.set(name, text);
  }
  for (const [name, text] of Object.entries(MARK_HELP)) {
    bracket_map.set(name, text);
  }
  for (const [name, text] of Object.entries(STATUS_HELP)) {
    bracket_map.set(name, text);
  }
  for (const [alias, target] of Object.entries(TALENT_ALIAS)) {
    if (bracket_map.has(alias)) continue;
    const text = bracket_map.get(target);
    if (text) bracket_map.set(alias, text);
  }
  // 道具类与调教指令：名字走运行时表（商店、背包、地下城宝物页、教程都会以
  // `[名字]` 出现）。这一段是锦上添花——静态表没注入或名字表缺失时退回上面的
  // 纯文表，绝不因为取不到名字而打断打印。
  try {
    for (const [id, text] of Object.entries(ITEM_HELP)) {
      const name = era.get(`itemname:${id}`);
      if (typeof name === 'string' && name.length > 0 && !bracket_map.has(name)) {
        bracket_map.set(name, text);
      }
    }
    const { DECLARED_TRAIN_IDS } = require('#/system/train/com-family');
    for (const id of DECLARED_TRAIN_IDS) {
      const name = era.get(`traincommandname:${id}`);
      const text = COMMAND_DESC[id];
      if (
        text &&
        typeof name === 'string' &&
        name.length > 0 &&
        !bracket_map.has(name)
      ) {
        bracket_map.set(name, text);
      }
    }
  } catch (error) {
    // 名字表不可用（未注入 / 模块未加载）时保持现有条目
    log_caught_error('utils/hover-help:get_bracket_map', error);
  }
  return bracket_map;
}

/**
 * 方括号里的文本 → 一句说明；查不到返回空串。
 *
 * 方括号里的写法并不总是干净的名字，下面几种都按同一个键处理：
 *   - 两边补白的 `[不惧疼痛　　]`；
 *   - 带变量的标签 `[摄影中(剩3次)]` / `[使役魔兽PLAY中（名字）]`；
 *   - 刻印条件 `[苦痛刻印 Lv2]`；
 *   - 素质条件的补名 `[眼镜素质]`（短名后面补的「素质」两个字）。
 *
 * @param {string} text 方括号里的原文（不含 `[ ]`）
 * @returns {string}
 */
function bracket_help(text) {
  const map = get_bracket_map();
  const raw = text.trim();
  const tries = [raw];
  const no_paren = raw.replace(/[（(].*$/u, '').trim();
  if (no_paren !== raw) tries.push(no_paren);
  for (const base of [raw, no_paren]) {
    // `[使役魔兽:兽人]` / `[善恶值:12|中立]`：冒号后面是值，不是名字的一部分
    const no_value = base.split(/[:：]/u)[0].trim();
    if (no_value !== base) tries.push(no_value);
    const no_lv = base.replace(/\s*[Ll][Vv]\s*\d+\s*$/u, '').trim();
    if (no_lv !== base) tries.push(no_lv);
    for (const name of [base, no_lv]) {
      if (name.endsWith('素质')) tries.push(name.slice(0, -2).trim());
    }
  }
  for (const name of tries) {
    const found = map.get(name);
    if (found !== undefined) return found;
  }
  return '';
}

/** 取一段说明（道具、陷阱、设施三类共用一个口袋）。 */
function item_text(id) {
  return ITEM_HELP[id] ?? TRAP_HELP[id] ?? RING_HELP[id] ?? FACILITY_HELP[id] ?? '';
}

/**
 * 教程主题的一行提示。
 * @param {string} id
 * @returns {string}
 */
function topic_help(id) {
  // 界面条目的说明与教程正文解耦：先查 UI_HELP，查不到才退回章节摘要。
  // （2026-10-23：原先直接把章节标题拼进悬停，主菜单会冒出「第二章　调教是什么…」）
  if (UI_HELP[id]) return UI_HELP[id];
  const { get_topic } = require('#/data/help-topic-catalog');
  const topic = get_topic(id);
  return topic ? topic.summary : '';
}

/**
 * 把 `{ helpKey }` 换成能显示在按钮上的说明，其它字段原样保留。
 * @param {string|object} value
 * @returns {object|undefined}
 */
function help_config(value) {
  if (typeof value === 'string') return value ? { title: value } : undefined;
  if (!value || typeof value !== 'object') return undefined;
  const { helpKey, ...config } = value;
  if (!config.title && helpKey) {
    const title = topic_help(helpKey);
    if (title) config.title = title;
  }
  return Object.keys(config).length ? config : undefined;
}

/**
 * 道具悬停：它是什么、做什么用，现在有几个。
 * @param {number} id
 * @returns {string}
 */
function item_help(id) {
  const text = item_text(id);
  if (!text) return '';
  const held = safe_get(`item:${id}`);
  const meta = [];
  if (Number.isFinite(held) && held > 0) meta.push(`当前持有：${held}`);
  return meta.length ? `${text}（${meta.join('｜')}）` : text;
}


/**
 * 戒指悬停（地下城宝物页 / 角色饰品槽用）。
 * @param {number} id 戒指道具号（91、300-320）
 * @returns {string}
 */
function ring_help(id) {
  return RING_HELP[id] ?? ITEM_HELP[id] ?? '';
}
/**
 * 楼层设施悬停（地下城配置页用）。
 * @param {number} id 设施号（500-507）
 * @returns {string}
 */
function facility_help(id) {
  if (id === 0) return '通路（免费）：不布置任何设施，入侵勇者无阻拦直接通过本层。';
  const text = FACILITY_HELP[id];
  return text || '';
}

/**
 * 调教指令悬停：一句话开发者口吻（参考数值 + 产生后果）。
 * @param {number} id 指令号
 * @param {boolean} blocked 现在能不能用
 * @param {boolean} active 持续状态是否正在生效
 * @param {boolean} persistent 这条指令是否带持续状态
 * @param {number} [fallback_id] 取不到名字时退回的基础指令号（升格号用）
 * @returns {string}
 */
function command_help(id, blocked, active, persistent, fallback_id, display_name) {
  let raw =
    typeof display_name === 'string' && display_name.trim()
      ? display_name.trim()
      : '';
  if (!raw) {
    raw = safe_get(`traincommandname:${id}`);
  }
  // 升格号（69/70/84/123-134 / 208 等）不在 TrainCommand.yml，静态名读不到；
  // 先查 trainalias 定制名，再退回基础指令名（不引入 system/train 反向依赖，保持零环路）。
  if (typeof raw !== 'string' || !raw.trim()) {
    raw = safe_get(`trainalias:${id}`);
  }
  if ((typeof raw !== 'string' || !raw.trim()) && fallback_id !== undefined) {
    raw = safe_get(`traincommandname:${fallback_id}`);
  }
  const name = typeof raw === 'string' && raw.trim() ? raw : '这条指令';
  const desc = COMMAND_DESC[id] ?? (fallback_id !== undefined ? COMMAND_DESC[fallback_id] : undefined);
  let line = desc ? `${name}：${desc}` : `${name}。`;
  if (blocked) {
    line += '（当前实行值差一点，点击可在顶部查看具体算式缺口）';
  } else if (persistent && active) {
    line += '（当前持续生效中，再点一次解除）';
  }
  return line;
}

/**
 * 角色数字的悬停。
 * @param {string} key
 * @returns {string}
 */
function attribute_help(key) {
  return ATTRIBUTE_HELP[key] || '';
}

/**
 * 清空方括号说明缓存（**供明文审核工具用**）。
 *
 * 说明表是惰性合并一次后常驻的；审核工具改完 `data/hover-descriptions.js` /
 * `data/talent-help.js` 里的文案再重放时，若不清理，进程内还是旧说明。
 * 正常游玩不会调用它。
 */
function reset_cache() {
  bracket_map = null;
}

/**
 * 覆盖某一条方括号说明（**供明文审核工具用**）。
 *
 * 说明表在进程内是常驻缓存、且来源模块也被 require 缓存，改文件之后本轮的
 * 悬停仍是旧文案。工具写回后把「触发词 → 新说明」推到这里，重放立刻生效；
 * 下次启动会直接读改过的文件，不依赖这个覆盖。
 *
 * @param {string} name 方括号里的触发词（不含括号）
 * @param {string} text 新说明
 */
function set_override(name, text) {
  if (!name) return;
  get_bracket_map().set(String(name), String(text));
}

module.exports = {
  GUIDE,
  attribute_help,
  bracket_help,
  command_help,
  facility_help,
  ring_help,
  help_config,
  item_help,
  reset_cache,
  set_override,
  topic_help,
};