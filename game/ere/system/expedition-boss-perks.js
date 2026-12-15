'use strict';

const era = require('#/era-electron');
const { can_be_campaign_boss } = require('#/utils/hero-rarity');
const { is_campaign_boss_captured } = require('#/system/campaign-roguelike');

/**
 * 10 位异界远征首领的固定真名与双阶权能元数据表（v1.2.0）
 * - 一阶权能（生擒入牢即全局激活）
 * - 二阶权能（将该首领调教至【爱慕(85)】或【淫乱(76)】后觉醒）
 *   · 内政型二阶权能（1~5：白露/克拉拉/奈菲尔/薇薇安/椿）：常驻生效
 *   · 战斗型二阶权能（6~10：梅露辛/伊丽莎白/赫尔薇尔/乌列尔/阿斯托莉亚）：须在籍且本人出战或任随行军师(exflag:9032)城内待机
 */
const EXPEDITION_BOSS_PERK_META = Object.freeze({
  1: {
    name: '白露',
    tier1_name: '【迷香迟滞】',
    tier1_desc: '侵攻遭遇战首回合敌方被催情花香麻痹，首回合反击伤害降为 0',
    tier2_name: '【百花蚀心】',
    tier2_desc: '每半日自动消解全城俘虏 40% 反感宝珠；审讯室每日额外 +1 次免金币审讯',
  },
  2: {
    name: '克拉拉',
    tier1_name: '【黑金洗钱账本】',
    tier1_desc: '侵攻战利品软上限折算率 +35%，攻城器械与工程知识采购享 85 折',
    tier2_name: '【黄金买路令】',
    tier2_desc: '要塞事件[亲自潜入]黑金买通守卫 100% 必成；每半日自动入账国库 1% 放贷利息（上限 8,000 G）',
  },
  3: {
    name: '奈菲尔',
    tier1_name: '【蜃楼惑心舞】',
    tier1_desc: '叫阵单挑事件[亲自上前处理]胜率从 20% 跃升至 80% 且免除体力折半惩罚',
    tier2_name: '【倾城倒戈】',
    tier2_desc: '勇者统兵[2]或掠夺[3]结算时，额外策反 +4 名肉便器并补充 150 只魔物兵力',
  },
  4: {
    name: '薇薇安',
    tier1_name: '【以太节能回路】',
    tier1_desc: '魔力出兵[1]与勇者掠夺[3]消耗的魔王气力从 50% 降至 25%（保留 75% 气力）',
    tier2_name: '【超导攻城齐射】',
    tier2_desc: '所有已购置的攻城器械触发双重魔导齐射，器械加成倍率 ×1.8',
  },
  5: {
    name: '椿',
    tier1_name: '【古树孢子复苏】',
    tier1_desc: '怪物进攻[0]与勇者统兵[2]出征时，古树孢子自动复活并返还 50% 消耗的魔物',
    tier2_name: '【世界树母胎】',
    tier2_desc: '每半日全军额外恢复 35% 体力与气力；要塞事件中的魔物减员惩罚减半',
  },
  6: {
    name: '梅露辛',
    tier1_name: '【海豚音破甲共振】',
    tier1_desc: '侵攻遭遇战与关隘战前 2 回合完全无视敌军 GuardLine 防御检定（100% 强制破防）',
    tier2_name: '【狂热安可曲】',
    tier2_desc: '攻击破防或气力<50%目标时会心率+40%并额外削气力',
  },
  7: {
    name: '伊丽莎白',
    tier1_name: '【真祖鲜血虹吸】',
    tier1_desc: '我方统帅造成伤害的 25% 恢复自身体力，并跨界恢复魔王本人 15% 最大气力',
    tier2_name: '【不死血棺契约】',
    tier2_desc: '统帅在遭遇战中濒死或气力归零时触发 1 次血棺替身，吸取敌军 2,500 HP 满血复活免败退',
  },
  8: {
    name: '赫尔薇尔',
    tier1_name: '【白龙脊绝对障壁】',
    tier1_desc: '遭遇战中我方统帅防御力永不衰减（免除每回合折损1/3）；要塞强攻绝不触发惨败',
    tier2_name: '【龙血重装冲锋】',
    tier2_desc: '遭遇战开战即将我方统帅 60% 防御力直接附加至攻击力面板（攻防一体）',
  },
  9: {
    name: '乌列尔',
    tier1_name: '【异端断罪火刑】',
    tier1_desc: '遭遇战每回合初降下断罪圣火，直接灼烧削减敌军 15% 当前体力与 20% 当前防御',
    tier2_name: '【苦修快感逆转】',
    tier2_desc: '气力受损减半，每次失去气力时将损失量×2转化为下回合额外攻击',
  },
  10: {
    name: '阿斯托莉亚',
    tier1_name: '【冈格尼尔/破界神威】',
    tier1_desc: '敌方每有1层护盾/增益/关键词，我方最终伤害+20%并剥除1层圣盾/削15%气力',
    tier2_name: '【诸神黄昏/神格解放】',
    tier2_desc: '全军等级锁+50，满月或越级胜出战斗经验×2',
  },
});

