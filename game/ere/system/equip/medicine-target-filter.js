/**
 * @file 药品与服务类的「城内需要角色」自动筛选器（#107 商店与 #500 宝库共用）。
 *
 * 保持只读与纯数据聚合：不引用 page-item-shop.js（避免与宝库测试桩产生循环或耦合）。
 */

'use strict';

const era = require('#/era-electron');
const { chara_callname } = require('#/utils/callname-utils');

const MEDICINE_ITEM_IDS = Object.freeze([29, 30, 31, 33, 40, 41, 45]);

const PARASITE_TALENTS = [
  [190, '私处产卵'],
  [191, '直肠产卵'],
  [192, '蠕虫'],
  [193, '肛门虫'],
];

const SEMEN_POOL_CFLAGS = [101, 103, 104, 105, 106, 107, 108];

function safe_wish_mark() {
  try {
    return require('#/system/train/wish-mark');
  } catch (_) {
    return {
      can_engrave: (cid) => (era.get(`portcflag:${cid}:淫纹时计`) || 0) === 0 && (era.get(`mark:${cid}:5`) || 0) < 5,
      yin_level: (cid) => era.get(`portcflag:${cid}:淫纹等级`) || era.get(`mark:${cid}:5`) || 0,
      yin_timer: (cid) => era.get(`portcflag:${cid}:淫纹时计`) || 0,
      get_engraved_sites: () => [],
    };
  }
}

function safe_sort_unique_first(cids) {
  try {
    const { sort_unique_first } = require('#/chara/chara-category');
    if (typeof sort_unique_first === 'function') {
      return sort_unique_first(cids);
    }
  } catch (_) {
    // 回退按 ID 升序
  }
  return cids.slice().sort((a, b) => a - b);
}

/**
 * 判断角色是否为当前城内可接受药品/服务的存活目标。
 * 排除未加入、模板占位槽、阵亡、除名、侵攻中、示众、被掳走及外派远征人员。
 *
 * @param {number} cid
 * @returns {boolean}
 */
function is_castle_living_target(cid) {
  if (!Number.isInteger(cid) || cid < 0) return false;
  if ((era.get(`base:${cid}:0`) || 0) < 1) return false;
  if (cid === 0) return true;
  if (
    cid >= 200 &&
    !(cid >= 201 && cid <= 210) &&
    (era.get(`talent:${cid}:220`) || 0) === 0 &&
    (era.get(`cflag:${cid}:9387`) || 0) === 0
  ) {
    return false;
  }
  const st = era.get(`cflag:${cid}:1`) ?? 0;
  if (st === -1 || st === 1 || st === 2 || st === 8 || st === 9 || st === 12) {
    return false;
  }
  return true;
}

/**
 * 返回所有城内存活目标（魔王 0 号置顶，其余按专属优先顺序排列）。
 *
 * @returns {number[]}
 */
function get_castle_living_targets() {
  const added = typeof era.getAddedCharacters === 'function' ? era.getAddedCharacters() : [];
  const living = added.filter((cid) => is_castle_living_target(cid));
  const hasMaster = living.includes(0);
  const others = safe_sort_unique_first(living.filter((cid) => cid !== 0));
  return hasMaster ? [0, ...others] : others;
}

/**
 * 评估单个角色对指定药品/服务的需求状态、面板展示摘要与防呆拦截文案。
 *
 * @param {number} item_id
 * @param {number} cid
 * @returns {{ cid: number, needed: boolean, statusText: string, rejectReason: string, sortScore: number }}
 */
