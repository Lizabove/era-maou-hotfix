/**
 * @file 四界统治总督府全套地文与 4 女主/通用口上演出（WO-G3）。
 *
 * 导出 10 个 async 演出函数，覆盖 5 处里程碑、四界平叛/怀柔/高压征发、
 * 4 位原主王女（35 菲娅 / 31 琼 / 32 普林希斯 / 33 嘉德）双态领旨与归城述职、
 * 以及 4 档通用性格派遣与归城反应（共计 34+ 段演出）。
 */

'use strict';

const era = require('#/era-electron');
const { with_style } = require('#/utils/text-style');
const { chara_callname } = require('#/utils/callname-utils');
const { log_caught_error } = require('#/utils/safe-catch');

const TALENT_LOVE = 85;
const TALENT_LEWD = 76;

const REALM_META = Object.freeze({
  human: {
    key: 'human',
    name: '人间界',
    landmark: '旧王都白石广场',
    native_cid: 35,
    native_title: '原人类王女',
    native_default_name: '菲娅',
  },
  elf: {
    key: 'elf',
    name: '精灵之森',
    landmark: '古树秘林圣径',
    native_cid: 31,
    native_title: '原精灵圣女',
    native_default_name: '琼',
  },
  dragon: {
    key: 'dragon',
    name: '龙之山脉',
    landmark: '黑曜龙峰矿垒',
    native_cid: 32,
    native_title: '原古龙皇女',
    native_default_name: '普林希斯',
  },
  heaven: {
    key: 'heaven',
    name: '天界',
    landmark: '云海白玉神阶',
    native_cid: 33,
    native_title: '原主神候补',
    native_default_name: '嘉德',
  },
});

const REALM_ORDER = ['human', 'elf', 'dragon', 'heaven'];

function get0(key) {
  try {
    return Number(era.get(key)) || 0;
  } catch (_) {
    return 0;
  }
}

function normalize_realm(realm) {
  if (realm && typeof realm === 'object') {
    return normalize_realm(realm.key || realm.id || realm.realm || realm.name);
  }
  if (typeof realm === 'number' && Number.isFinite(realm)) {
    if (realm >= 1 && realm <= REALM_ORDER.length) return REALM_ORDER[realm - 1];
    return 'human';
  }
  const s = String(realm || '').trim().toLowerCase();
  if (s.includes('elf') || s.includes('精灵')) return 'elf';
  if (s.includes('dragon') || s.includes('龙')) return 'dragon';
  if (s.includes('heaven') || s.includes('angel') || s.includes('celestial') || s.includes('天')) {
    return 'heaven';
  }
  return 'human';
}

function get_realm_meta(realm) {
  return REALM_META[normalize_realm(realm)] || REALM_META.human;
}

function safe_callname(cid, fallback = '部下') {
  const id = Number(cid) || 0;
  if (id <= 0) return fallback;
  try {
    const name = chara_callname(id);
    if (name && String(name).trim() !== '') return String(name).trim();
  } catch (_) {
    // ignore
  }
  if (id === 35) return '菲娅';
  if (id === 31) return '琼';
  if (id === 32) return '普林希斯';
  if (id === 33) return '嘉德';
  if (id === 37) return '露露姆';
  return fallback;
}

function safe_num(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function has_talent(cid, tid) {
  const id = Number(cid) || 0;
  if (id <= 0) return false;
  return get0(`talent:${id}:${tid}`) !== 0;
}

/**
 * 判定原主王女走「爱慕态」还是「淫乱态」。
 * 仅持淫乱走 lewd；两者兼有且欲望高于顺从走 lewd；其余走 love。
 */
function pick_native_branch(cid) {
  const love = has_talent(cid, TALENT_LOVE);
  const lewd = has_talent(cid, TALENT_LEWD);
  if (lewd && !love) return 'lewd';
  if (lewd && love) {
    const desire = get0(`abl:${cid}:11`);
    const obey = get0(`abl:${cid}:10`);
    if (desire > obey) return 'lewd';
  }
  return 'love';
}

/**
 * 判定非原主总督的 4 档通用性格：
 *   lewd（娇媚淫乱）/ tsundere（傲娇刚强）/ cool（冷静寡言）/ obedient（端庄顺从）
 */
function pick_generic_archetype(cid) {
  if (
    has_talent(cid, TALENT_LEWD) ||
    has_talent(cid, 33) ||
    has_talent(cid, 36) ||
    has_talent(cid, 28)
  ) {
    return 'lewd';
  }
  if (
    has_talent(cid, 18) ||
    has_talent(cid, 12) ||
    has_talent(cid, 15) ||
    has_talent(cid, 16) ||
    has_talent(cid, 11)
  ) {
    return 'tsundere';
  }
  if (
    has_talent(cid, 21) ||
    has_talent(cid, 22) ||
    has_talent(cid, 20) ||
    has_talent(cid, 27)
  ) {
    return 'cool';
  }
  return 'obedient';
}

async function play_lines(lines) {
  if (!Array.isArray(lines) || lines.length === 0) return;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line) continue;
    if (i === lines.length - 1) {
      await era.printAndWait(line);
    } else {
      era.print(line);
    }
  }
}

