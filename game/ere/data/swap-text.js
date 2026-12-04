/**
 * @file 对象交代的台词（2026-10-25）。
 *
 * 两条：
 *   - `LINES.assistant_in`：露露姆被换到床上时；
 *   - `LINES.assistant_out`：露露姆退到床边旁观时；
 *   - `GENERIC(from, to)`：其他角色的旁白。
 * 语感以 `kojo/kojo-k905-lulum.js` 正文为准（自称露露姆、魔王大人、❤♪、零破折号）。
 */

'use strict';

const { chara_callname } = require('#/utils/callname-utils');

const LINES = Object.freeze({
  assistant_in: [
    '「诶、换露露姆上去吗？……好、好的，那露露姆会好好表现的❤」',
    '「轮、轮到露露姆了呀……魔王大人，请温柔一点哦♪」',
  ],
  assistant_out: [
    '「呜呜，换她上去了……露露姆就在旁边看着，魔王大人请尽情❤」',
    '「露露姆会守在这里的，您先疼她吧……看着看着，露露姆也有点热起来了♪」',
  ],
});

/**
 * 其他角色的换人旁白。
 * @param {number} from 退到床边的人
 * @param {number} to 被拉上床的人
 * @returns {string}
 */
function GENERIC(from, to) {
  return `${chara_callname(from)}退到床边，${chara_callname(to)}被拉到了床上。`;
}

module.exports = { GENERIC, LINES };
