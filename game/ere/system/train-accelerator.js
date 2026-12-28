/**
 * @file 魔导洗脑手术（含侵蚀度三阶代价）与助手离席闭关代劳特训系统（v0.6.9）。
 *
 * 核心设计目标：
 *   1. 将中后期溢出的金币转化为「省去重复刷练度的快速调教与破防体验」，同时杜绝无代价买穿游戏：
 *      - 【魔导洗脑手术】消除反抗刻印与顽固反抗素质会累积 `cflag:cid:9391`（洗脑侵蚀度 0~100%），
 *        触发三阶不可逆或高代价的灵魂侵蚀（常识改写 ➔ 锁死爱慕/永久降四维 ➔ 魔界傀儡化）。
 *      - 【部位敏化与新素质催化】要求先经过 1~3 天基础调教达标前置后，方可用金币催化觉醒。
 *   2. 【四狂 / 四淫 / 极度受虐 / 两穴狂】拒绝廉价金币直购，采用「助手离席闭关代劳特训」：
 *      - 四道门槛：奴隶已有基础调教铺垫 + 指定高技巧/对口性癖的已陷落助手 + 金币（30%分润入助手私房钱）与媚药/润滑液耗材 +
 *        助手与奴隶双双离席闭关 3 天（6 个半日；若助手持有【极度施虐】或【魔界女仆长】则缩短为 2 天 / 4 个半日）。
 *      - 闭关期间两人不可被选为调教目标、助手、打工或迎击；每半日推进暗室进度，期满触发出关献礼演出并正式烙印素质。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { chara } = require('#/facade/chara');
const { change_screen } = require('#/page/components/screen-change');
const { chara_callname } = require('#/utils/callname-utils');
const { with_style } = require('#/utils/text-style');
const { has_maou_talent } = require('#/chara/maou-sovereign-talent');
const { ptj_dispatch_state } = require('#/system/bank-ptj');
const { resolve_talent_conflicts } = require('#/chara/chara-make-inherit');
const { print_button_grid } = require('#/utils/button-grid');
const { log_caught_error } = require('#/utils/safe-catch');
const {
  can_trigger_castle_daily,
  get_castle_intimacy_tier,
} = require('#/event/daily-intimacy-gate');

function is_darkroom_eligible(cid) {
  return can_trigger_castle_daily(cid, { minTier: 2, maxRebel: 1 });
}
const {
  KEY_PATROL_MODE,
  KEY_PATROL_OPTS,
  KEY_PATROL_INIT_JUEL,
  OPT_PROTECT_VIRGIN,
  OPT_ALLOW_CREDIT,
  PATROL_COURSES,
  get_patrol_course,
  classify_mentor_archetype,
  calc_mentor_allowance,
  sum_core_juels,
  run_patrol_halfday_shift,
  clear_patrol_fields,
  present_patrol_graduation_report,
} = require('#/system/mentor-patrol-sim');

function clean_accel_parens(text) {
  return String(text || '')
    .replace(/\s*[（(]\s*([^）)]*)\s*[）)]/g, (_, inner) => (inner ? ` · ${inner}` : ''))
    .replace(/\s+·\s+([，。；：｜])/g, '$1');
}

/** CFLAG 槽位定义 */
const SLOT_EROSION = 9391; // 洗脑侵蚀度 (0~100)
const SLOT_RETREAT_LEFT = 9392; // 闭关特训剩余半日数 (0=无, 1..6=闭关中)
const SLOT_RETREAT_TALENT = 9393; // 闭关特训目标素质 ID (奴隶存目标素质ID，助手存 0)
const SLOT_RETREAT_PARTNER = 9394; // 闭关特训搭档角色 ID

const COLOR = {
  banner: '#ffd787',
  warn: '#ff8866',
  danger: '#ff5555',
  ok: '#88ff88',
  dim: '#888888',
  magic: '#cc88ff',
};

/**
 * 获取角色当前洗脑侵蚀度（0~100）及阶段描述。
 * @param {number} cid
 */
function get_brainwash_status(cid) {
  const erosion = Math.max(0, Math.min(100, era.get(`cflag:${cid}:${SLOT_EROSION}`) || 0));
  if (erosion >= 85 || (era.get(`talent:${cid}:376`) || 0) !== 0) {
    return {
      erosion,
      stage: 3,
      label: '【第三阶/魔界傀儡（心智崩解）】',
      color: COLOR.danger,
      desc: '自我意识彻底湮灭，调教反感/否定宝珠恒为0、实行值+50；但攻防削减40%、无法觉醒爱慕或参与知性差事与争宠。',
    };
  }
  if (erosion >= 50) {
    return {
      erosion,
      stage: 2,
      label: '【第二阶/深度侵蚀（自我剥离）】',
      color: COLOR.warn,
      desc: '深层记忆与自尊被魔力抹除，已烙印【魔之刻印】与【常识改变/战斗】，永久锁定【爱慕】与正妃资格，售价-30%。',
    };
  }
  if (erosion >= 15) {
    return {
      erosion,
      stage: 1,
      label: '【第一阶/轻度洗脑（认知篡改）】',
      color: '#ffcc66',
      desc: '日常认知已被魔界暗示改写（持有【常识改变/日常】），觉醒【爱慕】所需好感度门槛提高至 1,500。',
    };
  }
  return {
    erosion,
    stage: 0,
    label: '【心智健全（无侵蚀）】',
    color: COLOR.ok,
    desc: '灵魂与自我意识保持完整，可正常觉醒【爱慕】并维持完整战斗潜力。',
  };
}

/**
 * 增加或减少角色的洗脑侵蚀度，并同步触发对应阶段的素质烙印与属性折损。
 * @param {number} cid
 * @param {number} delta
 * @returns {string[]} 本次新触发的阶段变化说明
 */
function add_brainwash_erosion(cid, delta) {
  if (cid <= 0) return [];
  const prev = era.get(`cflag:${cid}:${SLOT_EROSION}`) || 0;
  const next = Math.max(0, Math.min(100, prev + delta));
  era.set(`cflag:${cid}:${SLOT_EROSION}`, next);
  const notes = [];
  const name = chara_callname(cid);

  if (delta > 0) {
    if (next >= 15 && (era.get(`talent:${cid}:283`) || 0) === 0) {
      era.set(`talent:${cid}:283`, 1);
      notes.push(` ★ 侵蚀度突破 15%：${name}的日常认知被魔力扭曲，获得了【常识改变【日常】】！`);
    }
    if (next >= 50) {
      if ((era.get(`talent:${cid}:254`) || 0) === 0) {
        era.set(`talent:${cid}:254`, 1);
        notes.push(` ★ 侵蚀度突破 50%：${name}的灵魂被强行打上烙印，获得了【魔之刻印】（永久失去觉醒【爱慕】的可能）！`);
      }
      if ((era.get(`talent:${cid}:281`) || 0) === 0) {
        era.set(`talent:${cid}:281`, 1);
        notes.push(` ★ 侵蚀度突破 50%：${name}获得了【常识改变【战斗】】！`);
      }
    }
    if (next >= 85 && (era.get(`talent:${cid}:376`) || 0) === 0) {
      era.set(`talent:${cid}:376`, 1);
      // 傀儡化时清空反抗刻印与否定之珠，并大幅折损基础攻防
      era.set(`mark:${cid}:3`, 0);
      era.set(`juel:${cid}:100`, 0);
      const base_atk = era.get(`cflag:${cid}:13`) || 10;
      const base_def = era.get(`cflag:${cid}:14`) || 10;
      const new_atk = Math.max(5, Math.floor(base_atk * 0.65));
      const new_def = Math.max(5, Math.floor(base_def * 0.65));
      era.set(`cflag:${cid}:13`, new_atk);
      era.set(`cflag:${cid}:14`, new_def);
      chara(cid).dungeon.攻击力 = new_atk;
      chara(cid).dungeon.防御力 = new_def;
      notes.push(
        ` 侵蚀度突破 85%：${name}的自我心智彻底崩解，化作了绝对顺从的【魔界傀儡】（反感与否定宝珠归零，实行值+50，基础攻防削减35%）！`,
      );
    }
  }
  return notes;
}

/**
 * 永久折损角色的基础四维与气力上限（洗脑消除反抗的硬代价）。
 * @param {number} cid
 * @param {number} stat_Loss_pct 攻防折损百分比（如 5 表示 -5%）
 * @param {number} mp_loss 最大气力折损值
 * @param {number} faith_loss 信仰折损值
 */
function apply_brainwash_stat_toll(cid, stat_Loss_pct, mp_loss, faith_loss = 0) {
  const base_atk = era.get(`cflag:${cid}:13`) || chara(cid).dungeon.攻击力 || 10;
  const base_def = era.get(`cflag:${cid}:14`) || chara(cid).dungeon.防御力 || 10;
  const new_atk = Math.max(5, Math.min(base_atk - 1, Math.floor((base_atk * (100 - stat_Loss_pct)) / 100)));
  const new_def = Math.max(5, Math.min(base_def - 1, Math.floor((base_def * (100 - stat_Loss_pct)) / 100)));
  era.set(`cflag:${cid}:13`, new_atk);
  era.set(`cflag:${cid}:14`, new_def);
  chara(cid).dungeon.攻击力 = new_atk;
  chara(cid).dungeon.防御力 = new_def;

  const max_mp = era.get(`maxbase:${cid}:1`) || 1000;
  const new_max_mp = Math.max(300, max_mp - mp_loss);
  era.set(`maxbase:${cid}:1`, new_max_mp);
  if ((era.get(`base:${cid}:1`) || 0) > new_max_mp) {
    era.set(`base:${cid}:1`, new_max_mp);
  }

  if (faith_loss > 0) {
    const cur_faith = era.get(`cflag:${cid}:152`) ?? 50;
    era.set(`cflag:${cid}:152`, Math.max(0, cur_faith - faith_loss));
  }
}

/**
 * 检查角色是否正在闭关特训中。
 * @param {number} cid
 */