function evaluate_medicine_target(item_id, cid) {
  const name = chara_callname(cid);
  const itemName = era.get(`itemname:${item_id}`) || `道具${item_id}`;

  if (item_id === 29) {
    const tags = PARASITE_TALENTS.filter(
      ([tid]) => (era.get(`talent:${cid}:${tid}`) || 0) !== 0,
    ).map(([, label]) => label);
    const needed = tags.length > 0;
    return {
      cid,
      needed,
      statusText: needed ? `寄生：[${tags.join('/')}]` : '无寄生',
      rejectReason: needed ? '' : `${name}当前没有被虫寄生，无需使用${itemName}`,
      sortScore: tags.length,
    };
  }

  if (item_id === 30) {
    const hp = era.get(`base:${cid}:0`) || 0;
    const max = era.get(`maxbase:${cid}:0`) || 0;
    const missing = Math.max(0, max - hp);
    const needed = max > 0 && hp < max;
    return {
      cid,
      needed,
      statusText: missing > 0 ? `体力 ${hp}/${max}（缺-${missing}）` : `体力已满 ${hp}/${max}`,
      rejectReason: hp >= max ? `${name}的体力已经达到了最大值` : '',
      sortScore: missing,
    };
  }

  if (item_id === 31) {
    const juel = era.get(`juel:${cid}:100`) || 0;
    const needed = juel >= 1;
    const palamName = era.get('palamname:100') ?? '';
    return {
      cid,
      needed,
      statusText: needed ? `否定宝珠 ${juel}→${Math.trunc(juel / 2)}` : '否定宝珠 0',
      rejectReason: needed ? '' : `${name}的${palamName}宝珠已经不能再减少了`,
      sortScore: juel,
    };
  }

  if (item_id === 33) {
    const life = era.get(`base:${cid}:10`) || 0;
    const love = era.get(`talent:${cid}:85`) || 0;
    const needed = life > 0 && love !== 0;
    let statusText = '已无限寿';
    if (life > 0) {
      statusText = love !== 0 ? `剩余寿命 ${life}天` : `寿命 ${life}天（缺爱慕）`;
    }
    return {
      cid,
      needed,
      statusText,
      rejectReason: needed ? '' : `${name}已经不受寿命限制了`,
      sortScore: needed ? Math.max(1, 10000 - life) : 0,
    };
  }

  if (item_id === 40) {
    const preg = (era.get(`talent:${cid}:153`) || 0) !== 0;
    const nurse = (era.get(`talent:${cid}:154`) || 0) !== 0;
    const used = (era.get(`cflag:${cid}:109`) || 0) !== 0;
    const male = (era.get(`talent:${cid}:122`) || 0) !== 0;
    const abn = (era.get(`talent:${cid}:340`) || 0) !== 0;
    const immature = (era.get(`talent:${cid}:135`) || 0) !== 0;
    const hasSemen = SEMEN_POOL_CFLAGS.some(
      (idx) => (era.get(`cflag:${cid}:${idx}`) || 0) > 0,
    );
    const needed = !preg && !nurse && !used && !immature && (!male || abn);

    let statusText = hasSemen ? '已有内射记录·可服' : '可服药';
    if (preg) statusText = '怀孕中';
    else if (nurse) statusText = '育儿中';
    else if (used) statusText = '今日已服';
    else if (immature) statusText = '未熟';
    else if (male && !abn) statusText = '男性';

    let rejectReason = '';
    if (preg) rejectReason = `怀孕中的${name}不能使用${itemName}`;
    else if (nurse) rejectReason = `育儿中的${name}不能使用${itemName}`;
    else if (used) rejectReason = `${name}今日已使用过${itemName}，换日后才会失效，无需重复服用`;

    return {
      cid,
      needed,
      statusText,
      rejectReason,
      sortScore: needed ? (hasSemen ? 2 : 1) : 0,
    };
  }

  if (item_id === 41) {
    const hair = era.get(`talent:${cid}:311`) || 0;
    const smooth = (era.get(`talent:${cid}:125`) || 0) !== 0;
    const needed = hair <= 200;
    return {
      cid,
      needed,
      statusText: needed
        ? `${smooth ? '[白虎] ' : ''}阴毛上限 ${hair}/200`
        : `阴毛上限 ${hair}（已达上限）`,
      rejectReason: needed ? '' : `${name}的阴毛生长极限已达上限，无需再使用${itemName}`,
      sortScore: needed ? (smooth ? 500 : 0) + Math.max(0, 201 - hair) : 0,
    };
  }

  if (item_id === 45) {
    const { can_engrave, yin_level, yin_timer, get_engraved_sites } = safe_wish_mark();
    const lv = yin_level(cid);
    const timer = yin_timer(cid);
    const ok = Boolean(can_engrave(cid));
    const sites = typeof get_engraved_sites === 'function' ? get_engraved_sites(cid) : [];
    const siteCount = sites.length;
    let statusText;
    if (ok) {
      if (lv === 0) {
        statusText = '未刻绘（首次→Lv.2，可选部位打底）';
      } else if (lv < 5) {
        statusText = `淫纹 Lv.${lv}→Lv.${Math.min(5, lv + 1)}（已打底 ${siteCount}/13 处）`;
      } else {
        statusText = `淫纹 Lv.${lv}（可继续打底 ${siteCount}/13 处）`;
      }
    } else if (timer > 0) {
      statusText = `定型中（剩余 ${timer} 天，已打底 ${siteCount}/13 处）`;
    } else {
      statusText =
        cid === 0
          ? '13/13 处已全部打底（请在能力提升页耗淫魔精粹与金币深化）'
          : '13/13 处已全部打底（请在能力提升页耗宝珠深化）';
    }
    return {
      cid,
      needed: ok,
      statusText,
      rejectReason: '',
      sortScore: ok ? Math.max(1, 10 - lv) : 0,
    };
  }

  return {
    cid,
    needed: true,
    statusText: '',
    rejectReason: '',
    sortScore: 0,
  };
}

