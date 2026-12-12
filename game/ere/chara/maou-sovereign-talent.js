/**
 * @file 魔王专属第 4 页：【魔王霸权天赋树（三系·三阶·每阶二选一）与固有权能觉醒条件】（v0.8.1 重构版）。
 *
 * 设计架构：
 *   1. 三大派系（深渊支配系 / 黑曜王权系 / 万魔统帅系），每系分 I 阶（1点）➔ II 阶（1点）➔ III 阶（2点）；
 *   2. 纵向树状递进解锁：必须先点亮本系第 I 阶（A 或 B），方可解锁第 II 阶；点亮第 II 阶后方可解锁第 III 阶；
 *   3. 横向同阶 A/B 二选一互斥：每阶提供两个流派方向截然不同但强度对称的抉择，点亮其中之一后同阶另一分支互斥锁定，如需更换需消耗 5000 G 洗点重置；
 *   4. 单系满阶耗 4 点（1+1+2），三系全满共 12 点，与霸权点获取总上限（12点）严丝合缝；
 *   5. 彻底清除开发者视角术语，采用五色语义高对比度树状排版。
 *
 * 存档槽位：
 *   - cflag:0:9390 : 已点亮的魔王霸权天赋位掩码（bit 1..18 对应 18 个节点，bit 20 对应魔宫霸主尊号）
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { change_screen } = require('#/page/components/screen-change');
const { is_summoned_monster } = require('#/chara/chara-category');
const { pad_display } = require('#/utils/display-width');

const SLOT_SOVEREIGN_MASK = 9390;
const RESPEC_COST = 5000;

/**
 * 动态洗点费用：Lv.25 以下维持 5,000 G，中后期按魔王等级×200（封顶 80,000 G）防止零成本频繁切天赋。
 */
function get_respec_cost() {
  const lv = era.get('cflag:0:9') || 1;
  return Math.min(80000, Math.max(RESPEC_COST, Math.floor(lv * 200)));
}

const COLOR = {
  gold: '#ffd700',      // 区块标题 / 王权主轴
  cyan: '#7ec8ff',      // 实体名称 / 可点亮节点
  green: '#66ff99',     // 正向收益 / 已点亮生效
  orange: '#ffb366',    // 消耗代价 / 前置门槛
  red: '#ff6b6b',       // 警示 / 点数不足
  gray: '#b0bec5',      // 辅助说明 / 指引文字
  dim: '#6e7a85',       // 未解锁 / 互斥置灰
};

const ROMAN_TIER = { 1: 'I', 2: 'II', 3: 'III' };

function strip_ui_parens(text) {
  return String(text || '')
    .replace(/\s*[（(]\s*([^）)]*)\s*[）)]/g, (_, inner) => (inner ? ` · ${inner}` : ''))
    .replace(/\s+·\s+([，。；：｜])/g, '$1');
}

/**
 * 三系 × 三阶 × A/B 二选一（共 18 个节点）。
 * group = 1..9（同 group 的 A/B 节点互斥，id = 1..18）。
 */
