/**
 * @file 穿环指令（COM87）部位位域 p 与本回合操作态的跨模块存活态。
 *
 * 口上（kojo_message_com 的 SELECTCOM == 87 分支）与指令本体 com87 共用同一份。
 * cflag:<cid>:7 低 7 位（0x7f）表示当前佩戴中的孔位，高位（p * 128）表示历史曾穿孔记录。
 */
const piercing_state = {
  p: 0,
  cid: -1,
  removing: false,
  reinsert: false,
  wornCount: 0,
};

const PIERCING_PART_KEYS = Object.freeze({
  1: 'nipple',
  2: 'navel',
  4: 'labia',
  8: 'clit',
  16: 'tongue',
  32: 'lip',
  64: 'nose',
});

function get_piercing_part_key(p = piercing_state.p) {
  return PIERCING_PART_KEYS[p] || '';
}

function get_piercing_part_label(p = piercing_state.p, cid = piercing_state.cid) {
  if (p === 1) return '乳头';
  if (p === 2) return '肚脐';
  if (p === 4) return '阴唇';
  if (p === 8) {
    if (cid > 0) {
      try {
        const era = require('#/era-electron');
        if (era.get(`talent:${cid}:121`) || era.get(`talent:${cid}:122`)) {
          return '阴茎';
        }
      } catch (_) {
        // 独立无头调用无 era 实例时回落阴蒂
      }
    }
    return '阴蒂';
  }
  if (p === 16) return '舌头';
  if (p === 32) return '嘴唇';
  if (p === 64) return '鼻子';
  return '穿孔处';
}

/** 仅统计 cflag:<cid>:7 低 7 位（当前实际佩戴中的环数），排除高位历史位（p * 128）。 */
function count_worn_piercings(cid) {
  if (!(cid > 0)) return 0;
  const era = require('#/era-electron');
  let w = (era.get(`cflag:${cid}:7`) || 0) & 0x7f;
  let cnt = 0;
  while (w > 0) {
    cnt += w & 1;
    w >>= 1;
  }
  return cnt;
}

module.exports = {
  piercing_state,
  PIERCING_PART_KEYS,
  get_piercing_part_key,
  get_piercing_part_label,
  count_worn_piercings,
};