async function run_scene(title, fn) {
  try {
    await with_style('narrative', async () => {
      era.drawLine();
      if (title) {
        era.print(`【${title}】`);
      }
      await fn();
      era.drawLine();
    });
  } catch (err) {
    log_caught_error('event/governance-scenes:run_scene', err);
  }
}

/* ════════════════════ 1. 里程碑 1：总督府首次开启 ════════════════════ */

async function on_governance_first_unlock() {
  await run_scene('总督府开衙·四界沙盘初启', async () => {
    await play_lines([
      '王座厅东侧那扇尘封数百年的黑铁双开门终于被推开了。门内没有积灰，正中央摆着一张巨大的玄石沙盘，人间界的旧王都、驿道与关隘已被魔力细线勾勒得清清楚楚。',
      '露露姆提着一盏黄铜提灯走在前面，身后的桃心尾轻快地甩了甩，顺手把一摞盖好火漆印的疆域册放到案边。',
      '「恭喜拿下人间界。」',
      '她翻开账簿，指尖沿墨字划下。',
      '「四界沙盘：人间、精灵、龙山、天界。」',
      '「治策三档：高压征发、照常管治、王道教化。」',
      '「派旧主回老家坐镇，稳得最快。说不定还能摸出藏在库底的旧宝。」',
      '露露姆捧起印玺递到案边：「初版文书齐了，怎么拿捏，全听魔王大人吩咐。」',
    ]);
  });
}

/* ════════════════════ 2. 平叛镇压（四界 × 常规/祭旗 + 原主反应） ════════════════════ */

const SUPPRESS_REGULAR_SCENES = {
  human: [
    '急报传回的当天傍晚，魔城重步兵便穿过暮色踏上了旧王都的白石大道。几处纠集起来的旧贵族私兵刚在钟楼前竖起木栅，便被沉重的铁盾阵连人带栅一起撞碎。',
    '火把映亮了石板路上的兵器碎片。领队魔将将缴获的纹章旗扔进广场中央的火盆，沉声宣读魔城军令，围观的坊民纷纷低下头，不敢再发出一声喧哗。',
  ],
  elf: [
    '魔城游骑沿着苔石古道突入精灵秘林深处，几道企图借林雾伏击的箭雨尚未成型，便被提前布下的暗影结界硬生生截断在树冠之间。',
    '几名鼓噪抗税的巡林队长很快被绳索反剪着押出林隙。幽蓝魔火沿着古树根部烧出一圈焦痕，林海深处的窃窃私语顷刻间静了下来。',
  ],
  dragon: [
    '黑曜岩栈道上响起沉闷的战鼓声。趁着矿脉交接企图封堵坑道的几支龙裔悍卒，在魔城重装方阵的正面碾压下节节败退，连矿垒外墙的铁闸都被攻城槌撞得凹陷。',
    '炽热的熔岩光从地裂中映上山壁，领头闹事的矿头被按在石阶上缴了兵刃，整座龙峰矿垒重新挂上了魔城黑旗。',
  ],
  heaven: [
    '黑翼卫队逆着云风登上天界白玉神阶。几名私下串联、企图重燃圣火的狂信天使刚结成光阵，便被密集的魔导炮火轰得羽翼焦黑、坠落廊柱之下。',
    '碎裂的圣像滚落云海，神阶两侧肃立的旧部天使再无人敢抬头直视，只得齐齐收拢双翼，在魔城军旗前俯首待命。',
  ],
};

