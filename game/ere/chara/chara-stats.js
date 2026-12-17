/**
 * @file 角色数值的通用变动与识别函数（issue #332）。
 *
 */

const era = require('#/era-electron');
const { chara } = require('#/facade/chara');
const { chara_callname } = require('#/utils/callname-utils');

// 银行结算和首领剧情共用同一份熟练度读数；读取角色数值不应加载结算或剧情。
// PTJ.ERB 的职种扫描区间为 [400, 450)，当前十种职种使用 CFLAG:1700–1709。
const PTJ_SLOT_START = 400;
const PTJ_SLOT_END = 450;
const PTJ_MASTERY_SLOT_BASE = 1700;

function ptj_mastery_slot(job) {
  return PTJ_MASTERY_SLOT_BASE + (job - PTJ_SLOT_START);
}

/** 读取原有槽值，熟练度上限仍由打工结算在写入时处理。 */
function ptj_mastery(cid, job) {
  if (!Number.isInteger(job) || job < PTJ_SLOT_START || job >= PTJ_SLOT_END) {
    return 0;
  }
  return era.get(`cflag:${cid}:${ptj_mastery_slot(job)}`) || 0;
}

/**
 * karma：增减善恶值；魂缚角色不变，结果钳在 [-200, 200]。
 * @param {number} cid 角色 ID
 * @param {number} delta 增减量
 * @returns {number} 恒 0
 */
function karma(cid, delta) {
  if (chara(cid).stronghold.魂缚) {
    return 0;
  }
  const value = chara(cid).chara.善恶值 + delta; // CFLAG:151 善恶值
  chara(cid).chara.善恶值 = Math.max(-200, Math.min(200, value));
  return 0;
}

/**
 * faith：增减信仰值；魂缚角色不变，结果钳在 [0, 100]。
 * @param {number} cid 角色 ID
 * @param {number} delta 增减量
 * @returns {number} 恒 0
 */
function faith(cid, delta) {
  if (chara(cid).stronghold.魂缚) {
    return 0;
  }
  const value = (era.get(`cflag:${cid}:152`) || 0) + delta; // CFLAG:152 信仰
  era.set(`cflag:${cid}:152`, Math.max(0, Math.min(100, value)));
  return 0;
}

/**
 * chara_lv_check：战斗经验跌到零以下时降一级并同步战斗四维。
 * @param {number} cid 角色 ID
 * @returns {Promise<number>} 恒 0
 */
async function chara_lv_check(cid) {
  if (chara(cid).dungeon.战斗经验 >= 0) {
    return 0;
  }

  const view = chara(cid);
  const level = (era.get(`cflag:${cid}:9`) || 0) - 1; // CFLAG:9 等级
  era.set(`cflag:${cid}:9`, level);
  view.dungeon.战斗经验 = level * 10; // EXP:80 = 等级 * 10
  view.dungeon.攻击力 -= 1; // CFLAG:11 攻击力
  view.dungeon.防御力 -= 1; // CFLAG:12 防御力
  view.chara.基础攻击 -= 1; // CFLAG:13 基础攻击
  view.chara.基础防御 -= 1; // CFLAG:14 基础防御

  if (((era.get('flag:5') || 0) & 32) !== 0) {
    await era.printAndWait(`${chara_callname(cid)}下降了一级`);
  }
  return 0;
}

/**
 * chara_id_output：按经历、首个性格与家族构成生成角色识别号。
 *
 * 编码与 `chara-family.js` 的 `search_family` 解码是一对：千位段 = 「性格
 * TALENT 号 - 160」（160 号慈爱 → 0 槽，171 号村娘Ｂ → 11 槽），解码侧
 * `+ 160` 还原。**这里不要再做 `- 1`**：那会把每个性格整体错一位，令
 * `search_family` 永远查不到配偶——0.5.1–0.5.5 的「奴隶和奴隶结婚后
 * 目前对象显示无、婚后生活只写『和奴隶』」即此（0.5.6 修）。
 * @param {number} cid 角色 ID
 * @returns {number} 生成的识别号
 */
function chara_id_output(cid) {
  let result = (era.get(`talent:${cid}:315`) || 0) * 10; // 成为勇者前的生活
  let personality = 179;
  for (let index = 160; index < 179; index += 1) {
    if (era.get(`talent:${cid}:${index}`)) {
      personality = index;
      break;
    }
  }
  result += (personality - 160) * 1000;
  result += (era.get(`talent:${cid}:320`) || 0) * 100000; // 家族构成
  return result;
}

module.exports = {
  karma, faith, chara_lv_check, chara_id_output,
  PTJ_SLOT_START, PTJ_SLOT_END, ptj_mastery_slot, ptj_mastery,
};