function get_retreat_state(cid) {
  const left = era.get(`cflag:${cid}:${SLOT_RETREAT_LEFT}`) || 0;
  if (left <= 0) {
    return {
      active: false,
      shifts_left: 0,
      days_left: 0,
      talent_id: 0,
      partner_id: 0,
      is_patrol: false,
      patrol_mode: 0,
      course_name: '',
      badge: '',
    };
  }
  const talent_id = era.get(`cflag:${cid}:${SLOT_RETREAT_TALENT}`) || 0;
  const partner_id = era.get(`cflag:${cid}:${SLOT_RETREAT_PARTNER}`) || 0;
  const patrol_raw = era.get(`portcflag:${cid}:${KEY_PATROL_MODE}`) || 0;
  const is_patrol = patrol_raw > 0;
  const is_mentor = is_patrol ? patrol_raw >= 100 : talent_id === 0;
  const patrol_mode = is_patrol ? (patrol_raw >= 100 ? patrol_raw - 100 : patrol_raw) : 0;
  const course = is_patrol ? get_patrol_course(patrol_mode) : null;
  return {
    active: true,
    shifts_left: left,
    days_left: Math.ceil(left / 2),
    is_mentor,
    is_patrol,
    patrol_mode,
    course_name: course ? course.name : '',
    badge: is_patrol ? '[特训中]' : '[闭关中]',
    talent_id,
    partner_id,
  };
}

/**
 * 可通过洗脑手术强行剥除的顽固反抗素质表。
 */
const RESIST_TALENTS_TO_STRIP = [
  { id: 11, name: '反抗心', desc: '消除恭顺与欲情惩罚，实行值不再-5' },
  { id: 12, name: '刚强', desc: '消除恭顺惩罚与双倍反感，实行值不再-5' },
  { id: 15, name: '高姿态', desc: '消除高傲抗拒，反抗刻印惩罚系数减半，实行值不再-15' },
  { id: 20, name: '克制', desc: '解除对全部位快感的强力压制（快感恢复100%）' },
  { id: 27, name: '戒备森严', desc: '卸下心理防线，更容易接受深入调教' },
  { id: 30, name: '看重贞操', desc: '消除对失贞与性交的强烈抗拒' },
  { id: 32, name: '压抑', desc: '消除快感转化抑郁与双倍反感，实行值不再-10' },
  { id: 34, name: '抵抗', desc: '消除顽固抵抗与双倍反感，实行值不再-10' },
  { id: 69, name: '抵抗诱惑', desc: '不再免疫诱惑与催情攻势' },
  { id: 71, name: '否定快感', desc: '消除快感转化抑郁与欲情减半惩罚' },
  { id: 377, name: '狂信者', desc: '瓦解狂热教条（或直接令其信仰崩坏）' },
  { id: 378, name: '精神洁癖', desc: '消除对体液与污秽的剧烈反感' },
  { id: 381, name: '心智壁垒', desc: '击碎精神防卫训练壁垒，恢复屈服与恭顺获取' },
];

/**
 * 可通过金币+基础调教铺垫催化觉醒的 AM / eraYM 素质表。
 */
const ACCEL_AWAKEN_TALENTS = [
  {
    id: 236,
    cost: 15000,
    desc: '快C与欲情提升，调教结算时快C宝珠+50%',
    req_text: '阴蒂/阴茎感觉 ≥ LV.2',
    check: (cid) => (era.get(`abl:${cid}:0`) || 0) >= 2,
  },
  {
    id: 237,
    cost: 15000,
    desc: '快B与欲情提升，调教结算时快B宝珠+50%',
    req_text: '乳房感觉 ≥ LV.2',
    check: (cid) => (era.get(`abl:${cid}:1`) || 0) >= 2,
  },
  {
    id: 234,
    cost: 15000,
    desc: '快V与欲情提升，调教结算时快V宝珠+50%',
    req_text: '非男性 且 私处感觉 ≥ LV.2',
    check: (cid) => (era.get(`talent:${cid}:122`) || 0) === 0 && (era.get(`abl:${cid}:2`) || 0) >= 2,
  },
  {
    id: 235,
    cost: 15000,
    desc: '快A与欲情提升，调教结算时快A宝珠+50%',
    req_text: '肛门感觉 ≥ LV.2',
    check: (cid) => (era.get(`abl:${cid}:3`) || 0) >= 2,
  },
  {
    id: 238,
    cost: 15000,
    desc: '对口部与唇舌快感极为敏感，口部快感+50%、口交系实行值+10',
    req_text: '口部感觉 ≥ LV.2 或 口交经验 ≥ 20',
    check: (cid) => (era.get(`abl:${cid}:6`) || 0) >= 2 || (era.get(`exp:${cid}:22`) || 0) >= 20,
  },
  {
    id: 353,
    cost: 16000,
    desc: '口交、接吻等唇舌系指令的快感/侍奉/恭顺+30%',
    req_text: '口部感觉 ≥ LV.2 或 侍奉精神 ≥ LV.2 或 侍奉技术 ≥ LV.2',
    check: (cid) => (era.get(`abl:${cid}:6`) || 0) >= 2 || (era.get(`abl:${cid}:16`) || 0) >= 2 || (era.get(`abl:${cid}:13`) || 0) >= 2,
  },
  {
    id: 354,
    cost: 18000,
    desc: '高潮阈值降低，全部位快感获取+35%',
    req_text: '欲望 ≥ LV.3 或 绝顶经验 ≥ 15',
    check: (cid) => (era.get(`abl:${cid}:11`) || 0) >= 3 || (era.get(`exp:${cid}:2`) || 0) >= 15,
  },
  {
    id: 355,
    cost: 15000,
    desc: '获得快感时无法抑制娇喘，自动追加欲情与耻情',
    req_text: '欲望 ≥ LV.2 或 露出癖 ≥ LV.2',
    check: (cid) => (era.get(`abl:${cid}:11`) || 0) >= 2 || (era.get(`abl:${cid}:17`) || 0) >= 2,
  },
  {
    id: 356,
    cost: 18000,
    desc: '发自本能喜爱侍奉，侍奉习得+35%、抑郁减半、实行值+6',
    req_text: '顺从 ≥ LV.2 且 侍奉精神 ≥ LV.2',
    check: (cid) => (era.get(`abl:${cid}:10`) || 0) >= 2 && (era.get(`abl:${cid}:16`) || 0) >= 2,
  },
  {
    id: 357,
    cost: 16000,
    desc: '体液与香汗散发催情花香，调教恭顺/欲情+20%、反感-20%',
    req_text: '欲望 ≥ LV.2',
    check: (cid) => (era.get(`abl:${cid}:11`) || 0) >= 2,
  },
  {
    id: 359,
    cost: 16000,
    desc: '嗓音蕴含惑乱心神的甜腻魔力，恭顺/欲情+20%、战斗气力伤害+25%',
    req_text: '侍奉精神 ≥ LV.2 或 露出癖 ≥ LV.2',
    check: (cid) => (era.get(`abl:${cid}:16`) || 0) >= 2 || (era.get(`abl:${cid}:17`) || 0) >= 2,
  },
  {
    id: 358,
    cost: 18000,
    desc: '雌性繁衍本能觉醒，爱液分泌增加40%且追加欲情',
    req_text: '非男性 且 欲望 ≥ LV.3',
    check: (cid) => (era.get(`talent:${cid}:122`) || 0) === 0 && (era.get(`abl:${cid}:11`) || 0) >= 3,
  },
  {
    id: 360,
    cost: 20000,
    desc: '身心顺应魔界法则，反感/抑郁/否定宝珠-35%、恭顺+25%、实行值+8',
    req_text: '顺从 ≥ LV.3 或 屈服刻印 ≥ LV.2',
    check: (cid) => (era.get(`abl:${cid}:10`) || 0) >= 3 || (era.get(`mark:${cid}:2`) || 0) >= 2,
  },
  {
    id: 371,
    cost: 20000,
    desc: '高阶上位素质：沉迷唇舌交缠，情爱与欲情暴涨+60%',
    req_text: '顺从 ≥ LV.3 且 侍奉精神 ≥ LV.3',
    check: (cid) => (era.get(`abl:${cid}:10`) || 0) >= 3 && (era.get(`abl:${cid}:16`) || 0) >= 3,
  },
  {
    id: 372,
    cost: 22000,
    desc: '高阶上位素质：视精液为甘露，侍奉习得+40%并追加高额欲情与屈服',
    req_text: '精液经验 ≥ 15 或 精液中毒 ≥ LV.1',
    check: (cid) => (era.get(`exp:${cid}:20`) || 0) >= 15 || (era.get(`abl:${cid}:32`) || 0) >= 1,
  },
  {
    id: 374,
    cost: 25000,
    desc: '施虐上位素质（抖S极境）：担任调教者/助手时目标屈服与欲情+40%，主持闭关特训缩短至2天',
    req_text: '抖S气质 ≥ LV.3 且 施虐快乐经验 ≥ 40',
    check: (cid) => (era.get(`abl:${cid}:20`) || 0) >= 3 && (era.get(`exp:${cid}:33`) || 0) >= 40,
  },
];

/**
 * 助手离席 3 天闭关代劳特训课程表（四狂 / 四淫 / 极度受虐 / 两穴狂）。
 */