/** 战斗型二阶权能所属阶段（梅露辛6、伊丽莎白7、赫尔薇尔8、乌列尔9、阿斯托莉亚10） */
const COMBAT_TIER2_STAGES = Object.freeze([6, 7, 8, 9, 10]);

/**
 * 判断某阶段是否属于战斗型二阶权能（相对 1~5 内政型常驻二阶）
 * @param {number} stage 1..10
 * @returns {boolean}
 */
function is_combat_tier2_stage(stage) {
  return COMBAT_TIER2_STAGES.includes(Number(stage) || 0);
}

/**
 * 查找第 stage 图位面首领当前在城内的角色槽位 ID（未在籍返回 0）
 * @param {number} stage 1..10
 * @returns {number}
 */
function find_boss_cid_by_stage(stage) {
  const meta = EXPEDITION_BOSS_PERK_META[stage];
  if (!meta) return 0;
  const seal_slot = 360 + Number(stage);
  // 引擎/桩件环境下 `getAddedCharacters()` 可能只打印「apis has not been injected!」并返回
  // undefined（函数存在但 apis 未注入）⇒ 必须再兜一层 `|| []`，否则 for..of 直接抛
  // `added is not iterable`，把只读查询变成崩溃（_dev/probe-invasion-status 就是因此转红）。
  const added = (era.getAddedCharacters && era.getAddedCharacters()) || [];
  // 64 席随机勇者槽位包含 1..16 与 41..88，因此此处必须与 page-campaign.js 对齐为 cid > 0 && cid < 200
  // 首选：按权威标记 cflag:9387 匹配，且必须具备对应首领咒印或已首通生擒位掩码（防同名路人误触发，同时兼容真首领改爱称）
  for (const cid of added) {
    if (
      can_be_campaign_boss(cid) &&
      Number(era.get(`cflag:${cid}:9387`) || 0) === Number(stage) &&
      ((era.get(`talent:${cid}:${seal_slot}`) || 0) !== 0 ||
        is_campaign_boss_captured(stage))
    ) {
      return cid;
    }
  }
  // 兜底：仅兼容极旧存档漏写 cflag:9387 的真首领（须同时满足已生擒位掩码 + 首领咒印 + 真名）
  if (is_campaign_boss_captured(stage)) {
    for (const cid of added) {
      if (
        can_be_campaign_boss(cid) &&
        !era.get(`cflag:${cid}:9387`) &&
        (era.get(`talent:${cid}:${seal_slot}`) || 0) !== 0 &&
        (era.get(`callname:${cid}:-1`) === meta.name ||
          era.get(`callname:${cid}:-2`) === meta.name)
      ) {
        return cid;
      }
    }
  }
  return 0;
}

/**
 * 判定第 stage 图位面首领权能是否已激活（向后兼容接口）
 * - require_fallen = false：只要曾首通生擒（bitmask 置位或在籍）即激活一阶权能
 * - require_fallen = true：必须该首领当前在籍且已调教至【爱慕(85)】或【淫乱(76)】方激活二阶权能
 *
 * @param {number} stage 1..10
 * @param {boolean} [require_fallen=false] 是否要求二阶陷落觉醒
 * @returns {boolean}
 */
