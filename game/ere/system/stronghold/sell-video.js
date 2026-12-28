/**
 * @file 调教录像出售与水晶录像书架（issue #336）。
 *
 */

const era = require('#/era-electron');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { chara_callname } = require('#/utils/callname-utils');
const { video_slot } = require('#/system/train/video-slots');
const { emit_ui } = require('#/utils/ui-bridge');
const { log_caught_error } = require('#/utils/safe-catch');

const ARCHIVE_SIZE = 20000;

// 的直线指令表。列依次为：指令、基础价值、能力加成、部位、内容、
// 倾向、特殊；对象键是 PLAY_* 的下标。带装备切换或条件分支的指令在
// apply_command 的 switch 中处理，不在此表重复表达。
const COMMAND_SPECS = [
  [0, 50, 0, { 0: 2, 1: 2 }, { 1: 3 }],
  [1, 50, 0, { 0: 3 }, { 1: 3 }],
  [4, 200, 32, { 0: 3 }, { 1: 3 }],
  [5, 100, 0, { 1: 3 }, { 1: 3 }],
  [6, 100, 0, {}, {}, { 1: 3 }],
  [7, 300, 17, { 0: 2, 2: 2 }, {}, { 4: 2 }],
  [9, 150, 0, { 3: 3 }, { 1: 3 }],
  [10, 250, 0, { 0: 3 }, { 2: 3 }],
  [12, 300, 0, { 0: 3 }, { 2: 3 }],
  [14, 150, 0, { 0: 3 }, { 2: 3 }],
  [15, 150, 0, { 1: 3 }, { 2: 3 }],
  [16, 500, 0, { 1: 3 }, { 2: 3 }, { 3: 3 }, { 4: 10 }],
  [17, 100, 0, { 0: 3 }, { 2: 3 }, { 4: 3 }],
  [19, 700, 0, { 3: 3 }, { 2: 3 }],
  [20, 800, 30, { 2: 3 }, { 3: 3 }],
  [21, 1300, 30, { 2: 3 }, { 3: 3 }],
  [22, 700, 30, { 2: 3 }, { 3: 3 }],
  [23, 1500, 30, { 2: 3 }, { 3: 3 }],
  [26, 1000, 30, { 3: 3 }, { 3: 3 }],
  [27, 1500, 30, { 3: 3 }, { 3: 3 }],
  [28, 900, 30, { 3: 3 }, { 3: 3 }],
  [29, 1700, 30, { 3: 3 }, { 3: 3 }],
  [30, 300, 32, {}, {}, { 1: 3 }],
  [31, 500, 32, {}, {}, { 1: 3 }],
  [32, 650, 32, { 1: 3 }, {}, { 1: 3 }],
  [33, 770, 32, { 0: 3 }, { 3: 3 }, { 1: 3 }],
  [34, 1700, 30, { 2: 3 }, { 3: 3 }, { 2: 3 }],
  [36, 1700, 30, { 3: 3 }, { 3: 3 }, { 2: 3 }],
  [38, 550, 20, {}, {}, { 2: 3 }],
  [40, 250, 21, {}, {}, { 3: 3 }],
  [41, 450, 21, {}, {}, { 3: 3 }],
  [42, 700, 21, {}, {}, { 3: 3 }],
  [43, 150, 0, {}, {}, { 3: 5 }],
  [45, 100, 0, {}, {}, { 3: 5 }],
  [50, 100, 0, {}, {}, {}, { 1: 20 }],
  [56, 10],
  [60, 100],
  [61, 250, 33, {}, { 3: 3 }, { 1: 3 }, { 6: 3 }],
  [62, 800],
  [63, 1000, 33, { 0: 3 }, { 1: 3 }, {}, { 9: 10 }],
  [64, 3000, 0, { 2: 2, 3: 2 }, { 3: 5 }, {}, { 6: 3 }],
  [65, 1200, 33, { 3: 3 }, { 3: 3 }, {}, { 6: 3 }],
  [66, 800, 32, {}, {}, { 1: 3 }, { 6: 3 }],
  [68, 800, 32, {}, {}, { 1: 3 }, { 6: 3 }],
  [69, 600, 32, { 0: 3 }, {}, { 1: 3 }],
  [70, 1200, 0, { 0: 3 }, {}, { 1: 3 }, { 6: 3 }],
  [71, 1300, 0, { 1: 3 }, {}, { 1: 3 }, { 6: 3 }],
  [80, 1000, 32, {}, {}, { 3: 3 }],
  [81, 2000, 21, { 2: 3 }, { 4: 10 }],
  [82, 2500, 21, { 3: 3 }, { 4: 10 }],
  [83, 3000, 21, { 2: 2, 3: 2 }, { 4: 20 }],
  [85, 500, 17, {}, {}, {}, { 5: 5 }],
  [86, 600, 17, {}, {}, {}, { 5: 5 }],
  [90, 900, 35, { 1: 3 }, { 3: 3 }, { 3: 3 }, { 4: 10 }],
  [101, 800, 0, { 2: 3 }, { 3: 3 }, {}, { 8: 5 }],
  [102, 1000, 0, { 3: 3 }, { 3: 3 }, {}, { 8: 5 }],
  [103, 300, 0, { 0: 3 }, { 1: 3 }, {}, { 8: 5 }],
  [104, 300, 0, { 1: 3 }, { 1: 3 }, {}, { 8: 5 }],
  [105, 1000, 0, { 1: 3 }, {}, { 3: 3 }, { 4: 10, 8: 5 }],
  [106, 800, 0, {}, {}, { 3: 20 }, { 3: 20, 8: 5 }],
  [107, 1500, 0, { 3: 3 }, {}, { 3: 3 }, { 5: 20, 8: 5 }],
  [108, 800, 0, {}, {}, { 3: 3 }, { 8: 5 }],
  [109, 1000, 0, { 0: 3 }, { 1: 3 }, {}, { 8: 5, 10: 10 }],
  [120, 1200, 30, { 2: 3 }, { 3: 3 }],
  [121, 1400, 30, { 2: 3 }, { 3: 3 }],
  [122, 200, 32, { 0: 3 }, { 1: 3 }],
  [123, 700, 32, { 1: 3 }, {}, { 1: 3 }],
  [124, 750, 32, {}, {}, { 1: 5 }],
  [125, 800, 32, { 0: 2, 1: 2 }, {}, { 1: 3 }],
  [126, 600, 32, {}, {}, { 1: 4 }],
  [127, 800, 32, {}, {}, { 1: 5 }],
  [128, 800, 30, { 2: 3 }, { 3: 3 }],
  [129, 900, 30, { 1: 2, 2: 3 }, { 3: 3 }],
  [130, 1000, 30, { 2: 3 }, { 3: 4 }],
  [131, 1300, 30, { 1: 2, 2: 3 }, { 3: 3 }],
  [132, 1400, 30, { 2: 3 }, { 3: 3 }, { 2: 3 }],
  [133, 1500, 30, { 2: 3 }, { 3: 3 }],
  [134, 1500, 30, { 2: 3 }, { 3: 3 }],
];
const COMMAND_BY_ID = new Map(COMMAND_SPECS.map((spec) => [spec[0], spec]));

