/**
 * @file 魔王布道与神权颠覆系统（中后期帝国向·去金钱化宗教系统）。
 *
 * 槽位（game/yml/ExFlag.yml 9039-9048，旧档默认全 0）：
 *   - exflag:9039 cult_faith_score     总传教度
 *   - exflag:9040 cult_grace_axis      恩宠/崇拜轴
 *   - exflag:9041 cult_dread_axis      畏怖/神罚轴
 *   - exflag:9042 cult_stream_power    水晶布道流行热度
 *   - exflag:9043 cult_stream_expire   水晶布道剩余天数
 *   - exflag:9044 cult_tribute_cd      活人供奉冷却倒计时（天）
 *   - exflag:9045 cult_policy_bits     策略与里程碑位域
 *   - exflag:9046 cult_oldgods_a       旧神 0..2 动摇度（各 7 bit）
 *   - exflag:9047 cult_oldgods_b       旧神 3..5 动摇度（各 7 bit）
 *   - exflag:9048 cult_daily_exec_cap  每日处刑布道限额戳（day_key*1000 + used）
 *
 * 自定义教团名：cstr:0:9540（空串表示使用随主导教义动态变化的默认名号）。
 * 终身一次「弃教宣言」录制标记：cflag:<cid>:1890。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { chara } = require('#/facade/chara');
const { chara_callname } = require('#/utils/callname-utils');
const { input_text } = require('#/utils/input-text');
const { change_screen } = require('#/page/components/screen-change');
const { emit_generic_subpage_ui } = require('#/utils/subpage-ui-payload');
const { log_caught_error } = require('#/utils/safe-catch');

const CULT_NAME_CSTR = 'cstr:0:9540';
const RECANT_CFLAG_SLOT = 1890;

const BIT_GENDER_MASK = 0b11; // bit0-1: 0 不限 / 1 仅女 / 2 仅男
const BIT_AUTO_CONVERT_FULL = 1 << 2; // bit2: 满员直接静默折算威望+魔力源
const BIT_CULT_FOUNDED = 1 << 4; // bit4: 教团正式创立
const BIT_ALLOW_INQUISITION = 1 << 5; // bit5: 旧教审判团反扑开关（默认关）
const FOCUS_GOD_SHIFT = 6; // bit6-8: 0 自动 / 1..6 指定 god_id = val - 1
const GOD_FALLEN_BIT_BASE = 9; // bit9-14: 单神覆灭里程碑已播
const BIT_RAGNAROK_DONE = 1 << 15; // bit15: 六神全灭里程碑已播
const TIER_ANNOUNCE_SHIFT = 16; // bit16-18: 已播报最高阶梯 (0..4)

const DAILY_EXEC_SOFT_CAP = 60;
const DAILY_EXEC_GOD_CAP = 28;
const TRIBUTE_COOLDOWN_DAYS = 7;

const default_rand = (n) => Math.floor(Math.random() * n);

/** 严格对齐 chara/look.js 的 6 尊旧神目录。 */
const OLD_GODS = [
  {
    id: 0,
    name: '慈悲与救赎的圣母女神',
    short: '圣母女神',
    realm: 1,
    realm_name: '人间界',
    fallen_grace_line: '各地修道院的钟声改诵新主圣名，曾经跪祈宽恕的信众纷纷捧起水晶祷念{cult}。',
    fallen_dread_line: '仁慈的圣母像在魔焰与处刑台阴影中轰然崩碎，绝望的民众再不敢仰望昔日的祈祷之所。',
  },
  {
    id: 1,
    name: '裁决与荣光的秩序之神',
    short: '秩序之神',
    realm: 1,
    realm_name: '人间界',
    fallen_grace_line: '骑士团昔日高举的裁决之剑尽数垂首，人间界的法则与荣光如今以{cult}之名为准绳。',
    fallen_dread_line: '铁血神罚撕碎了旧教审判的虚伪权威，秩序之神的圣徽沦为阶下囚胸前褪色的废铁。',
  },
  {
    id: 2,
    name: '丰饶的大地女神',
    short: '大地女神',
    realm: 2,
    realm_name: '精灵界',
    fallen_grace_line: '林间祭坛的古木垂下低枝，巫女们摘下旧神花冠，将丰饶之礼转献至{cult}座下。',
    fallen_dread_line: '腐化魔雾漫过荒芜的丰饶神庙，昔日被膜拜的大地之母再无力回应半声哀求。',
  },
  {
    id: 3,
    name: '包容一切的大海女神',
    short: '大海女神',
    realm: 2,
    realm_name: '精灵界',
    fallen_grace_line: '潮汐低吟不再呼唤古老海神，曾侍奉净水与慈爱的圣女们已将全部虔诚献给{cult}。',
    fallen_dread_line: '漆黑的深渊倒影吞没了海神圣殿，狂涛之中唯有{cult}的威严之名响彻海岸。',
  },
  {
    id: 4,
    name: '潜藏地底的死亡女神',
    short: '死亡女神',
    realm: 3,
    realm_name: '龙之山脉',
    fallen_grace_line: '幽暗祭礼与亡灵咒文尽数改写归属，掌管终焉的旧神黯然退位，万灵转归{cult}庇护。',
    fallen_dread_line: '就连地底的死神也屈服于更深沉的恐怖之下，残存的咒术师在颤抖中向{cult}献上灵骨。',
  },
  {
    id: 5,
    name: '纯洁的神圣女神',
    short: '神圣女神',
    realm: 4,
    realm_name: '天界',
    fallen_grace_line: '天穹最后一道纯白光环彻底染作绯紫，万千信徒在圣歌般的魔导投影下归心{cult}。',
    fallen_dread_line: '高悬九天的神圣神座在铁血神罚中彻底倾覆，旧世界的最后一道信仰防线土崩瓦解！',
  },
];

