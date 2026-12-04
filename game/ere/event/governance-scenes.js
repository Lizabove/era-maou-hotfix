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
      '「恭喜魔王大人拿下人间界。这座总督府露露姆提前擦了三遍，往后您每打下一处界域，对应的沙盘就会在这里亮起来，一共四界：人间界、精灵之森、龙之山脉，还有云端上的天界。」',
      '她翻开最上面的账簿，指尖沿着几栏墨字划过去，神色认真了些。',
      '「治地跟守城不一样，手头摊子越大，各地要花的钱粮和人手也会按魔城现在的家底按比例走，绝不会一直拿几百枚铜板糊弄过去。每处界域都可以挑一种治策：要钱要人就切高压征发，想稳扎稳打就照常管治，攒够底气了还能推王道教化。」',
      '说到这里，露露姆微微凑近半步，眉眼弯了起来。',
      '「还有一件最要紧的窍门。每界都可以派城里信得过的姑娘去当总督；要是能把那块地盘原本的王女、圣女、皇女或者主神候补派回老家坐镇，旧臣民认得她们的脸，稳态涨得快、反心散得也快，说不定还能把各族藏在库底的好东西给您捧出来呢。」',
      '露露姆退回案旁行了一礼，把印玺捧到你手边：「旧王都的初版文书已经誊好了，接下来怎么拿捏这座新打下来的天下，全听魔王大人吩咐。」',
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
    '菲娅站在总督府高台上，双手紧紧攥着王女披风的边角，小脸微微发白，却还是强撑着没有移开视线。',
    '「呜……打仗和砍头什么的，菲娅其实最怕看了。可是那些坏贵族天天欺负城里的百姓、还想抢主人的东西，菲娅不能心软的说。」',
    '她深吸一口气，对着台下惶恐的旧臣民扬起清脆的嗓音：「听好了！以后只要乖乖听魔王大人的话、按时交税种田，菲娅保证不会再有人受伤！」',
  ],
  31: [
    '琼身披素白圣袍立于古树阶前，指尖轻按在胸口，翠绿的眼眸里闪过一丝不忍，随即化作沉静的决意。',
    '「各位族长，今日流血并非阁下好杀，只因有人执意把整片秘林拖进战火。琼已替各位向魔王大人求过情，只要交出主谋、安分守约，古树与村落皆可保全。」',
    '她向你微微欠身，低声补了一句：「脏活累活让阁下背了骂名，安抚族人的事，便交由琼来善后吧。」',
  ],
  32: [
    '普林希斯抱臂立在矿垒高台边缘，金色竖瞳冷冷扫过下方跪成一片的叛卒，龙尾啪地甩在黑曜石垛口上。',
    '「哼，真是一群不见棺材不落泪的蠢货！本小姐早就警告过他们，敢在魔城的矿脉里耍花招，连长老院都保不住他们。」',
    '她转过头来，语气难得放软了半分：「善后的账目和矿道修补我来盯着，你赶紧回城歇着去，别为了这帮杂鱼气坏了身子。」',
  ],
  33: [
    '嘉德收拢洁白六翼悬在神阶上方，垂眸俯瞰阶下战栗的旧部，神色傲然，没有半分昔日的怜悯。',
    '「真是不知死活。本宫都已经把天界交到魔王手里了，偏偏还有几个不开眼的蠢货想借旧神的名号闹事，挨顿收拾也是活该。」',
    '她落回你身侧，轻哼一声理了理袖口：「不过既然本宫亲自出面镇场了，这群家伙短时间内绝不敢再乱嚼舌根。回去之后，你可别忘了赏本宫一壶好茶。」',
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
    '「大家别怕呀！主人其实很讲道理的，只要城里平平安安，以后还会开更多工坊和市集呢。」',
    '她回头冲你甜甜一笑，小声凑过来：「主人你看，街坊们都没有再躲着我们走了的说！今天菲娅有帮上大忙吧？」',
  ],
  31: [
    '琼陪着你走过重现清流的古树圣泉，指尖轻轻拂过新抽的嫩叶，向四周聚拢过来的精灵族人温和颔首。',
    '「族人们看在眼里，自然明白阁下并非只懂征伐的暴君。连素来固执的东林长老，方才也托我递来了归顺的茶礼。」',
    '她抬眸望向你，眼底漾着浅浅的欢喜：「能让故土的林海重归宁静，琼打从心底感激魔王大人。」',
  ],
  32: [
    '普林希斯亲自核对完发给矿工的抚恤账单，满意地把鹅毛笔插回墨瓶，嘴角忍不住往上翘了翘。',
    '「算你听得进劝，肯往这帮硬骨头身上花本钱。龙族最讲实在，你给足了好处和体面，他们干起活来比谁都卖力。」',
    '她轻咳一声别过脸：「可别误会，本小姐只是不想看自己管的地盘天天闹罢工而已。账目我都记好了，绝不会让你吃亏。」',
  ],
  33: [
    '嘉德缓步走在重新点亮灯火的白玉廊下，洁白的羽翼舒展开来，引得阶下不少年轻天使露出久违的安心神色。',
    '「哼，算你还有点格局，懂得给天界留几分体面。瞧瞧这群小家伙，不过修了座灯台，就一个个感动得快哭出来了。」',
    '她偏过头瞥了你一眼，耳尖微红，压低声音道：「看在你今天这么顺本宫心意的份上，今晚回城后……准你多抱本宫一会儿。」',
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
      '「以前父王还在的时候，菲娅什么都帮不上忙，只会躲在宫里吃蛋糕。现在不一样了，主人把人间界交给菲娅，菲娅一定会好好替主人管好每一个城池的说！」',
      '临出殿门前，她又小跑着折回来拉了拉你的衣袖，耳根泛红地仰起脸：「主人要记得按时吃饭，等菲娅把旧王都理得稳稳当当，就第一时间回来讨摸头和草莓蛋糕哦。」',
    ],
    lewd: [
      '菲娅穿上昔日端庄的王女长裙，腰带却比从前束得更紧，裙摆下隐约藏着只有你俩知道的贴身淫纹与震动小玩意。她踮起脚尖接过总督印玺，眼波湿润发亮。',
      '「主人真坏，明知道菲娅身体里全都是主人的味道，还偏偏让菲娅穿着王女衣服回旧王宫坐朝呢……」',
      '她红着脸悄悄贴近你耳边，嗓音又软又黏：「坐在父王以前的王座上听大臣叩拜的时候，菲娅肯定满脑子都在想被主人按在桌子上欺负的滋味……主人可得快点把人家叫回来疼爱呀。」',
    ],
  },
  31: {
    love: [
      '琼重新披上象征精灵圣女的银纹白袍，发间却系着魔城赠予的暗色发带。她双手捧起总督委任状，向你行了一记郑重的圣殿大礼。',
      '「昔日琼身为圣女，只知守着古树神殿的旧规，险些令族人全数葬身战火。如今琼早已将身心与信仰都托付给魔王大人，重返秘林，正是为了替您把精灵一族稳稳收归麾下。」',
      '她起身时抬眸望了你一眼，声音轻柔而笃定：「请阁下放心。待林海彻底安稳，琼便归城侍奉左右，绝不辜负您的信任。」',
    ],
    lewd: [
      '琼身着一尘不染的圣女法袍立在殿前，清冷眉眼间却带着一丝挥之不去的媚红。宽大的白袍之下，被你彻夜开发过的敏感身躯微微发烫，连精灵耳尖都在轻轻颤动。',
      '「魔王大人竟让早已堕入欢愉的琼，顶着圣女的名号回到古树神殿受族人膜拜……您这般恶趣味，真是令琼既羞耻又止不住心跳加快呢。」',
      '她伏低身姿亲吻了你的指背，低声吐息：「白日里琼会端庄地替您安抚长老，可每到夜深人静，琼恐怕都要想着您的怀抱难以入眠。请您千万别冷落了远在秘林的琼……」',
    ],
  },
  32: {
    love: [
      '普林希斯甩开深红龙纹披风，干脆利落地把总督铁印扣在腰间，金色竖瞳里满是跃跃欲试的锐气，身后的龙尾却诚实地轻轻晃了两下。',
      '「哼，那帮躲在龙峰里的顽固老头子，除了本小姐谁也压不住他们。既然你开口把龙之山脉交给我，那这笔矿账和防务就包在本小姐身上了！」',
      '走到殿门口时，她脚步一顿，回过头略微红着脸补了一句：「喂，我不在城里这段日子，不准熬夜批文，也不准随便把别人的账算错。等我把龙脉理顺了就立刻回来查岗！」',
    ],
    lewd: [
      '普林希斯套上修身的龙皇女战袍，领口扣得严严实实，遮住锁骨下方昨晚才留下的暧昧红痕。她一把夺过总督印玺，耳根却早就红透了。',
      '「可恶……昨晚把本小姐折腾得连站都站不稳，今天一大早就打发我回龙峰替你镇场子，你这家伙存心想看本小姐在长老院面前腿软出丑吧！」',
      '她的龙尾不自觉蹭了蹭你的腿侧，咬着嘴唇压低嗓音：「听好了，本小姐会以最快速度把那帮老龙收拾服帖。等我回来，这笔债你必须加倍在床上还清！」',
    ],
  },
  33: {
    love: [
      '嘉德展开六只洁白羽翼，华贵的神袍在魔城穹顶下泛着柔和光晕。她微微仰起下巴接过总督委任状，眼里却藏不住对你的依恋。',
      '「真是的，本宫连天界王座都不要了、一心留在这里陪你，结果你倒好，又派本宫飞回那群呆板天使堆里当总督。也罢，除了本宫，谁还能让诸神旧部乖乖听话？」',
      '她转身前忽然凑近半步，用羽尖极轻地蹭了蹭你的手背，小声哼道：「本宫不在的时候，你不准趁机在城里沾花惹草。要是让本宫知道你忘了想我，回来非收拾你不可。」',
    ],
    lewd: [
      '嘉德重新换上威严的主神候补圣袍，可洁白羽根一被微风拂过，便控制不住地轻轻一抖。她红着脸把总督印玺按在胸口，满眼嗔怒里却透着黏人的娇媚。',
      '「坏家伙……把本宫浑身上下都调教成只认得你一个人的模样，现在却让本宫顶着圣洁神明的外壳回天界宣谕。要是在神座上不小心想起你昨晚的手段，羽翼当众发软可怎么收场呀！」',
      '她踮起脚尖在你唇角偷啄了一下，转身振翅飞向殿门：「本宫会尽快把云阶那点破事压平的。你给本宫洗干净脖子等着，回来非把你榨干不可！」',
    ],
  },
};