const MALE_LIVES = [
  '奴隶',
  '学生',
  '神官',
  '农民',
  '渔民',
  '男妓',
  '小偷',
  '乞丐',
  '大少爷',
  '穷人',
  '守墓人',
  '咒术师',
  '圣人',
  '预言家',
  '占卜师',
  '店员',
  '采药人',
  '隐士',
  '店员',
  '军人',
  '奴隶',
  '主夫',
];
const FEMALE_LIVES = [
  '奴隶',
  '学生',
  '修道女',
  '农妇',
  '海女',
  '妓女',
  '女贼',
  '乞丐',
  '大小姐',
  '穷人',
  '守墓人',
  '巫女',
  '圣女',
  '预言家',
  '占卜师',
  '看板娘',
  '采药人',
  '千金',
  '看板娘',
  '军人',
  '奴隶',
  '主妇',
];

const times = (value, multiplier) => Math.trunc(value * multiplier);

function add_values(target, values = {}) {
  for (const [index, amount] of Object.entries(values)) {
    target[Number(index)] += amount;
  }
}

/** 解析一帧录像内容并返回下一帧装备状态与本帧价值。 */
function apply_command(cid, assi, command, equipment, state) {
  let score = 0;
  let bonus_abl = 0;
  const toggle = (bit) => {
    equipment = equipment & bit ? equipment - bit : equipment | bit;
  };

  switch (command) {
    case 54:
      if (equipment & 1) equipment -= 1;
      else {
        score = 500;
        state.extra[7] += 4;
        equipment |= 1;
      }
      break;
    case 58:
      toggle(2);
      break;
    case 59:
      toggle(4);
      break;
    case 44:
      if (equipment & 8) equipment -= 8;
      else {
        score = 500;
        state.action[3] += 4;
        state.extra[3] += 4;
        equipment |= 8;
      }
      break;
    case 11:
      score = 300;
      state.cbva[2] += 3;
      state.menu[2] += 3;
      toggle(16);
      break;
    case 13:
      score = 700;
      state.cbva[3] += 3;
      state.menu[2] += 3;
      toggle(32);
      break;
    case 46:
      if (equipment & 64) {
        score = 1500;
        state.cbva[3] += 3;
        state.menu[2] += 3;
        state.action[3] += 5;
        state.extra[5] += 20;
        equipment -= 64;
      } else equipment |= 64;
      break;
    case 89:
      toggle(128);
      break;
    case 100:
      if (equipment & 256) equipment -= 256;
      else {
        score = 100;
        state.extra[8] += 5;
        equipment |= 256;
      }
      break;
    case 18:
      if (equipment & 512) equipment -= 512;
      else {
        equipment |= 512;
        score = 100;
      }
      break;
    case 2:
      score = equipment & 32 ? 600 : 100;
      state.cbva[3] += 3;
      state.menu[1] += 3;
      if (equipment & 32) state.menu[2] += 3;
      break;
    case 3:
      bonus_abl = 31;
      if (equipment & 16 && equipment & 32) {
        score = 1800;
        state.cbva[2] += 2;
        state.cbva[3] += 2;
        state.menu[2] += 3;
        state.action[4] += 5;
      } else if (equipment & 16) {
        score = 1000;
        state.cbva[2] += 3;
        state.menu[2] += 3;
        state.action[4] += 3;
      } else if (equipment & 32) {
        score = 1300;
        state.cbva[3] += 3;
        state.menu[2] += 3;
        state.action[4] += 3;
      } else if (equipment & 512) {
        score = 1200;
        state.cbva[0] += 2;
        state.cbva[1] += 2;
        state.menu[2] += 3;
        state.action[4] += 3;
      } else {
        score = 500;
        state.cbva[0] += 2;
        state.cbva[1] += 2;
        state.action[4] += 3;
      }
      break;
    case 8:
      score = equipment & 16 ? 400 : 150;
      state.cbva[2] += 3;
      state.menu[1] += 3;
      if (equipment & 16) state.menu[2] += 3;
      break;
    default: {
      const spec = COMMAND_BY_ID.get(command);
      // COM50（润滑液）在兽奸装备中不计价，也不追加题材。
      if (spec && !(command === 50 && equipment & 128)) {
        [, score = 0, bonus_abl = 0] = spec;
        add_values(state.cbva, spec[3]);
        add_values(state.menu, spec[4]);
        add_values(state.action, spec[5]);
        add_values(state.extra, spec[6]);
      }
    }
  }

  // 三个持续装备位依次覆盖能力加成，顺序不能换——后面的位覆盖前面的。
  if (equipment & 1) {
    bonus_abl = 17;
    state.extra[7] += 1;
  }
  if (equipment & 8) {
    bonus_abl = 21;
    state.extra[3] += 1;
  }
  if (equipment & 128) {
    bonus_abl = 39;
    state.extra[11] += 1;
  }
  if (state.video_assi === 1) state.extra[5] += 1;

  // 四条有额外素质条件的直线指令。
  if (command === 4 && era.get(`talent:${cid}:121`)) state.extra[10] += 10;
  if (command === 17 && !era.get(`talent:${cid}:121`)) state.extra[10] += 10;
  if (command === 60 && !era.get(`talent:${assi}:122`)) {
    bonus_abl = 33;
    state.extra[9] += 3;
  }
  if (command === 122 && !era.get(`talent:${cid}:121`)) state.extra[10] += 10;

  if (bonus_abl !== 0) {
    const level = era.get(`abl:${cid}:${bonus_abl}`) || 0;
    if (level > 5) score = times(score, 1.5);
    else if (level > 2) score = times(score, 1.2);
    else if (level > 0) score = times(score, 1.1);
  }
  return { equipment, score };
}

