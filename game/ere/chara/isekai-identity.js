/**
 * @file 读档和通信导入共用的异界身份修复。这里只读预设，不依赖角色生成或召唤流程。
 */
'use strict';

const era = require('#/era-electron');
const { chara } = require('#/facade/chara');
const { is_isekai_character } = require('#/utils/hero-rarity');
const { get_preset_by_key } = require('#/data/isekai-rosters/index');
const { ALLOWED_EX_TALENTS } = require('#/data/isekai-rosters/schema');

/**
 * 只修身份位，不重新套用预设，保留改名、养成进度和预设自带的咒印。
 * @param {number} cid
 * @returns {boolean}
 */
function repair_isekai_identity(cid) {
  if (cid <= 0) return false;
  const preset = get_preset_by_key(era.get(`cstr:${cid}:95`));
  if (!is_isekai_character(cid) && !preset) return false;

  if (!era.get(`cflag:${cid}:999`)) chara(cid).stronghold.异界召唤标记 = 1;
  if (!era.get(`talent:${cid}:1000`)) era.set(`talent:${cid}:1000`, 1);
  if (era.get(`cflag:${cid}:9387`)) era.set(`cflag:${cid}:9387`, 0);

  // 旧档完全没有战斗关键词时才补齐；已有的词条可能来自玩家养成。
  if (Array.isArray(preset?.ex_talents) && preset.ex_talents.length > 0) {
    const hasKeyword = ALLOWED_EX_TALENTS.some(
      (id) => (era.get(`ex_talent:${cid}:${id}`) || 0) !== 0,
    );
    if (!hasKeyword) {
      for (const id of preset.ex_talents) {
        if (ALLOWED_EX_TALENTS.includes(id)) era.set(`ex_talent:${cid}:${id}`, 1);
      }
    }
  }
  return true;
}

module.exports = { repair_isekai_identity };