const SOVEREIGN_TALENTS = [
  // ══════════════════ 第一系：深渊支配系（调教 · 攻心） ══════════════════
  {
    id: 1,
    code: '1A',
    group: 1,
    choice: 'A',
    sibling_id: 2,
    branch: 'dominion',
    branch_name: '深渊支配系（调教/攻心）',
    tier: 1,
    cost: 1,
    name: '魔眼威压',
    style_tag: '牢房攻心流',
    short: '审讯破防+35%/每日首审0动',
    desc: '地牢审讯削减心防与获得恭顺宝珠提升 +35%，且每日首次执行地牢审讯不消耗半日行动（0动攻心）。',
    color_parts: [
      { content: '地牢审讯削减心防与恭顺宝珠 ', color: COLOR.gray },
      { content: '+35%', color: COLOR.green },
      { content: '，每日首次审讯 ', color: COLOR.gray },
      { content: '不耗半日行动', color: COLOR.green },
    ],
  },
  {
    id: 2,
    code: '1B',
    group: 1,
    choice: 'B',
    sibling_id: 1,
    branch: 'dominion',
    branch_name: '深渊支配系（调教/攻心）',
    tier: 1,
    cost: 1,
    name: '蚀心低语',
    style_tag: '直接调教流',
    short: '反感宝珠-25%/体力损耗减轻15%',
    desc: '正式调教结算自动抹除 25% 反感宝珠，且受方每回合体力损耗减轻 15%（单场可多调教数回合）。',
    color_parts: [
      { content: '正式调教结算自动抹除 ', color: COLOR.gray },
      { content: '25% 反感宝珠', color: COLOR.green },
      { content: '，且受方每回合体力损耗减轻 ', color: COLOR.gray },
      { content: '15%', color: COLOR.green },
      { content: '（单场可多调教数回合）', color: COLOR.gray },
    ],
  },
  {
    id: 3,
    code: '2A',
    group: 2,
    choice: 'A',
    sibling_id: 4,
    branch: 'dominion',
    branch_name: '深渊支配系（调教/攻心）',
    tier: 2,
    cost: 1,
    name: '极乐烙印',
    style_tag: '快感淫乱流',
    short: '快感欲情+25%/回气+2%超载175%',
    desc: '正式调教结算时四感快感与欲情宝珠获取 +25%（单场上限放宽至 3,000），对象每次绝顶额外回充魔王 2% 最大气力，且魔王魔力超载上限由 150% 提升至 175%。',
    color_parts: [
      { content: '调教结算快感与欲情宝珠 ', color: COLOR.gray },
      { content: '+25%', color: COLOR.green },
      { content: '，高潮额外回充 ', color: COLOR.gray },
      { content: '2%最大气力/超载上限175%', color: COLOR.green },
    ],
  },
  {
    id: 4,
    code: '2B',
    group: 2,
    choice: 'B',
    sibling_id: 3,
    branch: 'dominion',
    branch_name: '深渊支配系（调教/攻心）',
    tier: 2,
    cost: 1,
    name: '王座眷恋',
    style_tag: '顺从代培流',
    short: '恭顺屈服+25%/特训-1天/辅经+30%',
    desc: '正式调教结算时恭顺与屈服宝珠获取 +25%（单场上限 3,000）、调教辅助实战经验 +30%，且实验室洗脑与闭关特训费用 -25%、闭关耗时缩短 1 天（最低 1 天）。',
    color_parts: [
      { content: '恭顺屈服宝珠 ', color: COLOR.gray },
      { content: '+25%', color: COLOR.green },
      { content: '、调教辅经 ', color: COLOR.gray },
      { content: '+30%', color: COLOR.green },
      { content: '，特训费用-25%且闭关 ', color: COLOR.gray },
      { content: '-1天', color: COLOR.green },
    ],
  },
  {
    id: 5,
    code: '3A',
    group: 3,
    choice: 'A',
    sibling_id: 6,
    branch: 'dominion',
    branch_name: '深渊支配系（调教/攻心）',
    tier: 3,
    cost: 2,
    name: '深渊狂宴',
    style_tag: '精粹战姬流',
    short: '多重高潮精粹+1/共鸣伤上限+15%',
    desc: '调教触发三重以上绝顶额外凝结 +1 滴【淫魔精粹】（六重以上 +2 滴），且全军调教战力共鸣增伤上限突破 +15%（60%➔75%）。',
    color_parts: [
      { content: '三重以上高潮额外凝结 ', color: COLOR.gray },
      { content: '淫魔精粹+1', color: COLOR.green },
      { content: '，全军调教战力共鸣增伤上限突破 ', color: COLOR.gray },
      { content: '+15%', color: COLOR.green },
    ],
  },
  {
    id: 6,
    code: '3B',
    group: 3,
    choice: 'B',
    sibling_id: 5,
    branch: 'dominion',
    branch_name: '深渊支配系（调教/攻心）',
    tier: 3,
    cost: 2,
    name: '万魔寝宫',
    style_tag: '后宫祝福流',
    short: '全城日回20%体气/伴侣祝福总值×1.5',
    desc: '全城所有己方眷属（含打工与迎击归城）每日换日额外恢复 20% 体力与气力，且四位后方伴侣【营地祝福】的最终总效果（含成长加成）整体提升 ×1.50。',
    color_parts: [
      { content: '全城眷属每日额外恢复 ', color: COLOR.gray },
      { content: '20%体气', color: COLOR.green },
      { content: '，后方伴侣营地祝福总效果 ', color: COLOR.gray },
      { content: '×1.50（含成长上限）', color: COLOR.green },
    ],
  },

  // ══════════════════ 第二系：黑曜王权系（内政 · 财阀） ══════════════════
  {
    id: 7,
    code: '4A',
    group: 4,
    choice: 'A',
    sibling_id: 8,
    branch: 'governance',
    branch_name: '黑曜王权系（内政/财阀）',
    tier: 1,
    cost: 1,
    name: '魔界税制',
    style_tag: '财政买级流',
    short: '周税+40%含人头税/买级费-12%',
    desc: '每 7 日发税日据点总税收提升 +40% 且按城内眷属数加发人头岁税，同时全军【金币买级 / 经验灌注】费用全面减免 12%。',
    color_parts: [
      { content: '每 7 日据点总税收 ', color: COLOR.gray },
      { content: '+40%（含人头岁税）', color: COLOR.green },
      { content: '，全军金币买级费用 ', color: COLOR.gray },
      { content: '-12%', color: COLOR.green },
    ],
  },
  {
    id: 8,
    code: '4B',
    group: 4,
    choice: 'B',
    sibling_id: 7,
    branch: 'governance',
    branch_name: '黑曜王权系（内政/财阀）',
    tier: 1,
    cost: 1,
    name: '军需统筹',
    style_tag: '基建铁匠流',
    short: '装备强化/设施扩建/陷阱费-20%',
    desc: '衣橱与铁匠铺强化武器/防具/戒指费用、地下城设施建造与扩建费用，陷阱购置费用全面减免 20%。',
    color_parts: [
      { content: '铁匠铺武器/防具/戒指强化费、地下城设施扩建与陷阱购置费全面 ', color: COLOR.gray },
      { content: '-20%', color: COLOR.green },
    ],
  },
  {
    id: 9,
    code: '5A',
    group: 5,
    choice: 'A',
    sibling_id: 10,
    branch: 'governance',
    branch_name: '黑曜王权系（内政/财阀）',
    tier: 2,
    cost: 1,
    name: '销金魔窟',
    style_tag: '诱敌拔毛流',
    short: '迷宫消费+25%/生擒全额充公',
    desc: '地下城商店街、娼馆街、黄金赌场、魅魔温泉的勇者消费收益 +25%，且生擒勇者时搜刮其随身现金与战利品的比例由 50% 提升至 100%（全额没收）。',
    color_parts: [
      { content: '地下城商业/娼馆/赌场/温泉消费收益 ', color: COLOR.gray },
      { content: '+25%', color: COLOR.green },
      { content: '，生擒勇者充公随身财物比例 ', color: COLOR.gray },
      { content: '100%（全额没收）', color: COLOR.green },
    ],
  },
  {
    id: 10,
    code: '5B',
    group: 5,
    choice: 'B',
    sibling_id: 9,
    branch: 'governance',
    branch_name: '黑曜王权系（内政/财阀）',
    tier: 2,
    cost: 1,
    name: '炉火神工',
    style_tag: '工坊增产流',
    short: '炼金+20%金且35%加产1件/采集+25%',
    desc: '炼金工坊单炉金币收益 +20%，自动炼成有 35% 概率额外产出首件成品。重复神装也按魔炉残响结算，同炉最多返 1 枚精粹。四大魔导采集园每日素材与岁币产出 +25%。',
    color_parts: [
      { content: '单炉炼金金币 ', color: COLOR.gray },
      { content: '+20%，35% 加产 1 件（重复神装分解）', color: COLOR.green },
      { content: '，四大采集园素材与岁币 ', color: COLOR.gray },
      { content: '+25%', color: COLOR.green },
    ],
  },
  {
    id: 11,
    code: '6A',
    group: 6,
    choice: 'A',
    sibling_id: 12,
    branch: 'governance',
    branch_name: '黑曜王权系（内政/财阀）',
    tier: 3,
    cost: 2,
    name: '黑金霸权',
    style_tag: '黑市财阀流',
    short: '威望红利/奴隶录像+25%/打工+15%',
    desc: '每逢发税日额外获【威望×15 G】议会红利与 +3 威望，且贩卖奴隶与水晶球录像收益 +25%、打工班次工资 +15%。',
    color_parts: [
      { content: '每 7 日发税日获 ', color: COLOR.gray },
      { content: '威望×15G 红利与威望+3', color: COLOR.green },
      { content: '，奴隶与录像售出 ', color: COLOR.gray },
      { content: '+25%', color: COLOR.green },
      { content: '、打工工资 ', color: COLOR.gray },
      { content: '+15%', color: COLOR.green },
    ],
  },
  {
    id: 12,
    code: '6B',
    group: 6,
    choice: 'B',
    sibling_id: 11,
    branch: 'governance',
    branch_name: '黑曜王权系（内政/财阀）',
    tier: 3,
    cost: 2,
    name: '万象大釜',
    style_tag: '终极炼金流',
    short: '每日+2炉/炼金+25%金/大成功+20%',
    desc: '炼金工坊每日自动炼成 +2 炉/日、单炉炼金金币额外 +25%、大成功率 +20%，且每日额外返还 2 份高阶以太/树液素材。',
    color_parts: [
      { content: '炼金每日 ', color: COLOR.gray },
      { content: '+2炉/金币+25%/大成功+20%', color: COLOR.green },
      { content: '，每日返还 ', color: COLOR.gray },
      { content: '2份高阶素材', color: COLOR.green },
    ],
  },

  // ══════════════════ 第三系：万魔统帅系（督战 · 军略） ══════════════════
  {
    id: 13,
    code: '7A',
    group: 7,
    choice: 'A',
    sibling_id: 14,
    branch: 'warfare',
    branch_name: '万魔统帅系（督战/军略）',
    tier: 1,
    cost: 1,
    name: '黑曜战旗',
    style_tag: '地城迎击流',
    short: '迎击攻防+12%/战后回血10%',
    desc: '驻守地下城执行【迎击】任务的眷属与魔物从者，实战攻击与防御提升 +12%，且迎击战胜后额外恢复 10% 体力。',
    color_parts: [
      { content: '地下城【迎击】驻防部队实战攻防 ', color: COLOR.gray },
      { content: '+12%', color: COLOR.green },
      { content: '，迎击获胜后额外恢复 ', color: COLOR.gray },
      { content: '10% 最大体力', color: COLOR.green },
    ],
  },
  {
    id: 14,
    code: '7B',
    group: 7,
    choice: 'B',
    sibling_id: 13,
    branch: 'warfare',
    branch_name: '万魔统帅系（督战/军略）',
    tier: 1,
    cost: 1,
    name: '破界锋镝',
    style_tag: '远征要塞流',
    short: '远征攻防+12%/跨级容差+5/战后回10%',
    desc: '【异界远征】与【圣灵要塞】出战主力攻防 +12%，跨级压制免伤容差由 10 级放宽至 15 级，每场胜后全队恢复 10% 体气，且督战与传送耗气 -40%。',
    color_parts: [
      { content: '远征/要塞主力攻防 ', color: COLOR.gray },
      { content: '+12%/跨级容差+5级', color: COLOR.green },
      { content: '，战后全队回 ', color: COLOR.gray },
      { content: '10%体气（督战耗气-40%）', color: COLOR.green },
    ],
  },
  {
    id: 15,
    code: '8A',
    group: 8,
    choice: 'A',
    sibling_id: 16,
    branch: 'warfare',
    branch_name: '万魔统帅系（督战/军略）',
    tier: 2,
    cost: 1,
    name: '噬魂防线',
    style_tag: '魔物陷阱流',
    short: '魔物+15%/陷阱+25%/每层削勇者3%',
    desc: '地下城驻防魔物攻防 +15%、迷宫陷阱杀伤 +25%，且入侵勇者每深入迷宫 1 层，实战攻防额外削弱 3%（上限削弱 21%）。',
    color_parts: [
      { content: '驻防魔物 ', color: COLOR.gray },
      { content: '+15%', color: COLOR.green },
      { content: '、陷阱杀伤 ', color: COLOR.gray },
      { content: '+25%', color: COLOR.green },
      { content: '，勇者每深入1层攻防 ', color: COLOR.gray },
      { content: '-3%（上限21%）', color: COLOR.green },
    ],
  },
  {
    id: 16,
    code: '8B',
    group: 8,
    choice: 'B',
    sibling_id: 15,
    branch: 'warfare',
    branch_name: '万魔统帅系（督战/军略）',
    tier: 2,
    cost: 1,
    name: '战地统御',
    style_tag: '战姬精英流',
    short: '战斗经验+25%/战技触发率+10%',
    desc: '麾下眷属在迎击、远征与大地图侵略中获得的战斗经验提升 +25%，且三层职业战技与必杀技触发概率额外 +10%。',
    color_parts: [
      { content: '迎击与远征获得战斗经验 ', color: COLOR.gray },
      { content: '+25%', color: COLOR.green },
      { content: '，三层职业战技与专属必杀触发率额外 ', color: COLOR.gray },
      { content: '+10%', color: COLOR.green },
    ],
  },
  {
    id: 17,
    code: '9A',
    group: 9,
    choice: 'A',
    sibling_id: 18,
    branch: 'warfare',
    branch_name: '万魔统帅系（督战/军略）',
    tier: 3,
    cost: 2,
    name: '王座神威',
    style_tag: '士气崩解流',
    short: '勇者气力-15%/活捉直赋顺从2屈服1',
    desc: '入侵勇者开战气力直接削减 15%（9层削 25%），且触发【士气崩溃】无伤活捉时宝珠翻倍、额外获充公赏金，并使俘虏入狱直带顺从 Lv.2 与屈服刻印 Lv.1！',
    color_parts: [
      { content: '勇者开战气力削 ', color: COLOR.gray },
      { content: '15%（9层25%）', color: COLOR.green },
      { content: '，士气崩溃活捉宝珠×2、赏金+直赋 ', color: COLOR.gray },
      { content: '顺从Lv2/屈服Lv1', color: COLOR.green },
    ],
  },
  {
    id: 18,
    code: '9B',
    group: 9,
    choice: 'B',
    sibling_id: 17,
    branch: 'warfare',
    branch_name: '万魔统帅系（督战/军略）',
    tier: 3,
    cost: 2,
    name: '万魔远征',
    style_tag: '四界征服流',
    short: '四界统帅×1.20/远征减伤15%+战利品20%',
    desc: '率军向四界出兵时的全军统帅战力额外乘算 ×1.20（+20%），且在异界远征猎场闯关时全队额外获得 15% 伤害减免与 20% 战利品加成。',
    color_parts: [
      { content: '四界出兵全军统帅战力 ', color: COLOR.gray },
      { content: '×1.20（+20%）', color: COLOR.green },
      { content: '，异界远征全队享 ', color: COLOR.gray },
      { content: '15%减伤与+20%战利品', color: COLOR.green },
    ],
  },
];