const TIER_META = [
  { lv: 0, label: '异端微火', score: 0, fallen: 0, priests: 0, weekly_mana: 0, faith_cut: 0 },
  { lv: 1, label: '地下密会', score: 60, fallen: 0, priests: 0, weekly_mana: 1, faith_cut: 10 },
  { lv: 2, label: '跨境教团', score: 220, fallen: 0, priests: 0, weekly_mana: 2, faith_cut: 20, need_either_p_or_f: true },
  { lv: 3, label: '魔界圣教', score: 550, fallen: 2, priests: 2, weekly_mana: 3, faith_cut: 30 },
  { lv: 4, label: '四界国教', score: 1100, fallen: 4, priests: 0, weekly_mana: 4, faith_cut: 45 },
];

function get_bits() {
  return Number(era_exflag.cult_policy_bits || 0);
}

function set_bits(v) {
  era_exflag.cult_policy_bits = v >>> 0;
}

function is_cult_founded() {
  return (get_bits() & BIT_CULT_FOUNDED) !== 0;
}

function get_gender_pref() {
  return get_bits() & BIT_GENDER_MASK;
}

function set_gender_pref(pref) {
  const clean = pref === 1 || pref === 2 ? pref : 0;
  set_bits((get_bits() & ~BIT_GENDER_MASK) | clean);
}

function get_auto_convert_full() {
  return (get_bits() & BIT_AUTO_CONVERT_FULL) !== 0;
}

function set_auto_convert_full(on) {
  set_bits(on ? get_bits() | BIT_AUTO_CONVERT_FULL : get_bits() & ~BIT_AUTO_CONVERT_FULL);
}

function get_allow_inquisition() {
  return (get_bits() & BIT_ALLOW_INQUISITION) !== 0;
}

function set_allow_inquisition(on) {
  set_bits(on ? get_bits() | BIT_ALLOW_INQUISITION : get_bits() & ~BIT_ALLOW_INQUISITION);
}

function get_raw_focus_god() {
  return (get_bits() >> FOCUS_GOD_SHIFT) & 0b111;
}

function set_raw_focus_god(val) {
  const clean = val >= 1 && val <= 6 ? val : 0;
  set_bits((get_bits() & ~(0b111 << FOCUS_GOD_SHIFT)) | (clean << FOCUS_GOD_SHIFT));
}

function get_old_god_erosion(god_id) {
  if (god_id < 0 || god_id >= OLD_GODS.length) return 0;
  const packed = god_id < 3 ? Number(era_exflag.cult_oldgods_a || 0) : Number(era_exflag.cult_oldgods_b || 0);
  const shift = (god_id < 3 ? god_id : god_id - 3) * 7;
  return Math.max(0, Math.min(100, (packed >> shift) & 0x7f));
}

function set_old_god_erosion(god_id, val) {
  if (god_id < 0 || god_id >= OLD_GODS.length) return 0;
  const clamped = Math.max(0, Math.min(100, Math.floor(val)));
  const shift = (god_id < 3 ? god_id : god_id - 3) * 7;
  const mask = 0x7f << shift;
  if (god_id < 3) {
    const cur = Number(era_exflag.cult_oldgods_a || 0);
    era_exflag.cult_oldgods_a = (cur & ~mask) | (clamped << shift);
  } else {
    const cur = Number(era_exflag.cult_oldgods_b || 0);
    era_exflag.cult_oldgods_b = (cur & ~mask) | (clamped << shift);
  }
  return clamped;
}

function count_fallen_old_gods() {
  let n = 0;
  for (let i = 0; i < OLD_GODS.length; i += 1) {
    if (get_old_god_erosion(i) >= 100) n += 1;
  }
  return n;
}

function get_focus_old_god_id() {
  const raw = get_raw_focus_god();
  if (raw >= 1 && raw <= 6 && get_old_god_erosion(raw - 1) < 100) {
    return raw - 1;
  }
  for (let i = 0; i < OLD_GODS.length; i += 1) {
    if (get_old_god_erosion(i) < 100) return i;
  }
  return -1;
}

/** 严格按 look.js 优先级解析角色原侍奉的旧神 ID（0..5，非宗教背景返回 -1）。 */
function resolve_chara_old_god_id(cid) {
  if (cid <= 0) return -1;
  const job = era.get(`talent:${cid}:315`) || 0;
  if (job === 2) return 0; // 修女 → 圣母女神
  if (job === 29 || job === 31) return 1; // 圣武士/审判密探 → 秩序之神
  if (job === 11) return 2; // 巫女 → 大地女神
  if (job === 12) return 3; // 圣女 → 大海女神
  if (era.get(`talent:${cid}:250`)) return 4; // 咒术 → 死亡女神
  if (era.get(`talent:${cid}:242`)) return 5; // 法术 → 神圣女神
  return -1;
}

function get_cult_doctrine() {
  const grace = era_exflag.cult_grace_axis || 0;
  const dread = era_exflag.cult_dread_axis || 0;
  if (grace >= 20 && grace >= dread * 1.3) return 'grace';
  if (dread >= 20 && dread >= grace * 1.3) return 'dread';
  return 'balanced';
}

function get_cult_doctrine_label() {
  const d = get_cult_doctrine();
  if (d === 'grace') return '恩宠/崇拜主导';
  if (d === 'dread') return '畏怖/神罚主导';
  return '恩威并施';
}

function get_default_cult_name() {
  const d = get_cult_doctrine();
  if (d === 'grace') return '魔王恩宠圣殿';
  if (d === 'dread') return '猩红神罚魔教';
  return '万界魔神教团';
}

function get_cult_name() {
  const custom = String(era.get(CULT_NAME_CSTR) || '').trim();
  return custom || get_default_cult_name();
}

function set_cult_name(raw) {
  const cleaned = Array.from(String(raw || '').trim()).slice(0, 16).join('');
  era.set(CULT_NAME_CSTR, cleaned);
  return get_cult_name();
}