function build_suppress_sacrifice_lines(realm_key, sacrifice_name) {
  const map = {
    human: [
      `旧王都白石广场正中连夜搭起了黑木高台。${sacrifice_name}被铁链锁着押上台阶，魔城军旗在风里猎猎作响，台下黑压压挤满了被迫前来观刑的旧都贵族与坊民。`,
      `号角声落，利刃寒光一闪而过。${sacrifice_name}的头颅滚落石阶，温热的血顺着白石缝隙蔓延开去。广场上死一般寂静，再没人敢提半个反字。`,
    ],
    elf: [
      `古树秘林的圣泉空地旁竖起了漆黑绞架。${sacrifice_name}被魔城卫兵拖出囚车押至古树根前，四周林冠下站满了面色惨白的精灵村长与巡林手。`,
      `随着处决令下，魔刃斩落，鲜血溅在苍白的苔石上。林间鸟雀惊飞四散，原本暗中递信串联的精灵长老们颤抖着伏下身去，彻底断了挑衅的念头。`,
    ],
    dragon: [
      `黑曜龙峰的悬崖校场燃起十二座赤铜火盆。${sacrifice_name}被沉重的封魔锁押到矿垒边缘，四周铁索桥上站满了赤膊停工的龙裔矿工与卫队。`,
      `魔将亲手挥下重斧，${sacrifice_name}连同叛乱的念想一起被斩断在岩台之上。铁血祭旗的威压顺着山风压遍整座矿区，狂躁的龙裔们纷纷收起爪牙，老实退回岗位。`,
    ],
    heaven: [
      `云海白玉神阶的最顶端立起了漆黑祭旗。${sacrifice_name}被夺去兵刃、押至黄金廊柱正中，在无数双低垂的天使眼眸注视下宣读了谋逆罪状。`,
      `暗红魔光贯穿祭台，${sacrifice_name}当场伏诛。圣洁的白玉阶梯染上一道刺眼的血痕，云端诸部鸦雀无声，再无人敢借神明旧名煽动哗变。`,
    ],
  };
  return map[realm_key] || map.human;
}

const SUPPRESS_NATIVE_REACTIONS = {
  35: [
    '菲娅站在总督府高台上，双手攥着王女披风，小脸发白却没移开目光。',
    '「菲娅其实怕看这些。可那些坏贵族欺负百姓、抢主人东西，不能心软。」',
    '她深吸一口气，冲台下喊道：「听好啦！乖乖交税种田，就没人再受伤！」',
  ],
  31: [
    '琼身披素白圣袍立于圣殿阶前，水润蓝眸闪过一丝不忍，随即沉静下来。',
    '「诸位长老，流血非阁下所愿。交出主谋、安分守约，圣殿与村落皆可保全。」',
    '她向你微微欠身：「骂名由您担了，安抚族人交给琼便好。」',
  ],
  32: [
    '普林希斯抱臂立在矿垒高台边缘，漆黑双眸冷冷扫过跪地的叛卒，龙尾啪地甩在石垛上。',
    '「一群蠢货。我早警告过，在魔城矿脉耍花招，长老院也保不住。」',
    '她侧过头，语气平稳：「矿道修补我盯着，你先回城歇着。」',
  ],
  33: [
    '嘉德收拢羽翼悬在神阶上方，垂眸扫过阶下旧部，神色傲然。',
    '「不知死活。天界都归了魔王，还敢借旧神名号闹事，活该。」',
    '她落回你身侧轻哼：「场子本宫镇住了。回去赏本宫一壶好茶♪」',
  ],
};

async function on_governance_suppress(realm, opts) {
  const meta = get_realm_meta(realm);
  const {
    sacrifice_cid = 0,
    sacrifice_name = '',
    gov_cid = 0,
    is_native = false,
    stab_gain = 0,
    prestige_gain = 0,
    seized_gold = 0,
  } = opts || {};

  const is_sacrifice = safe_num(sacrifice_cid) > 0 || String(sacrifice_name || '').trim() !== '';
  const prisoner =
    String(sacrifice_name || '').trim() || safe_callname(sacrifice_cid, '叛乱首犯');
  const title = is_sacrifice
    ? `${meta.name}·押囚祭旗平叛`
    : `${meta.name}·出兵镇压平叛`;

  await run_scene(title, async () => {
    const base_lines = is_sacrifice
      ? build_suppress_sacrifice_lines(meta.key, prisoner)
      : SUPPRESS_REGULAR_SCENES[meta.key] || SUPPRESS_REGULAR_SCENES.human;

    const lines = [...base_lines];
    const resolved_gov = safe_num(gov_cid) || (is_native ? meta.native_cid : 0);
    if (is_native && SUPPRESS_NATIVE_REACTIONS[resolved_gov]) {
      lines.push(...SUPPRESS_NATIVE_REACTIONS[resolved_gov]);
    }

    const summary = [];
    if (safe_num(stab_gain) > 0) summary.push(`稳定 +${safe_num(stab_gain)}`);
    if (safe_num(prestige_gain) > 0) summary.push(`威望 +${safe_num(prestige_gain)}`);
    if (safe_num(seized_gold) > 0) summary.push(`缴获资金 +${safe_num(seized_gold)} pts.`);
    if (summary.length > 0) {
      lines.push(`平叛善后完毕：${summary.join('，')}。`);
    }

    await play_lines(lines);
  });
}