const CODE_TO_NODE = Object.fromEntries(SOVEREIGN_TALENTS.map((t) => [t.code, t]));
const ID_TO_NODE = Object.fromEntries(SOVEREIGN_TALENTS.map((t) => [t.id, t]));

/**
 * 归一化旧存档掩码（确保同一 group 不会同时点亮 A 与 B）。
 * @param {number} raw_mask
 * @returns {number}
 */
function normalize_sovereign_mask(raw_mask) {
  let m = raw_mask || 0;
  for (let g = 1; g <= 9; g += 1) {
    const bitA = 1 << (g * 2 - 1);
    const bitB = 1 << (g * 2);
    if ((m & bitA) !== 0 && (m & bitB) !== 0) {
      m &= ~bitB;
    }
  }
  return m;
}

/**
 * 检查魔王是否已点亮指定编号（支持 '1A'..'9B' 节点代号或 1..18 整数 ID）。
 * @param {string|number} key 天赋代号（如 '1A'、'7A'）或整数 ID (1..18)
 * @returns {boolean}
 */
function has_maou_talent(key) {
  const mask = normalize_sovereign_mask(era.get(`cflag:0:${SLOT_SOVEREIGN_MASK}`) || 0);
  if (typeof key === 'string') {
    const node = CODE_TO_NODE[key.toUpperCase()];
    if (!node) return false;
    return ((mask >> node.id) & 1) !== 0;
  }
  const num = Number(key);
  if (!num || num < 1 || num > 18) return false;
  return ((mask >> num) & 1) !== 0;
}