/** 由人物背景与录像题材生成标题。 */
function make_video_title(cid, state) {
  let title = '';
  if (state.action[1] > 3) {
    title += Math.floor(Math.random() * 2) ? '虐待癖' : '抖S';
  } else if (state.action[2] > 3) {
    if (Math.floor(Math.random() * 3) === 1) title += '受虐癖';
    else if (Math.floor(Math.random() * 3) === 2) title += '被虐狂';
    else title += '抖M';
  }

  if (era.get(`talent:${cid}:140`)) title += '母控';
  if (era.get(`talent:${cid}:141`)) title += '父控';
  if (era.get(`talent:${cid}:142`)) title += '萝莉控';
  if (era.get(`talent:${cid}:143`)) title += '正太控';
  if (era.get(`talent:${cid}:157`)) title += '人妻';
  if (era.get(`talent:${cid}:153`)) title += '孕妇';

  const life = era.get(`talent:${cid}:315`) || 0; // 成为勇者前的生活
  const lives = era.get(`talent:${cid}:122`) ? MALE_LIVES : FEMALE_LIVES;
  title += lives[life] || '奴隶';
  if ((era.get(`abl:${cid}:17`) || 0) >= 4) title += chara_callname(cid);
  title += '的';

  if (state.extra[7] > 3) title += '野外';
  if (state.extra[3] > 3) title += '紧缚';
  if (state.extra[10] > 3) title += '扶她';
  if (state.extra[9] > 3) title += '百合';
  if (state.extra[6] > 3) title += '乱交';
  if (state.extra[11] > 3) title += '兽奸';

  if (state.cbva[0] > 6) {
    title +=
      era.get(`talent:${cid}:122`) || era.get(`talent:${cid}:121`)
        ? '阴茎蹂躏'
        : '阴蒂蹂躏';
  } else if (state.cbva[1] > 6) title += '乳房蹂躏';
  else if (state.cbva[2] > 3) title += '子宫口蹂躏';
  else if (state.cbva[3] > 3) title += '肛门';

  // 判定读的是 PLAY_ACTION 下标 0，但“侍奉”累计都写在下标 1；保持差异。
  if (state.action[0] > 3) title += '侍奉';
  else if (state.action[4] > 3) title += '自慰';
  else if (state.menu[3] > 3) title += '性交';
  else title += '调教';
  return title;
}

const META_DELIM = '||v1|';

/**
 * 解析一条水晶球书架记录（兼容旧档纯片名与新档附带元标签格式）。
 * 格式：`显示标题||v1|角色名|拍摄日|是否私藏(0/1)|是否初夜(0/1)|标签逗号串`
 * @param {string} raw
 */
function parse_video_entry(raw) {
  const s = String(raw || '');
  const idx = s.indexOf(META_DELIM);
  if (idx < 0) {
    return {
      raw: s,
      title: s,
      who: '',
      day: 0,
      is_private: s.startsWith('【私藏】') || s.startsWith('【初夜私藏】'),
      is_virgin: s.includes('初夜') || s.includes('处女'),
      tags: [],
    };
  }
  const title = s.slice(0, idx);
  const parts = s.slice(idx + META_DELIM.length).split('|');
  return {
    raw: s,
    title,
    who: parts[0] || '',
    day: Number(parts[1]) || 0,
    is_private: parts[2] === '1',
    is_virgin: parts[3] === '1',
    tags: (parts[4] || '').split(',').filter(Boolean),
  };
}