/* ════════════════════ 3. 怀柔宣抚（四界地文 + 原主反应） ════════════════════ */

const APPEASE_SCENES = {
  human: [
    '魔城运粮车队一早便驶入旧王都白石广场。满载麦粉与银币的木箱当众启封，减免当季杂税的安民布告贴满了城门与集市。',
    '领到口粮的商贩与农人交头接耳，原本紧绷的街巷渐渐传出叫卖声，旧王都总算有了几分安稳度日的烟火气。',
  ],
  elf: [
    '魔城拨付的净水魔晶与草药礼车沿着苔石古道送进了精灵秘林。几处战时受损的林泉很快重新涌出清流，连老树枯黄的枝梢也冒出了嫩绿新芽。',
    '各处村落的精灵长老接过封存完好的林地自治契约，神色缓和许多，纷纷派年轻弓手协助修整通往魔城的商路。',
  ],
  dragon: [
    '满载精酿烈酒、上等精铁与抚恤金的车队沿着黑曜栈道开进龙峰矿垒。魔城不仅替伤残矿工发足了药费，还下令按产抽成、多劳多得。',
    '豪爽的龙裔矿工拍着胸脯把酒坛抱回石窟，高炉旁重新响起了整齐的打铁号子，矿区里的戾气消散了大半。',
  ],
  heaven: [
    '魔城特使带着大批纯净魔石登上云海白玉神阶，将战火中损毁的圣泉灯座与祈祷长廊逐一修缮如初，又颁布了宽宥旧部天使的诏书。',
    '温暖的灯火重新沿白玉阶梯一路亮到云端，许多原本惶恐躲藏的低阶天使鼓起勇气走出回廊，向魔城旗帜低下了头。',
  ],
};

const APPEASE_NATIVE_REACTIONS = {
  35: [
    '菲娅提着小篮子跟在放粮队伍旁边，亲自把热乎乎的面包递给排队的孩子们，银发在阳光下晃得亮晶晶的。',
    '「大家别怕呀，主人讲道理的。安安分分的，往后还会开更多集市。」',
    '她回头冲你笑：「街坊不躲我们啦！菲娅帮上忙了吧？」',
  ],
  31: [
    '琼陪着你走过重现清流的古树圣泉，指尖轻轻拂过新抽的嫩叶，向四周聚拢过来的精灵族人温和颔首。',
    '「族人们都看在眼里。东林长老方才也递来了茶礼。」',
    '她抬眸微微笑：「林海重归宁静，琼感激魔王大人。」',
  ],
  32: [
    '普林希斯亲自核对完发给矿工的抚恤账单，满意地把鹅毛笔插回墨瓶，嘴角忍不住往上翘了翘。',
    '「算你听劝，肯花本钱。龙族讲实在，给足体面干活最卖力。」',
    '她撇开目光：「别误会。我只是不想看矿场天天闹罢工。」',
  ],
  33: [
    '嘉德缓步走在重新点亮灯火的白玉廊下，洁白的羽翼舒展开来，引得阶下不少年轻天使露出久违的安心神色。',
    '「算你有点格局。修座灯台，就把那群小家伙感动成这样。」',
    '她压低嗓音哼道：「今晚回城，准你多抱本宫一会儿♪」',
  ],
};

async function on_governance_appease(realm, opts) {
  const meta = get_realm_meta(realm);
  const {
    gov_cid = 0,
    is_native = false,
    gold_cost = 0,
    stab_gain = 0,
    prestige_gain = 0,
  } = opts || {};

  await run_scene(`${meta.name}·怀柔宣抚`, async () => {
    const lines = [...(APPEASE_SCENES[meta.key] || APPEASE_SCENES.human)];
    const resolved_gov = safe_num(gov_cid) || (is_native ? meta.native_cid : 0);
    if (is_native && APPEASE_NATIVE_REACTIONS[resolved_gov]) {
      lines.push(...APPEASE_NATIVE_REACTIONS[resolved_gov]);
    }

    const summary = [];
    if (safe_num(gold_cost) > 0) summary.push(`耗资 ${safe_num(gold_cost)} pts.`);
    if (safe_num(stab_gain) > 0) summary.push(`稳定 +${safe_num(stab_gain)}`);
    if (safe_num(prestige_gain) > 0) summary.push(`威望 +${safe_num(prestige_gain)}`);
    if (summary.length > 0) {
      lines.push(`宣抚结算：${summary.join('，')}。`);
    }

    await play_lines(lines);
  });
}