function has_expedition_perk(stage, require_fallen = false) {
  const s = Number(stage) || 0;
  if (require_fallen && (((era.get('cflag:0:9388') || 0) & (1 << s)) !== 0)) {
    return true;
  }
  const cid = find_boss_cid_by_stage(stage);
  if (!require_fallen) {
    return cid > 0 || is_campaign_boss_captured(stage);
  }
  if (cid <= 0) return false;
  return (
    (era.get(`cflag:${cid}:9389`) || 0) === 1 ||
    (era.get(`talent:${cid}:85`) || 0) === 1 ||
    (era.get(`talent:${cid}:76`) || 0) === 1
  );
}

/**
 * 判定第 stage 图位面首领权能在当前战斗上下文中是否实际生效（v1.2.0 远征光环收束）：
 * - 一阶权能（require_fallen = false）：解锁即全局生效；
 * - 内政型二阶权能（stage 1..5）：已觉醒即常驻生效；
 * - 战斗型二阶权能（stage 6..10）：须已觉醒、该首领当前在籍，且满足以下任一条件：
 *   1. 本人亲自出战（cid === active_leader_cid）
 *   2. 担任当前随行军师（cid === (era.get('exflag:9032') || 0)）且城内待机（cflag:1 === 0 || 7）
 *
 * @param {number} stage 1..10
 * @param {boolean} [require_fallen=false]
 * @param {number} [active_leader_cid=0] 当前出战统帅 cid
 * @returns {boolean}
 */
function is_combat_perk_active(stage, require_fallen = false, active_leader_cid = 0) {
  const s = Number(stage) || 0;
  if (!require_fallen) {
    return has_expedition_perk(s, false);
  }
  if (!has_expedition_perk(s, true)) {
    return false;
  }
  if (!is_combat_tier2_stage(s)) {
    return true;
  }
  const cid = find_boss_cid_by_stage(s);
  if (cid <= 0) {
    return false;
  }
  const leader = Number(active_leader_cid) || 0;
  if (leader > 0 && cid === leader) {
    return true;
  }
  const advisor_cid = Number(era.get('exflag:9032') || 0);
  if (advisor_cid > 0 && cid === advisor_cid) {
    const state = Number(era.get(`cflag:${cid}:1`) || 0);
    return state === 0 || state === 7;
  }
  return false;
}

/**
 * 汇总当前已激活的全部远征首领一阶/二阶权能标签，供侵攻主界面与远征图鉴展示
 * @returns {string[]}
 */
function get_active_expedition_perk_badges() {
  const badges = [];
  for (let s = 1; s <= 10; s += 1) {
    const meta = EXPEDITION_BOSS_PERK_META[s];
    if (has_expedition_perk(s, true)) {
      badges.push(`★${meta.name}${meta.tier2_name}`);
    } else if (has_expedition_perk(s, false)) {
      badges.push(`✦${meta.name}${meta.tier1_name}`);
    }
  }
  return badges;
}

/**
 * 获取单个远征首领的权能状态说明行（用于图鉴与个人面板展示）
 * @param {number} stage 1..10
 * @returns {{ tier1_line: string, tier2_line: string }}
 */
function get_boss_perk_status_lines(stage) {
  const meta = EXPEDITION_BOSS_PERK_META[stage];
  if (!meta) return { tier1_line: '', tier2_line: '' };
  const t1_on = has_expedition_perk(stage, false);
  const t2_on = has_expedition_perk(stage, true);
  const t2_scope = is_combat_tier2_stage(stage) ? '（战斗型：本人出战或任军师待机生效）' : '（内政型：常驻）';
  return {
    tier1_line: `${t1_on ? '✓[已激活]' : '[生擒解锁]'} 一阶权能${meta.tier1_name}：${meta.tier1_desc}`,
    tier2_line: `${t2_on ? '★[已觉醒]' : '[爱慕/淫乱解锁]'} 二阶觉醒${meta.tier2_name}${t2_scope}：${meta.tier2_desc}`,
  };
}

module.exports = {
  EXPEDITION_BOSS_PERK_META,
  COMBAT_TIER2_STAGES,
  is_combat_tier2_stage,
  find_boss_cid_by_stage,
  has_expedition_perk,
  is_combat_perk_active,
  get_active_expedition_perk_badges,
  get_boss_perk_status_lines,
};