const MENTOR_COURSES = [
  {
    talent_id: 74,
    tier_label: '【四狂/自慰狂】',
    cost: 25000,
    items: [{ id: 26, name: '媚药', count: 2, unit_price: 3000 }],
    target_req_text: '阴蒂/阴茎感觉 ≥ LV.3 且 （自慰经验 ≥ 15 或 绝顶经验 ≥ 20）',
    target_ok: (cid) =>
      (era.get(`abl:${cid}:0`) || 0) >= 3 &&
      ((era.get(`exp:${cid}:10`) || 0) >= 15 || (era.get(`exp:${cid}:2`) || 0) >= 20),
    assi_req_text: '技巧 ≥ LV.4 且 （持有【自慰狂/淫核】或 欲望 ≥ LV.4）',
    assi_ok: (aid) =>
      (era.get(`abl:${aid}:12`) || 0) >= 4 &&
      ((era.get(`talent:${aid}:74`) || 0) !== 0 ||
        (era.get(`talent:${aid}:230`) || 0) !== 0 ||
        (era.get(`abl:${aid}:11`) || 0) >= 4),
    abl_idx: 0,
    juel_idx: 0,
    exp_idx: 10,
  },
  {
    talent_id: 75,
    tier_label: '【四狂/性爱狂】',
    cost: 25000,
    items: [
      { id: 26, name: '媚药', count: 2, unit_price: 3000 },
      { id: 25, name: '润滑液', count: 2, unit_price: 300 },
    ],
    target_req_text: '私处感觉 ≥ LV.3 且 （私处经验 ≥ 20 或 绝顶经验 ≥ 20）',
    target_ok: (cid) =>
      (era.get(`abl:${cid}:2`) || 0) >= 3 &&
      ((era.get(`exp:${cid}:0`) || 0) >= 20 || (era.get(`exp:${cid}:2`) || 0) >= 20),
    assi_req_text: '技巧 ≥ LV.4 且 （持有【性爱狂/淫壶】或 性交技术 ≥ LV.4）',
    assi_ok: (aid) =>
      (era.get(`abl:${aid}:12`) || 0) >= 4 &&
      ((era.get(`talent:${aid}:75`) || 0) !== 0 ||
        (era.get(`talent:${aid}:232`) || 0) !== 0 ||
        (era.get(`abl:${aid}:14`) || 0) >= 4),
    abl_idx: 2,
    juel_idx: 1,
    exp_idx: 0,
  },
  {
    talent_id: 77,
    tier_label: '【四狂/尻穴狂】',
    cost: 25000,
    items: [
      { id: 26, name: '媚药', count: 2, unit_price: 3000 },
      { id: 25, name: '润滑液', count: 3, unit_price: 300 },
    ],
    target_req_text: '肛门感觉 ≥ LV.3 且 （肛门经验 ≥ 20 或 A快乐经验 ≥ 15）',
    target_ok: (cid) =>
      (era.get(`abl:${cid}:3`) || 0) >= 3 &&
      ((era.get(`exp:${cid}:1`) || 0) >= 20 || (era.get(`exp:${cid}:32`) || 0) >= 15),
    assi_req_text: '技巧 ≥ LV.4 且 （持有【尻穴狂/淫肛】或 技巧 ≥ LV.5）',
    assi_ok: (aid) =>
      (era.get(`abl:${aid}:12`) || 0) >= 4 &&
      ((era.get(`talent:${aid}:77`) || 0) !== 0 ||
        (era.get(`talent:${aid}:233`) || 0) !== 0 ||
        (era.get(`abl:${aid}:12`) || 0) >= 5),
    abl_idx: 3,
    juel_idx: 2,
    exp_idx: 1,
  },
  {
    talent_id: 78,
    tier_label: '【四狂/弄乳狂】',
    cost: 25000,
    items: [{ id: 26, name: '媚药', count: 2, unit_price: 3000 }],
    target_req_text: '乳房感觉 ≥ LV.3 且 绝顶经验 ≥ 20',
    target_ok: (cid) =>
      (era.get(`abl:${cid}:1`) || 0) >= 3 && (era.get(`exp:${cid}:2`) || 0) >= 20,
    assi_req_text: '技巧 ≥ LV.4 且 （持有【弄乳狂/淫乳】或 侍奉技术 ≥ LV.4）',
    assi_ok: (aid) =>
      (era.get(`abl:${aid}:12`) || 0) >= 4 &&
      ((era.get(`talent:${aid}:78`) || 0) !== 0 ||
        (era.get(`talent:${aid}:231`) || 0) !== 0 ||
        (era.get(`abl:${aid}:13`) || 0) >= 4),
    abl_idx: 1,
    juel_idx: 14,
    exp_idx: 2,
  },
  {
    talent_id: 353,
    tier_label: '【AM唇舌系上位】',
    cost: 25000,
    items: [{ id: 26, name: '媚药', count: 2, unit_price: 3000 }],
    target_req_text: '（口部感觉 ≥ LV.3 或 侍奉精神 ≥ LV.3） 且 口交经验 ≥ 20',
    target_ok: (cid) =>
      ((era.get(`abl:${cid}:6`) || 0) >= 3 || (era.get(`abl:${cid}:16`) || 0) >= 3) &&
      (era.get(`exp:${cid}:22`) || 0) >= 20,
    assi_req_text: '技巧 ≥ LV.4 且 （持有[荡唇]/[擅用舌头]或 侍奉技术 ≥ LV.4）',
    assi_ok: (aid) =>
      (era.get(`abl:${aid}:12`) || 0) >= 4 &&
      ((era.get(`talent:${aid}:353`) || 0) !== 0 ||
        (era.get(`talent:${aid}:52`) || 0) !== 0 ||
        (era.get(`abl:${aid}:13`) || 0) >= 4),
    abl_idx: 6,
    juel_idx: 17,
    exp_idx: 22,
  },
  {
    talent_id: 230,
    tier_label: '【四淫/淫核】',
    cost: 45000,
    items: [
      { id: 26, name: '媚药', count: 3, unit_price: 3000 },
      { id: 40, name: '排卵诱发剂', count: 1, unit_price: 3000 },
    ],
    target_req_text: '已持有【自慰狂】且 阴蒂/阴茎感觉 ≥ LV.4',
    target_ok: (cid) =>
      (era.get(`talent:${cid}:74`) || 0) !== 0 && (era.get(`abl:${cid}:0`) || 0) >= 4,
    assi_req_text: '技巧 ≥ LV.5',
    assi_ok: (aid) => (era.get(`abl:${aid}:12`) || 0) >= 5,
    abl_idx: 0,
    juel_idx: 0,
    exp_idx: 2,
  },
  {
    talent_id: 232,
    tier_label: '【四淫/淫壶】',
    cost: 45000,
    items: [
      { id: 26, name: '媚药', count: 3, unit_price: 3000 },
      { id: 40, name: '排卵诱发剂', count: 1, unit_price: 3000 },
    ],
    target_req_text: '已持有【性爱狂】且 私处感觉 ≥ LV.4',
    target_ok: (cid) =>
      (era.get(`talent:${cid}:75`) || 0) !== 0 && (era.get(`abl:${cid}:2`) || 0) >= 4,
    assi_req_text: '技巧 ≥ LV.5',
    assi_ok: (aid) => (era.get(`abl:${aid}:12`) || 0) >= 5,
    abl_idx: 2,
    juel_idx: 1,
    exp_idx: 0,
  },
  {
    talent_id: 233,
    tier_label: '【四淫/淫肛】',
    cost: 45000,
    items: [
      { id: 26, name: '媚药', count: 3, unit_price: 3000 },
      { id: 25, name: '润滑液', count: 3, unit_price: 300 },
    ],
    target_req_text: '已持有【尻穴狂】且 肛门感觉 ≥ LV.4',
    target_ok: (cid) =>
      (era.get(`talent:${cid}:77`) || 0) !== 0 && (era.get(`abl:${cid}:3`) || 0) >= 4,
    assi_req_text: '技巧 ≥ LV.5',
    assi_ok: (aid) => (era.get(`abl:${aid}:12`) || 0) >= 5,
    abl_idx: 3,
    juel_idx: 2,
    exp_idx: 1,
  },
  {
    talent_id: 231,
    tier_label: '【四淫/淫乳】',
    cost: 45000,
    items: [
      { id: 26, name: '媚药', count: 3, unit_price: 3000 },
      { id: 40, name: '排卵诱发剂', count: 1, unit_price: 3000 },
    ],
    target_req_text: '已持有【弄乳狂】且 乳房感觉 ≥ LV.4',
    target_ok: (cid) =>
      (era.get(`talent:${cid}:78`) || 0) !== 0 && (era.get(`abl:${cid}:1`) || 0) >= 4,
    assi_req_text: '技巧 ≥ LV.5',
    assi_ok: (aid) => (era.get(`abl:${aid}:12`) || 0) >= 5,
    abl_idx: 1,
    juel_idx: 14,
    exp_idx: 2,
  },
  {
    talent_id: 373,
    tier_label: '【高阶/极度受虐（抖M极境）】',
    cost: 40000,
    items: [{ id: 26, name: '媚药', count: 2, unit_price: 3000 }],
    target_req_text: '已持有【受虐狂】或 （抖M气质 ≥ LV.3 且 被虐快乐经验 ≥ 60）',
    target_ok: (cid) =>
      (era.get(`talent:${cid}:88`) || 0) !== 0 ||
      ((era.get(`abl:${cid}:21`) || 0) >= 3 && (era.get(`exp:${cid}:30`) || 0) >= 60),
    assi_req_text: '持有【施虐狂】或【极度施虐】或 抖S气质 ≥ LV.4',
    assi_ok: (aid) =>
      (era.get(`talent:${aid}:83`) || 0) !== 0 ||
      (era.get(`talent:${aid}:374`) || 0) !== 0 ||
      (era.get(`abl:${aid}:20`) || 0) >= 4,
    abl_idx: 21,
    juel_idx: 9,
    exp_idx: 30,
  },
  {
    talent_id: 375,
    tier_label: '【高阶/两穴狂】',
    cost: 50000,
    items: [
      { id: 26, name: '媚药', count: 3, unit_price: 3000 },
      { id: 25, name: '润滑液', count: 3, unit_price: 300 },
    ],
    target_req_text: '已同时持有【性爱狂】与【尻穴狂】',
    target_ok: (cid) =>
      (era.get(`talent:${cid}:75`) || 0) !== 0 && (era.get(`talent:${cid}:77`) || 0) !== 0,
    assi_req_text: '技巧 ≥ LV.5',
    assi_ok: (aid) => (era.get(`abl:${aid}:12`) || 0) >= 5,
    abl_idx: 2,
    juel_idx: 1,
    exp_idx: 0,
  },
];

/**
 * 获取当前城内空闲、已陷落、可接单带训的助手列表。
 * @param {number} target_cid
 * @param {object} course
 */
function get_eligible_mentors(target_cid, course) {
  const added = (era.getAddedCharacters && era.getAddedCharacters()) || [];
  const mentors = [];
  for (const id of added) {
    if (id <= 0 || id === target_cid) continue;
    if ((era.get(`cflag:${id}:1`) || 0) !== 0) continue;
    if ((era.get(`cflag:${id}:9343`) || 0) === 1) continue;
    if ((era.get(`cflag:${id}:${SLOT_RETREAT_LEFT}`) || 0) > 0) continue;
    if (ptj_dispatch_state(id).active) continue;
    // 硬门禁：必须已取得调教助手资格（cflag:id:0 === 2，与 is_assistable 同口径）
    if ((era.get(`cflag:${id}:0`) || 0) !== 2) continue;
    if (course && !course.assi_ok(id)) continue;
    mentors.push(id);
  }
  return mentors;
}

/**
 * 计算某项课程所需的耗材补齐差价与总花费。
 */
function calc_course_total_cost(course) {
  const discount = has_maou_talent('2B') ? 0.75 : 1.0;
  const base_gold = Math.floor(course.cost * discount);
  let missing_item_gold = 0;
  const item_notes = [];
  for (const req of course.items) {
    const owned = era.get(`item:${req.id}`) || 0;
    const lack = Math.max(0, req.count - owned);
    if (lack > 0) {
      missing_item_gold += lack * req.unit_price;
      item_notes.push(`${req.name}×${req.count}(缺${lack}折算+${lack * req.unit_price}G)`);
    } else {
      item_notes.push(`${req.name}×${req.count}（库存充足）`);
    }
  }
  return {
    base_gold,
    missing_item_gold,
    total_gold: base_gold + missing_item_gold,
    item_summary: item_notes.join('、'),
  };
}