/* ════════════════════ 4. 切入【高压征发】铁血震慑 ════════════════════ */

const HARSH_DECREE_SCENES = {
  human: [
    '黑铁铸就的【高压征发】法令被长钉砸进旧王都城门石柱。税率翻倍、丁役加派的条文刚一念完，城门下便炸开了一片压抑的咒骂与骚动。',
    '几名按捺不住的旧贵族私丁刚拔出佩剑，城垛上的魔城弩手便齐刷刷压低了箭簇。沉重的杀意当头罩下，人群被迫噤声，可街巷暗处已迅速传开了重金悬赏刺客与勇者的密信。',
  ],
  elf: [
    '【高压征发】的魔印拓本送抵精灵秘林各处树屋。林海深处的灵木、草药与魔泉份额被成倍划归魔城，巡林队也被强令缴械并入劳役编队。',
    '古树林冠间顿时回荡起愤怒的号角与弓弦紧绷的轻响。魔城重装卫队踏碎林外石碑以示警告，明面上的反抗被暂时压了下去，但秘林里的敌意已如干柴般一触即燃。',
  ],
  dragon: [
    '【高压征发】的铁令传遍龙峰矿垒。矿税成倍加征，龙裔矿工的轮休被强行压缩，连矿区私藏的龙晶都要逐窟清点上缴。',
    '高炉边立刻响起几声低沉的龙吼，几名暴躁的矿头抄起战锤就要砸毁监工棚。魔城督战队亮出封魔锁链与重炮瞄准栈道，硬生生把骚乱压回矿坑，山壁间的怨气却瞬间暴涨。',
  ],
  heaven: [
    '【高压征发】的黑金诏书悬在了云海白玉神阶正中。天界圣库残存的秘银、圣药与低阶天使的差役配额全被加码征收，容不得半句讨价还价。',
    '神阶两侧的洁白羽翼齐齐炸起一阵骚动，数名激进天使当场高呼抗命，随即被魔城卫兵按在白玉栏杆上锁住了羽根。高阶天使们面色铁青地退回殿内，云端之下暗流汹涌。',
  ],
};

async function on_governance_decree_harsh(realm, prev_stab, new_stab) {
  const meta = get_realm_meta(realm);
  const prev = safe_num(prev_stab, 0);
  const next = safe_num(new_stab, Math.max(0, prev - 15));
  const delta = next - prev;

  await run_scene(`${meta.name}·切入【高压征发】`, async () => {
    const lines = [...(HARSH_DECREE_SCENES[meta.key] || HARSH_DECREE_SCENES.human)];
    lines.push(
      `铁血征发令即刻生效，${meta.name}反叛心骤涨（稳定度：${prev} ➔ ${next}，变动 ${delta >= 0 ? `+${delta}` : delta}）。`,
    );
    await play_lines(lines);
  });
}

/* ════════════════════ 5. 派遣总督（4 原主双态 8 段 + 4 档通用 4 段 = 12 段） ════════════════════ */

const NATIVE_DISPATCH_SCENES = {
  35: {
    love: [
      '菲娅换回那身压箱底的人类王女礼袍，胸前却故意别着一枚魔城黑曜纹章。她双手捧过总督印玺，认真地抱在怀里。',
      '「以前在宫里什么都帮不上。现在主人交给我，菲娅一定会管好！」',
      '临出门她又小跑回来拉你衣袖：「按时吃饭哦，回来讨摸头和蛋糕。」',
    ],
    lewd: [
      '菲娅重新穿好端庄的王女长裙，胸前别着魔城黑曜纹章，踮脚接过总督印玺。',
      '「让菲娅回旧王宫坐朝呀……明明这里早就全听主人的了。」',
      '她攥紧印玺小声咕哝：「坐着听大臣汇报好无聊的，主人早点叫我回来嘛。」',
    ],
  },
  31: {
    love: [
      '琼重新披上象征精灵圣女的银纹白袍，发间却系着魔城赠予的暗色发带。她双手捧起总督委任状，向你行了一记郑重的圣殿大礼。',
      '「昔日只守圣殿旧规，险些连累全族。重返秘林，琼定替您收拢人心。」',
      '她起身抬眸：「请阁下放心。安稳之后，琼便归城侍奉左右。」',
    ],
    lewd: [
      '琼身着一尘不染的圣女法袍立在殿前，清冷眉眼间却带着一丝媚红，耳尖微微发颤。',
      '「顶着圣女名号回去受族人膜拜……您这恶趣味，真令琼羞耻得发抖。」',
      '她伏低亲吻你指背：「夜深无人时琼会想您。请别冷落我。」',
    ],
  },
  32: {
    love: [
      '普林希斯甩开深红龙纹披风，把总督铁印扣在腰间，漆黑双眸锐利，龙尾轻晃。',
      '「龙峰那帮老头，除了我谁也压不住。矿务和防务交给我。」',
      '到门口她脚步一顿：「别熬夜批文。理顺我就回来。」',
    ],
    lewd: [
      '普林希斯套上修身龙皇女战袍，领口扣得严实，一把接过总督印玺。',
      '「昨晚折腾得腿还软着，今天就派我回龙峰？阁下够狠。」',
      '龙尾蹭过你腿侧：「我会速战速决。回来之后，再继续。」',
    ],
  },
  33: {
    love: [
      '嘉德展开羽翼，华贵神袍在穹顶下微亮，仰起下巴接过委任状。',
      '「派本宫回去管那群呆板天使？也罢，没本宫谁压得住。」',
      '她用羽尖蹭过你手背：「不准沾花惹草，回来算账♪」',
    ],
    lewd: [
      '嘉德换上主神候补圣袍，敏感羽根被微风拂过便轻轻发抖。',
      '「把本宫调教成这样，还派回天界宣谕……羽翼当众发软怎么办？」',
      '她踮脚啄了下你唇角：「洗干净等着，回来榨干你♪」',
    ],
  },
};