/** 提炼本场录制的核心题材标签，供结算地文与书架重温共用。 */
function collect_video_tags(state, is_virgin_loss, assi) {
  const tags = [];
  if (is_virgin_loss) tags.push('初夜破处');
  if (state.extra[7] > 3) tags.push('野外露出');
  if (state.extra[3] > 3) tags.push('紧缚调教');
  if (state.extra[11] > 3) tags.push('魔兽交合');
  if (state.extra[6] > 3) tags.push('多人乱交');
  if (state.extra[9] > 3) tags.push('百合纠缠');
  if (state.cbva[2] > 3) tags.push('深处开发');
  else if (state.cbva[3] > 3) tags.push('后庭开发');
  else if (state.cbva[1] > 6) tags.push('胸部开发');
  else if (state.cbva[0] > 6) tags.push('敏感带蹂躏');
  if (assi > 0) tags.push('助手协助');
  return tags;
}

/** 构造结算时的 2~3 句即时地文。 */
function print_video_settle_flavor(who, tags, { is_private, is_virgin_loss }) {
  const scene_phrase =
    tags.filter((t) => t !== '初夜破处' && t !== '助手协助').slice(0, 2).join('与') ||
    '亲密调教';
  if (is_private) {
    if (is_virgin_loss) {
      era.print(
        `水晶球内还封存着${who}初尝禁果时泛红的眼角与微颤的睫毛，那份只属于这一刻的青涩与臣服被完整定格了下来。`,
        { color: '#e6b8ff' },
      );
      era.print(
        `你轻轻摩挲着尚带余温的晶面，并未将它交予黑市，而是亲手收入魔王寝宫最深处的专属暗格珍藏。`,
        { color: '#e6b8ff' },
      );
    } else {
      era.print(
        `晶莹的球体里静静回荡着${who}在${scene_phrase}中失神喘息的画面，每一帧娇态都清晰得宛如近在眼前。`,
        { color: '#d9b3ff' },
      );
      era.print(
        `你不愿让外人窥见这副模样，随手施下私印封存，将这颗水晶球妥善收进了自己的私人收藏架。`,
        { color: '#d9b3ff' },
      );
    }
  } else {
    era.print(
      `刻录着${who}${is_virgin_loss ? '初夜献身与' : ''}${scene_phrase}画面的影像水晶球很快流入魔界暗市，引得一众好事贵族争相竞价。`,
      { color: '#c8c8c8' },
    );
  }
}

/** 当前是否具备使用录像水晶球录制特殊事件的条件（持有水晶球 item:6 且魔力源 item:28 >= 1）。 */
function can_record_with_crystal() {
  return (era.get('item:6') || 0) > 0 && (era.get('item:28') || 0) > 0;
}

/**
 * 录制一颗特殊事件影像水晶球（主动献身初夜 / 侵略战地实录 / 阶段突破 / 魔王英姿）。
 * 复用 `videoarchive` 与 `||v1|` 元数据格式，不新增存档表或 YAML 槽位。
 * @param {object} opts
 */
function record_special_crystal({
  title,
  who = '',
  is_private = true,
  is_virgin = false,
  tags = [],
  add_stock = false,
  consume_mana = true,
  photo_exp_cid = 0,
  gold = 0,
  prestige = 0,
}) {
  if (consume_mana && (era.get('item:28') || 0) > 0) {
    game.train.水晶球魔力源 -= 1;
  }
  const day = (era.get('flag:10000') || 0) + 1;
  const clean_tags = [...new Set((Array.isArray(tags) ? tags : []).filter(Boolean))];
  const encoded = `${title}${META_DELIM}${who}|${day}|${is_private ? 1 : 0}|${is_virgin ? 1 : 0}|${clean_tags.join(',')}`;
  const stored = archive_first_empty(encoded);
  if (add_stock) {
    era_exflag.crystal_ball_stock += 1;
  }
  if (gold > 0) {
    era_flag.money += gold;
    era_exflag.legit_money += gold;
  }
  if (prestige > 0) {
    era_exflag.prestige = (era_exflag.prestige || 0) + prestige;
  }
  if (photo_exp_cid > 0) {
    era.add(`exp:${photo_exp_cid}:70`, 1);
  }
  return { stored, encoded, title, day, is_private };
}

/**
 * 通用特殊事件水晶录制询问（私藏 / 刻录母晶 / 跳过）。
 * 未持有水晶球（item:6）或魔力源（item:28）时静默跳过，不打断流程。
 * @param {object} opts
 */