function get_cult_display_faith_title() {
  return is_cult_founded() ? `${get_cult_name()}·魔王大人` : '魔王大人';
}

function get_old_god_state_label(erosion, cult_name = get_cult_name()) {
  if (erosion >= 100) return `已被「${cult_name}」取代`;
  if (erosion >= 70) return '崩裂';
  if (erosion >= 30) return '动摇';
  return '稳固';
}

function is_cult_priestess(cid) {
  if (cid <= 0) return false;
  if ((era.get(`cflag:${cid}:1`) || 0) === -1) return false;
  const fallen = (era.get(`talent:${cid}:85`) || 0) !== 0 || (era.get(`talent:${cid}:76`) || 0) !== 0;
  if (!fallen) return false;
  return resolve_chara_old_god_id(cid) >= 0 || (era.get(`talent:${cid}:282`) || 0) !== 0;
}

function list_cult_priestesses() {
  const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
  return added.filter((cid) => is_cult_priestess(cid));
}

function is_cult_unlocked() {
  if (is_cult_founded()) return true;
  if ((era.get('flag:82') || 0) >= 1) return true;
  return list_cult_priestesses().length > 0;
}

function found_cult(custom_name = '') {
  set_bits(get_bits() | BIT_CULT_FOUNDED);
  if (custom_name !== undefined && custom_name !== null) {
    set_cult_name(custom_name);
  }
  return get_cult_name();
}

function get_cult_level() {
  const score = era_exflag.cult_faith_score || 0;
  const fallen = count_fallen_old_gods();
  const priests = list_cult_priestesses().length;
  if (score >= 1100 && fallen >= 4) return 4;
  if (score >= 550 && fallen >= 2 && priests >= 2) return 3;
  if (score >= 220 && (priests >= 1 || fallen >= 1)) return 2;
  if (score >= 60) return 1;
  return 0;
}

function get_next_tier_hint() {
  const lv = get_cult_level();
  if (lv >= 4) return '已达最高阶梯【Lv.4 四界国教】';
  const next = TIER_META[lv + 1];
  const score = era_exflag.cult_faith_score || 0;
  const fallen = count_fallen_old_gods();
  const priests = list_cult_priestesses().length;
  const parts = [`传教度 ${score}/${next.score}`];
  if (next.need_either_p_or_f) {
    parts.push(`祭司 ${priests} 或覆灭旧神 ${fallen}（需 ≥1）`);
  } else {
    if (next.fallen > 0) parts.push(`覆灭旧神 ${fallen}/${next.fallen}`);
    if (next.priests > 0) parts.push(`改宗祭司 ${priests}/${next.priests}`);
  }
  return `下一阶【Lv.${next.lv} ${next.label}】：${parts.join('，')}`;
}

/**
 * 侵蚀指定旧神动摇度（0..100），首次达 100 时触发覆灭里程碑（威望+3，魔力源+2）；
 * 6 尊全灭时触发【万界唯魔 · 诸神黄昏】（威望+10，魔力源+5）。
 */
function erode_old_god(god_id, delta, notes = []) {
  if (god_id < 0 || god_id >= OLD_GODS.length || delta <= 0) return false;
  const prev = get_old_god_erosion(god_id);
  const next = set_old_god_erosion(god_id, prev + delta);
  if (prev < 100 && next >= 100) {
    const bit = 1 << (GOD_FALLEN_BIT_BASE + god_id);
    if ((get_bits() & bit) === 0) {
      set_bits(get_bits() | bit);
      era_exflag.prestige = (era_exflag.prestige || 0) + 3;
      era.add('item:28', 2);
      const god = OLD_GODS[god_id];
      const cult_name = get_cult_name();
      const line = (get_cult_doctrine() === 'dread' ? god.fallen_dread_line : god.fallen_grace_line)
        .replaceAll('{cult}', `「${cult_name}」`);
      notes.push(`★ 【神座倾覆】${god.name}已被「${cult_name}」彻底取代！（威望+3，水晶球魔力源+2）`);
      notes.push(`　${line}`);
    }
    if (count_fallen_old_gods() >= OLD_GODS.length && (get_bits() & BIT_RAGNAROK_DONE) === 0) {
      set_bits(get_bits() | BIT_RAGNAROK_DONE);
      era_exflag.prestige = (era_exflag.prestige || 0) + 10;
      era.add('item:28', 5);
      notes.push(`★★ 【万界唯魔 · 诸神黄昏】六尊旧神尽数倾覆，四界信仰尽归「${get_cult_name()}」！（威望+10，水晶球魔力源+5）`);
    }
    return true;
  }
  return false;
}

function add_cult_progress({
  score = 0,
  grace = 0,
  dread = 0,
  primary_god = -1,
  primary_erosion = 0,
  splash_erosion = 0,
} = {}) {
  if (score > 0) era_exflag.cult_faith_score = (era_exflag.cult_faith_score || 0) + score;
  if (grace > 0) era_exflag.cult_grace_axis = (era_exflag.cult_grace_axis || 0) + grace;
  if (dread > 0) era_exflag.cult_dread_axis = (era_exflag.cult_dread_axis || 0) + dread;

  const notes = [];
  const target_god =
    primary_god >= 0 && primary_god < OLD_GODS.length && get_old_god_erosion(primary_god) < 100
      ? primary_god
      : get_focus_old_god_id();
  if (target_god >= 0 && primary_erosion > 0) {
    erode_old_god(target_god, primary_erosion, notes);
  }
  if (splash_erosion > 0) {
    for (let i = 0; i < OLD_GODS.length; i += 1) {
      if (i !== target_god && get_old_god_erosion(i) < 100) {
        erode_old_god(i, splash_erosion, notes);
      }
    }
  }

  const new_lv = get_cult_level();
  const announced = (get_bits() >> TIER_ANNOUNCE_SHIFT) & 0b111;
  let leveled_up = false;
  if (new_lv > announced) {
    set_bits((get_bits() & ~(0b111 << TIER_ANNOUNCE_SHIFT)) | (new_lv << TIER_ANNOUNCE_SHIFT));
    leveled_up = true;
    const meta = TIER_META[new_lv];
    notes.push(`★ 【教团升阶】「${get_cult_name()}」晋升为【Lv.${new_lv} ${meta.label}】！每周圣晶进贡提升为魔力源+${meta.weekly_mana}，新俘虏初始信仰-${meta.faith_cut}！`);
  }

  return { notes, new_lv, leveled_up, target_god };
}