function build_generic_dispatch_lines(archetype, name, meta) {
  const map = {
    obedient: [
      `${name}双手接过总督印玺与${meta.name}卷宗，端端正正地向你行了一礼，神色沉静稳重。`,
      `「承蒙魔王大人信赖，将${meta.name}交由我暂代总督。城中账册与防务章程我已熟记于心，定会勤勉治事、早日稳住局势，不负您的嘱托。」`,
      `清点完随行护卫与公文后，${name}再度回望了王座一眼，便领着车马稳步启程前往${meta.landmark}。`,
    ],
    lewd: [
      `${name}笑盈盈地接过总督印玺，指尖顺势在你掌心轻轻勾了一下，眉眼间流转着毫不掩饰的娇媚。`,
      `「要把人家派去${meta.name}独当一面呀？魔王大人可真放心呢。不过白日里替您管束那群不老实的家伙，夜里没了您的疼爱，人家肯定会寂寞得睡不着哦。」`,
      `她恋恋不舍地整理好裙摆与披风，临出门前还回头抛来一个缠绵的眼神，随后才扭着腰肢登上前往${meta.name}的座驾。`,
    ],
    tsundere: [
      `${name}干脆利落地把总督印玺拍在腰带上，略微扬起下巴，眉宇间带着几分不服输的锐气。`,
      `「哼，派我去管${meta.name}那种麻烦地方，你倒是真会挑人使唤。行吧，既然接了差事，我绝不会让那帮家伙看轻了魔城的手段！」`,
      `话虽说得硬气，临走前她还是把随行清单与军令逐条核对了三遍，确认无误后才翻身跨上坐骑，疾驰而去。`,
    ],
    cool: [
      `${name}安静地接过总督印玺与界域地图，垂眸迅速扫完关键条款，点了点头。`,
      `「${meta.name}的税赋与兵力调配我都清楚了。若遇异动，我会先按军法处置，再递急报回城。」`,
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
      `「主人！菲娅回来了的说！${day_text}，旧王都的粮仓和税账全都理得清清楚楚，城里的大家现在都很安分哦！」`,
      `她把账簿小心放到案上，再也憋不住似的扑过来抱住你的手臂，把脸埋在袖口轻蹭：「呜……外面的床又大又冷，还是主人身边最暖和了。今天晚上菲娅可以一直待在主人房间里吗？」`,
    ],
    31: [
      `伴着一缕淡淡的林间松香，琼捧着装有精灵界契约卷轴的木匣步入大殿。她衣袍上还沾着些许长途奔波的露水，神色却难掩归城后的松弛与欣喜。`,
      `「琼奉命归城述职。${day_text}，秘林各部已尽数安稳，古树商路与魔晶贡赋皆按期交割，请魔王大人过目。」`,
      `行礼之后，她抬起翠绿的眼眸安静望着你，耳尖泛起一抹浅红：「身在故土虽受族人敬重，可每逢夜晚，琼心里最挂念的仍是魔城里的灯火与您的声音。能回到您身边，真好。」`,
    ],
    32: [
      `厚重的殿门被一把推开，普林希斯大步流星走了进来，随手把一本沉甸甸的铁皮矿账拍在你桌上，顺手甩了甩发酸的手腕。`,
      `「本小姐回来了！${day_text}，龙峰那帮老家伙总算老实了，矿脉产量和贡品一分没少，全都给你对平了账！」`,
      `嘴上刚邀完功，她身后的龙尾便诚实地缠上了你的手腕，金瞳微微偏移，声音低了下去：「哼，外面连口像样的热茶都喝不上……愣着干嘛？本小姐辛苦了这么久，还不赶紧过来抱一下！」`,
    ],
    33: [
      `几片洁白羽絮飘落殿中，嘉德收拢六翼轻盈落地，随手将盖满天界神印的文书递给身旁的侍从，转头便直勾勾地盯住了你。`,
      `「总算想起把本宫召回来了？${day_text}，云阶上那群古板天使天天念经，吵得本宫耳朵都要起茧子了。还好本宫手腕够硬，已经替你把天界按得服服帖帖。」`,
      `她哼了一声走近王座，毫不客气地往你身旁一靠，声音骤然软了下来：「不许躲开。在外头装了这么多天端庄神明，本宫累坏了，今晚你要全心全意伺候本宫才行。」`,
    ],
  };
  return map[id] || null;
}