/**
 * 筛选并排序城内需要指定药品的角色列表。
 *
 * @param {number} item_id
 * @param {number[]|null} [candidate_cids=null]
 */
function filter_medicine_targets(item_id, candidate_cids = null) {
  const allTargets = Array.isArray(candidate_cids)
    ? candidate_cids.slice()
    : get_castle_living_targets();
  const allEntries = allTargets.map((cid) => evaluate_medicine_target(item_id, cid));
  const entryMap = new Map(allEntries.map((entry) => [entry.cid, entry]));
  const neededEntries = allEntries
    .filter((entry) => entry.needed)
    .sort((a, b) => b.sortScore - a.sortScore);
  const neededTargets = neededEntries.map((entry) => entry.cid);
  return {
    allTargets,
    neededTargets,
    allEntries,
    neededEntries,
    entryMap,
  };
}

/**
 * 生成商店货架与宝库按钮使用的「当前需要人数/名单」摘要。
 *
 * @param {number} item_id
 */
function get_medicine_need_summary(item_id) {
  if (!MEDICINE_ITEM_IDS.includes(item_id)) {
    return { count: 0, names: [], preview: '', badgeText: '', tooltipLine: '' };
  }
  const { neededEntries } = filter_medicine_targets(item_id);
  const count = neededEntries.length;
  const names = neededEntries.map((e) =>
    e.cid === 0 ? `魔王(${chara_callname(0)})` : chara_callname(e.cid),
  );
  const preview =
    names.length > 0
      ? `${names.slice(0, 3).join('、')}${names.length > 3 ? ` 等${names.length}人` : ''}`
      : '';
  const badgeText = count > 0 ? `${count}人需要` : '无人需要';
  const tooltipLine =
    count > 0
      ? `当前需要：${count}人（${preview}）`
      : '当前城内暂无需要此物品的角色';
  return { count, names, preview, badgeText, tooltipLine };
}

module.exports = {
  MEDICINE_ITEM_IDS,
  is_castle_living_target,
  get_castle_living_targets,
  evaluate_medicine_target,
  filter_medicine_targets,
  get_medicine_need_summary,
};