/** 扫描影像水晶球书架，统计高光布道母晶数量与加成倍率（1.0x / 1.5x / 2.0x）。 */
function get_highlight_crystal_bonus(mode = 'grace') {
  const { archive_title, parse_video_entry } = require('#/system/stronghold/sell-video');
  let hits = 0;
  for (let i = 0; i < 20000; i += 1) {
    const raw = archive_title(i);
    if (!raw) continue;
    const info = parse_video_entry(raw);
    if (info.is_private) continue;
    if (mode === 'grace') {
      if (
        info.tags.includes('主动献身') ||
        info.tags.includes('魔王英姿') ||
        info.tags.includes('破界决战')
      ) {
        hits += 1;
      }
    } else if (
      info.tags.includes('战场凌辱') ||
      info.tags.includes('魔物玩弄') ||
      info.tags.includes('弃教宣言') ||
      info.title.includes('处刑') ||
      info.title.includes('标本') ||
      info.title.includes('蜡像') ||
      info.title.includes('人偶')
    ) {
      hits += 1;
    }
  }
  const mult = hits >= 3 ? 2.0 : hits >= 1 ? 1.5 : 1.0;
  return { hits, mult };
}

/** 交互式投放水晶球进行布道（供圣殿 [1] 与侵略页 [1000]->[5] 共用）。 */
async function deploy_cult_crystals(rand = default_rand) {
  void rand;
  if (!is_cult_founded()) {
    await era.printAndWait('尚未正式创立教团，请先前往[设施]-[魔王布道圣殿]立教并命名。');
    return 0;
  }
  const stock = (era_exflag.crystal_ball_stock || 0) - (era_exflag.crystal_ball_deployed || 0);
  await change_screen();
  era.drawLine();
  era.print(`【${get_cult_name()} · 水晶球布道投放】当前可用母晶库存：${stock} 部`);
  if (stock <= 0) {
    await era.printAndWait('当前没有可用于布道投放的水晶球库存（公开录制调教/献身/侵略/处刑/弃教宣言均可+1）。');
    return 0;
  }
  const grace_b = get_highlight_crystal_bonus('grace');
  const dread_b = get_highlight_crystal_bonus('dread');
  era.printButton(`恩宠感召布道（高光母晶 ${grace_b.hits} 部，当前倍率 ×${grace_b.mult}）`, 1);
  era.printButton(`畏怖神罚布道（高光母晶 ${dread_b.hits} 部，当前倍率 ×${dread_b.mult}）`, 2);
  era.printButton('返回', 999);
  const pick = Number(await era.input());
  if (pick !== 1 && pick !== 2) return 0;

  const mode = pick === 1 ? 'grace' : 'dread';
  const mult = mode === 'grace' ? grace_b.mult : dread_b.mult;
  era.drawLine();
  era.print(`请输入投放数量（可用 ${stock} 部，输入 0 返回）`);
  era.printButton('返回', 0);
  let count;
  for (;;) {
    count = Number(await era.input({ useRule: false }));
    if (count === 0) return 0;
    if (!Number.isInteger(count) || count < 0 || count > stock) {
      era.print(`请输入 0..${stock} 之间的整数`);
      continue;
    }
    break;
  }

  era_exflag.crystal_ball_deployed = (era_exflag.crystal_ball_deployed || 0) + count;
  era_exflag.cult_stream_power = (era_exflag.cult_stream_power || 0) + count;
  era_exflag.cult_stream_expire = (era_exflag.cult_stream_expire || 0) + count * 2;

  const score_gain = Math.round(18 * count * mult);
  const axis_gain = 20 * count;
  const primary_erosion = Math.round(12 * count * mult);
  const splash_erosion = 3 * count;
  const focus_id = get_focus_old_god_id();

  const res = add_cult_progress({
    score: score_gain,
    grace: mode === 'grace' ? axis_gain : 0,
    dread: mode === 'dread' ? axis_gain : 0,
    primary_god: focus_id,
    primary_erosion,
    splash_erosion,
  });

  era.print(
    `★ 已向四境投放 ${count} 部${mode === 'grace' ? '【恩宠感召】' : '【畏怖神罚】'}布道水晶！（倍率 ×${mult}，传教度 +${score_gain}，${mode === 'grace' ? '恩宠' : '畏怖'} +${axis_gain}${focus_id >= 0 ? `，${OLD_GODS[focus_id].short}动摇 +${primary_erosion}` : ''}）`,
    { color: mode === 'grace' ? '#e6b8ff' : '#ffb8b8' },
  );
  for (const n of res.notes) era.print(n, { color: '#ffd27d' });
  await era.waitAnyKey();
  return count;
}

