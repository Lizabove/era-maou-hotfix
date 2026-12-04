/**
 * @file 给打印文本里的 `[某文本]` 挂悬停说明（打印层，只读）。
 *
 * == 为什么放在打印层 ==
 *
 * 角色页的素质、刻印行、调教中的状态标签分布在几十个页面和组件里，逐个调用点
 * 加 `title` 既改不完、也容易漏。这里在 `era.print` / `printAndWait` /
 * `replaceText` 外面包一层：只要一段文字里出现方括号，而方括号里的名字在
 * `data/talent-help.js` 有说明，就把那一段拆成带 `title` 的 span（引擎悬浮提示）。
 *
 * 两条边界：
 *   1. **查不到说明的原样不动**——`[998]`、`[10]`、`[任意文字]` 都不会被改写；
 *   2. **不改颜色**——拆分后的 span 原样继承调用点的 `color`；行级 `config.color`
 *      由 text-style 决定，不受影响。
 *
 * 与 text-style 的关系：包装动作由 `utils/text-style.js` 的 `install()` 一并完成
 * （它已经负责「注入完成才包、幂等」），本模块只提供纯函数。
 */
'use strict';

const { bracket_help } = require('#/utils/hover-help');

/** 方括号 / 书名号文本（不含换行与嵌套；1-32 字足以覆盖素质与状态标签） */
const BRACKET = /\[([^[\]\n]{1,32})\]|【([^【】\n]{1,32})】/gu;

/**
 * 把一段文本拆成「原文 + 带说明的方括号片段」。
 * @param {string} text
 * @returns {Array<string|{content: string, title: string}>|null} 没有命中返回 null
 */
function split_bracket(text) {
  BRACKET.lastIndex = 0;
  const out = [];
  let last = 0;
  let hit = false;
  let match;
  while ((match = BRACKET.exec(text)) !== null) {
    const token = match[1] !== undefined ? match[1] : match[2];
    const help = bracket_help(token);
    if (!help) continue;
    if (match.index > last) out.push(text.slice(last, match.index));
    out.push({ content: match[0], title: help });
    last = match.index + match[0].length;
    hit = true;
  }
  if (!hit) return null;
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/**
 * 单个片段：字符串直接拆；已有 `title` / url 的 span 不动；其它带 content 的
 * span 按原属性复制、只追加 title。
 * @param {string|object} item
 * @returns {string|object|Array}
 */
function decorate_item(item) {
  if (typeof item === 'string') {
    return split_bracket(item) ?? item;
  }
  if (
    item === null ||
    typeof item !== 'object' ||
    Array.isArray(item) ||
    typeof item.content !== 'string' ||
    item.title !== undefined ||
    item.url !== undefined
  ) {
    return item;
  }
  const parts = split_bracket(item.content);
  if (parts === null) return item;
  return parts.map((part) =>
    typeof part === 'string' ? { ...item, content: part } : { ...item, ...part },
  );
}

/**
 * 打印内容装饰：字符串 / span 数组，返回同样形态的内容。
 * @param {string|Array} content
 * @returns {string|Array}
 */
function decorate_content(content) {
  if (typeof content === 'string') {
    return split_bracket(content) ?? content;
  }
  if (!Array.isArray(content)) return content;
  let changed = false;
  const out = [];
  for (const item of content) {
    const decorated = decorate_item(item);
    if (decorated !== item) changed = true;
    if (Array.isArray(decorated)) out.push(...decorated);
    else out.push(decorated);
  }
  return changed ? out : content;
}

module.exports = {
  bracket_help,
  decorate_content,
  split_bracket,
};