async function prompt_special_crystal_record({
  prompt_line,
  private_label,
  public_label,
  skip_label = '本次不录制',
  private_title,
  public_title,
  who = '',
  is_virgin = false,
  tags = [],
  private_flavor = '',
  public_flavor = '',
  public_gold = 0,
  public_prestige = 0,
  photo_exp_cid = 0,
}) {
  if (!can_record_with_crystal()) {
    return { recorded: false, unavailable: true, choice: -1 };
  }
  const mana_left = era.get('item:28') || 0;
  // 脱离上一屏可能残留的 subpage 模式，防止旧顶栏 quickActions 误剥离 [0]/[1]/[2]
  try {
    emit_ui('scene', { mode: 'story', title: '影像水晶球摄录', subtitle: '' });
  } catch (_) {}
  let choice;
  for (;;) {
    era.drawLine();
    era.print(`${prompt_line}（剩余水晶球魔力源：${mana_left}）`, { color: '#ffd27d' });
    era.printButton(private_label, 0);
    era.printButton(public_label, 1);
    era.printButton(skip_label, 2);
    choice = Number(await era.input());
    if (choice === 0 || choice === 1 || choice === 2) break;
  }
  if (choice === 2) {
    return { recorded: false, choice: 2 };
  }
  const is_private = choice === 0;
  const res = record_special_crystal({
    title: is_private ? private_title : public_title,
    who,
    is_private,
    is_virgin,
    tags,
    add_stock: !is_private,
    consume_mana: true,
    photo_exp_cid,
    gold: is_private ? 0 : public_gold,
    prestige: is_private ? 0 : public_prestige,
  });
  const flavor = is_private ? private_flavor : public_flavor;
  if (flavor) {
    era.print(flavor, { color: is_private ? '#e6b8ff' : '#ffd27d' });
  }
  if (is_private) {
    era.print(
      `《${res.title}》已收录至魔王私人书架（可在[设施]-[影像水晶球棚]随时重温）。`,
      { color: '#b8e6c8' },
    );
  } else {
    const extras = [];
    if (public_gold > 0) extras.push(`黑市版权收益 +${public_gold} G`);
    if (public_prestige > 0) extras.push(`威望 +${public_prestige}`);
    era.print(
      `《${res.title}》已收录至[影像水晶球棚]，并刻录母晶入库（可投放水晶球库存+1${extras.length ? `、${extras.join('、')}` : ''}）。`,
      { color: '#b8d4ff' },
    );
  }
  if (photo_exp_cid > 0) {
    era.print('拍摄经验+1');
  }
  await era.waitAnyKey();
  return { recorded: true, choice, ...res };
}