/**
 * 打开单个角色的【魔导洗脑手术 & 助手闭关代劳特训】总菜单。
 * @param {number} cid
 */
/**
 * 推送现代壳层通用子页顶栏，将返回/取消按钮统一提升至右上角。
 * @param {string} title
 * @param {string[]} chips
 * @param {Array<{acc: number, label: string, isExit?: boolean}>} quickActions
 */
function emit_accel_subpage(title, chips, quickActions) {
  try {
    require('#/system/event-bus-lite').call_handler('ui:emit_generic_subpage', {
      subpage: 'train-accelerator',
      title,
      includeGold: false,
      chips,
      quickActions,
    });
  } catch (_) {
    /* 无头测试兼容 */
  }
}

async function open_train_accelerator_menu(cid) {
  if (cid <= 0) {
    await era.printAndWait('魔王本人无需接受洗脑手术或闭关调教。');
    return 0;
  }

  for (;;) {
    await change_screen();
    const name = chara_callname(cid);
    const bw = get_brainwash_status(cid);
    const retreat = get_retreat_state(cid);
    const mark_reb = era.get(`mark:${cid}:3`) || 0;
    const unbrainwashable = (era.get(`talent:${cid}:152`) || 0) !== 0;
    const discount = has_maou_talent('2B') ? 0.75 : 1.0;

    emit_accel_subpage(
      `${name} / 魔导刻印手术与闭关特训`,
      [
        `所持资金：${era_flag.money} G`,
        `魔王气力：${chara(0).dungeon.气力}/${era.get('maxbase:0:1') || 1000}`,
        `反抗刻印：LV.${mark_reb}`,
        `洗脑侵蚀度：${bw.erosion}%`,
      ],
      [{ acc: 99, label: '返回上一页', isExit: true }],
    );

    era.drawLine({ isSolid: true });
    era.print([
      {
        content: ` ❖ 【魔导刻印手术 & 助手闭关代劳特训】 目标：${name} ❖`,
        color: COLOR.banner,
      },
    ]);
    era.print(
      ` 所持资金：${era_flag.money} G　|　魔王当前气力：${chara(0).dungeon.气力}/${era.get('maxbase:0:1') || 1000}　|　反抗刻印：LV.${mark_reb}${unbrainwashable ? ' 【持有：不受洗脑】' : ''}`,
    );
    era.print([
      { content: ` 洗脑侵蚀度：${bw.erosion}% `, color: bw.color },
      { content: `${clean_accel_parens(bw.label)} —— ${clean_accel_parens(bw.desc)}` },
    ]);
    if (retreat.active) {
      const partner_name = chara_callname(retreat.partner_id);
      if (retreat.is_patrol) {
        const role_text = retreat.is_mentor ? `学员：${partner_name} | 执教` : `导师：${partner_name} | 课题`;
        era.print([
          {
            content: ` ★ [特训中] 剩余 ${retreat.shifts_left} 半日 / 约 ${retreat.days_left} 天 | ${role_text}：【${retreat.course_name || '暗室托教'}】`,
            color: '#66ddff',
          },
        ]);
      } else {
        const t_name = retreat.talent_id > 0 ? era.get(`talentname:${retreat.talent_id}`) : '指导闭关';
        era.print([
          {
            content: ` ★ [闭关中] 剩余 ${retreat.shifts_left} 半日 / 约 ${retreat.days_left} 天 | 搭档：${partner_name} | 目标：【${t_name}】`,
            color: COLOR.magic,
          },
        ]);
      }
    }
    era.drawLine();

    // ── 第一区：魔导洗脑手术（含侵蚀度代价） ──
    era.print([{ content: ' ▌第一区：魔导洗脑手术 / 消除反抗但累积侵蚀度与属性折损 / 悬停查看详情', color: COLOR.banner }]);
    const reb_cost = Math.floor(6000 * discount);
    const active_resists = RESIST_TALENTS_TO_STRIP.filter(
      (item) => (era.get(`talent:${cid}:${item.id}`) || 0) !== 0,
    );
    const strip_cost = Math.floor(8000 * discount);
    const area1_grid = [
      [
        1,
        `[洗脑消刻印] 反抗LV.${mark_reb} · ${reb_cost}G`,
        {
          disabled: mark_reb <= 0 || unbrainwashable || era_flag.money < reb_cost,
          title: unbrainwashable
            ? '该角色持有【不受洗脑】，需先执行深渊精神冲击将其击碎。'
            : `消耗 ${reb_cost} G 强行抹去 1 级【反抗刻印】，会造成永久攻防 -5%、气力上限 -80 与 +20% 洗脑侵蚀度。`,
        },
      ],
      [
        2,
        `[洗脑剥反抗] 顽固${active_resists.length}项 / ${strip_cost}G`,
        {
          disabled: active_resists.length === 0 || unbrainwashable || era_flag.money < strip_cost,
          title:
            active_resists.length > 0
              ? `每项花费 ${strip_cost} G，侵蚀度 +15%、攻防 -5%|可剥除：${active_resists.map((r) => `【${r.name}】`).join(' ')}`
              : '该角色当前没有需要剥除的顽固反抗素质。',
        },
      ],
    ];
    if (unbrainwashable) {
      const break_cost = Math.floor(35000 * discount);
      const can_break =
        ((era.get('talent:0:93') || 0) !== 0 || (era.get('talent:0:325') || 0) !== 0) &&
        chara(0).dungeon.气力 >= 200 &&
        era_flag.money >= break_cost;
      area1_grid.push([
        3,
        `[击碎防线] 粉碎不受洗脑 / ${break_cost}G`,
        {
          disabled: !can_break,
          title: `需魔王持有【威压感】或【魔界知识】、200 气力与 ${break_cost} G；侵蚀度 +30%，永久移除【不受洗脑】与【心智壁垒】。`,
        },
      ]);
    }
    if (bw.erosion > 0) {
      const purify_cost = 25000;
      const elixir_cnt = era.get('cflag:0:9374') || 0;
      area1_grid.push([
        4,
        `[灵魂温养] 净除20%侵蚀 / ${purify_cost}G/灵药${elixir_cnt}`,
        {
          disabled: era_flag.money < purify_cost && elixir_cnt <= 0,
          title: `花费 ${purify_cost} G 或消耗 1 瓶炼金【星界灵药】（当前库存 ${elixir_cnt}），降低 20 点洗脑侵蚀度，避免滑向魔界傀儡。`,
        },
      ]);
    }
    print_button_grid(area1_grid, 2);

    era.drawLine();
    // ── 第二区：部位敏化与 高阶调教素质催化 ──
    era.print([
      {
        content: ' ▌第二区：部位敏化与高阶素质催化 / 需基础调教达标 / 不加洗脑侵蚀度',
        color: COLOR.banner,
      },
    ]);
    print_button_grid(
      [
        [
          5,
          '[部位敏化] 魔导神经改造 / 12,000 G',
          {
            title: '对应部位感觉 ≥ LV.2 / 尿道 LV.1 或经验 ≥ 10 / 可将 C/B/V/A/尿道/口部改造为敏感体质并获 +1,500 对应宝珠。',
          },
        ],
        [
          6,
          '[素质催化] 恶堕刻印灌注 / 15,000~25,000 G',
          {
            title: '满足前置条件后用金币催化觉醒性向、易绝顶、娇喘、奉仕天性、接吻魔、精爱味觉、抖S 等高阶调教素质。',
          },
        ],
      ],
      2,
    );

    era.drawLine();
    // ── 第三区：助手暗室托教（3日代训）与高阶素质闭关 ──
    const darkroom_ok = is_darkroom_eligible(cid);
    const darkroom_block_tip =
      '需先由魔王亲手调教破冰 ≥2 次且反抗刻印 ≤1（或已陷落），方可委托助手暗室代训/闭关。';
    era.print([
      {
        content: ' ▌第三区：助手暗室托教（3日代训）与高阶素质闭关',
        color: COLOR.banner,
      },
    ]);
    print_button_grid(
      [
        [
          8,
          retreat.active && retreat.is_patrol
            ? '[特训中] 查看或中止暗室托教'
            : darkroom_ok
              ? '[助手暗室托教] 3日代训特训 / 按身价计津贴'
              : '[助手暗室托教] 未破冰深化（需亲手调教≥2次）',
          {
            disabled: retreat.active ? !retreat.is_patrol : !darkroom_ok,
            title:
              retreat.active && retreat.is_patrol
                ? '查看当前暗室托教进度，或提前召回两人（已付津贴不退，已获宝珠保留）。'
                : !darkroom_ok
                  ? darkroom_block_tip
                  : '选派一名空闲助手带入暗室代训 3 天（倾心侍奉 / 堕落开发 / 四感专攻），真实执教产宝珠，期满呈献战报并可一键升级。',
          },
        ],
        [
          7,
          retreat.active && !retreat.is_patrol
            ? '[闭关中] 查看或中止高阶闭关'
            : darkroom_ok
              ? '[高阶素质闭关] 委托习得四狂/四淫 / 3天'
              : '[高阶素质闭关] 未破冰深化（需亲手调教≥2次）',
          {
            disabled: retreat.active ? retreat.is_patrol : !darkroom_ok,
            title:
              retreat.active && !retreat.is_patrol
                ? '查看当前高阶闭关进度，或提前召回两人，已付学费不退。'
                : !darkroom_ok
                  ? darkroom_block_tip
                  : '选派已陷落高技巧助手带入暗室闭关 3 天 / 极度施虐/女仆长缩至 2 天，耗 25,000~50,000 G + 媚药/润滑液，助手分润 30%。',
          },
        ],
      ],
      2,
    );
    era.printButton('返回上一页', 99, { title: '返回上一界面，不消耗半日时段。' });

    const choice = await era.input();
    if (choice === 99) return 0;

    if (choice === 1 && mark_reb > 0 && !unbrainwashable && era_flag.money >= reb_cost) {
      era_flag.money -= reb_cost;
      era.set(`mark:${cid}:3`, mark_reb - 1);
      apply_brainwash_stat_toll(cid, 5, 80, 25);
      const stage_notes = add_brainwash_erosion(cid, 20);
      await with_style('narrative', async () => {
        await era.printAndWait(
          `幽紫色的魔导术式刺入${name}的眉心，伴随着一阵压抑的痛哼，${name}眼底的叛逆火光黯淡了一分。`,
        );
      });
      era.print(
        ` ★ ${name}的【反抗刻印】降低至 LV.${mark_reb - 1}！（洗脑侵蚀度 +20% ➔ 当前 ${era.get(`cflag:${cid}:${SLOT_EROSION}`)}%，基础攻防-5%，气力上限-80，信仰-25）`,
      );
      for (const n of stage_notes) era.print(n);
      try { await require('#/system/quest-bus').quest_report('labo'); } catch (_) {
        log_caught_error('system/train-accelerator:open_train_accelerator_menu', _);
      }
      await era.waitAnyKey();
      continue;
    }

    if (choice === 2 && active_resists.length > 0 && !unbrainwashable) {
      await change_screen();
      emit_accel_subpage(
        `${name} / 洗脑剥除反抗素质`,
        [`所持资金：${era_flag.money} G`, `费用：${strip_cost} G/项`, `洗脑侵蚀度：${bw.erosion}%`],
        [{ acc: 0, label: '返回', isExit: true }],
      );
      era.print(`□ 选择要从【${name}】灵魂中强行剥除的反抗素质（每项 ${strip_cost} G / 洗脑侵蚀度+15%）`);
      era.drawLine();
      for (let i = 0; i < active_resists.length; i += 1) {
        const r = active_resists[i];
        era.printButton(
          `剥除【${r.name}】 —— ${r.desc}（${strip_cost} G）`,
          i + 1,
          { disabled: era_flag.money < strip_cost },
        );
      }
      era.drawLine();
      era.printButton('返回', 0);
      const sub = await era.input();
      if (sub >= 1 && sub <= active_resists.length && era_flag.money >= strip_cost) {
        const picked = active_resists[sub - 1];
        era_flag.money -= strip_cost;
        era.set(`talent:${cid}:${picked.id}`, 0);
        era.set(`juel:${cid}:100`, Math.floor((era.get(`juel:${cid}:100`) || 0) / 2));
        apply_brainwash_stat_toll(cid, 5, 60, 15);
        const stage_notes = add_brainwash_erosion(cid, 15);
        await era.printAndWait(
          ` ★ 魔导洗脑完成！${name}失去了【${picked.name}】，否定宝珠减半！（洗脑侵蚀度 +15% ➔ 当前 ${era.get(`cflag:${cid}:${SLOT_EROSION}`)}%）`,
        );
        for (const n of stage_notes) era.print(n);
        try { await require('#/system/quest-bus').quest_report('labo'); } catch (_) {
          log_caught_error('system/train-accelerator:open_train_accelerator_menu', _);
        }
        if (stage_notes.length > 0) await era.waitAnyKey();
      }
      continue;
    }

    if (choice === 3 && unbrainwashable) {
      const break_cost = Math.floor(35000 * discount);
      if (era_flag.money >= break_cost && chara(0).dungeon.气力 >= 200) {
        era_flag.money -= break_cost;
        chara(0).dungeon.气力 -= 200;
        era.set(`talent:${cid}:152`, 0);
        era.set(`talent:${cid}:381`, 0);
        apply_brainwash_stat_toll(cid, 8, 120, 40);
        const stage_notes = add_brainwash_erosion(cid, 30);
        await with_style('narrative', async () => {
          await era.printAndWait(
            `你凝聚魔王本源威压，直接轰入${name}严防死守的识海深处！伴随着清脆的灵魂碎裂声，${name}引以为傲的精神壁垒彻底坍塌！`,
          );
        });
        era.print(
          ` ★ ${name}失去了【不受洗脑】与【心智壁垒】！（洗脑侵蚀度 +30% ➔ 当前 ${era.get(`cflag:${cid}:${SLOT_EROSION}`)}%）`,
        );
        for (const n of stage_notes) era.print(n);
        try { await require('#/system/quest-bus').quest_report('labo'); } catch (_) {
          log_caught_error('system/train-accelerator:open_train_accelerator_menu', _);
        }
        await era.waitAnyKey();
      }
      continue;
    }

    if (choice === 4 && bw.erosion > 0) {
      const elixir_cnt = era.get('cflag:0:9374') || 0;
      if (elixir_cnt > 0) {
        era.add('cflag:0:9374', -1);
      } else if (era_flag.money >= 25000) {
        era_flag.money -= 25000;
      } else {
        continue;
      }
      add_brainwash_erosion(cid, -20);
      await era.printAndWait(
        ` ★ 灵魂温养完成！${name}的洗脑侵蚀度降低了 20%（当前侵蚀度：${era.get(`cflag:${cid}:${SLOT_EROSION}`)}%）。`,
      );
      continue;
    }

    if (choice === 5) {
      await open_sensitivity_remodel_submenu(cid);
      continue;
    }

    if (choice === 6) {
      await open_accel_awaken_submenu(cid);
      continue;
    }

    if (choice === 7) {
      await open_mentor_retreat_submenu(cid);
      continue;
    }
    if (choice === 8) {
      await open_mentor_patrol_submenu(cid);
      continue;
    }
  }
}