/**
 * 检查某一派系的指定阶位（tier = 1/2/3）是否已点亮任一节点，并返回该节点。
 * @param {string} branch 'dominion'|'governance'|'warfare'
 * @param {number} tier 1|2|3
 */
function get_branch_tier_active_node(branch, tier) {
  for (const t of SOVEREIGN_TALENTS) {
    if (t.branch === branch && t.tier === tier && has_maou_talent(t.id)) {
      return t;
    }
  }
  return null;
}

/**
 * 计算魔王当前拥有的总霸权点数、已用点数与可用点数。
 * 点数来源（总上限 12 点，恰好点满全部三系三阶 4×3 = 12 点）：
 *   - 初始自带：1 点
 *   - 魔王等级：Lv.30 / 80 / 160 / 280 各 +1 点（上限 4 点）
 *   - 霸业主线：每完成 3 章 +1 点（上限 3 点，即第 9 章拿满）
 *   - 异界远征：每首通 3 个猎场 +1 点（上限 2 点，即第 6 图拿满）
 *   - 魔界威望与尊号：威望达 80 +1 点，觉醒【四界霸主尊号】+1 点（上限 2 点）
 */
/** 叶子辅助：统计实际已通关的远征猎场数（优先读 9397 位掩码，兼容旧档/单测 9380），避免与 campaign-roguelike 形成循环依赖 */
function count_cleared_campaigns() {
  const raw_mask = Number(era.get('cflag:0:9397') || 0) & 0x7fe;
  const boss_mask = Number(era.get('cflag:0:9381') || 0) & 0x7fe;
  let mask = boss_mask;
  if (raw_mask > 0) {
    mask = raw_mask | boss_mask;
  } else {
    const legacy_max = Math.max(0, Math.min(10, Number(era.get('cflag:0:9380') || 0)));
    if (legacy_max > 0) {
      mask = (((1 << (legacy_max + 1)) - 2) & 0x7fe) | boss_mask;
    }
  }
  let cnt = 0;
  for (let s = 1; s <= 10; s += 1) {
    if ((mask & (1 << s)) !== 0) cnt += 1;
  }
  return cnt;
}

function get_sovereign_point_summary() {
  const lv = era.get('cflag:0:9') || 0;
  const mq = era.get('cflag:0:9385') || 0;
  const exp_stage = count_cleared_campaigns();
  const prestige = era.get('exflag:99') || 0;

  const from_base = 1;
  const from_lv = [30, 80, 160, 280].filter((req) => lv >= req).length;
  const from_mq = Math.min(3, Math.trunc(mq / 3));
  const from_exp = Math.min(2, Math.trunc(exp_stage / 3));
  const from_prestige = (prestige >= 80 ? 1 : 0) + ((era.get('talent:0:329') || 0) !== 0 ? 1 : 0);

  let spent = 0;
  for (const t of SOVEREIGN_TALENTS) {
    if (has_maou_talent(t.id)) spent += t.cost;
  }
  const raw_total = from_base + from_lv + from_mq + from_exp + from_prestige;
  const total = Math.max(spent, raw_total);
  return {
    total,
    spent,
    available: Math.max(0, total - spent),
    breakdown: `初始1 + 等级${from_lv}/4 + 主线${from_mq}/3 + 远征${from_exp}/2 + 威望霸主${from_prestige}/2`,
  };
}

/**
 * 计算 8 项魔王固有权能的达成进度与当前状态。
 */