/** 处刑/标本馆血祭布道上报（含破圣×2 与每日 60 点软上限）。 */
function report_execution_preach(cid, kind = 'public') {
  if (!is_cult_founded()) return null;
  const base_map = {
    public: { score: 14, dread: 18, god: 16 },
    museum: { score: 16, dread: 20, god: 16 },
    grotesque: { score: 22, dread: 30, god: 16 },
  };
  const cfg = base_map[kind] || base_map.public;
  const victim_god = resolve_chara_old_god_id(cid);
  const is_sacred = victim_god >= 0 || (era.get(`cflag:${cid}:152`) || 0) >= 40;

  let raw_score = cfg.score;
  let dread = cfg.dread;
  let god_dmg = cfg.god;
  if (is_sacred) {
    raw_score *= 2;
    dread *= 2;
    god_dmg = DAILY_EXEC_GOD_CAP;
  }

  const day_key = (era_flag.day_count || 0) + 1;
  const packed = Number(era_exflag.cult_daily_exec_cap || 0);
  const stored_day = Math.floor(packed / 1000);
  const used_today = stored_day === day_key ? packed % 1000 : 0;
  const remaining = Math.max(0, DAILY_EXEC_SOFT_CAP - used_today);

  const eff_score = Math.min(raw_score, remaining) + Math.floor(Math.max(0, raw_score - remaining) * 0.25);
  const eff_god =
    remaining > 0 ? Math.min(DAILY_EXEC_GOD_CAP, god_dmg) : Math.max(4, Math.floor(god_dmg * 0.25));
  era_exflag.cult_daily_exec_cap = day_key * 1000 + Math.min(999, used_today + eff_score);

  const target_god = victim_god >= 0 ? victim_god : get_focus_old_god_id();
  const res = add_cult_progress({
    score: eff_score,
    dread,
    primary_god: target_god,
    primary_erosion: eff_god,
  });

  const god_name = target_god >= 0 ? OLD_GODS[target_god].short : '';
  return {
    cult_name: get_cult_name(),
    eff_score,
    eff_dread: dread,
    is_sacred,
    god_id: target_god,
    god_name,
    god_dmg: eff_god,
    attenuated: raw_score > remaining,
    notes: res.notes,
  };
}

/** 安息日祭司团布道上报（sabbath_day 升级路径）。 */
function report_sabbath_preach(cid) {
  if (!is_cult_founded()) return null;
  const lv = get_cult_level();
  const faith = era.get(`cflag:${cid}:152`) || 0;
  const mult = lv >= 4 ? 1.5 : 1.0;
  const score = Math.round((6 + Math.floor(faith / 20)) * mult);
  const grace = Math.round(8 * mult);
  const dread = era.get(`talent:${cid}:282`) ? 5 : 0;
  const orig_god = resolve_chara_old_god_id(cid);
  const target_fallen = orig_god >= 0 && get_old_god_erosion(orig_god) >= 100;
  const target_god = orig_god >= 0 && !target_fallen ? orig_god : get_focus_old_god_id();
  const god_dmg = orig_god >= 0 && !target_fallen ? 8 : 5;
  const res = add_cult_progress({
    score,
    grace,
    dread,
    primary_god: target_god,
    primary_erosion: god_dmg,
  });
  return {
    cult_name: get_cult_name(),
    score,
    grace,
    dread,
    god_id: target_god,
    god_name: target_god >= 0 ? OLD_GODS[target_god].short : '',
    god_dmg,
    notes: res.notes,
  };
}

/** 四界总督府「王道教化」周结算上报。 */
function report_governance_preach(realm_id) {
  if (!is_cult_founded()) return '';
  const realm_gods = {
    1: [0, 1],
    2: [2, 3],
    3: [4],
    4: [5],
  }[realm_id];
  if (!realm_gods) return '';
  const dmg = realm_gods.length === 2 ? 18 : 24;
  const notes = [];
  for (const gid of realm_gods) {
    erode_old_god(gid, dmg, notes);
  }
  const res = add_cult_progress({ score: 35, grace: 30 });
  const all_notes = [...notes, ...res.notes];
  const god_labels = realm_gods.map((g) => OLD_GODS[g].short).join('/');
  return `「${get_cult_name()}」王道教化：传教度+35，恩宠+30，${god_labels}动摇+${dmg}${all_notes.length ? ` ｜ ${all_notes[0]}` : ''}`;
}

/** 审讯「亵渎信仰」破防加速系数。 */
function get_interrogate_cult_bonus() {
  if (!is_cult_founded()) return { extra_faith_drop: 0, juel_mult: 1 };
  const lv = get_cult_level();
  return {
    extra_faith_drop: lv * 5,
    juel_mult: 1 + lv * 0.15,
  };
}

/** 审讯将圣职俘虏信仰打穿至 <= 30 时，可选录下终身一次「公开弃教宣言」。 */
async function report_interrogate_recantation(cid) {
  const {
    can_record_with_crystal,
    record_special_crystal,
  } = require('#/system/stronghold/sell-video');
  if (!can_record_with_crystal()) return { recorded: false, unavailable: true };
  if ((era.get(`cflag:${cid}:${RECANT_CFLAG_SLOT}`) || 0) !== 0) {
    return { recorded: false, already: true };
  }
  const name = chara_callname(cid);
  const mana_left = era.get('item:28') || 0;
  let choice;
  for (;;) {
    era.drawLine();
    era.print(`信仰刚崩溃的${name}神情恍惚（剩余水晶球魔力源：${mana_left}）。是否用录像水晶录下她的【公开弃教宣言】？`, {
      color: '#ffd27d',
    });
    era.printButton('录制【公开弃教宣言】（消耗1魔力源，入棚 + 可投放库存+1 + 重创原旧神）', 0);
    era.printButton('不用录制', 1);
    choice = Number(await era.input());
    if (choice === 0 || choice === 1) break;
  }
  if (choice !== 0) return { recorded: false, skipped: true };

  era.set(`cflag:${cid}:${RECANT_CFLAG_SLOT}`, 1);
  const rec = record_special_crystal({
    title: `【弃教宣言】${name}公开背弃旧神`,
    who: name,
    is_private: false,
    tags: ['弃教宣言', '信仰崩塌', '布道核弹'],
    add_stock: true,
    consume_mana: true,
    photo_exp_cid: cid,
  });
  let cult_notes = [];
  if (is_cult_founded()) {
    const res = add_cult_progress({
      score: 32,
      dread: 20,
      grace: 12,
      primary_god: resolve_chara_old_god_id(cid),
      primary_erosion: 22,
    });
    cult_notes = res.notes;
    era.print(` ★ 「${get_cult_name()}」借弃教影像大震四境：传教度+32，畏怖+20，恩宠+12，原旧神动摇+22！`, {
      color: '#ffd27d',
    });
    for (const n of cult_notes) era.print(n, { color: '#ffd27d' });
  }
  await era.printAndWait(`《${rec.title}》已收录至[影像水晶球棚]，同时可投放水晶球库存+1，拍摄经验+1。`);
  return { recorded: true, title: rec.title, notes: cult_notes };
}