/** 在水晶球棚点选某颗水晶球时播放 3~5 行重温地文（兼容旧档纯片名）。 */
function render_video_replay(raw) {
  const info = parse_video_entry(raw);
  const title = info.title || '无名影像';
  const subject = info.who || '画面中的人影';
  const day_hint = info.day > 0 ? `第 ${info.day} 日录制的` : '尘封在架上的';
  era.drawLine();
  era.print(`【影像水晶球重温】《${title}》`, { color: '#ffd27d', fontWeight: 'bold' });
  era.print(
    `你向这颗${day_hint}水晶球注入一丝魔力，柔和的幽光随即在昏暗的棚内铺展开来。`,
    { color: '#cccccc' },
  );
  const is_voluntary_first = info.tags.includes('主动献身');
  const is_wedding_doc = info.tags.includes('婚礼纪实');
  const is_maou_wedding = info.tags.includes('魔王大婚');
  const is_monster_wedding = info.tags.includes('异种婚典');
  const is_maou_glory = info.tags.includes('魔王英姿') || info.tags.includes('破界决战');
  const is_stage_break = info.tags.includes('阶段突破');
  const is_war_ravish = info.tags.includes('战场凌辱') || info.tags.includes('魔物玩弄');
  const is_invasion_doc = info.tags.includes('侵略纪实');

  if (is_wedding_doc) {
    if (is_maou_wedding) {
      era.print(
        `魔宫礼堂的烛光与红毯在晶球中缓缓铺展，${subject}身披嫁衣站立于王座阶前，眉眼间映着动人的绯红。`,
        { color: '#f2b8ff' },
      );
      era.print(
        `誓约成立的瞬间与全场欢呼一同被魔导晶核永久定格，连${subject}轻颤的呼吸与指尖的余温都宛如近在咫尺。`,
        { color: '#e6d6ff' },
      );
    } else if (is_monster_wedding) {
      era.print(
        `水晶光影浮现出那场荒诞而艳丽的异种婚礼——「${subject}」在魔城仪仗与喧嚣起哄声中完成了誓约仪式。`,
        { color: '#f2b8c6' },
      );
      era.print(
        `奇异的婚纱与魔界的狂热氛围交织在一起，将这场超越常理的结合忠实封印于晶面之内。`,
        { color: '#d9d9d9' },
      );
    } else {
      era.print(
        `柔和的幽光重现了「${subject}」在魔城见证下交换婚戒、立下白头誓约的仪式片段。`,
        { color: '#e6d6ff' },
      );
      era.print(
        `喧嚣褪去后的短暂温情与羞涩笑意被晶核温柔收藏，随时等待主人再次开启重温。`,
        { color: '#d9d9d9' },
      );
    }
    if (info.is_virgin || title.includes('初夜')) {
      era.print(
        `新婚之夜的红烛余烬里，初尝禁果的羞耻与战栗同样被一并铭刻，留作难忘的初夜印记。`,
        { color: '#f2b8ff' },
      );
    }
  } else if (is_voluntary_first) {
    era.print(
      `影像重现了那个静谧的夜晚——${subject}独自叩响寝宫房门，双颊绯红却目光坚定地走向床榻。`,
      { color: '#f2b8ff' },
    );
    era.print(
      `没有铁链与逼迫，唯有轻颤的呼吸与她主动贴近的体温；将最珍贵的初夜亲手交付给魔王的那一刻，被晶核温柔而完整地定格。`,
      { color: '#e6d6ff' },
    );
  } else {
    if (info.is_virgin || title.includes('初夜')) {
      era.print(
        `浮现的影像里，${subject}初次被彻底占有时的羞耻与战栗历历在目，染红的床单与破碎的啜泣被魔导晶核忠实定格。`,
        { color: '#f2b8ff' },
      );
    }
    const has_bondage = info.tags.includes('紧缚调教') || title.includes('紧缚');
    const has_outdoor = info.tags.includes('野外露出') || title.includes('野外');
    const has_beast = info.tags.includes('魔兽交合') || title.includes('兽奸');
    const has_anal = info.tags.includes('后庭开发') || title.includes('肛门');
    const has_womb = info.tags.includes('深处开发') || title.includes('子宫');
    if (is_maou_glory) {
      era.print(
        `水晶光影化作硝烟弥漫的阵前，${subject}屹立于暗黑魔焰与翻涌旗海之中，举手投足尽显君临天下的魔王威仪。`,
        { color: '#ffd27d' },
      );
      era.print(
        `强敌在绝对的力量差距前崩解溃败，三军震天的欢呼穿透晶面回荡耳畔，将这场巅峰英姿永远铭刻。`,
        { color: '#d9d9d9' },
      );
    } else if (is_stage_break) {
      era.print(
        `画面记录下要塞城垣在暗黑雷霆中轰然崩塌的瞬间，魔王军的黑底红纹战旗随之高高插上「${subject}」废墟之巅。`,
        { color: '#ffcf99' },
      );
      era.print(
        `溃逃的守军与滚滚浓烟交织成史诗般的攻城画卷，清晰诉说着四界防线在魔王铁蹄下节节沦陷的辉煌战绩。`,
        { color: '#d9d9d9' },
      );
    } else if (is_war_ravish) {
      era.print(
        `硝烟未散的战地上，成群魔物正围绕「${subject}」的俘虏们肆意喧嚣，原始而狂热的凌辱狂欢席卷了整片营地。`,
        { color: '#f2b8c6' },
      );
      era.print(
        `镜头忠实捕捉了防线崩盘后的混乱与屈辱，连远处的战鼓与哀鸣都仿佛近在咫尺。`,
        { color: '#d9d9d9' },
      );
    } else if (has_bondage) {
      era.print(
        `麻绳勒进白皙肌肤的红痕清晰可见，${subject}在无法挣脱的束缚中仰起脖颈，任凭浪潮般的快感席卷全身。`,
        { color: '#d9d9d9' },
      );
    } else if (has_outdoor) {
      era.print(
        `旷野的风声混着压抑不住的喘息从晶球里透出，暴露在外的羞耻感让${subject}的眼波愈发迷离水润。`,
        { color: '#d9d9d9' },
      );
    } else if (has_beast) {
      era.print(
        `画面记录着异形魔兽与${subject}荒诞而炽热的纠缠，理智在超越常理的刺激中寸寸瓦解。`,
        { color: '#d9d9d9' },
      );
    } else if (has_womb) {
      era.print(
        `镜头忠实捕捉了深处被反复顶开时${subject}失神翻白、小腹微颤的媚态，连细微的呜咽都纤毫毕现。`,
        { color: '#d9d9d9' },
      );
    } else if (has_anal) {
      era.print(
        `被彻底开发的后庭随着每一次进出羞耻地收缩，${subject}在背德与快感的夹击下彻底放弃了抵抗。`,
        { color: '#d9d9d9' },
      );
    } else {
      era.print(
        `光影流转间，${subject}在调教中逐渐卸下防备、染上情欲绯红的神情被一帧帧重现，余韵久久不散。`,
        { color: '#d9d9d9' },
      );
    }
  }
  if (is_wedding_doc) {
    era.print(
      info.is_private
        ? `这颗婚礼典藏水晶打着魔王亲印，静静陈列在寝宫暗格中，只供你独自重温那场盛典。`
        : `刻录的大典母晶已入库魔城投放槽，这段轰动一时的婚典影像正被四方传阅。`,
      { color: info.is_private ? '#b8e6c8' : '#b8d4ff' },
    );
  } else if (is_invasion_doc) {
    era.print(
      info.is_private
        ? `这颗战地典藏水晶打着魔王亲印，静静陈列在寝宫暗格中，只供你独自回味昔日征伐。`
        : `刻录的母晶已入库魔城投放槽，这份来自前线的震撼影像正成为震慑四境、扬名魔界的绝佳素材。`,
      { color: info.is_private ? '#b8e6c8' : '#b8d4ff' },
    );
  } else if (info.is_private) {
    era.print(
      `这颗水晶球打着魔王亲印，从未流出过魔城半步，只供你在闲暇时独自细细回味。`,
      { color: '#b8e6c8' },
    );
  } else {
    era.print(
      `留档的母晶依旧光华流转，见证着魔城调教史上又一段令人难忘的征服记录。`,
      { color: '#b8d4ff' },
    );
  }
  era.drawLine();
}

/** @returns {string} */
function archive_title(index) {
  return era.get(`videoarchive:${index}`) || '';
}

/** 把给定片名写入首个空槽；满架时静默丢弃。 */
function archive_first_empty(title) {
  for (let index = 0; index < ARCHIVE_SIZE; index += 1) {
    if (archive_title(index) === '') {
      era.set(`videoarchive:${index}`, title);
      return true;
    }
  }
  return false;
}

/**
 * video_backup：把角色最后一次出售的片名写进首个空槽。
 * @param {number} cid
 */