function evaluate_maou_awakenings() {
  const lv = era.get('cflag:0:9') || 0;
  const prestige = era.get('exflag:99') || 0;
  const exec_cnt = era.get('flag:80') || 0;
  const dead_cnt = era.get('flag:31') || 0;
  const cauldron_lv = era.get('cflag:0:9361') || 1;
  const craft_cnt = Math.trunc((era.get('cflag:0:9369') || 0) / 15);
  const trap_lv = era.get('flag:85') || 0;
  const tech_lv = era.get('abl:0:12') || 0;
  const sadism_lv = era.get('abl:0:20') || 0;
  const sadism_exp = era.get('exp:0:33') || 0;
  const calc_realm_pct = (prog_flag, win_flag, win_val = 1, max_val = 10000) => {
    if ((era.get(`flag:${win_flag}`) || 0) >= win_val) return 100;
    return Math.min(100, Math.floor(((era.get(`flag:${prog_flag}`) || 0) * 100) / max_val));
  };
  const inv_sum =
    calc_realm_pct(81, 82, 1, 10000) +
    calc_realm_pct(86, 87, 2, 20000) +
    calc_realm_pct(88, 89, 2, 35000) +
    calc_realm_pct(90, 91, 2, 50000);
  const exp_stage = count_cleared_campaigns();

  const added = (era.getAddedCharacters && era.getAddedCharacters()) || [];
  let wives_cnt = 0;
  let love_cnt = 0;
  let lust_cnt = 0;
  let sub3_cnt = 0;
  let monster_cnt = 0;
  for (const id of added) {
    if (id <= 0) continue;
    if ((era.get(`cflag:${id}:601`) || 0) === 901) {
      wives_cnt += 1;
    }
    if ((era.get(`talent:${id}:85`) || 0) === 1) love_cnt += 1;
    if ((era.get(`talent:${id}:76`) || 0) === 1) lust_cnt += 1;
    if ((era.get(`mark:${id}:2`) || 0) >= 3) sub3_cnt += 1;
    if (is_summoned_monster(id)) monster_cnt += 1;
  }

  return [
    {
      key: 'coercion',
      label: '威压感条件',
      talent_id: 93,
      owned: (era.get('talent:0:93') || 0) !== 0,
      ready: dead_cnt >= 3 || (exec_cnt >= 8 && lv >= 25),
      conds: [
        { text: `[处刑勇者 ${Math.min(8, exec_cnt)}/8]`, ok: exec_cnt >= 8 },
        { text: `[魔王等级 Lv${Math.min(25, lv)}/25]`, ok: lv >= 25 },
        { text: `[或调教致死 ${Math.min(3, dead_cnt)}/3]`, ok: dead_cnt >= 3 },
      ],
    },
    {
      key: 'alchemy',
      label: '调合知识条件',
      talent_id: 55,
      owned: (era.get('talent:0:55') || 0) !== 0,
      ready: cauldron_lv >= 3 && craft_cnt >= 20,
      conds: [
        { text: `[炼金釜 Lv${Math.min(3, cauldron_lv)}/3]`, ok: cauldron_lv >= 3 },
        { text: `[累计炼成 ${Math.min(20, craft_cnt)}/20]`, ok: craft_cnt >= 20 },
        { text: '[或商店直购]', ok: (era.get('talent:0:55') || 0) !== 0 },
      ],
    },
    {
      key: 'demon_lore',
      label: '魔界知识条件',
      talent_id: 325,
      owned: (era.get('talent:0:325') || 0) !== 0,
      ready: lv >= 35 && prestige >= 150,
      conds: [
        { text: `[魔王等级 Lv${Math.min(35, lv)}/35]`, ok: lv >= 35 },
        { text: `[魔界威望 ${Math.min(150, prestige)}/150]`, ok: prestige >= 150 },
        { text: '[开启实验室]', ok: (era.get('talent:0:325') || 0) !== 0 },
      ],
    },
    {
      key: 'succubus_lore',
      label: '淫魔知识条件',
      talent_id: 327,
      owned: (era.get('talent:0:327') || 0) !== 0,
      ready: lust_cnt >= 3 && tech_lv >= 3,
      conds: [
        { text: `[淫乱眷属 ${Math.min(3, lust_cnt)}/3]`, ok: lust_cnt >= 3 },
        { text: `[魔王技巧 Lv${Math.min(3, tech_lv)}/3]`, ok: tech_lv >= 3 },
        { text: '[或商店直购]', ok: (era.get('talent:0:327') || 0) !== 0 },
      ],
    },
    {
      key: 'insect_lore',
      label: '魔虫知识条件',
      talent_id: 328,
      owned: (era.get('talent:0:328') || 0) !== 0,
      ready: monster_cnt >= 2 && trap_lv >= 5,
      conds: [
        { text: `[魔物从者 ${Math.min(2, monster_cnt)}/2]`, ok: monster_cnt >= 2 },
        { text: `[陷阱等级 Lv${Math.min(5, trap_lv)}/5]`, ok: trap_lv >= 5 },
        { text: '[或商店直购]', ok: (era.get('talent:0:328') || 0) !== 0 },
      ],
    },
    {
      key: 'sadist',
      label: '施虐狂条件',
      talent_id: 83,
      owned: (era.get('talent:0:83') || 0) !== 0,
      ready: sadism_lv >= 3 && sadism_exp >= 100 && sub3_cnt >= 2,
      conds: [
        { text: `[施虐气质 Lv${Math.min(3, sadism_lv)}/3]`, ok: sadism_lv >= 3 },
        { text: `[嗜虐经验 ${Math.min(100, sadism_exp)}/100]`, ok: sadism_exp >= 100 },
        { text: `[屈服Lv3俘虏 ${Math.min(2, sub3_cnt)}/2]`, ok: sub3_cnt >= 2 },
      ],
    },
    {
      key: 'harem_lord',
      label: '魔宫霸主尊号',
      talent_id: 91,
      extra_talent_id: 113,
      owned:
        (era.get('talent:0:91') || 0) !== 0 &&
        (era.get('talent:0:113') || 0) !== 0 &&
        ((era.get('cflag:0:9390') || 0) & (1 << 20)) !== 0,
      ready: wives_cnt >= 1 && love_cnt >= 3 && prestige >= 150,
      conds: [
        { text: `[迎娶正妃 ${Math.min(1, wives_cnt)}/1]`, ok: wives_cnt >= 1 },
        { text: `[爱慕眷属 ${Math.min(3, love_cnt)}/3]`, ok: love_cnt >= 3 },
        { text: `[魔界威望 ${Math.min(150, prestige)}/150]`, ok: prestige >= 150 },
      ],
    },
    {
      key: 'world_conqueror',
      label: '四界霸主尊号',
      talent_id: 329,
      owned: (era.get('talent:0:329') || 0) !== 0,
      ready: inv_sum >= 200 && exp_stage >= 3 && lv >= 120,
      conds: [
        { text: `[四界侵攻 ${Math.min(200, inv_sum)}/200]`, ok: inv_sum >= 200 },
        { text: `[远征通关 ${Math.min(3, exp_stage)}/3]`, ok: exp_stage >= 3 },
        { text: `[魔王等级 Lv${Math.min(120, lv)}/120]`, ok: lv >= 120 },
      ],
    },
  ];
}

/**
 * 自动或手动觉醒所有已满足条件的魔王固有素质（93/55/325/327/328/83/91/329）。
 * @returns {string[]} 本次新觉醒的素质名称列表
 */