/** 新进城俘虏初始信仰压制（Lv.1..4：-10/-20/-30/-45，原旧神已覆灭再 -20）。 */
function apply_cult_initial_faith_suppression(cid) {
  if (!is_cult_founded() || cid <= 0) return 0;
  const cur = era.get(`cflag:${cid}:152`) || 0;
  if (cur <= 0) return 0;
  const lv = get_cult_level();
  let cut = TIER_META[lv]?.faith_cut || 0;
  const gid = resolve_chara_old_god_id(cid);
  if (gid >= 0 && get_old_god_erosion(gid) >= 100) {
    cut += 20;
  }
  if (cut <= 0) return 0;
  const next = Math.max(5, cur - cut);
  era.set(`cflag:${cid}:152`, next);
  return cur - next;
}

/** 每日/每周结算 + 7 日冷却活人供奉事件（由 event-nextday.js 调用）。 */
async function settle_cult_daily(rand = default_rand) {
  if (!is_cult_founded()) return { settled: false };
  const cult_name = get_cult_name();
  const lv = get_cult_level();
  const all_notes = [];

  // 1. 水晶布道流行日结算与衰减
  if ((era_exflag.cult_stream_expire || 0) > 0 && (era_exflag.cult_stream_power || 0) > 0) {
    const pwr = Math.min(5, era_exflag.cult_stream_power);
    const res = add_cult_progress({
      score: 6 * pwr,
      primary_erosion: 3,
    });
    all_notes.push(...res.notes);
    era_exflag.cult_stream_expire = Math.max(0, era_exflag.cult_stream_expire - 1);
    if (era_exflag.cult_stream_expire <= 0) {
      era_exflag.cult_stream_power = 0;
    } else if (rand(3) === 0) {
      era_exflag.cult_stream_power = Math.max(0, era_exflag.cult_stream_power - 1);
    }
  }

  // 2. 每周圣晶进贡（去金钱化：免费水晶球魔力源 +1/+2/+3/+4）
  const day = era_flag.day_count || 0;
  const weekly_mana = TIER_META[lv]?.weekly_mana || 0;
  if (day > 0 && day % 7 === 0 && weekly_mana > 0) {
    era.add('item:28', weekly_mana);
    era.print(`【${cult_name} · 每周圣晶进贡】各地信众敬献水晶球魔力源 +${weekly_mana}！`, {
      color: '#b8e6c8',
    });
  }

  for (const n of all_notes) {
    await era.printAndWait(n);
  }

  // 3. 7 日冷却活人供奉事件（Lv.2+）
  let tribute_result = null;
  if ((era_exflag.cult_tribute_cd || 0) > 0) {
    era_exflag.cult_tribute_cd = Math.max(0, era_exflag.cult_tribute_cd - 1);
  } else if (lv >= 2) {
    const chance = lv >= 4 ? 50 : lv === 3 ? 40 : 30;
    if (rand(100) < chance) {
      tribute_result = await trigger_cult_tribute_event(rand);
    }
  }

  return { settled: true, lv, tribute_result, notes: all_notes };
}

/** 与 event/enter-enemy.js 同口径的在场人数上限检查（内联以避免循环依赖）。 */
function cult_chara_cap_reached() {
  const charanum = era.getAddedCharacters().length;
  const f = (n) => era.get(`flag:${n}`) || 0;
  const bonus = era.print && era.print._s ? 48 : 0;
  if (f(82) === 0 && charanum > 60 + bonus) return true;
  if (f(87) === 0 && f(89) === 0 && f(91) === 0 && charanum > 65 + bonus) return true;
  if (f(87) * f(89) === 0 && f(89) * f(91) === 0 && f(91) * f(87) === 0 && charanum > 70 + bonus) return true;
  if ((f(87) === 0 || f(89) === 0 || f(91) === 0) && charanum > 75 + bonus) return true;
  if (f(92) < 15 && charanum > 80 + bonus) return true;
  return charanum >= 90 + bonus;
}