/**
 * 子菜单 [5]：部位敏化改造（对应感觉 >= LV.2 可改造为敏感并送 1500 宝珠）。
 */
const SENSITIVITY_PARTS = [
  { abl_id: 0, dull_id: 101, sens_id: 102, juel_id: 0, label: '阴蒂/阴茎敏感化' },
  { abl_id: 1, dull_id: 107, sens_id: 108, juel_id: 14, label: '乳房敏感化' },
  { abl_id: 2, dull_id: 103, sens_id: 104, juel_id: 1, label: '私处敏感化', female_only: true },
  { abl_id: 3, dull_id: 105, sens_id: 106, juel_id: 2, label: '肛门敏感化' },
  { abl_id: 5, dull_id: 0, sens_id: 332, juel_id: 16, label: '尿道性感开发' },
  { abl_id: 6, dull_id: 0, sens_id: 238, juel_id: 17, label: '口部敏感化' },
];

async function open_sensitivity_remodel_submenu(cid) {
  const PARTS = SENSITIVITY_PARTS;
  const cost = has_maou_talent('2B') ? 9000 : 12000;
  const name = chara_callname(cid);

    for (;;) {
    await change_screen();
    emit_accel_subpage(
      `${name} / 魔导神经敏化改造`,
      [`所持资金：${era_flag.money} G`],
      [{ acc: 0, label: '返回', isExit: true }],
    );
    era.print(`□ 【魔导神经敏化改造】 目标：${name}　|　所持金：${era_flag.money} G`);
    era.print(' 提示：将对应部位感觉调教至 LV.2 以上 / 尿道为 LV.1 或经验 ≥ 10 / 即可催化为敏感体质并获 +1,500 宝珠。');
    era.drawLine();

    const part_grid = [];
    for (let i = 0; i < PARTS.length; i += 1) {
      const p = PARTS[i];
      if (p.female_only && (era.get(`talent:${cid}:122`) || 0) !== 0) continue;
      const lv = era.get(`abl:${cid}:${p.abl_id}`) || 0;
      const has_sens = (era.get(`talent:${cid}:${p.sens_id}`) || 0) !== 0;
      const req_ok =
        p.abl_id === 5
          ? lv >= 1 || (era.get(`exp:${cid}:67`) || 0) >= 10
          : lv >= 2;
      part_grid.push([
        i + 1,
        `${p.label} / 感LV.${lv}${has_sens ? ' ★已持有' : ` · ${cost}G`}`,
        {
          disabled: has_sens || !req_ok || era_flag.money < cost,
          title: has_sens
            ? `${name}已持有该敏感素质。`
            : req_ok
              ? `消耗 ${cost} G 立即消除对应钝感、赋予敏感素质并获得 1,500 对应快感宝珠。`
              : '需先在调教中将该部位感觉提升至 LV.2 以上，尿道为感觉 LV.1 或经验 ≥ 10。',
        },
      ]);
    }
    print_button_grid(part_grid, 2);
    era.drawLine();
    era.printButton('返回', 0, { title: '返回魔导刻印手术与闭关特训主菜单。' });
    const res = await era.input();
    if (res === 0) return;
    const picked = PARTS[res - 1];
    if (picked && era_flag.money >= cost) {
      era_flag.money -= cost;
      if (picked.dull_id > 0) era.set(`talent:${cid}:${picked.dull_id}`, 0);
      era.set(`talent:${cid}:${picked.sens_id}`, 1);
      era.add(`juel:${cid}:${picked.juel_id}`, 1500);
      try { await require('#/system/quest-bus').quest_report('labo'); } catch (_) {
        log_caught_error('system/train-accelerator:open_sensitivity_remodel_submenu', _);
      }
      await era.printAndWait(
        ` ★ 神经敏化完成！${name}获得了【${era.get(`talentname:${picked.sens_id}`)}】，且对应快感宝珠 +1,500！`,
      );
    }
  }
}

/**
 * 子菜单 [6]：调教素质速成催化。
 */
async function open_accel_awaken_submenu(cid) {
  const name = chara_callname(cid);
  const discount = has_maou_talent('2B') ? 0.75 : 1.0;

  for (;;) {
    await change_screen();
    emit_accel_subpage(
      `${name} / 恶堕刻印素质催化`,
      [`所持资金：${era_flag.money} G`],
      [{ acc: 0, label: '返回', isExit: true }],
    );
    era.print(`□ 【恶堕刻印灌注 / 调教素质催化】 目标：${name}　|　所持金：${era_flag.money} G`);
    era.print(' 提示：调教 1~3 天满足基础前置即可花费金币直接催化觉醒，不增加洗脑侵蚀度 / 悬停查看前置条件与效果。');
    era.drawLine();

    const awaken_grid = [];
    for (let i = 0; i < ACCEL_AWAKEN_TALENTS.length; i += 1) {
      const item = ACCEL_AWAKEN_TALENTS[i];
      const t_name = era.get(`talentname:${item.id}`) || `素质#${item.id}`;
      const owned = (era.get(`talent:${cid}:${item.id}`) || 0) !== 0;
      const ok = item.check(cid);
      const price = Math.floor(item.cost * discount);
      const clean_req = clean_accel_parens(item.req_text);
      const clean_desc = clean_accel_parens(item.desc);
      awaken_grid.push([
        i + 1,
        `【${t_name}】${owned ? ' ★已觉醒' : ` · ${price}G`}${!owned && ok ? ' ✓可催化' : ''}`,
        {
          disabled: owned || !ok || era_flag.money < price,
          title: `【${t_name}】 · ${owned ? '已觉醒' : `${price} G · ${ok ? '前置已达标' : '前置未达标'}`}|前置：${clean_req}|效果：${clean_desc}`,
        },
      ]);
    }
    print_button_grid(awaken_grid, 2);
    era.drawLine();
    era.printButton('返回', 0, { title: '返回魔导刻印手术与闭关特训主菜单。' });
    const res = await era.input();
    if (res === 0) return;
    const picked = ACCEL_AWAKEN_TALENTS[res - 1];
    if (picked) {
      const price = Math.floor(picked.cost * discount);
      if (
        (era.get(`talent:${cid}:${picked.id}`) || 0) === 0 &&
        picked.check(cid) &&
        era_flag.money >= price
      ) {
        era_flag.money -= price;
        era.set(`talent:${cid}:${picked.id}`, 1);
        resolve_talent_conflicts(cid);
        const t_name = era.get(`talentname:${picked.id}`);
        try { await require('#/system/quest-bus').quest_report('labo'); } catch (_) {
          log_caught_error('system/train-accelerator:open_accel_awaken_submenu', _);
        }
        await era.printAndWait(
          ` ★ 恶堕刻印灌注成功！${name}觉醒了【${t_name}】！`,
        );
      }
    }
  }
}

