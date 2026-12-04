/**
 * @file 露露姆（37）补人（2026-10-27）。
 *
 * 0.5.0～0.5.3 的存档里没有这个角色：`event/event-first.js` 的
 * `addCharacter(37)` 只在**新开一局**时执行，读档不会跑。于是一路玩下来的
 * 老档会出现「主菜单天天看到露露姆的提示，调教对象和角色详情里却没有她」。
 * 这里在读档钩子（`event/event-load.js`）里补一次，初始化步骤与开局那两处
 * 完全一致（addCharacter → add_chara_ex → init_portcflag →
 * char_body_generate_wapped）。
 *
 * 幂等：已在队直接返回 false，不重复初始化（重复 addCharacter 会清空该号数据）。
 */

const era = require('#/era-electron');
const { add_chara_ex } = require('#/chara/chara-ex');
const { char_body_generate_wapped } = require('#/chara/chara-body');
const { init_portcflag } = require('#/chara/chara-portcflag');

/** 露露姆的角色号 */
const LULUM_CID = 37;

/**
 * 确保露露姆在队。已在队时什么都不做。
 * @returns {Promise<boolean>} true = 这次真的补进去了
 */
async function ensure_lulum() {
  if (era.getAddedCharacters().includes(LULUM_CID)) {
    return false;
  }
  era.addCharacter(LULUM_CID);
  await add_chara_ex(LULUM_CID);
  init_portcflag(LULUM_CID);
  char_body_generate_wapped(LULUM_CID);
  return true;
}

module.exports = { ensure_lulum, LULUM_CID };