/** 活人供奉事件（恩宠=狂信者自愿献身 / 畏怖=教团绑送祭品；满员折算）。 */
async function trigger_cult_tribute_event(rand = default_rand) {
  const { get_free_random_hero_slots } = require('#/chara/chara-category');
  const { add_chara_ex } = require('#/chara/chara-ex');
  const { char_make } = require('#/chara/char-make');

  era_exflag.cult_tribute_cd = TRIBUTE_COOLDOWN_DAYS;
  const cult_name = get_cult_name();
  const doctrine = get_cult_doctrine();
  const variant = doctrine === 'balanced' ? (rand(2) === 0 ? 'grace' : 'dread') : doctrine;
  const free_slots = get_free_random_hero_slots ? get_free_random_hero_slots() : [];
  const is_full = cult_chara_cap_reached() || free_slots.length === 0;

  if (is_full || get_auto_convert_full()) {
    era_exflag.prestige = (era_exflag.prestige || 0) + 2;
    era.add('item:28', 2);
    const res = add_cult_progress({ score: 25 });
    era.drawLine();
    await era.printAndWait(
      `【${cult_name} · 教团折献】本欲呈献新信徒/祭品，因魔城已满或已开启自动折现，教团改为敬献圣晶与祝祷！（威望+2，水晶球魔力源+2，传教度+25）`,
    );
    for (const n of res.notes) await era.printAndWait(n);
    return { variant, outcome: 'fallback' };
  }

  era.drawLine();
  if (variant === 'grace') {
    await era.printAndWait(`【${cult_name} · 狂信者自愿献身】`);
    era.print('一名听闻了水晶圣音与魔王威仪的狂热信徒独自叩响魔城大门，伏地请求成为您的侍奉者。');
    era.printButton('欣然收留入城（自带高好感/低反抗/魔王信仰）', 0);
    era.printButton('收下虔诚祷愿并婉拒（威望+2，魔力源+1，传教度+20）', 1);
  } else {
    await era.printAndWait(`【${cult_name} · 教团绑送祭品】`);
    era.print('暗中效忠于您的狂信团体将一名捕获的旧教圣职/贵族绑送至城门前，请求魔王大人亲自发落。');
    era.printButton('押入地牢调教（作为俘虏收监）', 0);
    era.printButton(`当场献祭给「${cult_name}」（不占人口，威望+2，勋章经验+1，传教度+35，旧神动摇+15）`, 1);
  }

  let pick;
  for (;;) {
    pick = Number(await era.input());
    if (pick === 0 || pick === 1) break;
  }

  if (pick === 1) {
    if (variant === 'grace') {
      era_exflag.prestige = (era_exflag.prestige || 0) + 2;
      era.add('item:28', 1);
      const res = add_cult_progress({ score: 20, grace: 15 });
      await era.printAndWait(`信徒含泪谢恩而去，她的传颂令「${cult_name}」声望更盛。（威望+2，水晶球魔力源+1，传教度+20）`);
      for (const n of res.notes) await era.printAndWait(n);
      return { variant, outcome: 'declined' };
    }
    era_exflag.prestige = (era_exflag.prestige || 0) + 2;
    chara(0).event.勋章经验 += 1;
    const res = add_cult_progress({ score: 35, dread: 25, primary_erosion: 15 });
    await era.printAndWait(`祭品在暗紫火焰中化作震慑四境的献礼，「${cult_name}」凶名再震！（威望+2，勋章经验+1，传教度+35）`);
    for (const n of res.notes) await era.printAndWait(n);
    return { variant, outcome: 'sacrificed' };
  }

  const slot = free_slots[rand(free_slots.length)];
  era.addCharacter(slot);
  await add_chara_ex(slot);
  await char_make(slot, 0, 0, rand);

  const g_pref = get_gender_pref();
  if (g_pref === 1) era.set(`talent:${slot}:122`, 0);
  else if (g_pref === 2) era.set(`talent:${slot}:122`, 1);

  era.set(`cflag:${slot}:1`, 0);
  if (variant === 'grace') {
    era.set(`cflag:${slot}:2`, Math.max(era.get(`cflag:${slot}:2`) || 0, 350));
    era.set(`abl:${slot}:10`, Math.max(era.get(`abl:${slot}:10`) || 0, 2));
    era.set(`mark:${slot}:3`, 0);
    era.set(`cflag:${slot}:152`, 75);
    await era.printAndWait(`★ 狂信徒 ${chara_callname(slot)} 已自愿加入魔城！（初始好感 350，顺从 LV.2，无反抗刻印，信仰 75）`);
  } else {
    era.set(`cflag:${slot}:152`, Math.max(era.get(`cflag:${slot}:152`) || 0, 45));
    era.set(`mark:${slot}:2`, Math.max(era.get(`mark:${slot}:2`) || 0, 1));
    await era.printAndWait(`★ 教团献上的祭品 ${chara_callname(slot)} 已被押入地牢！（初始信仰 ${era.get(`cflag:${slot}:152`)}，屈服刻印 LV.${era.get(`mark:${slot}:2`)}）`);
  }
  return { variant, outcome: 'accepted', cid: slot };
}