function build_generic_dispatch_lines(archetype, name, meta) {
  const map = {
    obedient: [
      `${name}双手接过总督印玺与${meta.name}卷宗，端端正正地向你行了一礼，神色沉静稳重。`,
      `「${meta.name}交割妥当。请继续差遣。」`,
      `清点完随行护卫与公文，${name}启程前往${meta.landmark}。`,
    ],
    lewd: [
      `${name}笑盈盈接过印玺，指尖在你掌心轻勾一下。`,
      `「外头管事累人，夜里没您疼爱，人家可睡不着哦。」`,
      `她理好裙摆回头抛来一眼，才登上座驾。`,
    ],
    tsundere: [
      `${name}把总督印玺拍在腰带上，略微扬起下巴。`,
      `「哼，派我去管${meta.name}那种麻烦地界。看好了。」`,
      `嘴上硬气，她却把清单核了三遍才上马。`,
    ],
    cool: [
      `${name}安静接过印玺与地图，扫完条款点了点头。`,
      `「税赋兵力清楚了。遇异动先办再报。」`,
      `没有多余的寒暄，${name}将印玺收入怀中，向你略一颔首，便独自带着精锐护卫踏上了前往${meta.name}的传送阵。`,
    ],
  };
  return map[archetype] || map.obedient;
}

async function on_governor_dispatch(realm, cid, is_native) {
  const meta = get_realm_meta(realm);
  const id = safe_num(cid) || (is_native ? meta.native_cid : 0);
  const name = safe_callname(id, is_native ? meta.native_default_name : '总督');

  await run_scene(`${meta.name}·总督领旨赴任`, async () => {
    if (is_native && NATIVE_DISPATCH_SCENES[id]) {
      const branch = pick_native_branch(id);
      await play_lines(NATIVE_DISPATCH_SCENES[id][branch]);
      return;
    }
    const archetype = pick_generic_archetype(id);
    await play_lines(build_generic_dispatch_lines(archetype, name, meta));
  });
}

/* ════════════════════ 6. 召回总督（4 原主 4 段 + 4 档通用 4 段 = 8 段） ════════════════════ */

function build_native_recall_lines(id, days) {
  const day_text = days > 0 ? `在外驻守了整整 ${days} 天` : '刚把外头的事理顺';
  const map = {
    35: [
      `传召令刚发出去不久，殿门外便响起一阵轻快的小跑声。菲娅怀里抱着一摞码得整整齐齐的旧王都账簿，银发跑得微微凌乱，一看见你就眼睛一亮。`,
      `「主人，我回来了！${day_text}，粮仓和税都理清了。」`,
      `她扑过来抱住你手臂：「外面的床又大又冷，今晚留在这儿好不好？」`,
    ],
    31: [
      `伴着海盐清香，琼捧着契约卷轴木匣步入大殿，神色松弛下来。`,
      `「${day_text}，各部安稳，贡赋如期交割。」`,
      `她抬起水润蓝眸轻声道：「最挂念的仍是魔城灯火与您的声音。」`,
    ],
    32: [
      `厚重殿门被推开，普林希斯把铁皮矿账往桌上一拍，甩甩手腕。`,
      `「我回来了。${day_text}，龙峰老家伙全老实了，贡品没少。」`,
      `龙尾缠上你手腕，黑眸微移：「外头没好茶喝。过来抱一下。」`,
    ],
    33: [
      `几片羽絮飘落，嘉德收拢羽翼落地，把神印文书丢给侍从。`,
      `「总算召本宫了？${day_text}，云阶早按服帖了。」`,
      `她理直气壮靠上王座：「装端庄累死了，今晚全听本宫差遣♪」`,
    ],
  };
  return map[id] || null;
}