/**
 * 子菜单 [7]：助手离席 3 天闭关代劳特训。
 */
async function open_mentor_retreat_submenu(cid) {
  const name = chara_callname(cid);
  const retreat = get_retreat_state(cid);

  if (retreat.active) {
    await change_screen();
    emit_accel_subpage(
      `${name} / 高阶素质闭关进度`,
      [`剩余：${retreat.shifts_left} 半日`],
      [{ acc: 0, label: '保持闭关并返回', isExit: true }],
    );
    const partner_name = chara_callname(retreat.partner_id);
    const t_name =
      retreat.talent_id > 0
        ? era.get(`talentname:${retreat.talent_id}`)
        : era.get(`talentname:${era.get(`cflag:${retreat.partner_id}:${SLOT_RETREAT_TALENT}`) || 0}`);
    era.print(`□ 【暗室闭关代劳特训进行中】`);
    era.print(
      ` 当前对象：${name}　|　闭关搭档：${partner_name}　|　特训项目：【${t_name || '专精特训'}】`,
    );
    era.print(` 剩余闭关时长：${retreat.shifts_left} 个半日（约 ${retreat.days_left} 天）`);
    era.drawLine();
    era.printButton('提前召回两人（中止闭关，已付学费不退）', 1);
    era.printButton('保持闭关并返回', 0);
    const ans = await era.input();
    if (ans === 1) {
      const pid = retreat.partner_id;
      era.set(`cflag:${cid}:${SLOT_RETREAT_LEFT}`, 0);
      era.set(`cflag:${cid}:${SLOT_RETREAT_TALENT}`, 0);
      era.set(`cflag:${cid}:${SLOT_RETREAT_PARTNER}`, 0);
      clear_patrol_fields(cid);
      if (pid > 0) {
        era.set(`cflag:${pid}:${SLOT_RETREAT_LEFT}`, 0);
        era.set(`cflag:${pid}:${SLOT_RETREAT_TALENT}`, 0);
        era.set(`cflag:${pid}:${SLOT_RETREAT_PARTNER}`, 0);
        clear_patrol_fields(pid);
      }
      await era.printAndWait(`已将 ${name} 与 ${partner_name} 从暗室闭关中提前召回。`);
    }
    return;
  }

  if ((era.get(`cflag:${cid}:1`) || 0) !== 0 || ptj_dispatch_state(cid).active) {
    await era.printAndWait(`${name}当前不在城内待命状态，无法安排闭关特训。`);
    return;
  }

  if (!is_darkroom_eligible(cid)) {
    const train_cnt = era.get(`cflag:${cid}:10`) || 0;
    const rebel = era.get(`mark:${cid}:3`) || 0;
    const tier = get_castle_intimacy_tier(cid);
    await era.printAndWait(
      `${name}尚未完成魔王亲手破冰深化（当前阶段 Tier ${tier}｜调教次数 ${train_cnt}/2｜反抗刻印 Lv.${rebel}，需反抗≤1 且至少已获屈服刻印或好感≥100，或已陷落），助手暂不敢擅自带入暗室托教/闭关。`,
    );
    return;
  }

  for (;;) {
    await change_screen();
    emit_accel_subpage(
      `${name} / 助手代劳高阶闭关`,
      [`所持资金：${era_flag.money} G`],
      [{ acc: 0, label: '返回', isExit: true }],
    );
    era.print(`□ 【委托助手闭关代劳特训】 受训奴隶：${name}　|　所持金：${era_flag.money} G`);
    era.print(
      ' 机制：选派已陷落助手带奴隶入暗室闭关 3 天（持极度施虐或女仆长缩至 2 天）；学费 30% 入助手私房钱，悬停查看条件。',
    );
    era.drawLine();

    const course_grid = [];
    for (let i = 0; i < MENTOR_COURSES.length; i += 1) {
      const c = MENTOR_COURSES[i];
      if (c.talent_id === 75 || c.talent_id === 232 || c.talent_id === 375) {
        if ((era.get(`talent:${cid}:122`) || 0) !== 0) continue;
      }
      const owned = (era.get(`talent:${cid}:${c.talent_id}`) || 0) !== 0;
      const t_ok = c.target_ok(cid);
      const mentors = get_eligible_mentors(cid, c);
      const cost_info = calc_course_total_cost(c);
      const clean_tier = clean_accel_parens(c.tier_label);
      const clean_treq = clean_accel_parens(c.target_req_text);
      const clean_areq = clean_accel_parens(c.assi_req_text);
      const clean_items = clean_accel_parens(cost_info.item_summary);
      course_grid.push([
        i + 1,
        `${clean_tier}${owned ? ' ★已持有' : ` · ${cost_info.total_gold}G / 导师${mentors.length}人`}`,
        {
          disabled: owned || !t_ok || mentors.length === 0 || era_flag.money < cost_info.total_gold,
          title: `受训条件：${clean_treq} ${t_ok ? '✓达标' : '×未达标'} | 导师条件：${clean_areq} ${mentors.length > 0 ? `✓有${mentors.length}名合格助手` : '×无合格助手'} | 耗材：${clean_items}`,
        },
      ]);
    }
    print_button_grid(course_grid, 2);

    era.drawLine();
    era.printButton('返回', 0, { title: '返回魔导刻印手术与闭关特训主菜单。' });
    const sel = await era.input();
    if (sel === 0) return;

    const course = MENTOR_COURSES[sel - 1];
    if (!course) continue;
    const mentors = get_eligible_mentors(cid, course);
    const cost_info = calc_course_total_cost(course);
    if (
      (era.get(`talent:${cid}:${course.talent_id}`) || 0) !== 0 ||
      !course.target_ok(cid) ||
      mentors.length === 0 ||
      era_flag.money < cost_info.total_gold
    ) {
      continue;
    }

    // 选择具体哪位助手带训
    await change_screen();
    emit_accel_subpage(
      `${name} / 选择闭关导师`,
      [`所持资金：${era_flag.money} G`, `总计：${cost_info.total_gold} G`],
      [{ acc: 0, label: '取消', isExit: true }],
    );
    era.print(`□ 选择负责调教【${name}】修习 ${course.tier_label} 的闭关导师`);
    era.print(` 费用明细：学费 ${cost_info.base_gold} G + 耗材补齐 ${cost_info.missing_item_gold} G = 总计 ${cost_info.total_gold} G（${ cost_info.item_summary }）`);
    era.drawLine();
    for (const m_id of mentors) {
      const m_name = chara_callname(m_id);
      const fast =
        (era.get(`talent:${m_id}:374`) || 0) !== 0 ||
        (era.get(`talent:${m_id}:213`) || 0) !== 0;
      const days = Math.max(1, (fast ? 2 : 3) - (has_maou_talent('2B') ? 1 : 0));
      const fee_share = Math.floor(cost_info.base_gold * 0.3);
      era.printButton(
        `指派 ${m_name}（技巧 LV.${era.get(`abl:${m_id}:12`) || 0} / 闭关 ${days} 天/${days * 2}半日 / 导师分润 +${fee_share} G）`,
        m_id,
      );
    }
    era.drawLine();
    era.printButton('取消', 0);
    const picked_mentor = await era.input();
    if (!mentors.includes(picked_mentor)) continue;

    // 扣费与扣耗材
    era_flag.money -= cost_info.total_gold;
    for (const req of course.items) {
      const owned = era.get(`item:${req.id}`) || 0;
      const consume = Math.min(owned, req.count);
      if (consume > 0) {
        era.add(`item:${req.id}`, -consume);
      }
    }

    // 助手分润与好感/经验奖励
    const fee_share = Math.floor(cost_info.base_gold * 0.3);
    era.add(`cflag:${picked_mentor}:580`, fee_share);
    era.add(`cflag:${picked_mentor}:2`, 60);
    era.add(`exp:${picked_mentor}:12`, 15);

    const fast =
      (era.get(`talent:${picked_mentor}:374`) || 0) !== 0 ||
      (era.get(`talent:${picked_mentor}:213`) || 0) !== 0;
    const days_eff = Math.max(1, (fast ? 2 : 3) - (has_maou_talent('2B') ? 1 : 0));
    const shifts = days_eff * 2;

    era.set(`cflag:${cid}:${SLOT_RETREAT_LEFT}`, shifts);
    era.set(`cflag:${cid}:${SLOT_RETREAT_TALENT}`, course.talent_id);
    era.set(`cflag:${cid}:${SLOT_RETREAT_PARTNER}`, picked_mentor);

    era.set(`cflag:${picked_mentor}:${SLOT_RETREAT_LEFT}`, shifts);
    era.set(`cflag:${picked_mentor}:${SLOT_RETREAT_TALENT}`, 0);
    era.set(`cflag:${picked_mentor}:${SLOT_RETREAT_PARTNER}`, cid);

    if (era_flag.target === cid || era_flag.target === picked_mentor) {
      era_flag.target = -1;
    }
    if (era_flag.assi === cid || era_flag.assi === picked_mentor) {
      era_flag.assi = -1;
    }

    const m_name = chara_callname(picked_mentor);
    const t_name = era.get(`talentname:${course.talent_id}`);
    await with_style('narrative', async () => {
      await era.printAndWait(
        `${m_name}领命接过媚药与刑具袋，嘴角勾起一抹意味深长的笑意，牵起${name}的锁链将其带入了隔音暗室。`,
      );
      await era.printAndWait(
        `「请魔王大人安心静候 ${shifts / 2} 日……等这扇门再度打开时，${m_name}定会将一具彻底迷恋上【${t_name}】的完美躯体呈献在您的王座前。」`,
      );
    });
    try { await require('#/system/quest-bus').quest_report('assist_train'); await require('#/system/quest-bus').quest_report('labo'); } catch (_) {
      log_caught_error('system/train-accelerator:open_mentor_retreat_submenu', _);
    }
    await era.printAndWait(
      ` ★ 闭关代劳特训已启动！${m_name} 与 ${name} 将闭关 ${shifts / 2} 天（${shifts} 个半日），期间两人暂离常规队列。`,
    );
    return;
  }
}