function awaken_ready_maou_talents() {
  const rows = evaluate_maou_awakenings();
  const newly_awakened = [];
  for (const r of rows) {
    if (r.talent_id > 0 && !r.owned && r.ready) {
      era.set(`talent:0:${r.talent_id}`, 1);
      if (r.extra_talent_id) {
        era.set(`talent:0:${r.extra_talent_id}`, 1);
      }
      if (r.key === 'harem_lord') {
        era.set('cflag:0:9390', (era.get('cflag:0:9390') || 0) | (1 << 20));
      }
      if (r.key === 'harem_lord') {
        newly_awakened.push('【魔宫霸主尊号（觉醒：魅惑/魅力）】');
      } else if (r.key === 'world_conqueror') {
        newly_awakened.push('【四界霸主尊号（觉醒：原形师/霸权点+1）】');
      } else {
        const t_name = era.get(`talentname:${r.talent_id}`) || r.label.replace('条件', '');
        newly_awakened.push(`【${t_name}】`);
      }
    }
  }
  return newly_awakened;
}

/**
 * 检查并触发魔王固有权能自动觉醒；若有新觉醒项，立即打印金色播报。
 * @returns {string[]} 本次新觉醒的素质名称列表
 */
function announce_maou_awakenings() {
  const newly = awaken_ready_maou_talents();
  if (newly.length > 0) {
    const lab_hint = newly.some((s) => s.includes('魔界知识'))
      ? '（主菜单 [110] 实验室已解锁）'
      : '';
    era.print(
      `★ 【魔王固有权能觉醒】已自动领悟：${newly.join('、')}${lab_hint}`,
      { color: COLOR.gold, fontWeight: 'bold' },
    );
  }
  return newly;
}

/**
 * 渲染魔王第 4 页：【魔王霸权天赋树（三系·三阶·二选一）与固有权能觉醒条件】。
 */
function show_maou_sovereign_page() {
  announce_maou_awakenings();

  const pts = get_sovereign_point_summary();
  era.print([
    {
      content: ' ▌【魔王霸权天赋树 / 三系三阶二选一枢机】 ',
      color: COLOR.gold,
      fontWeight: 'bold',
    },
    { content: '可分配霸权点：', color: COLOR.gray },
    { content: `${pts.available} 点`, color: pts.available > 0 ? COLOR.green : COLOR.orange },
    { content: ` / 已投入 ${pts.spent} / 总计 ${pts.total} 点 | ${strip_ui_parens(pts.breakdown)}`, color: COLOR.gray },
  ]);

  const branches = [
    ['dominion', '◆ 深渊支配系 / 调教与攻心'],
    ['governance', '◆ 黑曜王权系 / 内政与财阀'],
    ['warfare', '◆ 万魔统帅系 / 督战与军略'],
  ];

  for (const [b_key, b_title] of branches) {
    era.print([{ content: ` ${b_title}`, color: COLOR.gold }]);
    for (let tier = 1; tier <= 3; tier += 1) {
      const pair = SOVEREIGN_TALENTS.filter((t) => t.branch === b_key && t.tier === tier);
      const prev_ok = tier === 1 || get_branch_tier_active_node(b_key, tier - 1) !== null;
      const tier_label = `第${ROMAN_TIER[tier]}阶/${pair[0].cost}点`;
      const row = [
        {
          content: `   ${pad_display(tier_label, 12)} `,
          color: prev_ok ? COLOR.cyan : COLOR.dim,
        },
      ];
      pair.forEach((node, idx) => {
        if (idx > 0) {
          row.push({ content: ' ⇄ ', color: COLOR.gray });
        }
        const active = has_maou_talent(node.id);
        const sib_active = has_maou_talent(node.sibling_id);
        const icon = active ? '★' : sib_active ? '◇' : prev_ok ? '○' : '✗';
        const tag_text = `[${node.code}·${icon}${node.name} · ${node.short}]`;
        const c = active
          ? COLOR.green
          : sib_active
            ? COLOR.dim
            : prev_ok
              ? COLOR.cyan
              : COLOR.dim;
        row.push({
          content: pad_display(tag_text, 34),
          color: c,
          title: `【${node.code} ${node.name} · ${node.style_tag}】消耗 ${node.cost} 点霸权点 / 同阶二选一：\n${strip_ui_parens(node.desc)}`,
        });
      });
      era.print(row);
    }
  }

  era.drawLine();
  era.print([
    {
      content: ' ▌【魔王固有权能 / 觉醒条件一览】',
      color: COLOR.gold,
      fontWeight: 'bold',
    },
    {
      content: ' / 满足同行全部条件即可自动免费觉醒对应禁忌知识与霸主尊号',
      color: COLOR.gray,
    },
  ]);

  const awakenings = evaluate_maou_awakenings();
  for (const r of awakenings) {
    const row = [
      {
        content: ` ${pad_display(r.label, 12)}： `,
        color: r.owned ? COLOR.green : COLOR.cyan,
      },
    ];
    if (r.owned) {
      row.push({
        content: ' [★ 已觉醒该项魔王固有权能 / 霸主尊号 ★]',
        color: COLOR.green,
      });
    } else {
      for (const c of r.conds) {
        row.push({
          content: pad_display(c.text, 20),
          color: c.ok ? COLOR.green : COLOR.dim,
        });
      }
    }
    era.print(row);
  }

  era.drawLine();
  era.print([
    { content: ' ※ 霸权点数随 ', color: COLOR.gray },
    { content: '【魔王Lv30/80/160/280各+1】【主线每3章+1】【远征每3关+1】【威望80与四界霸主】', color: COLOR.cyan },
    { content: ' 自动获取；点击下方 ', color: COLOR.gray },
    { content: '[魔王霸权天赋]', color: COLOR.gold },
    { content: ' 即可点亮节点或洗点重构流派。', color: COLOR.gray },
  ]);
}

/**
 * 构造只读的魔王霸权天赋树与固有权能 UI 载荷（供现代壳层 SovereignTalentStage 与角色档案第 4 页复用）。
 */