/** 魔王布道圣殿主界面（[设施]-[98]，不占时段）。 */
async function open_cult_sanctum(rand = default_rand) {
  if (!is_cult_founded()) {
    await change_screen();
    era.drawLine();
    era.print('【立教仪轨 · 魔王布道圣殿】', { color: '#ffd27d', fontWeight: 'bold' });
    era.print('随着魔王的威名远播四境，旧神殿堂的钟声正悄然动摇。如今，正是以魔王之名正式立教的时刻。');
    era.print('请为你的教团输入专属名号（最多 16 字；输入 0 或留空则使用默认名号）：');
    const raw_name = input_text(await era.input({ useRule: false }));
    const final_name = found_cult(raw_name);
    await era.printAndWait(`★ 教团「${final_name}」正式创立！自今日起，水晶布道、安息日集会、处刑血祭与王道教化都将汇入这座圣殿。`);
  }

  for (;;) {
    await change_screen();
    const cult_name = get_cult_name();
    const lv = get_cult_level();
    const score = era_exflag.cult_faith_score || 0;
    const grace = era_exflag.cult_grace_axis || 0;
    const dread = era_exflag.cult_dread_axis || 0;
    const focus_id = get_focus_old_god_id();
    const priests = list_cult_priestesses();
    const stock = (era_exflag.crystal_ball_stock || 0) - (era_exflag.crystal_ball_deployed || 0);
    const gender_label = ['不限', '仅收女性', '仅收男性'][get_gender_pref()];

    try {
      emit_generic_subpage_ui({
        subpage: 'infrastructure',
        title: cult_name,
        includeGold: false,
        quickActions: [{ acc: 999, label: '返回设施', isExit: true }],
      });
    } catch (err) {
      log_caught_error('system/stronghold/maou-cult:ui', err);
    }

    era.drawLine();
    era.print(`【${cult_name}】 Lv.${lv} ${TIER_META[lv].label}　｜　主导教义：${get_cult_doctrine_label()}`, {
      color: '#ffd27d',
      fontWeight: 'bold',
    });
    era.print(`总传教度：${score}　｜　恩宠/崇拜：${grace}　｜　畏怖/神罚：${dread}`);
    era.print(get_next_tier_hint(), { color: '#b8d4ff' });
    era.print(
      `水晶布道热度：${era_exflag.cult_stream_power || 0}（余 ${era_exflag.cult_stream_expire || 0} 日）　｜　可投放母晶：${stock} 部　｜　供奉冷却：${era_exflag.cult_tribute_cd || 0} 日`,
    );
    era.drawLine();
    era.print('▌六尊旧神神权状态：');
    for (const god of OLD_GODS) {
      const er = get_old_god_erosion(god.id);
      const mark = god.id === focus_id ? '★[重点]' : '　　　 ';
      era.print(`${mark} ${god.name}（${god.realm_name}）— ${er}% [${get_old_god_state_label(er, cult_name)}]`);
    }
    era.drawLine();
    const p_names = priests.slice(0, 8).map((c) => chara_callname(c)).join('、') || '暂无';
    era.print(`▌城内改宗祭司团（${priests.length} 人）：${p_names}${priests.length > 8 ? ' 等' : ''}`);
    era.print(
      `▌供奉策略：性别=${gender_label} ｜ 满员自动折现=${get_auto_convert_full() ? '开' : '关'} ｜ 旧教审判团反扑=${get_allow_inquisition() ? '开' : '关'}`,
    );
    era.drawLine();
    era.printButton(`投放水晶球布道（可用库存 ${stock} 部）`, 1);
    era.printButton('更改教团名号', 2);
    era.printButton(`切换重点颠覆旧神（当前：${focus_id >= 0 ? OLD_GODS[focus_id].short : '已全部覆灭'}）`, 3);
    era.printButton('教团策略设置', 4);
    era.printButton('返回设施', 999);

    const ans = Number(await era.input());
    if (ans === 999) return 0;
    if (ans === 1) {
      await deploy_cult_crystals(rand);
    } else if (ans === 2) {
      era.print('请输入新的教团名号（最多 16 字；输入 0 或留空恢复默认名）：');
      const next = set_cult_name(input_text(await era.input({ useRule: false })));
      await era.printAndWait(`教团名号已更新为「${next}」。`);
    } else if (ans === 3) {
      era.drawLine();
      era.printButton('自动指向首个未覆灭旧神', 0);
      for (const god of OLD_GODS) {
        const er = get_old_god_erosion(god.id);
        era.printButton(`${god.name}（${er}%）`, god.id + 1);
      }
      const g_pick = Number(await era.input());
      if (g_pick >= 0 && g_pick <= 6) {
        set_raw_focus_god(g_pick);
      }
    } else if (ans === 4) {
      for (;;) {
        await change_screen();
        era.drawLine();
        era.print(`【${cult_name} · 策略设置】`);
        era.printButton(`切换活人供奉性别偏好（当前：${['不限', '仅收女性', '仅收男性'][get_gender_pref()]}）`, 1);
        era.printButton(`切换满员自动折现（当前：${get_auto_convert_full() ? '开' : '关'}）`, 2);
        era.printButton(`切换旧教审判团反扑（当前：${get_allow_inquisition() ? '开' : '关'}）`, 3);
        era.printButton('返回', 999);
        const s = Number(await era.input());
        if (s === 999) break;
        if (s === 1) set_gender_pref((get_gender_pref() + 1) % 3);
        else if (s === 2) set_auto_convert_full(!get_auto_convert_full());
        else if (s === 3) set_allow_inquisition(!get_allow_inquisition());
      }
    }
  }
}

/** 二周目重置全部教团运行时槽位与自定义教团名。 */
function reset_cult_on_ng_plus() {
  era_exflag.cult_faith_score = 0;
  era_exflag.cult_grace_axis = 0;
  era_exflag.cult_dread_axis = 0;
  era_exflag.cult_stream_power = 0;
  era_exflag.cult_stream_expire = 0;
  era_exflag.cult_tribute_cd = 0;
  era_exflag.cult_policy_bits = 0;
  era_exflag.cult_oldgods_a = 0;
  era_exflag.cult_oldgods_b = 0;
  era_exflag.cult_daily_exec_cap = 0;
  era.set(CULT_NAME_CSTR, '');
}

module.exports = {
  CULT_NAME_CSTR,
  RECANT_CFLAG_SLOT,
  OLD_GODS,
  TIER_META,
  is_cult_founded,
  is_cult_unlocked,
  found_cult,
  get_cult_doctrine,
  get_cult_doctrine_label,
  get_default_cult_name,
  get_cult_name,
  set_cult_name,
  get_cult_display_faith_title,
  get_gender_pref,
  set_gender_pref,
  get_auto_convert_full,
  set_auto_convert_full,
  get_allow_inquisition,
  set_allow_inquisition,
  get_old_god_erosion,
  set_old_god_erosion,
  get_old_god_state_label,
  count_fallen_old_gods,
  get_focus_old_god_id,
  resolve_chara_old_god_id,
  is_cult_priestess,
  list_cult_priestesses,
  get_cult_level,
  get_next_tier_hint,
  erode_old_god,
  add_cult_progress,
  get_highlight_crystal_bonus,
  deploy_cult_crystals,
  report_execution_preach,
  report_sabbath_preach,
  report_governance_preach,
  get_interrogate_cult_bonus,
  report_interrogate_recantation,
  apply_cult_initial_faith_suppression,
  settle_cult_daily,
  trigger_cult_tribute_event,
  open_cult_sanctum,
  reset_cult_on_ng_plus,
};