/**
 * 子菜单 [8]：助手暗室托教（3日代训 · 真·原生指令巡航）。
 */
async function open_mentor_patrol_submenu(cid) {
  const name = chara_callname(cid);
  const retreat = get_retreat_state(cid);

  if (retreat.active) {
    if (!retreat.is_patrol) {
      await open_mentor_retreat_submenu(cid);
      return;
    }
    await change_screen();
    emit_accel_subpage(
      `${name} / 助手暗室托教进度`,
      [`剩余：${retreat.shifts_left} 半日`],
      [{ acc: 0, label: '保持特训并返回', isExit: true }],
    );
    const partner_name = chara_callname(retreat.partner_id);
    era.print('□ 【助手暗室托教进行中】');
    era.print(
      ` 当前对象：${name}　|　${retreat.is_mentor ? '受训学员' : '执教导师'}：${partner_name}　|　课题：【${retreat.course_name || '暗室托教'}】`,
    );
    era.print(` 剩余特训时长：${retreat.shifts_left} 个半日（约 ${retreat.days_left} 天）`);
    era.drawLine();
    era.printButton('提前召回两人（中止特训，已付津贴不退，已获宝珠保留）', 1);
    era.printButton('保持特训并返回', 0);
    const ans = await era.input();
    if (ans === 1) {
      const pid = retreat.partner_id;
      era.set(`cflag:${cid}:${SLOT_RETREAT_LEFT}`, 0);
      era.set(`cflag:${cid}:${SLOT_RETREAT_TALENT}`, 0);
      era.set(`cflag:${cid}:${SLOT_RETREAT_PARTNER}`, 0);
      clear_patrol_fields(cid);
      if (pid > 0) {
        era.set(`cflag:${pid}:${SLOT_RETREAT_LEFT}`, 0);
        era.set(`cflag:${pid}:${SLOT_RETREAT_TALENT}`, 0);
        era.set(`cflag:${pid}:${SLOT_RETREAT_PARTNER}`, 0);
        clear_patrol_fields(pid);
      }
      await era.printAndWait(`已将 ${name} 与 ${partner_name} 从暗室托教中提前召回。`);
    }
    return;
  }

  if ((era.get(`cflag:${cid}:1`) || 0) !== 0 || ptj_dispatch_state(cid).active) {
    await era.printAndWait(`${name}当前不在城内待命状态，无法安排暗室托教。`);
    return;
  }

  if (!is_darkroom_eligible(cid)) {
    const train_cnt = era.get(`cflag:${cid}:10`) || 0;
    const rebel = era.get(`mark:${cid}:3`) || 0;
    const tier = get_castle_intimacy_tier(cid);
    await era.printAndWait(
      `${name}尚未完成魔王亲手破冰深化（当前阶段 Tier ${tier}｜调教次数 ${train_cnt}/2｜反抗刻印 Lv.${rebel}，需反抗≤1 且至少已获屈服刻印或好感≥100，或已陷落），助手暂不敢擅自带入暗室托教/闭关。`,
    );
    return;
  }

  let protect_virgin = true;
  let allow_credit = true;
  const is_male = (era.get(`talent:${cid}:122`) || 0) !== 0;
  const is_virgin = (era.get(`talent:${cid}:0`) || 0) !== 0;
  const love_locked =
    (era.get(`talent:${cid}:254`) || 0) !== 0 ||
    (era.get(`talent:${cid}:376`) || 0) !== 0 ||
    (era.get(`talent:${cid}:184`) || 0) !== 0;
  const rebel_lv = era.get(`mark:${cid}:3`) || 0;

  for (;;) {
    await change_screen();
    emit_accel_subpage(
      `${name} / 助手暗室托教`,
      [`所持资金：${era_flag.money} G`],
      [{ acc: 0, label: '返回', isExit: true }],
    );
    const mentors = get_eligible_mentors(cid, null);
    era.print(`□ 【助手暗室托教（3日代训）】 受训对象：${name}　|　所持金：${era_flag.money} G`);
    era.print(
      ' 机制：指派 1 名空闲助手带入暗室按真实调教指令代训 3 天，按助手身价计津贴（30%入私房钱），期满呈献战报并可一键升级。',
    );
    if (rebel_lv > 0) {
      era.print([
        {
          content: ` 提示：${name}当前持有【反抗刻印 LV.${rebel_lv}】，代训不会消去反抗刻印（反抗之心唯由魔王本人折服），且高反抗会降低部分指令通过率。`,
          color: COLOR.warn,
        },
      ]);
    }
    if (mentors.length === 0) {
      era.print([
        {
          content: ' 提示：当前城内没有空闲的已陷落助手可派往暗室执教。',
          color: COLOR.danger,
        },
      ]);
    }
    era.drawLine();

    const grid = [];
    for (const c of PATROL_COURSES) {
      if (c.female_only && is_male) continue;
      const disabled_love = c.mode === 1 && love_locked;
      grid.push([
        c.mode,
        `[${c.name}]${disabled_love ? ' ×爱慕锁死' : ''}`,
        {
          disabled: mentors.length === 0 || disabled_love,
          title: disabled_love
            ? '该角色因【魔之刻印/魔界傀儡/家族护卫】无法觉醒爱慕，建议改选堕落开发或四感专攻。'
            : c.target_desc,
        },
      ]);
    }
    print_button_grid(grid, 2);

    era.drawLine();
    if (is_virgin && !is_male) {
      era.printButton(
        `初体验保护：${protect_virgin ? '【已开启】仅外围开发，不破处' : '【已放开】允许深入开发'}`,
        91,
      );
    }
    era.printButton(
      `耗材补给：${allow_credit ? '【库存优先 + 实验室原价代垫（期满结清）】' : '【仅用现有背包库存】'}`,
      92,
    );
    era.printButton('返回', 0);

    const sel = await era.input();
    if (sel === 0) return;
    if (sel === 91 && is_virgin && !is_male) {
      protect_virgin = !protect_virgin;
      continue;
    }
    if (sel === 92) {
      allow_credit = !allow_credit;
      continue;
    }

    const course = get_patrol_course(sel);
    if (!course || mentors.length === 0) continue;
    if (course.female_only && is_male) continue;
    if (course.mode === 1 && love_locked) continue;

    await change_screen();
    emit_accel_subpage(
      `${name} / 选择暗室导师`,
      [`所持资金：${era_flag.money} G`],
      [{ acc: 0, label: '返回重选课题', isExit: true }],
    );
    era.print(`□ 选择执教【${name} · ${course.name}】的暗室导师　|　所持金：${era_flag.money} G`);
    era.print(' 导师津贴挂钩其当前身价与练度（越强则每步指导产出越高），其中 30% 入导师私房钱。');
    era.drawLine();
    for (const m_id of mentors) {
      const m_name = chara_callname(m_id);
      const arch = classify_mentor_archetype(m_id);
      const fee = calc_mentor_allowance(m_id);
      const tech = era.get(`abl:${m_id}:12`) || 0;
      const fast =
        (era.get(`talent:${m_id}:374`) || 0) !== 0 ||
        (era.get(`talent:${m_id}:213`) || 0) !== 0;
      const days = Math.max(1, (fast ? 2 : 3) - (has_maou_talent('2B') ? 1 : 0));
      era.printButton(
        `指派 ${m_name} [${arch.label} · 技巧LV.${tech} · 津贴 ${fee.final_fee}G / ${days}天]`,
        m_id,
        {
          disabled: era_flag.money < fee.final_fee,
          title: `助手估值 ${fee.sale_price} G | 3日津贴 ${fee.final_fee} G（分润 +${fee.share} G 入私房钱）| 耗时 ${days} 天（${days * 2} 半日）`,
        },
      );
    }
    era.drawLine();
    era.printButton('返回重选课题', 0);
    const picked_mentor = await era.input();
    if (!mentors.includes(picked_mentor)) continue;

    const fee = calc_mentor_allowance(picked_mentor);
    if (era_flag.money < fee.final_fee) continue;

    era_flag.money -= fee.final_fee;
    era.add(`cflag:${picked_mentor}:580`, fee.share);
    era.add(`cflag:${picked_mentor}:2`, 30);

    const fast =
      (era.get(`talent:${picked_mentor}:374`) || 0) !== 0 ||
      (era.get(`talent:${picked_mentor}:213`) || 0) !== 0;
    const days_eff = Math.max(1, (fast ? 2 : 3) - (has_maou_talent('2B') ? 1 : 0));
    const shifts = days_eff * 2;
    const opts =
      (protect_virgin ? OPT_PROTECT_VIRGIN : 0) | (allow_credit ? OPT_ALLOW_CREDIT : 0);

    clear_patrol_fields(cid);
    clear_patrol_fields(picked_mentor);

    era.set(`cflag:${cid}:${SLOT_RETREAT_LEFT}`, shifts);
    era.set(`cflag:${cid}:${SLOT_RETREAT_TALENT}`, 0);
    era.set(`cflag:${cid}:${SLOT_RETREAT_PARTNER}`, picked_mentor);
    era.set(`portcflag:${cid}:${KEY_PATROL_MODE}`, course.mode);
    era.set(`portcflag:${cid}:${KEY_PATROL_OPTS}`, opts);
    era.set(`portcflag:${cid}:${KEY_PATROL_INIT_JUEL}`, sum_core_juels(cid));

    era.set(`cflag:${picked_mentor}:${SLOT_RETREAT_LEFT}`, shifts);
    era.set(`cflag:${picked_mentor}:${SLOT_RETREAT_TALENT}`, 0);
    era.set(`cflag:${picked_mentor}:${SLOT_RETREAT_PARTNER}`, cid);
    era.set(`portcflag:${picked_mentor}:${KEY_PATROL_MODE}`, 100 + course.mode);

    if (era_flag.target === cid || era_flag.target === picked_mentor) {
      era_flag.target = -1;
    }
    if (era_flag.assi === cid || era_flag.assi === picked_mentor) {
      era_flag.assi = -1;
    }

    const m_name = chara_callname(picked_mentor);
    const arch = classify_mentor_archetype(picked_mentor);
    await with_style('narrative', async () => {
      await era.printAndWait(arch.open_line(m_name, name, course));
    });
    try {
      await require('#/system/quest-bus').quest_report('assist_train');
      await require('#/system/quest-bus').quest_report('labo');
    } catch (_) {
      log_caught_error('system/train-accelerator:open_mentor_patrol_submenu', _);
    }
    await era.printAndWait(
      ` ★ 暗室托教已启动！${m_name} 与 ${name} 将进行 ${days_eff} 天（${shifts} 个半日）的【${course.name}】，个人页签已标为 [特训中]。`,
    );
    return;
  }
}