function build_generic_recall_lines(archetype, name, meta, days) {
  const day_text = days > 0 ? `驻任 ${days} 日` : '完成本轮驻任';
  const map = {
    obedient: [
      `${name}风尘仆仆地回到大殿，先将${meta.name}的总督印玺与收支账簿双手奉上，再退后一步恭敬行礼。`,
      `「${day_text}，${meta.name}交接毕。随时听候差遣。」`,
    ],
    lewd: [
      `${name}放下公文袋便贴上来，吐息温热。`,
      `「${day_text}，可把人家想坏了。今晚怎么慰劳呀？」`,
    ],
    tsundere: [
      `${name}把印玺往桌上一放，拍掉肩头尘土。`,
      `「${day_text}，烂摊子理顺了。少废话，我回来啦。」`,
    ],
    cool: [
      `${name}走回王座前，码好印玺与简报。`,
      `「${day_text}，一切正常。无新命我先整装。」`,
    ],
  };
  return map[archetype] || map.obedient;
}

async function on_governor_recall(realm, cid, is_native, days, favor_gain) {
  const meta = get_realm_meta(realm);
  const id = safe_num(cid) || (is_native ? meta.native_cid : 0);
  const name = safe_callname(id, is_native ? meta.native_default_name : '总督');
  const d = Math.max(0, safe_num(days, 0));
  const fg = safe_num(favor_gain, 0);

  await run_scene(`${meta.name}·总督归城述职`, async () => {
    let lines = null;
    if (is_native) {
      lines = build_native_recall_lines(id, d);
    }
    if (!lines) {
      const archetype = pick_generic_archetype(id);
      lines = build_generic_recall_lines(archetype, name, meta, d);
    }
    const out = [...lines];
    const summary = [];
    if (d > 0) summary.push(`驻任天数：${d} 天`);
    if (fg > 0) summary.push(`${name}好感度 +${fg}`);
    if (summary.length > 0) {
      out.push(`述职归队结算：${summary.join('，')}。`);
    }
    await play_lines(out);
  });
}

/* ════════════════════ 7. 里程碑 2：首次叛乱断供急报 ════════════════════ */

async function on_governance_rebellion_alert(realm_list) {
  const raw_list = Array.isArray(realm_list)
    ? realm_list
    : realm_list
      ? [realm_list]
      : ['human'];
  const names = [];
  const seen = new Set();
  for (const item of raw_list) {
    const meta = get_realm_meta(item);
    if (!seen.has(meta.key)) {
      seen.add(meta.key);
      names.push(meta.name);
    }
  }
  const realm_text = names.length > 0 ? names.join('、') : '外域领地';

  await run_scene('总督府急报·界域叛乱断供', async () => {
    await play_lines([
      '王座厅的铜钟突然急促地响了三声。露露姆怀里抱着一卷盖着猩红火漆的急报，几乎是一路小跑着冲进殿内，连发带都跑歪了一截。',
      `「不好了！${realm_text}稳态跌破二十，当地已经封锁驿道叛乱了！」`,
      '她把受损清单摊在沙盘上，疆域板块泛着红芒。',
      `「常例贡赋全断。再不管，周边商路也得拖垮。」`,
      '露露姆稳住神色：「得去总督府处置。平叛、宣抚，或派原主回去镇场。」',
    ]);
  });
}

/* ════════════════════ 8. 里程碑 3：人间高压征发招来重装具名勇者 ════════════════════ */