function video_backup(cid) {
  const title = chara(cid).stronghold.录像标题;
  archive_first_empty(title);
}

/**
 * video_maturo / video_maturo2 的共同本体。
 * 两个入口行为一致，仍分别导出以供售出与处刑两处调用。
 */
function save_temporary_video(cid) {
  // EX_FLAG:9000 第 2 位 = 水晶球录像保存开关。
  if ((era_exflag.mod_switch_bits & 4) !== 0) {
    const stored = archive_first_empty(era.get('tstr:30') || '');
    if (
      stored &&
      !era.get(`talent:${cid}:220`) &&
      !era.get(`ex_talent:${cid}:2`)
    ) {
      era_exflag.crystal_ball_stock += 1;
    }
  }
  // TSTR:30 = 售卖物名暂存；开关关闭或书架已满也必须消费。
  era.set('tstr:30', '');
}

function video_maturo2(cid) {
  save_temporary_video(cid);
}

function video_maturo(cid) {
  save_temporary_video(cid);
}

/** video_check：统计书架中全部非空录像。 */
function video_check() {
  let count = 0;
  for (let index = 0; index < ARCHIVE_SIZE; index += 1) {
    if (archive_title(index) !== '') count += 1;
  }
  return count;
}

/**
 * video_shelf：从调用方保存的槽位起打印一页三列片名。
 * no_page 形参在函数体内未使用，保留它是为了维持调用形状。
 * @param {number} no_page
 * @param {number} num_page
 * @param {number} content_count
 */
function video_shelf(no_page, num_page, content_count) {
  void no_page;
  const end = content_count + num_page * 3 + 1;
  let shown = content_count;
  let row = [];
  for (let index = content_count; index < end; index += 1) {
    const raw = archive_title(index);
    if (raw !== '') {
      const display_title = parse_video_entry(raw).title;
      row.push({
        type: 'text',
        content: `《${display_title}》`,
        config: { align: 'left', width: 8 },
      });
      shown += 1;
    }
    if ((row.length > 0 && shown % 3 === 0) || (index === end - 1 && row.length > 0)) {
      era.printMultiColumns(row);
      row = [];
    }
  }
}

/**
 * sell_video：结算当前调教中拍摄的录像。
 * @param {number} cid 调教对象
 * @param {number} assi 助手；0 表示无助手
 */