/**
 * 秘密实验室入口：先选一名城内奴隶，再进入其【魔导洗脑手术 & 助手闭关代劳特训】菜单。
 */
async function open_labo_accelerator_hub() {
  for (;;) {
    await change_screen();
    emit_accel_subpage(
      '魔导刻印手术与闭关特训',
      [`所持资金：${era_flag.money} G`],
      [{ acc: 999, label: '返回实验室', isExit: true }],
    );
    era.print('□ 【魔导洗脑手术 & 助手闭关代劳特训】 请选择目标奴隶');
    era.drawLine();
    const added = (era.getAddedCharacters && era.getAddedCharacters()) || [];
    for (const cid of added) {
      if (cid <= 0) continue;
      if ((era.get(`cflag:${cid}:1`) || 0) !== 0) continue;
      const bw = get_brainwash_status(cid);
      const ret = get_retreat_state(cid);
      const reb = era.get(`mark:${cid}:3`) || 0;
      const ret_tag = ret.active ? ` [★${ret.is_patrol ? '特训中' : '闭关中'}：余${ret.shifts_left}半日]` : '';
      era.printButton(
        `${chara_callname(cid)}（顺从LV.${era.get(`abl:${cid}:10`) || 0}|欲望LV.${era.get(`abl:${cid}:11`) || 0}|反抗LV.${reb}|洗脑侵蚀：${bw.erosion}%）${ret_tag}`,
        cid,
      );
    }
    era.drawLine();
    era.printButton('返回实验室', 999);
    const sel = await era.input();
    if (sel === 999) return 0;
    if (added.includes(sel) && sel > 0) {
      await open_train_accelerator_menu(sel);
    }
  }
}

/**
 * 每半日回合结束时（turnend-settle.js）推进所有闭关特训角色的进度与出关汇报演出。
 */
async function settle_mentor_retreats() {
  const added = (era.getAddedCharacters && era.getAddedCharacters()) || [];
  const processed = new Set();

  for (const cid of added) {
    if (cid <= 0 || processed.has(cid)) continue;
    const left = era.get(`cflag:${cid}:${SLOT_RETREAT_LEFT}`) || 0;
    const talent_id = era.get(`cflag:${cid}:${SLOT_RETREAT_TALENT}`) || 0;
    const mentor_id = era.get(`cflag:${cid}:${SLOT_RETREAT_PARTNER}`) || 0;
    const patrol_raw = era.get(`portcflag:${cid}:${KEY_PATROL_MODE}`) || 0;
    if (left <= 0) continue;

    // ── 分支 A：助手暗室托教（3日代训 · 真·原生指令巡航） ──
    if (patrol_raw > 0 && patrol_raw < 100) {
      processed.add(cid);
      if (mentor_id > 0) processed.add(mentor_id);

      const s_name = chara_callname(cid);
      const m_name = mentor_id > 0 ? chara_callname(mentor_id) : '导师';
      const course = get_patrol_course(patrol_raw);
      const arch = classify_mentor_archetype(mentor_id);

      era.add(`cflag:${cid}:10`, 1);
      try {
        era.set('global:total_trains', (era.get('global:total_trains') || 0) + 1);
      } catch (_) {}

      let shift_res = { steps: 0 };
      try {
        shift_res = await run_patrol_halfday_shift(cid, mentor_id, patrol_raw);
      } catch (err) {
        log_caught_error('system/train-accelerator:settle_mentor_retreats:patrol', err);
      }

      const next_left = left - 1;
      era.set(`cflag:${cid}:${SLOT_RETREAT_LEFT}`, next_left);
      if (mentor_id > 0) {
        era.set(`cflag:${mentor_id}:${SLOT_RETREAT_LEFT}`, next_left);
      }

      if (next_left > 0) {
        const line_fn = arch.mid_lines[next_left % arch.mid_lines.length];
        const mid_text = line_fn
          ? line_fn(m_name, s_name)
          : `${m_name}正在暗室中指导${s_name}进行【${course ? course.name : '暗室托教'}】`;
        era.print(
          ` ❖ [暗室托教] ${mid_text}（本场 ${shift_res.steps} 步，余 ${next_left} 半日）`,
        );
      } else {
        era.set(`cflag:${cid}:${SLOT_RETREAT_TALENT}`, 0);
        era.set(`cflag:${cid}:${SLOT_RETREAT_PARTNER}`, 0);
        if (mentor_id > 0) {
          era.set(`cflag:${mentor_id}:${SLOT_RETREAT_TALENT}`, 0);
          era.set(`cflag:${mentor_id}:${SLOT_RETREAT_PARTNER}`, 0);
        }
        await present_patrol_graduation_report(cid, mentor_id, patrol_raw);
      }
      continue;
    }

    // ── 分支 B：原有高阶素质闭关（四狂/四淫/极度受虐/两穴狂） ──
    if (talent_id <= 0) continue;

    processed.add(cid);
    if (mentor_id > 0) processed.add(mentor_id);

    const course = MENTOR_COURSES.find((c) => c.talent_id === talent_id);
    const s_name = chara_callname(cid);
    const m_name = mentor_id > 0 ? chara_callname(mentor_id) : '导师';
    const t_name = era.get(`talentname:${talent_id}`) || `素质#${talent_id}`;

    // 每半日累积经验、宝珠与调教回数
    era.add(`cflag:${cid}:10`, 1);
    try {
      era.set('global:total_trains', (era.get('global:total_trains') || 0) + 1);
    } catch (_) {}
    if (course) {
      era.add(`exp:${cid}:${course.exp_idx}`, 15);
      era.add(`exp:${cid}:2`, 8);
      era.add(`juel:${cid}:${course.juel_idx}`, 800);
      era.add(`juel:${cid}:5`, 600);
    }

    const next_left = left - 1;
    era.set(`cflag:${cid}:${SLOT_RETREAT_LEFT}`, next_left);
    if (mentor_id > 0) {
      era.set(`cflag:${mentor_id}:${SLOT_RETREAT_LEFT}`, next_left);
    }

    if (next_left > 0) {
      era.print(
        ` ❖ [暗室闭关特训] ${m_name} 正在暗室中对 ${s_name} 进行【${t_name}】深层开发（剩余 ${next_left} 个半日）……`,
      );
    } else {
      // 期满出关！
      era.set(`cflag:${cid}:${SLOT_RETREAT_TALENT}`, 0);
      era.set(`cflag:${cid}:${SLOT_RETREAT_PARTNER}`, 0);
      if (mentor_id > 0) {
        era.set(`cflag:${mentor_id}:${SLOT_RETREAT_TALENT}`, 0);
        era.set(`cflag:${mentor_id}:${SLOT_RETREAT_PARTNER}`, 0);
      }
      era.set(`talent:${cid}:${talent_id}`, 1);
      resolve_talent_conflicts(cid);
      if (course && (era.get(`abl:${cid}:${course.abl_idx}`) || 0) < 5) {
        era.add(`abl:${cid}:${course.abl_idx}`, 1);
      }

      era.drawLine();
      await with_style('narrative', async () => {
        era.print(
          ` ★ 【暗室闭关期满 / 调教成果呈献】 ${m_name} 推开暗室大门，牵着双颊潮红、眼神彻底迷离的 ${s_name} 来到王座前跪伏行礼。`,
        );
        era.print(
          ` 经过整整三昼夜不眠不休的秘药催发与极致玩弄，${s_name}的身体已经彻底记住了那份深入骨髓的快感，当着你的面主动展现出渴求的姿态……`,
        );
      });
      await era.printAndWait(
        ` ★ 特训大功告成！${s_name} 正式获得了上位素质【${t_name}】！（两人已回归城内待命队列）`,
      );
    }
  }

  // ── 兜底自愈：清理孤儿/失步或旧版 PortCFlag 槽位顺移导致的残留闭关锁 ──
  for (const cid of added) {
    if (cid <= 0 || processed.has(cid)) continue;
    const left = era.get(`cflag:${cid}:${SLOT_RETREAT_LEFT}`) || 0;
    if (left <= 0) continue;
    const partner_id = era.get(`cflag:${cid}:${SLOT_RETREAT_PARTNER}`) || 0;
    processed.add(cid);
    if (partner_id > 0) processed.add(partner_id);

    const next_left = Math.max(0, left - 1);
    era.set(`cflag:${cid}:${SLOT_RETREAT_LEFT}`, next_left);
    if (partner_id > 0 && (era.get(`cflag:${partner_id}:${SLOT_RETREAT_LEFT}`) || 0) > 0) {
      era.set(`cflag:${partner_id}:${SLOT_RETREAT_LEFT}`, next_left);
    }
    const c_name = chara_callname(cid);
    const p_name = partner_id > 0 ? chara_callname(partner_id) : '';
    if (next_left > 0) {
      era.print(
        ` ❖ [暗室闭关推进] ${c_name}${p_name ? ` 与 ${p_name}` : ''} 正在暗室中继续闭关（余 ${next_left} 半日）……`,
      );
    } else {
      era.set(`cflag:${cid}:${SLOT_RETREAT_TALENT}`, 0);
      era.set(`cflag:${cid}:${SLOT_RETREAT_PARTNER}`, 0);
      clear_patrol_fields(cid);
      if (partner_id > 0) {
        era.set(`cflag:${partner_id}:${SLOT_RETREAT_LEFT}`, 0);
        era.set(`cflag:${partner_id}:${SLOT_RETREAT_TALENT}`, 0);
        era.set(`cflag:${partner_id}:${SLOT_RETREAT_PARTNER}`, 0);
        clear_patrol_fields(partner_id);
      }
      await era.printAndWait(
        ` ★ [暗室闭关期满] ${c_name}${p_name ? ` 与 ${p_name}` : ''} 已结束暗室闭关，回归城内待命队列。`,
      );
    }
  }
}

module.exports = {
  ACCEL_AWAKEN_TALENTS,
  MENTOR_COURSES,
  RESIST_TALENTS_TO_STRIP,
  SENSITIVITY_PARTS,
  open_mentor_patrol_submenu,
  open_mentor_retreat_submenu,
  SLOT_EROSION,
  SLOT_RETREAT_LEFT,
  SLOT_RETREAT_TALENT,
  SLOT_RETREAT_PARTNER,
  get_brainwash_status,
  add_brainwash_erosion,
  apply_brainwash_stat_toll,
  get_retreat_state,
  is_darkroom_eligible,
  open_train_accelerator_menu,
  open_labo_accelerator_hub,
  settle_mentor_retreats,
};