function build_sovereign_talent_payload(newly = []) {
  const pts = get_sovereign_point_summary();
  const branchDefs = [
    ['dominion', '深渊支配系', '调教与攻心 / A 强攻快感流 ⇄ B 温养后宫流'],
    ['governance', '黑曜王权系', '内政与财阀 / A 迷宫收税流 ⇄ B 工坊炼金流'],
    ['warfare', '万魔统帅系', '督战与军略 / A 迎击铁壁流 ⇄ B 远征讨伐流'],
  ];
  const branches = branchDefs.map(([b_key, title, subtitle]) => {
    const t1 = get_branch_tier_active_node(b_key, 1);
    const t2 = get_branch_tier_active_node(b_key, 2);
    const t3 = get_branch_tier_active_node(b_key, 3);
    const progCount = (t1 ? 1 : 0) + (t2 ? 1 : 0) + (t3 ? 1 : 0);
    const tiers = [1, 2, 3].map((tier) => {
      const pair = SOVEREIGN_TALENTS.filter(
        (x) => x.branch === b_key && x.tier === tier,
      );
      const prevOk =
        tier === 1 || get_branch_tier_active_node(b_key, tier - 1) !== null;
      return {
        tier,
        roman: ROMAN_TIER[tier],
        cost: pair[0]?.cost || 1,
        prevOk,
        nodes: pair.map((node) => {
          const active = has_maou_talent(node.id);
          const sibActive = has_maou_talent(node.sibling_id);
          const canClick =
            !active && !sibActive && prevOk && pts.available >= node.cost;
          const statusLabel = active
            ? '★ 生效'
            : sibActive
              ? '◇ 互斥锁定'
              : !prevOk
                ? `需第${ROMAN_TIER[tier - 1]}阶`
                : pts.available >= node.cost
                  ? `${node.cost} 点`
                  : `缺 ${node.cost} 点`;
          const stateTip = active
            ? '当前已点亮生效中'
            : sibActive
              ? `同阶已选定另一分支，互斥锁定（如需更改请花 ${get_respec_cost()} G 重置洗点）`
              : !prevOk
                ? `需先点亮本系第${ROMAN_TIER[tier - 1]}阶任一分支`
                : pts.available >= node.cost
                  ? `点击消耗 ${node.cost} 点霸权点点亮`
                  : `可用霸权点不足，需 ${node.cost} 点`;
          return {
            acc: node.id,
            code: node.code,
            name: node.name,
            styleTag: node.style_tag || '',
            short: node.short || '',
            desc: strip_ui_parens(node.desc || ''),
            cost: node.cost,
            active,
            sibActive,
            canClick,
            statusLabel,
            tooltip: `【${node.code} ${node.name} / ${node.style_tag}】${stateTip} | 效果：${strip_ui_parens(node.desc)}`,
          };
        }),
      };
    });
    return {
      key: b_key,
      title,
      subtitle,
      progCount,
      tiers,
    };
  });

  const awakenings = evaluate_maou_awakenings().map((r) => ({
    label: r.label,
    owned: Boolean(r.owned),
    conds: (r.conds || []).map((c) => ({
      text: c.text,
      ok: Boolean(c.ok),
    })),
  }));

  return {
    available: pts.available,
    spent: pts.spent,
    total: pts.total,
    breakdown: strip_ui_parens(pts.breakdown || ''),
    respecCost: get_respec_cost(),
    money: Number(era_flag.money || 0),
    canRespec: pts.spent > 0 && (era_flag.money || 0) >= get_respec_cost(),
    newlyAwakened: Array.isArray(newly) ? newly.map((s) => strip_ui_parens(s)) : [],
    branches,
    awakenings,
  };
}

/**
 * 魔王霸权天赋交互式加点、同阶流派切换与洗点菜单（从 page-chara-info.js [24] 进入）。
 */