async function on_human_bounty_champion_arrive(info) {
  const {
    cid = 0,
    name = '',
    title = '',
    lv = 0,
    gold = 0,
  } = info || {};

  const champ_name =
    String(name || '').trim() || safe_callname(cid, '无名重装勇者');
  const champ_title = String(title || '').trim() || '重装讨伐勇者';
  const champ_lv = safe_num(lv, 0);
  const bounty_gold = safe_num(gold, 0);

  await run_scene('魔城 1F 急警·重赏勇者破门', async () => {
    const lv_str = champ_lv > 0 ? `LV.${champ_lv}` : '高阶战力';
    const gold_str =
      bounty_gold > 0 ? `足足 ${bounty_gold} pts. 的天价赏金` : '一笔惊人的重金悬赏';

    await play_lines([
      '轰隆一声巨响震得地城穹顶簌簌落灰。魔城 1F 入口那两扇裹着玄铁的重门被一道耀眼剑芒硬生生劈开，凛冽的战意顺着石阶一路灌进前厅。',
      `身披重甲的【${champ_title}】${champ_name}（${lv_str}）提兵跨过碎裂的门槛，铠甲上还挂着人间界旧贵族议会签发的讨伐金令，孤身一人便压得外围巡逻魔物不敢近身。`,
      '露露姆站在监控水晶球前快速翻完情报簿，轻啧了一声，眉梢反而挑起几分兴味。',
      `「人间界被征发逼急了，凑出${gold_str}请来个硬茬。」`,
      `她合上情报簿：「${champ_name}是橙品重装大将。抓回来不亏。」`,
    ]);
  });
}

/* ════════════════════ 9. 里程碑 4：龙之山脉 80 稳态献上全套唯一龙装 ════════════════════ */

async function on_dragon_regalia_tribute(gov_cid, is_native) {
  const is_princeth = Boolean(is_native) && safe_num(gov_cid) === 32;

  await run_scene('龙脉大典·古龙长老院献宝', async () => {
    const lines = [
      '沉雄的号角声自魔城正门外远远传来。三位须发皆白的古龙长老亲率仪仗踏入王座厅，身后四名龙裔护卫各自捧着一只镶满黑金龙纹的秘银长匣。',
      '为首的古龙长老在玉阶前单膝跪地，高声宣读了龙之山脉全境归服的誓词。在【王道教化】的长期治理下，龙脉稳态已臻化境，长老院一致决议启封祖库，将历代龙皇留下的四件唯一圣物尽数献给魔城之主。',
      '四只长匣依次启封，璀璨龙威顿时照亮整座大殿：枪尖缠绕金焰的【始祖龙煌枪】、鳞甲流转苍蓝神光的【苍穹龙皇铠】、凝结赤红霸血的【龙血霸王戒】，以及隐现古龙逆鳞虚影的【龙魂逆鳞戒】。',
    ];

    if (is_princeth) {
      lines.push(
        '普林希斯抱臂站在一众长老身侧，待礼官唱完宝录，这才略微抬起下巴，迈步走上玉阶亲自把最后一只戒匣递到你面前。',
        '「没食言。四件老祖宗宝贝我都盯紧了，没让他们藏私。」',
        '她龙尾轻晃：「全龙族就一套镇脉龙装，弄坏我可不饶你。」',
      );
    } else {
      lines.push(
        '古龙长老俯首叩拜，将四只宝匣交由露露姆登记入库。露露姆仔细核对完宝录，笑着向你贺喜，称这四件传世龙装已全数送入宝库，随时可供魔王大人与麾下大将披挂上阵。',
      );
    }

    await play_lines(lines);
  });
}

/* ════════════════════ 10. 里程碑 5：四界全通且四王女 80+ 稳态终局贺报 ════════════════════ */

async function on_all_four_native_harmony() {
  await run_scene('万界归心·帝国永固', async () => {
    await play_lines([
      '清晨的阳光斜斜照进总督府，玄石沙盘上的四座界域版图同时泛起温润的金纹。人间界的商道、精灵之森的古树、龙之山脉的矿炉与天界的云海神阶，四道捷报在同一日送抵王座案头。',
      '四枚传讯水晶依次在案边亮起，四位坐镇故土的原主王女先后传来了亲声贺报。',
      '菲娅先传音过来：「粮仓满啦，等主人有空来验收！」',
      '琼沉静浮现：「秘林各部归心。守住林海是琼的荣幸。」',
      '普林希斯扬声道：「龙峰老实了，贡赋按时起运。记我头功。」',
      '嘉德展开羽翼轻笑：「云阶无杂音了。庆功宴本宫坐你旁边♪」',
      '光幕渐暗，露露姆合上总账，郑重行了一记女仆长礼。',
      '「四界平定，故主归心。恭喜魔王大人。」',
    ]);
  });
}

module.exports = {
  on_governance_first_unlock,
  on_governance_suppress,
  on_governance_appease,
  on_governance_decree_harsh,
  on_governor_dispatch,
  on_governor_recall,
  on_governance_rebellion_alert,
  on_human_bounty_champion_arrive,
  on_dragon_regalia_tribute,
  on_all_four_native_harmony,
};