async function sell_video(cid = era_flag.target, assi = era_flag.assi) {
  if (!era.getAddedCharacters().includes(cid)) return 0;
  const target = chara(cid);

  // 仍在录像时先退一份魔力源，再删去“录像结束”占用的一格计数。
  if (target.train.录像摄影) game.train.水晶球魔力源 -= 1;
  target.train.录像时间 -= 1;
  if (target.train.录像时间 <= 0) return 0;

  era.drawLine();
  const state = {
    cbva: Array(10).fill(0),
    menu: Array(10).fill(0),
    action: Array(10).fill(0),
    extra: Array(20).fill(0),
    video_assi: 0,
  };
  // CFLAG:90 = 拍摄开始时的装备位图；全库无写点，仍按此语义读取。
  let equipment = era.get(`cflag:${cid}:90`) || 0;
  let score = 0;

  // 上界排他：录像时间已先减一，消费第 1..录像时间 帧。
  // 号位由 `system/train/video-slots.js` 统一定义（**不再写死 460**）——
  // 2026-10-18 迁号：原 460-489 与六份加厚层的 APPEND 槽（460-471）撞号，见该文件头。
  for (let index = 0; index < target.train.录像时间; index += 1) {
    const packed = era.get(`cflag:${cid}:${video_slot(index + 1)}`) || 0;
    state.video_assi = Math.trunc(packed / 1000);
    const command = packed % 1000;
    const result = apply_command(cid, assi, command, equipment, state);
    equipment = result.equipment;
    score += result.score;
  }

  // TFLAG:32 = 录像内容位图；位 0 为处女丧失、位 1 为自我介绍。
  if (game.kojo.录像内容 & 1) {
    score += 5000;
    era.print(`影像中记录了${chara_callname(cid)}丧失处女的画面`);
    target.dungeon.异常经验 += 1;
    era.print(`${era.get('expname:50') || ''}+1`);
  }
  if (game.kojo.录像内容 & 2) {
    const talking = era.get(`abl:${cid}:15`) || 0;
    const rates = [0.9, 1, 1.05, 1.1, 1.15, 1.2, 1.25];
    score = times(score, rates[Math.min(talking, 6)]);
  }

  // 素质倍率按源顺序逐项 TIMES，不合并，保留每步截断。
  const talent_rates = [
    [0, 1.2],
    [9, 0.5],
    [21, 0.7],
    [22, 0.7],
    [35, 1.1],
    [76, 1.5],
    [92, 1.3],
    [100, 1.2],
    [110, 1.2],
    [113, 1.3],
    [114, 1.4],
    [119, 1.6],
    [121, 1.2],
    [123, 0.1],
    [124, 1.1],
    [126, 1.3],
    [130, 1.2],
    [135, 2],
  ];
  for (const [talent, rate] of talent_rates) {
    if (era.get(`talent:${cid}:${talent}`)) score = times(score, rate);
  }
  // 男人且非幼稚时的折价是二项组合，不能并入上面的单素质表。
  if (era.get(`talent:${cid}:122`) && !era.get(`talent:${cid}:132`)) {
    score = times(score, 0.8);
  }

  // EXP:70 拍摄经验直查倍率（不再读无升级入口的 abl:70；按经验阶梯给 1.0x~2.0x 乘区）。
  const photo_exp = era.get(`exp:${cid}:70`) || 0;
  const camera_rate =
    [
      [250, 2],
      [150, 1.75],
      [100, 1.5],
      [60, 1.35],
      [30, 1.2],
      [10, 1.1],
    ].find(([min]) => photo_exp >= min)?.[1] ?? 1;
  score = times(score, camera_rate);
  try {
    if (require('#/chara/maou-sovereign-talent').has_maou_talent('6A')) {
      score = times(score, 1.25);
    }
  } catch (_) {
    log_caught_error('system/stronghold/sell-video:sell_video', _);
  }

  const title = make_video_title(cid, state);
  const is_virgin_loss = (game.kojo.录像内容 & 1) !== 0;
  if (score > 0) {
    await era.printAndWait(`调教时的录像有着 ${score} G 的观赏价值。`);
    if (assi > 0 && (era.get(`abl:${assi}:15`) || 0) !== 0) {
      const edit_bonus = Math.trunc(
        (score * (era.get(`abl:${assi}:15`) || 0) * 5) / 100,
      );
      await era.printAndWait(
        `${chara_callname(assi)}的巧妙的编辑，令录像价值提高了${edit_bonus}点。`,
      );
      score += edit_bonus;
    }
    const policy = era_exflag.get_video_policy();
    let keep_private = policy === 2;
    if (policy === 0) {
      era.print(`要如何处置这颗记录着《${title}》的水晶球？`);
      era.printButton(`售往魔界黑市（获得 ${score} G）`, 0);
      era.printButton(
        `私人珍藏（不出售，收入魔王私人书架${is_virgin_loss ? '，初夜纪念' : ''}）`,
        1,
      );
      const choice = Number(await era.input());
      keep_private = choice === 1;
    }
    const who = chara_callname(cid);
    const day = (era.get('flag:10000') || 0) + 1;
    const tags = collect_video_tags(state, is_virgin_loss, assi);
    if (keep_private) {
      const prefix = is_virgin_loss ? '【初夜私藏】' : '【私藏】';
      const display_title = `${prefix}${title}`;
      const encoded = `${display_title}${META_DELIM}${who}|${day}|1|${is_virgin_loss ? 1 : 0}|${tags.join(',')}`;
      archive_first_empty(encoded);
      print_video_settle_flavor(who, tags, { is_private: true, is_virgin_loss });
      era.print(`《${display_title}》已收录至魔王私人书架（可在[设施]-[影像水晶球棚]随时重温）。`, {
        color: '#b8e6c8',
      });
    } else {
      print_video_settle_flavor(who, tags, { is_private: false, is_virgin_loss });
      era.print(`卖录像的 ${score} G 到手了。`);
      era_flag.money += score;
      era_exflag.legit_money += score;
      target.stronghold.录像价值 = score;
      target.stronghold.录像标题 = title;
      const encoded = `${title}${META_DELIM}${who}|${day}|0|${is_virgin_loss ? 1 : 0}|${tags.join(',')}`;
      archive_first_empty(encoded);
      target.stronghold.录像属性 = -1;
      if (!era.get(`talent:${cid}:220`) && !era.get(`ex_talent:${cid}:1`)) {
        era_exflag.crystal_ball_stock += 1;
      }
    }
  } else {
    era.print('录制的录像没有成为有用的东西。');
  }

  target.train.录像时间 = 0;
  await era.waitAnyKey();
  return 0;
}

/**
 * event_video_day：公开录像的每日浏览、粉丝与收入结算。
 * @param {number} cid
 */
async function event_video_day(cid) {
  if (!era.getAddedCharacters().includes(cid)) return 0;
  // CFLAG:497 = 公开许可（只读）；0 时整段不推进。
  if (!era.get(`cflag:${cid}:497`)) return 0;

  const view = chara(cid).stronghold;
  let viewers = Math.trunc(view.录像价值 / 10);
  // CFLAG:494 = 狂热度；1..99 时降低浏览数，随后最低补 1。
  const mania = era.get(`cflag:${cid}:494`) || 0;
  if (mania > 0 && mania < 100) {
    viewers = Math.trunc((viewers * (100 - mania)) / 100) + 1;
  }
  let fans = Math.trunc(viewers / 100) + Math.floor(Math.random() * 2);
  fans *= Math.trunc(mania / 2) + 1;
  if (fans > viewers) fans = viewers;

  view.录像浏览数 += viewers;
  view.录像粉丝信数 += fans;

  if (view.录像标题 !== '') {
    era.println();
    era.print(`录制于水晶中的「${view.录像标题}」在黑市上流通了起来……`);
    await era.printAndWait(
      fans > 0
        ? `收到了${viewers}点金钱，并收到了${fans}封粉丝信。`
        : `收到了${viewers}点金钱。`,
    );
    era_flag.money += viewers;
    era_exflag.legit_money += viewers;
    era.println();
  }
  return 0;
}

module.exports = {
  archive_title,
  can_record_with_crystal,
  event_video_day,
  parse_video_entry,
  prompt_special_crystal_record,
  record_special_crystal,
  render_video_replay,
  sell_video,
  video_backup,
  video_check,
  video_maturo,
  video_maturo2,
  video_shelf,
};