async function open_maou_sovereign_menu() {
  for (;;) {
    await change_screen();
    const newly = awaken_ready_maou_talents();
    const pts = get_sovereign_point_summary();

    era.print([
      {
        content: ' ▌【魔王霸权天赋树 / 三系三阶二选一】',
        color: COLOR.gold,
        fontWeight: 'bold',
      },
    ]);
    era.print([
      { content: '  可用霸权点：', color: COLOR.gray },
      { content: `${pts.available} 点`, color: pts.available > 0 ? COLOR.green : COLOR.orange },
      { content: ' / 已解锁总计：', color: COLOR.gray },
      { content: `${pts.total} 点`, color: COLOR.gold },
      { content: ` / 已投入 ${pts.spent} 点 | 来源：${strip_ui_parens(pts.breakdown)}`, color: COLOR.gray },
    ]);
    era.print([
      {
        content: `  规则：每系按第I阶 1点 ➔ 第II阶 1点 ➔ 第III阶 2点递进；同阶 A/B 二选一互斥锁定，选定后不可直接切换（如需更换流派可花费 ${get_respec_cost()} G 洗点重置）；悬停查看完整效果。`,
        color: COLOR.cyan,
      },
    ]);
    if (newly.length > 0) {
      era.print([
        {
          content: `  ★ 霸业达成共鸣：已自动为您免费觉醒魔王固有权能 ${strip_ui_parens(newly.join(' '))}！`,
          color: COLOR.green,
        },
      ]);
    }
    era.drawLine();

    const groups = [
      ['dominion', '◆ 第一系：深渊支配系 / 调教与攻心 / A 强攻快感流 ⇄ B 温养后宫流'],
      ['governance', '◆ 第二系：黑曜王权系 / 内政与财阀 / A 迷宫收税流 ⇄ B 工坊炼金流'],
      ['warfare', '◆ 第三系：万魔统帅系 / 督战与军略 / A 迎击铁壁流 ⇄ B 远征讨伐流'],
    ];

    for (const [b_key, b_label] of groups) {
      const t1 = get_branch_tier_active_node(b_key, 1);
      const t2 = get_branch_tier_active_node(b_key, 2);
      const t3 = get_branch_tier_active_node(b_key, 3);
      const prog_cnt = (t1 ? 1 : 0) + (t2 ? 1 : 0) + (t3 ? 1 : 0);
      era.print([
        { content: ` ${b_label}`, color: COLOR.gold, fontWeight: 'bold' },
        { content: ` / 已推进 ${prog_cnt}/3 阶`, color: prog_cnt === 3 ? COLOR.green : COLOR.cyan },
      ]);

      for (let tier = 1; tier <= 3; tier += 1) {
        const pair = SOVEREIGN_TALENTS.filter((x) => x.branch === b_key && x.tier === tier);
        const prev_ok = tier === 1 || get_branch_tier_active_node(b_key, tier - 1) !== null;
        const cols = pair.map((node) => {
          const active = has_maou_talent(node.id);
          const sib_active = has_maou_talent(node.sibling_id);
          const can_click = !active && !sib_active && prev_ok && pts.available >= node.cost;
          const status_str = active
            ? '★生效'
            : sib_active
              ? '◇互斥锁定'
              : !prev_ok
                ? `需第${ROMAN_TIER[tier - 1]}阶`
                : pts.available >= node.cost
                  ? `○${node.cost}点`
                  : `○缺${node.cost}点`;
          const state_tip = active
            ? '当前已点亮生效中'
            : sib_active
              ? `同阶已选定另一分支，互斥锁定（如需更改请花费 ${get_respec_cost()} G 重置洗点）`
              : !prev_ok
                ? `需先点亮本系第${ROMAN_TIER[tier - 1]}阶任一分支`
                : pts.available >= node.cost
                  ? `点击消耗 ${node.cost} 点霸权点点亮`
                  : `可用霸权点不足，需 ${node.cost} 点`;
          const btn_color = active
            ? COLOR.green
            : sib_active
              ? COLOR.dim
              : can_click
                ? COLOR.cyan
                : COLOR.dim;

          return {
            type: 'button',
            accelerator: node.id,
            content: `第${ROMAN_TIER[tier]}阶/${node.cost}点 [${node.code}] ${node.name} · ${node.style_tag} ${status_str}`,
            config: {
              align: 'left',
              width: 12,
              disabled: !can_click,
              color: btn_color,
              title: `【${node.code} ${node.name} · ${node.style_tag}】${state_tip}|效果：${strip_ui_parens(node.desc)}`,
            },
          };
        });
        era.printMultiColumns(cols);
      }
      era.drawLine();
    }

    era.printMultiColumns([
      {
        type: 'button',
        accelerator: 90,
        content: `重置全部霸权天赋 / ${get_respec_cost()} G / 所持金 ${era_flag.money} G`,
        config: {
          align: 'left',
          width: 14,
          disabled: pts.spent <= 0 || era_flag.money < get_respec_cost(),
          color: COLOR.orange,
          title: `消耗 ${get_respec_cost()} G（随魔王等级动态调整，封顶 80,000 G）归还全部已投入的霸权天赋点数，方便根据当前攻略阶段重新构筑流派。`,
        },
      },
      {
        type: 'button',
        accelerator: 999,
        content: '返回角色详情页',
        config: {
          align: 'left',
          width: 10,
          title: '返回角色详情页，不消耗半日时段。',
        },
      },
    ]);

    try {
      require('#/system/event-bus-lite').call_handler(
        'ui:emit_sovereign_talent',
        build_sovereign_talent_payload(newly),
      );
    } catch (_) {
      // ignore UI bridge errors in headless tests
    }

    const sel = await era.input();
    if (sel === 999) return;

    if (sel === 90) {
      const cur_respec = get_respec_cost();
      if (pts.spent > 0 && era_flag.money >= cur_respec) {
        era_flag.money -= cur_respec;
        era_exflag.legit_money -= cur_respec;
        const preserve_harem = (era.get(`cflag:0:${SLOT_SOVEREIGN_MASK}`) || 0) & (1 << 20);
        era.set(`cflag:0:${SLOT_SOVEREIGN_MASK}`, preserve_harem);
        const { weapon_restore } = require('#/system/equip/weapon-restore');
        for (const cid of era.getAddedCharacters()) weapon_restore(cid);
        await era.printAndWait(`已消耗 ${cur_respec} G 重置全部魔王霸权天赋，所有点数已归还！`);
      }
      continue;
    }

    const chosen = ID_TO_NODE[sel];
    if (chosen && !has_maou_talent(chosen.id)) {
      const prev_ok =
        chosen.tier === 1 || get_branch_tier_active_node(chosen.branch, chosen.tier - 1) !== null;
      if (!prev_ok) {
        await era.printAndWait(
          `点亮【${chosen.code} ${chosen.name}】需要先在本系点亮第 ${ROMAN_TIER[chosen.tier - 1]} 阶的任一分支。`,
        );
        continue;
      }
      const cur_mask = normalize_sovereign_mask(era.get(`cflag:0:${SLOT_SOVEREIGN_MASK}`) || 0);
      const sib_active = ((cur_mask >> chosen.sibling_id) & 1) !== 0;
      if (sib_active) {
        const sib_node = ID_TO_NODE[chosen.sibling_id];
        await era.printAndWait(
          `同阶已点亮【${sib_node.code} ${sib_node.name}】，互斥分支不可直接切换；如需更改流派请花费 ${get_respec_cost()} G 重置全部霸权天赋。`,
        );
        continue;
      }
      if (pts.available < chosen.cost) {
        await era.printAndWait(
          `可用霸权点不足（需要 ${chosen.cost} 点，当前可用 ${pts.available} 点）。`,
        );
        continue;
      }
      era.set(`cflag:0:${SLOT_SOVEREIGN_MASK}`, cur_mask | (1 << chosen.id));
      const { weapon_restore } = require('#/system/equip/weapon-restore');
      for (const cid of era.getAddedCharacters()) weapon_restore(cid);
      await era.printAndWait(`★ 成功点亮魔王霸权天赋：【${chosen.code} ${chosen.name}】（${chosen.desc}）！`);
    }
  }
}

function unlock_maou_talent(key) {
  const node =
    typeof key === "string"
      ? CODE_TO_NODE[key.toUpperCase()] || ID_TO_NODE[Number(key) || 0]
      : ID_TO_NODE[Number(key) || 0];
  if (!node) return false;
  let mask = normalize_sovereign_mask(era.get(`cflag:0:${SLOT_SOVEREIGN_MASK}`) || 0);
  if (node.sibling_id) {
    mask &= ~(1 << node.sibling_id);
  }
  mask |= 1 << node.id;
  era.set(`cflag:0:${SLOT_SOVEREIGN_MASK}`, mask);
  return true;
}

const { register_handler: _reg_maou_talent_bus } = require('#/system/event-bus-lite');
_reg_maou_talent_bus('maou-talent:has', (...args) =>
  (module.exports.has_maou_talent || has_maou_talent)(...args),
);

module.exports = {
  SOVEREIGN_TALENTS,
  build_sovereign_talent_payload,
  announce_maou_awakenings,
  awaken_ready_maou_talents,
  evaluate_maou_awakenings,
  get_branch_tier_active_node,
  get_respec_cost,
  get_sovereign_point_summary,
  has_maou_talent,
  normalize_sovereign_mask,
  open_maou_sovereign_menu,
  show_maou_sovereign_page,
  unlock_maou_talent,
};