function build_generic_recall_lines(archetype, name, meta, days) {
  const day_text = days > 0 ? `驻任 ${days} 日` : '完成本轮驻任';
  const map = {
    obedient: [
      `${name}风尘仆仆地回到大殿，先将${meta.name}的总督印玺与收支账簿双手奉上，再退后一步恭敬行礼。`,
      `「属下${day_text}，${meta.name}各项政令皆已交接妥当。在外虽不敢懈怠，心里始终记挂着魔城与魔王大人的起居，如今归来，仍请随时差遣。」`,
    ],
    lewd: [
      `${name}刚一进殿便把公文袋交到桌边，随后眼波流转地贴了上来，吐息温热，丝毫不掩饰久别重逢的渴盼。`,
      `「在${meta.name}${day_text}，可把人家想坏了呢。外头那些政务早就替魔王大人打点妥当啦，今天晚上……您打算怎么慰劳人家这身疲惫呀？」`,
    ],
    tsundere: [
      `${name}把${meta.name}的印玺往桌上一放，顺手拍了拍肩上的尘土，嘴角抿着一丝藏不住的得意。`,
      `「${day_text}，那块烂摊子总算被我收拾得像点样子了。别多想，我赶紧赶回来只是怕你把城里搞乱了而已……不过，你要是肯夸我两句，我也勉强听着。」`,
    ],
    cool: [
      `${name}步履沉稳地走回王座前，将${meta.name}的印玺与简报码放整齐，简明扼要地汇报了驻地近况。`,
      `「${day_text}，辖区一切正常，交接无误。若暂无新命，我先回房整理装备，随时听候调遣。」`,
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
      `「魔王大人，大事不好了！${realm_text}的稳定度跌破了二十警戒线，当地的旧部已经公开撕毁征税令、封锁传送驿道，进入叛乱状态了！」`,
      '她迅速把受损清单摊开在沙盘上，原本亮着微光的疆域板块此刻正闪着刺眼的红芒。',
      `「从今天起，${realm_text}的所有常例贡赋和物资补给都会暂时断供。要是放着不管，叛军很快会把周边的商路也一起拖垮。」`,
      '露露姆深吸一口气稳住神色，抬头看向你：「眼下得赶紧去总督府处置了。要么发兵平叛、甚至押囚祭旗杀鸡儆猴，要么拨一笔银子怀柔宣抚，再把高压征发先撤下来；若能派原主王女去坐镇，也能更快把火头压住。」',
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
      `「哎呀，人间界那帮被【高压征发】逼急了的老爷们，这回真是下了血本，凑出${gold_str}才把这位硬茬子请来叩门呢。」`,
      `她合上情报簿冲你眨了眨眼：「${champ_name}的底子可是万里挑一的橙品重装大将。魔王大人可得打起精神迎战，要是能把这位大人物完完整整俘虏下来，不管是关进地牢慢慢调教，还是充实魔城战力，咱们可就赚大发啦。」`,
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
        '「哼，怎么样，本小姐没有食言吧？这四件老祖宗压箱底的宝贝，我替你盯得死死的，没让那帮抠门老头私藏半块龙鳞！」',
        '她耳尖微微发红，龙尾在身后得意地晃来晃去，又小声叮嘱道：「这可是全龙族只此一套的镇脉龙装，你给我好好收着用，要是敢弄坏半点，本小姐可饶不了你！」',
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
      '水晶里先传出菲娅清脆雀跃的嗓音：「主人，人间界今年粮仓全满，连旧王都的孩子们都在唱夸赞魔城的歌谣啦！菲娅把大家照顾得很好，就等主人有空来验收的说！」',
      '紧接着，琼温和沉静的身影在柔光中浮现：「秘林古树重绽新花，精灵各部已彻底归心。能替魔王大人守住这片安宁林海，琼深感荣幸。」',
      '第三枚水晶刚一接通，便传来普林希斯爽朗又带着几分傲气的声音：「龙峰矿垒和长老院全都服服帖帖，贡赋按时起运！哼，四界里数本小姐管得最稳，你可得记头功！」',
      '最后，嘉德轻扬着洁白羽翼出现在光幕之中，嘴角噙着藏不住的笑意：「天界云阶如今灯火长明，再无半分杂音。算你这坏家伙有本事，竟真让四界心甘情愿奉你为尊。庆功宴上，本宫可要坐离你最近的位置。」',
      '光幕渐暗，露露姆轻轻合上厚重的四界总账，眼眶微微发亮，俯身向你行了一记最郑重的女仆长礼。',
      '「守城四百九十八年，露露姆从未见过魔城像今天这样兴盛。四界平定，故主归心，万民安乐。恭喜魔王大人，属于您的万界帝国，已经真正永固了。」',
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
