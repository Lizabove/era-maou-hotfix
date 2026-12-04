/**
 * @file 奉仕系指令族：指令真身 / 可用性检查 / TRAIN_MESSAGE / get_adv_com。
 *
 * 两批：
 *   - **30-38**（AM 90/92/93/95 等）——「**她**伺候**你**」，被刺激方 = PLAYER；
 *   - **209-214**（AM 10/11/12/97/98/101）——「**你**伺候**她**」，被刺激方 = TARGET。
 *     方向与上面那批**相反**，抄错方向就是另一条指令；出处与判据见文件末尾
 *     「【2026-10-18 新号 209-214】」段的头注。
 *
 * 本文件的高级跳转遵从指令真身头部的升格检查：目标尚未移植时返回
 * COM_MISSING，由训练循环废弃本回合；绝不回退执行基础指令。
 */

const era = require('#/era-electron');
const { emit_stature_flavor } = require('#/system/train/stature-gate');
const passout_state = require('#/system/train/passout-state');
// 【#801】可用性检查的否决理由通道（灰按钮点开显示「不能实行的理由」）
const { deny } = require('#/system/train/able-reason');
const era_flag = require('#/era-utils/era-flag');
const { PALAMLV } = require('#/era-utils/palam-level');
const { EXPLV } = require('#/era-utils/exp-level');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const { e_get, monster_name } = require('#/dungeon/monster-data');
const { chara_callname } = require('#/utils/callname-utils');
const { com_order } = require('#/system/train/com-order');
// 【0.5.0 需求 4 补丁 2026-10-25】判定段的静默探测（未达实行值的行动不进菜单）
const exec_gate = require('#/system/train/exec-gate');
// 【⑦ A2-ABLE65-01 / A2-ABLE75-01】AM 的 `@COM_ORDER_COM65` / `@COM_ORDER_COM75`
//   实行值门（本作 `COM_ORDER_GATES` 的键 65 / 75，阈值 24 / 40）
const { com_order_com_ok } = require('#/system/train/com-order-com');
const { settle_ejaculation_gauge } = require('#/system/train/calc-ejaculation');
const { adv_com_family, get_adv_com } = require('#/system/train/com-adv');
const {
  COM_MISSING,
  com_able_family,
  com_family,
} = require('#/system/train/com-family');
const {
  is_resisting,
  train_message_a_family,
  train_message_b,
  train_message_b_family,
} = require('#/system/train/train-message');
const {
  com_after_anal_sex,
  com_ejac_player_analsex,
} = require('#/system/train/com-analsex');
const { confirm_condom } = require('#/system/train/com-condom');
const { check_clo } = require('#/system/cloth/cloth-query');
const { had_train_entry_panty } = require('#/system/train/cloth');
// 【209-214】`CALCF("Ｃ刺激", tier)` 的照搬（`com-bath.js:131-163`，已导出）。
//   com-bath 只 require com-family / com-order-com / play-limit / callname-utils，
//   反向不 require 本文件 ⇒ 无循环（`main-loop.js:61` 是 com-service 的唯一 require 方）。
const { calc_stimulus } = require('#/system/train/com-bath');
const {
  com_after_vagina_sex,
  com_ejac_player_milk,
  com_ejac_player_sex,
  confirm_lost_virgin,
} = require('#/system/train/com-vaginasex');

/** 本文件没有未实现的移植调用；口上由 source-check 的既有分发承载。 */

/**
 * TIMES：本游戏须用十进制定点相乘、每一步朝零截断，不能让 JS 二进制
 * 浮点把 175 × 1.40 算成 244。
 */
function times(value_to_multiply, rate) {
  const text = String(rate);
  const negative = text.startsWith('-');
  const unsigned = /^[+-]/.test(text) ? text.slice(1) : text;
  const [whole, fraction = ''] = unsigned.split('.');
  const numerator = BigInt(`${whole}${fraction}`) * (negative ? -1n : 1n);
  const denominator = 10n ** BigInt(fraction.length);
  return Number((BigInt(value_to_multiply) * numerator) / denominator);
}
const idiv = (v, divisor) => Math.trunc(v / divisor);
const name_of = (table, id) => era.get(`${table}:${id}`) ?? '';
const value = (table, cid, id) => era.get(`${table}:${cid}:${id}`) || 0;
const target_value = (table, id) => value(table, era_flag.target, id);
const player_value = (table, id) => value(table, era_flag.player, id);
const target_talent = (id) => target_value('talent', id);
const player_talent = (id) => player_value('talent', id);
const target_abl = (id) => Math.floor(target_value('abl', id));
const player_abl = (id) => Math.floor(player_value('abl', id));
const target_exp = (id) => target_value('exp', id);
const target_palam = (id) => target_value('palam', id);
const target_tequip = (id) => target_value('tequip', id);
const has_pband = () => (era.get('item:4') || 0) !== 0;
const player_has_rod = () =>
  !!(player_talent(121) || player_talent(122) || has_pband());
/**
 * 读取调教者的五档特征状态（talent:player:318：0 普通 / 1 巨根 / 2 短小包茎 / 3 包茎 / 4 马阴茎）
 * 与娇小体型分支（talent:player:100 === 1），返回贴合规格的部位短语。
 * 为兼容无头旧单测基线，仅在实机（era.print._s 存在）或显式设置了非 0 档位（318 > 0）时返回规格修饰词。
 */
const player_penis_shape = () => player_talent(318) || 0;
const player_is_petite_boy = () =>
  !!(player_talent(122) && player_talent(100));
const player_rod_label = (fallback = '秘处') => {
  if (player_talent(121) || player_talent(122)) {
    const shape = player_penis_shape();
    if (shape === 1) return '粗硕雄伟的巨根';
    if (shape === 2) return '前端包覆着嫩皮的小巧阴茎';
    if (shape === 3) return '包皮半掩着敏感冠首的阴茎';
    if (shape === 4) return '盘踞着怒张青筋的魔物级马阴茎';
    return '阴茎';
  }
  return has_pband() ? '假阳具' : fallback;
};
const emit_player_rod_and_stature_flavor = (scene) => {
  if (target_tequip(89) || target_tequip(88) || target_tequip(55)) return;
  const player = era_flag.player;
  const target = era_flag.target;
  const has_real_rod = !!(player_talent(121) || player_talent(122));
  const shape = has_real_rod ? player_penis_shape() : 0;
  const fallen = !!(target_talent(85) || target_talent(76));
  const t_name = target_name();
  const p_name = player_name();
  const bust_phrase =
    !target_talent(109) && !target_talent(116) ? '丰满的胸怀中' : '温热的怀抱中';

  if (scene === 'hand') {
    if (shape === 1) {
      era.print(`${t_name}用两只手合拢也握不拢那惊人的粗度，只能顺着滚烫的青筋上下套弄着……`);
    } else if (shape === 2) {
      era.print(`${t_name}用掌心包裹住那小巧却拼命昂扬的尺寸，指腹隔着薄皮灵巧地揉弄着……`);
    } else if (shape === 3) {
      era.print(`${t_name}用指尖轻轻剥开前端包覆的皮褶，重点摩挲着下方毫无防备的敏感冠首……`);
    } else if (shape === 4) {
      era.print(`${t_name}面对这远超人类常识的魔物级马根，连手腕都被撑得发酸，只能用整个小臂贴紧摩擦侍奉……`);
    }
    emit_stature_flavor('hand', player, target, { p_name, t_name, fallen, shape });
  } else if (scene === 'mouth') {
    if (shape === 1) {
      era.print(`粗硕的巨根将${t_name}的双颊撑得高高鼓起，连吞吐都显得有些吃力……`);
    } else if (shape === 2) {
      era.print(`${t_name}将那小巧昂扬的前端整个含入口中，用温软的舌苔全方位包裹吮吸着……`);
    } else if (shape === 3) {
      era.print(`${t_name}用灵巧的舌尖卷开前端包覆的皮褶，仔细舔舐着平时隐藏在内的敏感顶端……`);
    } else if (shape === 4) {
      era.print(`规格外的凶悍马根连口腔都无法完全容纳，${t_name}只能张大嘴角、顺着粗长的柱身往返舔舐侍奉……`);
    }
    emit_stature_flavor('mouth', player, target, { p_name, t_name, fallen, shape });
  } else if (scene === 'paizuri') {
    if (shape === 1 || shape === 4) {
      era.print(`即便夹在双乳之间，那惊人的硕大顶端依然从胸口上方高高探出、抵到了${t_name}的下巴……`);
    } else if (shape === 2) {
      era.print(`小巧的尺寸被柔软的乳肉严严实实地埋在中央，承受着全方位的温热挤压……`);
    } else if (shape === 3) {
      era.print(`随着双乳的上下挤压，前端包覆的皮褶被反复推开，直接摩擦着充血的冠首……`);
    }
    emit_stature_flavor('paizuri', player, target, { p_name, t_name, fallen, shape, bust_phrase });
  } else if (scene === 'cowgirl') {
    const emitted = emit_stature_flavor('cowgirl', player, target, { p_name, t_name, fallen, shape });
    if (!emitted && (shape === 1 || shape === 4)) {
      era.print(`随腰肢沉下，硕大的轮廓将${t_name}的下腹撑起了肉眼可见的弧度……`);
    }
  }
};
const lose = (cid, id, amount) => era.add(`deltabase:${cid}:${id}`, -amount);

function source_helpers(cid) {
  return {
    get: (id) => era.get(`source:${cid}:${id}`) || 0,
    set: (id, amount) => era.set(`source:${cid}:${id}`, amount),
    add: (id, amount) => era.add(`source:${cid}:${id}`, amount),
  };
}

function stain_exchange(cid_a, id_a, cid_b, id_b) {
  const merged =
    (era.get(`stain:${cid_a}:${id_a}`) || 0) |
    (era.get(`stain:${cid_b}:${id_b}`) || 0);
  era.set(`stain:${cid_a}:${id_a}`, merged);
  era.set(`stain:${cid_b}:${id_b}`, merged);
}

function set_standard_stain(cid) {
  era.set(`stain:${cid}:0`, 0);
  era.set(`stain:${cid}:1`, 0);
  era.set(`stain:${cid}:2`, 2);
  era.set(`stain:${cid}:3`, 1);
  era.set(`stain:${cid}:4`, 8);
}

function level(value_to_check) {
  if (value_to_check < PALAMLV[1]) return 0;
  if (value_to_check < PALAMLV[2]) return 1;
  if (value_to_check < PALAMLV[3]) return 2;
  if (value_to_check < PALAMLV[4]) return 3;
  if (value_to_check < PALAMLV[5]) return 4;
  return 5;
}

function exp_level(value_to_check) {
  for (let i = 1; i < EXPLV.length; i += 1) {
    if (value_to_check < EXPLV[i]) return i - 1;
  }
  return EXPLV.length - 1;
}

function rate_by_abl(cid, id, rates) {
  return rates[Math.min(Math.floor(value('abl', cid, id)), rates.length - 1)];
}

function dirty_penalty({
  divider = 1,
  force_seven = false,
  force_seven_when = () => false,
  player_stain = 2,
}) {
  let y = 0;
  const player = era_flag.player;
  const stain = (id) => era.get(`stain:${player}:${id}`) || 0;
  if (stain(player_stain) & 1) y += 1;
  if (stain(player_stain) & 4) y += 3;
  if (stain(player_stain) & 8) y += 7;
  if (stain(player_stain) & 16) y += 1;
  if (stain(4) & 32) y += 3;
  if ((force_seven && target_tequip(89)) || force_seven_when()) y = 7;
  if (target_talent(61)) y = idiv(y, 3);
  if (target_talent(62)) y *= 2;
  return idiv(y, divider);
}

function append_term(parts, state, label, amount, shown_amount) {
  const displayed = shown_amount ?? amount;
  if (state.s) parts.push(amount >= 0 ? ' + ' : ' - ');
  else if (amount < 0) parts.push(' - ');
  parts.push(`${label}(${Math.abs(displayed)})`);
  state.a += amount;
  state.s = 1;
}

function append_service_judge(parts, state, options) {
  const {
    lust = 1,
    service = 4,
    poison = 0,
    pleasure_mark = 0,
    vagina = 0,
    anal = 0,
    maso = 0,
    extra = [],
  } = options;
  const target = era_flag.target;
  const add_abl = (id, multiplier) => {
    const v = target_abl(id);
    if (v)
      append_term(
        parts,
        state,
        `${name_of('ablname', id)}LV${v}`,
        v * multiplier,
      );
  };
  const add_mark = (id, multiplier) => {
    const v = value('mark', target, id);
    if (v)
      append_term(
        parts,
        state,
        `${name_of('markname', id)}LV${v}`,
        v * multiplier,
      );
  };
  add_abl(11, lust);
  if (vagina) add_abl(2, vagina);
  if (anal) add_abl(3, anal);
  add_abl(16, service);
  if (maso) add_abl(20, maso);
  if (poison) add_abl(32, poison);
  if (pleasure_mark) add_mark(1, pleasure_mark);
  for (const [kind, id, multiplier] of extra) {
    const v =
      kind === 'abl'
        ? target_abl(id)
        : kind === 'mark'
          ? value('mark', target, id)
          : level(target_palam(id));
    if (v)
      append_term(
        parts,
        state,
        `${name_of(`${kind}name`, id)}${kind === 'palam' ? 'LV' : 'LV'}${v}`,
        v * multiplier,
      );
  }
}

function append_dirty_penalty(parts, state, options) {
  const y = dirty_penalty(options);
  if (y) {
    append_term(
      parts,
      state,
      target_talent(61)
        ? '脏、不怕污臭'
        : target_talent(62)
          ? '脏、反感污臭'
          : '脏',
      -y,
    );
  }
  return y;
}

function judge_tail(parts, a, threshold) {
  parts.push(` = ${a}`);
  parts.push(a < threshold ? ' < ' : a === threshold ? ' = ' : ' > ');
  parts.push(`实行值${threshold}`);
}

async function service_order(title, threshold, build) {
  era.print(title);
  const { a, s, parts } = await com_order(0, 0);
  const state = { a, s };
  const context = build(parts, state);
  judge_tail(parts, state.a, threshold);
  // 【0.5.0 需求 4 补丁 2026-10-25】静默探测：只算不打印，把值/阈值抛给扫描层
  //   （判定段之后的结算/口上一行都不会跑，见 exec-gate.js 文件头）
  if (exec_gate.is_probing()) throw exec_gate.verdict(state.a, threshold, parts);
  era.print(parts.join(''));
  await era.waitAnyKey();
  return { ...context, a: state.a, passed: state.a >= threshold };
}

function common_service_modifiers(parts, state, options) {
  const {
    lust_multiplier = 1,
    shame = 0,
    clean = 0,
    disgust = 0,
    devoted = 0,
    deny = 0,
    hates_men = 0,
    fond = 0,
    futa = 0,
    perverted = 0,
    sadist = 0,
    imp = 0,
    sex_mania = 0,
    ass_mania = 0,
    shown_amounts = {},
  } = options;
  const add_talent = (id, amount) => {
    if (target_talent(id)) {
      append_term(
        parts,
        state,
        name_of('talentname', id),
        amount,
        shown_amounts[id],
      );
    }
  };
  const lust = level(target_palam(5));
  if (lust)
    append_term(
      parts,
      state,
      `${name_of('palamname', 5)}LV${lust}`,
      lust * lust_multiplier,
    );
  if (shame) add_talent(35, -shame);
  if (clean) add_talent(61, clean);
  if (disgust) add_talent(62, -disgust);
  if (devoted) add_talent(63, devoted);
  if (deny) add_talent(71, -deny);
  if (hates_men && player_talent(122)) add_talent(82, -hates_men);
  if (fond && era_flag.assiplay === 0) add_talent(85, fond);
  if (futa && player_talent(121))
    append_term(parts, state, name_of('talentname', 121), futa);
  if (perverted) add_talent(80, perverted);
  if (sadist) add_talent(83, sadist);
  if (imp) add_talent(87, imp);
  if (sex_mania) add_talent(75, sex_mania);
  if (ass_mania) add_talent(77, ass_mania);
}

function source_service_skill(
  src,
  service_values,
  skill_rates = [0.5, 0.8, 1, 1.2, 1.5, 2],
) {
  const tier = Math.min(target_abl(16), 5);
  const [s4, s5, dirt_rate] = service_values[tier];
  src.set(4, s4);
  src.set(5, s5);
  if (dirt_rate !== undefined) src.set(8, times(src.get(8), dirt_rate));
  const rate = skill_rates[Math.min(target_abl(12), skill_rates.length - 1)];
  src.set(4, times(src.get(4), rate));
  src.set(5, times(src.get(5), rate));
}

function service_ejaculation({
  base,
  target_rates = {},
  player_rates = [[0, [1, 1.5, 2, 2.5, 3.5, 5]]],
  source4_rate = 3,
  extra_ejaculation_rates = [2, 1.5],
  flag,
  semen_exp,
  source,
  poison,
  extra_rates,
  add_if = () => player_talent(121) || player_talent(122),
}) {
  const target = era_flag.target;
  const player = era_flag.player;
  let b = base[Math.min(target_abl(12), 5)];
  for (const [id, rates] of Object.entries(target_rates))
    b = times(b, rate_by_abl(target, Number(id), rates));
  if (extra_rates) {
    for (const [id, rates] of extra_rates)
      b = times(b, rate_by_abl(target, id, rates));
  }
  for (const [id, rates] of player_rates) {
    b = times(b, rate_by_abl(player, id, rates));
  }
  const is_male_or_futa = !!(
    player_talent(119) ||
    player_talent(121) ||
    player_talent(122)
  );
  if (!is_male_or_futa && b > 0) {
    era.add(`source:${player}:0`, b);
  }
  const e = settle_ejaculation_gauge(player, b);
  if (e) {
    source.set(4, times(source.get(4), source4_rate));
    if (poison) {
      const [s7, s5_rate, s13_rate] =
        poison[Math.min(target_abl(32), poison.length - 1)];
      source.set(7, s7);
      source.set(5, times(source.get(5), s5_rate));
      source.set(13, times(source.get(13), s13_rate));
    }
    if (e === 2) {
      const [source7_rate, source5_rate] = extra_ejaculation_rates;
      source.set(7, times(source.get(7), source7_rate));
      source.set(5, times(source.get(5), source5_rate));
      if (is_male_or_futa) {
        era.add(`exp:${player}:3`, 2);
        chara(target).dungeon.精液经验 += semen_exp[1];
        era.print('大量射精');
        era.print(`精液经验+${semen_exp[1]}`);
        era.set(`stain:${player}:2`, (era.get(`stain:${player}:2`) || 0) | 4);
      } else {
        era.add(`exp:${player}:2`, 2);
        era.set(`stain:${player}:3`, (era.get(`stain:${player}:3`) || 0) | 1);
      }
      era.set(`tflag:${flag}`, 2);
    } else {
      if (is_male_or_futa) {
        era.add(`exp:${player}:3`, 1);
        chara(target).dungeon.精液经验 += semen_exp[0];
        era.print('射精');
        era.print(`精液经验+${semen_exp[0]}`);
        era.set(`stain:${player}:2`, (era.get(`stain:${player}:2`) || 0) | 4);
      } else {
        era.add(`exp:${player}:2`, 1);
        era.set(`stain:${player}:3`, (era.get(`stain:${player}:3`) || 0) | 1);
      }
      era.set(`tflag:${flag}`, 1);
    }
  }
  return { b, e };
}

function same_sex_exp(target, player, yuri, homo = yuri) {
  if (!target_talent(122) && !player_talent(122)) {
    era.print(`百合经验+${yuri}`);
    chara(target).train.百合经验 += yuri;
  } else if (target_talent(122) && player_talent(122)) {
    era.print(`断背经验+${homo}`);
    chara(target).train.断背经验 += homo;
  }
}

function love_exp(target, amount) {
  if (target_value('cflag', 2) >= 1000 && era_flag.assiplay === 0) {
    era.print(`爱情经验+${amount}`);
    chara(target).train.爱情经验 += amount;
  }
}

function player_first_kiss(target, code) {
  const player = era_flag.player;
  if ((era.get(`cflag:${target}:16`) || 0) === -1) {
    era.set(`cflag:${target}:16`, code);
    era.set(`cstr:${target}:4`, chara_callname(player));
    era.set('tflag:13', 1);
  }
}

/** 31（口交）升格 124/127 的当回合缓存，保证菜单渲染与点击执行一致。 */
let com31_adv_cache = null;

async function jump_advanced(id) {
  const advanced = await get_adv_com(id);
  if (advanced === id) return false;
  // 【0.5.0 需求 4 补丁 2026-10-25】静默探测中只跳「带判定段」的目标
  //   （64 三Ｐ 这类没有判定段，跑起来会真结算）。
  if (!exec_gate.jump_allowed(advanced)) return false;
  if (id === 31 && !exec_gate.is_probing()) com31_adv_cache = null;
  return com_family.call(advanced, { whenMissing: COM_MISSING });
}

async function com30() {
  const jumped = await jump_advanced(30);
  if (jumped !== false) return jumped;
  const target = era_flag.target;
  const player = era_flag.player;
  const result = await service_order('手淫', 14, (parts, state) => {
    append_service_judge(parts, state, {
      lust: 1,
      service: 4,
      poison: 1,
      pleasure_mark: 1,
      dirty: { divider: 3, force_seven: true },
    });
    common_service_modifiers(parts, state, {
      lust_multiplier: 1,
      shame: 1,
      clean: 1,
      disgust: 3,
      devoted: 6,
      deny: 1,
      hates_men: 5,
      fond: 5,
      futa: 8,
    });
    if (target_tequip(89) && !target_talent(136)) {
      append_term(parts, state, name_of('itemname', 22), -10);
    }
    append_dirty_penalty(parts, state, { divider: 3, force_seven: true });
  });
  if (!result.passed) return 0;
  await train_message_b();
  const src = source_helpers(target);
  const y = dirty_penalty({ divider: 3, force_seven: true });
  lose(target, 0, 10);
  lose(target, 1, 100);
  src.set(13, 500);
  src.set(14, 100);
  src.set(8, y * 10 + 60);
  source_service_skill(src, [
    [250, 50, 4],
    [300, 100, 2.5],
    [350, 200, 1.5],
    [400, 300, 1],
    [450, 500, 0.5],
    [500, 750, 0.1],
  ]);
  if (target_tequip(89)) return 1;
  service_ejaculation({
    base: [450, 1000, 1600, 2200, 2700, 3200],
    target_rates: {
      10: [0.8, 0.9, 1, 1.1, 1.2, 1.3],
      13: [0.5, 0.8, 1.2, 1.5, 1.8, 2.4],
    },
    flag: 1,
    source: src,
    poison: [
      [0, 2, 2],
      [200, 2.5, 1.6],
      [600, 3, 1],
      [1500, 4, 0.7],
      [3000, 5, 0.4],
      [6000, 6, 0.1],
    ],
    add_if: () => player_talent(121) || player_talent(122),
    semen_exp: [1, 3],
  });
  stain_exchange(
    target,
    player_talent(119) || player_talent(122) || player_talent(121) ? 1 : 3,
    player,
    2,
  );
  same_sex_exp(target, player, 4);
  love_exp(target, 1);
  game.train.快乐经验 = 1;
  game.train.屈服刻印结算 = 1;
  if (player_talent(121)) src.set(13, idiv(src.get(13), 2));
  return 1;
}

async function com31() {
  const jumped = await jump_advanced(31);
  if (jumped !== false) return jumped;
  const target = era_flag.target;
  const player = era_flag.player;
  const result = await service_order('口交（奴）', 24, (parts, state) => {
    append_service_judge(parts, state, {
      lust: 1,
      service: 4,
      poison: 3,
      pleasure_mark: 1,
      dirty: { force_seven: true },
    });
    common_service_modifiers(parts, state, {
      lust_multiplier: 1,
      shame: 1,
      clean: 1,
      disgust: 3,
      devoted: 6,
      deny: 1,
      hates_men: 12,
      fond: 5,
      futa: 8,
    });
    if (target_tequip(89) && !target_talent(136)) {
      append_term(parts, state, name_of('itemname', 22), -15);
    }
    append_dirty_penalty(parts, state, {
      force_seven: true,
      force_seven_when: () => target_tequip(55),
    });
  });
  if (!result.passed) return 0;
  await train_message_b();
  chara(target).dungeon.口交经验 += 1;
  era.print('口交经验+1');
  const src = source_helpers(target);
  const y = dirty_penalty({
    force_seven: true,
    force_seven_when: () => target_tequip(55),
  });
  lose(target, 0, 10);
  lose(target, 1, target_talent(47) ? 90 : 150);
  src.set(13, 1500);
  src.set(14, 500);
  src.set(8, y * 40 + 100);
  source_service_skill(src, [
    [420, 150, 4],
    [500, 300, 2.5],
    [580, 600, 1.5],
    [660, 900, 1],
    [740, 1500, 0.5],
    [820, 2200, 0.1],
  ]);
  if (target_tequip(89)) {
    if ((era.get(`cflag:${target}:16`) || 0) === -1) {
      era.set('tflag:13', 1);
      era.set(`cflag:${target}:16`, 997);
      game.train.屈服刻印结算 = 3;
    }
    return 1;
  }
  if (target_tequip(55) && !(era_flag.assi > 0 && era_flag.assiplay)) {
    if ((era.get(`cflag:${target}:16`) || 0) === -1) {
      era.set(`cflag:${target}:16`, 995);
      era.set('tflag:13', 1);
    }
    return 1;
  }
  const ejaculation = service_ejaculation({
    base: [1200, 1700, 2300, 3000, 3600, 4200],
    target_rates: {
      10: [0.8, 0.9, 1, 1.1, 1.2, 1.3],
      13: [0.5, 0.8, 1.2, 1.5, 1.8, 2.4],
      32: [1, 1.2, 1.3, 1.5, 1.7, 2],
    },
    flag: 0,
    source: src,
    poison: [
      [0, 2, 4],
      [500, 3, 3],
      [1200, 4, 2.5],
      [3000, 6, 2],
      [6000, 9, 1.5],
      [12000, 15, 1],
    ],
    extra_rates: target_talent(52) ? [[0, [2, 2, 2, 2, 2, 2]]] : [],
    add_if: () =>
      player_talent(119) || player_talent(121) || player_talent(122),
    semen_exp: [3, 9],
  });
  if (
    ejaculation.e &&
    target_talent(340) &&
    Math.floor(Math.random() * (ejaculation.e === 2 ? 5 : 10)) === 0
  ) {
    era.set(`cflag:${target}:113`, 4);
  }
  await com_ejac_player_milk(ejaculation.b);
  stain_exchange(target, 0, player, 2);
  if (target_abl(16) >= 2 && target_abl(12) >= 2) {
    era.set(`stain:${player}:2`, 2);
    if (ejaculation.e >= 1) game.train.口交射精后 = 1;
  }
  same_sex_exp(target, player, 7);
  if (era_flag.assiplay === 0 && chara(target).dungeon.私处经验 >= EXPLV[3])
    era.add('tflag:30', 1);
  player_first_kiss(target, 201);
  love_exp(target, target_talent(122) ? 2 : 1);
  if (player_talent(121)) src.set(13, idiv(src.get(13), 2));
  game.train.快乐经验 = 1;
  game.train.屈服刻印结算 = 2;
  return 1;
}

async function com32() {
  const jumped = await jump_advanced(32);
  if (jumped !== false) return jumped;
  const target = era_flag.target;
  const player = era_flag.player;
  const result = await service_order('乳交', 30, (parts, state) => {
    append_service_judge(parts, state, {
      lust: 1,
      service: 4,
      poison: 3,
      pleasure_mark: 1,
      dirty: {},
    });
    common_service_modifiers(parts, state, {
      lust_multiplier: 1,
      shame: 3,
      clean: 1,
      disgust: 3,
      devoted: 6,
      deny: 3,
      hates_men: 12,
      fond: 5,
      futa: 8,
    });
    append_dirty_penalty(parts, state, {});
  });
  if (!result.passed) return 0;
  await train_message_b();
  const src = source_helpers(target);
  lose(target, 0, 10);
  lose(target, 1, target_talent(47) ? 70 : 150);
  src.set(13, 1800);
  src.set(14, 900);
  const service = [
    [420, 150, 400],
    [500, 300, 300],
    [580, 600, 150],
    [660, 900, 50],
    [740, 1500, 20],
    [820, 2200, 0],
  ];
  const tier = Math.min(target_abl(16), 5);
  src.set(4, service[tier][0]);
  src.set(5, service[tier][1]);
  src.set(8, service[tier][2]);
  let breast = [100, 200, 400, 800, 1200, 1500][Math.min(target_abl(1), 5)];
  if (target_talent(110)) breast = times(breast, 1.2);
  if (target_talent(108)) breast = times(breast, 1.2);
  else if (target_talent(107)) breast = times(breast, 0.7);
  src.add(17, breast);
  const skill = [0.5, 0.8, 1, 1.2, 1.5, 2][Math.min(target_abl(12), 5)];
  src.set(4, times(src.get(4), skill));
  src.set(5, times(src.get(5), skill));
  const ejaculation = service_ejaculation({
    base: [1500, 2100, 2900, 4000, 5000, 6000],
    target_rates: {
      10: [0.8, 0.9, 1, 1.1, 1.2, 1.3],
      13: [0.5, 0.8, 1.2, 1.5, 1.8, 2.4],
      32: [0.8, 0.9, 1, 1.1, 1.2, 1.3],
    },
    flag: 0,
    source: src,
    poison: [
      [0, 2, 6],
      [500, 3, 4.5],
      [1200, 4, 3.5],
      [3000, 6, 3],
      [6000, 9, 2],
      [12000, 15, 1.5],
    ],
    extra_rates: target_talent(52) ? [[0, [2, 2, 2, 2, 2, 2]]] : [],
    semen_exp: [3, 9],
  });
  await com_ejac_player_milk(ejaculation.b);
  stain_exchange(target, 0, player, 2);
  stain_exchange(target, 5, player, 2);
  if (target_abl(16) >= 2 && target_abl(12) >= 2) {
    era.set(`stain:${player}:2`, 2);
    if (ejaculation.e >= 1) game.train.口交射精后 = 1;
  }
  chara(target).dungeon.口交经验 += 1;
  era.print('口交经验+1');
  same_sex_exp(target, player, 7);
  if (era_flag.assiplay === 0 && chara(target).dungeon.口交经验 >= EXPLV[3])
    era.add('tflag:30', 1);
  love_exp(target, 1);
  game.train.快乐经验 = 1;
  game.train.屈服刻印结算 = 2;
  if (player_talent(121)) src.set(13, idiv(src.get(13), 2));
  return 1;
}

async function com33() {
  const jumped = await jump_advanced(33);
  if (jumped !== false) return jumped;
  const target = era_flag.target;
  const player = era_flag.player;
  const result = await service_order('股间性交', 20, (parts, state) => {
    append_service_judge(parts, state, {
      lust: 2,
      service: 4,
      poison: 1,
      pleasure_mark: 2,
      dirty: { divider: 3 },
    });
    common_service_modifiers(parts, state, {
      lust_multiplier: 3,
      shame: 1,
      deny: 3,
      hates_men: 7,
      fond: 3,
      futa: 8,
    });
    if (target_tequip(21))
      append_term(parts, state, name_of('itemname', 26), 6);
    append_dirty_penalty(parts, state, { divider: 3 });
  });
  if (!result.passed) return 0;
  await train_message_b();
  const src = source_helpers(target);
  const y = dirty_penalty({ divider: 3 });
  lose(target, 0, 40);
  lose(target, 1, 130);
  src.set(13, 1200);
  src.set(14, 400);
  src.set(8, y * 10 + 60);
  source_service_skill(
    src,
    [
      [200, 100, 4],
      [250, 180, 2.5],
      [300, 250, 1.5],
      [350, 350, 1],
      [400, 500, 0.5],
      [450, 800, 0.1],
    ],
    [0.7, 0.9, 1, 1.2, 1.4, 1.6],
  );
  src.set(0, [0, 10, 50, 200, 600, 2000][Math.min(target_abl(0), 5)]);
  const lube_rates = [0.3, 0.6, 1, 1.5, 2, 2.5];
  const source4_rates = [0.6, 0.8, 1, 1.2, 1.4, 1.6];
  const lube = level(target_palam(3));
  src.set(0, times(src.get(0), lube_rates[lube]));
  src.set(4, times(src.get(4), source4_rates[lube]));
  let base = [500, 1100, 2000, 3000, 3900, 4600][Math.min(target_abl(12), 5)];
  base += [0, 0, 0, 300, 600, 1000][lube];
  service_ejaculation({
    base: [base, base, base, base, base, base],
    target_rates: {
      10: [0.8, 0.9, 1, 1.1, 1.2, 1.3],
      13: [0.5, 0.8, 1.2, 1.5, 1.8, 2.4],
    },
    flag: 9,
    source: src,
    source4_rate: 2,
    extra_ejaculation_rates: [1.5, 1.2],
    semen_exp: [1, 2],
    poison: [
      [0, 1.5, 1.4],
      [200, 2, 1],
      [400, 2.5, 0.8],
      [700, 3, 0.5],
      [1000, 4, 0.2],
      [1500, 5, 0],
    ],
  });
  stain_exchange(target, 3, player, 2);
  same_sex_exp(target, player, 7);
  if (era_flag.assiplay === 0) era.add('tflag:30', 1);
  love_exp(target, 1);
  game.train.快乐经验 = 1;
  game.train.屈服刻印结算 = 1;
  if (player_talent(121)) src.set(13, idiv(src.get(13), 2));
  return 1;
}

async function com34_check() {
  const result = await service_order('骑乘位', 24, (parts, state) => {
    append_service_judge(parts, state, {
      lust: 3,
      vagina: 2,
      service: 4,
      poison: 1,
      pleasure_mark: 3,
      dirty: { divider: 3, force_seven: true },
    });
    if (Math.max(target_palam(3), target_palam(21)) < PALAMLV[3]) append_term(parts, state, '润滑不足', -5);
    common_service_modifiers(parts, state, {
      lust_multiplier: 3,
      shame: 2,
      deny: 5,
      hates_men: 12,
      fond: 5,
      sex_mania: 5,
      futa: 4,
    });
    if (target_talent(0))
      append_term(parts, state, name_of('talentname', 0), -20);
    else if (target_exp(0) < EXPLV[2])
      append_term(parts, state, `${name_of('expname', 0)}不足`, -5);
    if (target_tequip(21))
      append_term(parts, state, name_of('itemname', 26), 6);
    if (target_tequip(89) && !target_talent(136)) {
      append_term(parts, state, name_of('itemname', 22), -20);
    }
    append_dirty_penalty(parts, state, { divider: 3, force_seven: true });
  });
  return result.passed;
}

async function com34_src() {
  const target = era_flag.target;
  const src = source_helpers(target);
  const y = dirty_penalty({ divider: 3, force_seven: true });
  lose(target, 0, 60);
  lose(target, 1, 150);
  src.set(12, 900);
  src.set(8, y * 10 + 60);
  const service = [
    [200, 50, 300, 4],
    [250, 200, 100, 2.5],
    [350, 550, 30, 1.5],
    [450, 900, 0, 1],
    [600, 1500, 0, 0.5],
    [750, 2200, 0, 0.1],
  ][Math.min(target_abl(16), 5)];
  src.set(4, service[0]);
  src.set(5, service[1]);
  src.set(14, service[2]);
  src.set(8, times(src.get(8), service[3]));
  const vaginal = [
    [20, 25, 0.5],
    [75, 75, 0.8],
    [200, 125, 1],
    [500, 175, 1.2],
    [850, 300, 1.5],
    [1100, 425, 2],
  ][Math.min(target_abl(2), 5)];
  src.set(1, vaginal[0]);
  src.set(3, vaginal[1]);
  src.set(4, times(src.get(4), vaginal[2]));
  const exp = target_exp(0);
  if (exp < EXPLV[1]) {
    src.set(1, times(src.get(1), 0.2));
    src.set(6, 5000);
    src.set(12, 12000);
    src.set(14, 120000);
  } else if (exp < EXPLV[2]) {
    src.set(1, times(src.get(1), 0.6));
    src.set(6, 220);
  } else if (exp < EXPLV[3]) {
    src.set(6, 30);
  } else if (exp < EXPLV[4]) {
    src.set(1, times(src.get(1), 1.2));
    src.set(6, 5);
  } else if (exp < EXPLV[5]) {
    src.set(1, times(src.get(1), 1.4));
  } else {
    src.set(1, times(src.get(1), 1.5));
  }
  const lube = level(target_palam(3));
  const lube1 = [0.2, 0.6, 1, 1.3, 1.6, 2][lube];
  const lube6 = [3, 1, 0.5, 0.3, 0.2, 0.1][lube];
  src.set(1, times(src.get(1), lube1));
  if (lube === 0) {
    src.add(6, 900);
    src.set(12, src.get(12) + 2000);
  } else if (lube === 1) {
    src.add(6, 250);
    src.set(12, src.get(12) + 400);
  }
  src.set(6, times(src.get(6), lube6));
  if (target_talent(99)) src.set(6, times(src.get(6), 0.8));
  if (target_talent(100)) src.set(6, times(src.get(6), 2));
  if (target_talent(135)) src.set(6, times(src.get(6), 4));
  if (target_talent(30)) {
    src.set(3, times(src.get(3), 0.6));
    src.set(14, times(src.get(14), 15));
    src.set(15, exp === 0 ? 10000 : 1000);
  } else if (target_talent(31)) {
    src.set(14, times(src.get(14), 0.5));
    if (exp === 0) src.set(15, 300);
  } else if (exp === 0) src.set(15, 3000);
  const lust = level(target_palam(5));
  src.set(1, times(src.get(1), [0.6, 0.8, 1, 1.2, 1.4, 1.6][lust]));
  src.set(3, times(src.get(3), [0.3, 0.6, 1, 1.5, 1.8, 2.2][lust]));
  const obedience = Math.min(target_abl(10), 5);
  src.set(1, times(src.get(1), [0.5, 0.8, 1, 1.3, 1.6, 2][obedience]));
  src.set(3, times(src.get(3), [0.6, 0.8, 1, 1.2, 1.4, 1.6][obedience]));
  src.set(15, times(src.get(15), [2, 1.5, 1, 0.8, 0.6, 0.3][obedience]));
  src.add(13, [700, 500, 300, 100, 30, 0][obedience]);
  const skill = Math.min(target_abl(12), 5);
  src.set(1, times(src.get(1), [0.5, 0.8, 1, 1.3, 1.6, 2][skill]));
  src.set(3, times(src.get(3), [0.6, 0.8, 1, 1.2, 1.4, 1.6][skill]));
  await com_ejac_player_sex();
  if (game.train.性交射精) {
    src.set(4, times(src.get(4), 3));
    src.set(5, times(src.get(5), 5));
    src.set(13, times(src.get(13), 1.5));
    src.set(7, [0, 300, 1000, 1500, 2200, 3000][Math.min(target_abl(32), 5)]);
  }
  await com_after_vagina_sex();
  if (player_talent(121)) src.set(13, idiv(src.get(13), 2));
}

async function com34() {
  const jumped = await jump_advanced(34);
  if (jumped !== false) return jumped;
  // CASE34 的 FLAG:71 是菜单渲染与实际执行间的连续体缓存；仅未跳转时清零。
  // 【0.5.0 需求 4 补丁】静默探测不写这段缓存（探测是只读的，见 exec-gate.js）。
  if (!exec_gate.is_probing()) game.train.自由调教跳转 = 0;
  if (!(await com34_check())) return 0;
  if ((await confirm_lost_virgin()) === 0) return 0;
  if ((await confirm_condom()) === 0) return 0;
  await train_message_b();
  era.set('tflag:19', 1);
  if (era_flag.assiplay === 0 && target_exp(0) === 0 && !target_tequip(89))
    game.train.主人导致处女丧失 = 1;
  await com34_src();
  game.train.快乐经验 = 1;
  game.train.屈服刻印结算 = target_exp(0) <= 1 ? 3 : 2;
  return 1;
}

async function com35() {
  const target = era_flag.target;
  const player = era_flag.player;
  const result = await service_order('全身擦洗', 30, (parts, state) => {
    append_service_judge(parts, state, {
      lust: 1,
      service: 4,
      poison: 3,
      pleasure_mark: 1,
      dirty: {},
    });
    common_service_modifiers(parts, state, {
      lust_multiplier: 1,
      shame: 3,
      clean: 1,
      disgust: 3,
      devoted: 6,
      deny: 3,
      hates_men: 12,
      fond: 5,
      futa: 8,
    });
    append_dirty_penalty(parts, state, {});
  });
  if (!result.passed) return 0;
  await train_message_b();
  const src = source_helpers(target);
  lose(target, 0, 50);
  lose(target, 1, 180);
  src.set(13, 2000);
  src.set(14, 1500);
  const service = [
    [500, 300, 200],
    [700, 500, 150],
    [900, 800, 100],
    [1100, 1200, 50],
    [1300, 1800, 20],
    [1500, 2500, 0],
  ][Math.min(target_abl(16), 5)];
  src.set(4, service[0]);
  src.set(5, service[1]);
  src.set(8, service[2]);
  src.set(0, [0, 50, 200, 400, 1000, 2000][Math.min(target_abl(0), 5)]);
  let breast = [200, 300, 500, 1000, 1500, 1800][Math.min(target_abl(1), 5)];
  if (target_talent(110)) breast = times(breast, 1.2);
  if (target_talent(108)) breast = times(breast, 1.2);
  else if (target_talent(107)) breast = times(breast, 0.7);
  src.add(17, breast);
  const skill = [0.8, 1, 1.3, 1.6, 1.9, 2.3][Math.min(target_abl(12), 5)];
  src.set(4, times(src.get(4), skill));
  src.set(5, times(src.get(5), skill));
  service_ejaculation({
    base: [1500, 2100, 2900, 4000, 5000, 6000],
    target_rates: {
      10: [0.8, 0.9, 1, 1.1, 1.2, 1.3],
      16: [0.5, 0.8, 1.2, 1.5, 1.8, 2.4],
      32: [0.8, 0.9, 1, 1.1, 1.2, 1.3],
    },
    flag: 1,
    source: src,
    semen_exp: [1, 3],
    poison: [
      [0, 2, 2],
      [200, 2.5, 1.6],
      [600, 3, 1],
      [1500, 4, 0.7],
      [3000, 5, 0.4],
      [6000, 6, 0.1],
    ],
  });
  set_standard_stain(target);
  set_standard_stain(era_flag.assiplay ? era_flag.assi : era_flag.player);
  same_sex_exp(target, player, 7);
  if (era_flag.assiplay === 0 && chara(target).dungeon.口交经验 >= EXPLV[3])
    era.add('tflag:30', 1);
  love_exp(target, 2);
  game.train.快乐经验 = 1;
  game.train.屈服刻印结算 = 3;
  if (player_talent(121)) src.set(13, idiv(src.get(13), 2));
  return 1;
}

async function com36_check() {
  const result = await service_order('骑乘位肛交', 24, (parts, state) => {
    append_service_judge(parts, state, {
      lust: 3,
      anal: 2,
      service: 4,
      poison: 1,
      pleasure_mark: 3,
      dirty: { divider: 3 },
    });
    if (target_palam(3) < PALAMLV[3]) append_term(parts, state, '润滑不足', -5);
    common_service_modifiers(parts, state, {
      lust_multiplier: 3,
      shame: 2,
      deny: 5,
      hates_men: 12,
      fond: 5,
      ass_mania: 5,
      futa: 4,
    });
    if (target_tequip(21))
      append_term(parts, state, name_of('itemname', 26), 6);
    append_dirty_penalty(parts, state, { divider: 3 });
  });
  return result.passed;
}

async function com36() {
  if (!(await com36_check())) return 0;
  const target = era_flag.target;
  const src = source_helpers(target);
  await train_message_b();
  const y = dirty_penalty({ divider: 3 });
  lose(target, 0, 90);
  lose(target, 1, 110);
  src.set(12, 900);
  src.set(8, y * 10 + 60);
  // 【2026-10-19 补件·工单 AM75→36】AM `COMF75_アナル騎乗位.ERB:47`：
  //   `SOURCE:0:欲情追加 = CALCF("実行値による欲情追加")`（**赋值、非累加**）。
  //   75 ∈ `SETFLAG_EVENT.ERB:1540` 的 `CASE 6, 65, 75, 80, 90 TO 107, 140, 150`
  //   ⇒ 奉仕快楽フラグ恒 1 ⇒ 这一笔**非零**（不同于 AM 88/147 那种恒 0 的号）。
  //   `desire_addition()` 是本文件既有的移植版（`:2207` 及其头注：本作无 TCVAR
  //   ⇒ 不含「干劲」乘区；212/213/214 同用这一版）。
  src.set(11, desire_addition());
  const service = [
    [200, 50, 300, 4],
    [250, 200, 100, 2.5],
    [350, 550, 30, 1.5],
    [450, 900, 0, 1],
    [600, 1500, 0, 0.5],
    [750, 2200, 0, 0.1],
  ][Math.min(target_abl(16), 5)];
  src.set(4, service[0]);
  src.set(5, service[1]);
  src.set(14, service[2]);
  src.set(8, times(src.get(8), service[3]));
  const anal = [
    [80, 10, 80, 0.5],
    [200, 50, 300, 0.8],
    [450, 100, 700, 1],
    [900, 180, 1500, 1.2],
    [1500, 300, 2600, 1.5],
    [2100, 450, 4000, 2],
  ][Math.min(target_abl(3), 5)];
  src.set(2, anal[0]);
  src.set(3, anal[1]);
  src.add(13, anal[2]);
  src.set(4, times(src.get(4), anal[3]));
  const exp = target_exp(1);
  const exp_tier = exp_level(exp);
  src.set(2, times(src.get(2), [0.4, 0.7, 0.9, 1.1, 1.4, 1.6][exp_tier]));
  src.set(6, [18000, 10000, 4500, 1500, 700, 300][exp_tier]);
  const extra_lose = [
    [70, 80],
    [60, 70],
    [45, 55],
    [25, 35],
    [10, 15],
    [0, 0],
  ][exp_tier];
  lose(target, 0, extra_lose[0]);
  lose(target, 1, extra_lose[1]);
  const lube = level(Math.max(target_palam(3), target_palam(21)));
  src.set(2, times(src.get(2), [0.4, 0.8, 1, 1.4, 1.8, 1.8][lube]));
  src.add(6, [10000, 3600, 1200, 200, 100, 100][lube]);
  if (target_talent(99)) src.set(6, times(src.get(6), 0.8));
  if (target_talent(100)) src.set(6, times(src.get(6), 2));
  if (target_talent(135)) src.set(6, times(src.get(6), 2));
  if (target_talent(30)) {
    src.set(3, times(src.get(3), 1.2));
    src.set(16, times(src.get(16), 1.1));
    src.set(15, exp === 0 ? 500 : 0);
  }
  const lust = Math.min(level(target_palam(5)), 4);
  src.set(2, times(src.get(2), [0.6, 0.8, 1, 1.2, 1.4][lust]));
  src.set(13, times(src.get(13), [0.6, 0.8, 1, 1.2, 1.4][lust]));
  const obedience = Math.min(target_abl(10), 5);
  src.set(2, times(src.get(2), [0.5, 0.8, 1, 1.3, 1.6, 2][obedience]));
  src.set(3, times(src.get(3), [0.6, 0.8, 1, 1.2, 1.4, 1.6][obedience]));
  src.set(15, times(src.get(15), [2, 1.5, 1, 0.8, 0.6, 0.3][obedience]));
  src.add(13, [700, 500, 300, 100, 30, 0][obedience]);
  const skill = Math.min(target_abl(12), 5);
  src.set(2, Math.max(15, times(src.get(2), [0.5, 0.8, 1, 1.3, 1.6, 2][skill])));
  src.set(3, times(src.get(3), [0.6, 0.8, 1, 1.2, 1.4, 1.6][skill]));
  await com_ejac_player_analsex();
  if (game.train.性交射精) {
    src.set(4, times(src.get(4), 3));
    src.set(5, times(src.get(5), 5));
    src.set(13, times(src.get(13), 1.5));
    src.set(7, [0, 300, 1000, 1500, 2200, 3000][Math.min(target_abl(32), 5)]);
  }
  await com_after_anal_sex();
  game.train.快乐经验 = 1;
  game.train.屈服刻印结算 = target_exp(1) <= 1 ? 3 : 2;
  if (player_talent(121)) src.set(13, idiv(src.get(13), 2));
  return 1;
}

async function com37() {
  const target = era_flag.target;
  const player = era_flag.player;
  const result = await service_order('肛门侍奉', 23, (parts, state) => {
    append_service_judge(parts, state, {
      lust: 1,
      service: 3,
      dirty: { force_seven: true, player_stain: 4 },
    });
    const mark1 = value('mark', target, 1);
    const mark2 = value('mark', target, 2);
    const mark3 = value('mark', target, 3);
    if (mark1)
      append_term(
        parts,
        state,
        `${name_of('markname', 1)}LV${mark1}`,
        mark1 * 2,
      );
    if (mark2)
      append_term(
        parts,
        state,
        `${name_of('markname', 2)}LV${mark2}`,
        mark2 * 3,
      );
    if (mark3)
      append_term(
        parts,
        state,
        `${name_of('markname', 3)}LV${mark3}`,
        -mark3 * 5,
      );
    common_service_modifiers(parts, state, {
      lust_multiplier: 0,
      shame: 1,
      clean: 2,
      disgust: 5,
      devoted: 4,
      deny: 1,
      perverted: 3,
      fond: 5,
    });
    if (target_talent(11))
      append_term(parts, state, name_of('talentname', 11), -5);
    if (target_talent(15))
      append_term(parts, state, name_of('talentname', 15), -12);
    if (target_talent(17))
      append_term(parts, state, name_of('talentname', 17), 2);
    if (target_talent(34))
      append_term(parts, state, name_of('talentname', 34), -20);
    if (target_talent(64))
      append_term(parts, state, name_of('talentname', 64), 3);
    if (player_talent(83))
      append_term(parts, state, name_of('talentname', 83), 3);
    if (target_tequip(89) && !target_talent(136)) {
      append_term(parts, state, name_of('itemname', 22), -20);
    }
    append_dirty_penalty(parts, state, { force_seven: true, player_stain: 4 });
  });
  if (!result.passed) return 0;
  await train_message_b();
  const src = source_helpers(target);
  const y = dirty_penalty({ force_seven: true, player_stain: 4 });
  lose(target, 1, 10);
  lose(target, 1, 100);
  src.set(13, 3000);
  src.set(14, 5000);
  src.set(8, y * 80 + 50);
  source_service_skill(
    src,
    [
      [420, 150, 4],
      [500, 300, 2.5],
      [580, 600, 1.5],
      [660, 900, 1],
      [740, 1500, 0.5],
      [820, 2200, 0.1],
    ],
    [0.5, 0.8, 1, 1.5, 2.5, 4],
  );
  if (target_tequip(89)) {
    if ((era.get(`cflag:${target}:16`) || 0) === -1) {
      era.set('tflag:13', 1);
      era.set(`cflag:${target}:16`, 996);
      game.train.屈服刻印结算 = 3;
    }
    return 1;
  }
  service_ejaculation({
    base: [100, 300, 500, 800, 1200, 1600],
    target_rates: {
      10: [0.8, 0.9, 1, 1.1, 1.2, 1.3],
      13: [0.5, 0.8, 1.2, 1.5, 1.8, 2.4],
    },
    player_rates: [[3, [1, 1.5, 2, 2.5, 3.5, 5]]],
    flag: 5,
    source: src,
    semen_exp: [1, 4],
    extra_rates: target_talent(52) ? [[0, [2, 2, 2, 2, 2, 2]]] : [],
    poison: [
      [0, 2, 2],
      [200, 2.5, 1.6],
      [500, 3, 1],
      [1200, 4.5, 0.7],
      [2500, 6, 0.4],
      [5000, 8, 0.1],
    ],
  });
  stain_exchange(target, 0, player, 4);
  if (!target_talent(122) && !player_talent(122)) {
    era.print('百合经验+6');
    chara(target).train.百合经验 += 6;
  }
  game.train.快乐经验 = 1;
  game.train.屈服刻印结算 = 3;
  player_first_kiss(target, 401);
  return 1;
}

async function com38() {
  const target = era_flag.target;
  const player = era_flag.player;
  const result = await service_order('足交', 22, (parts, state) => {
    append_service_judge(parts, state, {
      lust: 1,
      service: 4,
      maso: 5,
      poison: 1,
      pleasure_mark: 1,
      dirty: { divider: 3 },
    });
    common_service_modifiers(parts, state, {
      lust_multiplier: 1,
      shame: 3,
      clean: 1,
      disgust: 1,
      devoted: 6,
      deny: 3,
      hates_men: 8,
      perverted: 4,
      fond: 5,
      sadist: 10,
      imp: 4,
      futa: 8,
      shown_amounts: { 35: -1, 71: -1, 82: -5 },
    });
    append_dirty_penalty(parts, state, { divider: 3 });
  });
  if (!result.passed) return 0;
  await train_message_b();
  const src = source_helpers(target);
  const y = dirty_penalty({ divider: 3 });
  lose(target, 0, 10);
  lose(target, 1, 150);
  src.set(13, 550);
  src.set(14, 400);
  src.set(8, y * 10 + 50);
  source_service_skill(src, [
    [300, 50, 4],
    [350, 100, 2.5],
    [400, 150, 1.5],
    [450, 200, 1],
    [500, 250, 0.5],
    [580, 300, 0.1],
  ]);
  const maso = Math.min(target_abl(20), 5);
  const maso_rate = [1, 1.2, 1.4, 1.6, 1.8, 2][maso];
  src.set(4, times(src.get(4), maso_rate));
  src.set(5, times(src.get(5), maso_rate));
  service_ejaculation({
    base: [350, 700, 1300, 1800, 2600, 3500],
    target_rates: {
      10: [0.8, 0.9, 1, 1.1, 1.2, 1.3],
      13: [0.5, 0.8, 1.2, 1.5, 1.8, 2.4],
    },
    player_rates: [
      [21, [0.9, 1, 1.1, 1.2, 1.3, 1.4]],
      [0, [1, 1.5, 2, 2.5, 3.5, 5]],
    ],
    flag: 18,
    source: src,
    semen_exp: [1, 2],
    poison: [
      [0, 2, 2],
      [200, 2.5, 1.6],
      [600, 3, 1],
      [1500, 4, 0.7],
      [3000, 5, 0.4],
      [6000, 6, 0.1],
    ],
  });
  let sadistic = 0;
  if (target_talent(83) || (target_abl(11) >= 3 && target_abl(20) >= 3))
    sadistic = 3;
  else if (target_abl(11) >= 3 && target_abl(20) >= 1) sadistic = 2;
  else if (target_abl(11) >= 3 || target_abl(20) >= 1) sadistic = 1;
  if (sadistic) {
    era.print(`施虐快乐经验+${sadistic}`);
    chara(target).dungeon.施虐快乐经验 += sadistic;
  }
  same_sex_exp(target, player, 3);
  love_exp(target, 1);
  game.train.快乐经验 = 1;
  game.train.屈服刻印结算 = 1;
  if (player_talent(121)) src.set(13, idiv(src.get(13), 2));
  return 1;
}

// —— com_able_family 的 30-38 号可用性检查（有序早退） ——

function worn(target) {
  return era.get(`cflag:${target}:40`) || 0;
}
function special(target) {
  return era.get(`cflag:${target}:42`) || 0;
}
function clothes_on() {
  return era.get('flag:37') || 0;
}
function costume_blocked(target, bits = 0, diaper = true, zuko = true) {
  if (worn(target) & bits && clothes_on()) return true;
  if (diaper && special(target) === 69 && worn(target) & 64 && clothes_on())
    return true;
  return zuko && special(target) === 11 && worn(target) & 64 && clothes_on();
}
function filthy_player() {
  const stain = era.get(`stain:${era_flag.player}:2`) || 0;
  return (
    (stain & 1 || stain & 4 || stain & 8 || stain & 32) &&
    target_abl(10) <= 3 &&
    target_talent(62) &&
    !target_talent(64)
  );
}
function male_monster() {
  return [1, 7, 8, 10, 12].includes(e_get(307));
}

com_able_family.register(30, async () => {
  const target = era_flag.target;
  if (passout_state.get() > 0) return deny('对方正失神着');
  // 女性魔王可直接执行手淫（假阳具或百合指技侍奉）
  if (target_talent(151)) return deny('对方绝不肯侍奉');
  if (target_tequip(44)) return deny('对方还被绳子绑着');
  if (target_tequip(89) && target_abl(39) < 1) return deny('对方还没习惯兽奸');
  if (target_tequip(88) && !male_monster())
    return deny('陪着的魔兽不是雄性');
  if (target_tequip(90)) return deny('对方正被触手缠着');
  if (target_tequip(55)) return deny('决斗还没打完');
  return costume_blocked(target, 0, false, true)
    ? deny('衣服挡着，先脱掉')
    : 1;
});

com_able_family.register(31, async () => {
  const target = era_flag.target;
  if (passout_state.get() > 0) return deny('对方正失神着');
  if (target_talent(151)) return deny('对方绝不肯侍奉');
  if (filthy_player()) return deny('嫌你身上脏，不肯靠近');
  if (target_tequip(45)) return deny('对方嘴上戴着口枷');
  if (target_tequip(44)) return deny('对方还被绳子绑着');
  if (target_tequip(89) && target_abl(39) < 1) return deny('对方还没习惯兽奸');
  if (target_tequip(88) && !male_monster())
    return deny('陪着的魔兽不是雄性');
  if (target_tequip(90)) return deny('对方正被触手缠着');
  if (target_tequip(55)) return deny('决斗还没打完');
  return costume_blocked(target, 0, false, true)
    ? deny('衣服挡着，先脱掉')
    : 1;
});

com_able_family.register(32, async () => {
  const target = era_flag.target;
  if (passout_state.get() > 0) return deny('对方正失神着');
  if (target_talent(122) || target_talent(116))
    return deny('对方胸前没有能夹的');
  if (
    !target_talent(114) &&
    !target_talent(110) &&
    !target_talent(119) &&
    target_abl(12) < 3
  )
    return deny('胸不够大，技巧也不够');
  if (target_talent(109) && target_abl(12) < 4)
    return deny('胸太小，技巧还不到家');
  // 女性魔王可直接执行乳交（假阳具或百合双乳摩擦侍奉）
  if (filthy_player()) return deny('嫌你身上脏，不肯靠近');
  if (
    target_talent(151) ||
    target_tequip(45) ||
    target_tequip(44) ||
    target_tequip(90) ||
    target_tequip(89) ||
    target_tequip(88) ||
    target_tequip(55)
  )
    return deny('对方正被别的事占着');
  if (worn(target) & 6) return deny('衣服挡着胸口，先脱掉');
  return costume_blocked(target, 0, false, true)
    ? deny('特殊衣服挡着，先脱掉')
    : 1;
});

com_able_family.register(33, async () => {
  const target = era_flag.target;
  if (passout_state.get() > 0 || target_palam(3) < 2000)
    return deny('还没湿起来，或已经失神');
  // 女性魔王可直接执行乳交（假阳具或百合双乳摩擦侍奉）
  if (
    target_talent(151) ||
    target_tequip(11) ||
    target_tequip(44) ||
    target_tequip(90) ||
    target_tequip(89) ||
    target_tequip(88) ||
    target_tequip(55)
  )
    return deny('对方正被别的事占着');
  if (target_tequip(58) && !(era.get('item:13') || 0) && !era.get('noitem:0'))
    return deny('浴室里还没铺垫子');
  return costume_blocked(target, 17)
    ? deny('特殊衣服挡着，先脱掉')
    : 1;
});

com_able_family.register(34, async () => {
  const target = era_flag.target;
  if (
    game.train.指令过滤 & 4 ||
    passout_state.get() > 0 ||
    target_talent(135) ||
    target_tequip(11) ||
    target_talent(122)
  )
    return deny('「私处类」过滤开着，或她做不了');
  if (!player_has_rod() && !target_tequip(89))
    return deny('调教者没有阴茎或假阳具，也没在兽奸');
  if (target_talent(151) || target_tequip(44))
    return deny('她不肯侍奉，或还被绑着');
  if (target_tequip(89) && target_abl(39) < 2)
    return deny('对方对兽奸还不够习惯');
  if (target_tequip(88) && !male_monster())
    return deny('陪着的魔兽不是雄性');
  if (target_tequip(90) || target_tequip(55))
    return deny('对方正被触手缠着，或决斗未完');
  if (target_tequip(58) && !(era.get('item:13') || 0) && !era.get('noitem:0'))
    return deny('浴室里还没铺垫子');
  if (costume_blocked(target, 17)) return deny('衣服挡着，先脱掉');
  if (special(target) === 79 && worn(target) & 64 && clothes_on())
    return deny('这身衣服挡着，先换掉');
  // ============================================================
  // 【⑦ A2-ABLE65-01】AM `@COM_ABLE65`（`COMABLE_060_089_セックス.ERB:43-57`，騎乗位
  //   = 本作 **34 骑乘位**）的**推倒专属门**：
  //
  //     `:50 IF TEQUIP:推倒`
  //     `:52     ;処女を散らすには恋慕or不在乎貞操が必要`
  //     `:53     SIF TALENT:処女 && TALENT:恋慕 + TALENT:不在乎貞操 == 0`
  //     `:54         RETURN 0`
  //     `:55 ENDIF`
  //
  //   ⇒ 「被推倒时，若对象还是处女、且既没有恋慕也不看轻贞操，则骑乘位不成立」。
  //
  //   号对照（三个位都**实打实存在**，逐条核过 `yml/Talent.yml`）：
  //     `TALENT:処女` → 本作 **`talent:0 处女`**；
  //     `TALENT:恋慕` → 本作 **`talent:85 爱慕`**（AM 的 恋慕 在移植侧定名为「爱慕」）；
  //     `TALENT:不在乎貞操` → 本作 **`talent:31 看轻贞操`**。
  //   `TEQUIP:推倒` → 本作 **`tequip:158`**（`com-pushdown.js:15-16`）。
  // ============================================================
  if (target_tequip(158)) {
    // TEQUIP:推倒
    if (target_talent(0) && target_talent(85) + target_talent(31) === 0)
      return deny('还是处女，被推倒着放不开');
  }
  // AM `@COM_ABLE65:56-57` 的实行值门（阈值 24）【2026-10-23 操作者口径】**挪到执行前**
  //   （`exec-value-extra.js` 的 `34: 65`）：菜单不再灰、点下去打算式。
  return target_talent(273) ? deny('私处被魔法封着') : 1;
});

com_able_family.register(35, async () => {
  const target = era_flag.target;
  if (passout_state.get() > 0 || target_talent(151) || !target_tequip(58))
    return deny('先带她进浴室，且她还醒着');
  if (!(era.get('item:13') || 0) && !era.get('noitem:0'))
    return deny('手头没有浴室用的垫子');
  for (const id of [18, 11, 13, 14, 15, 43, 44, 45, 19, 46, 49])
    if (target_tequip(id)) return deny('身上还挂着道具');
  if (worn(target) && clothes_on() && special(target) <= 70)
    return deny('衣服挡着，先脱掉');
  return 1;
});

com_able_family.register(36, async () => {
  const target = era_flag.target;
  if (game.train.指令过滤 & 8 || passout_state.get() > 0 || target_talent(151))
    return deny('「肛门类」过滤开着，或她做不了');
  // ⚠ 2026-10-18 补（拍板乙B）：164/165 也进这张互斥表。AM `COMABLE_DEF.ERB:152-158`
  //   （`CASE 70 TO 79` Ａ挿入指令，含 `@COM_ABLE75` = 本条 36）的 `:158 SIF USE_A() == 0`；
  //   `@USE_A`（`TRAIN/FUNCTION_COM.ERB:4209-4213`）在装着肛用振动棒(164) / 肛塞(165) 时
  //   对非自身调用返回 0 ⇒ 装着期间本条被拒。同款已落在 `com-caress.js:3837` 舐肛 9、
  //   `com-sm.js:1802` 浣腸 46、`com-sex.js` 的 able26/27/28_29。
  for (const id of [13, 19, 46, 49, 164, 165])
    if (target_tequip(id)) return deny('后面还塞着东西，做不了'); // USE_A：装着 A 系道具时其它 A 系指令全拒
  if (!player_has_rod())
    return deny('调教者得是男性/扶她或持有假阳具');
  if (target_tequip(44) || target_tequip(90) || target_tequip(89))
    return deny('对方正被别的事占着');
  if (target_tequip(88) && !male_monster())
    return deny('陪着的魔兽不是雄性');
  if (target_tequip(55) || target_exp(1) < 10)
    return deny('决斗未完，或肛门经验不足');
  if (target_tequip(58) && !(era.get('item:13') || 0) && !era.get('noitem:0'))
    return deny('浴室里还没铺垫子');
  // ============================================================
  // 【⑦ A2-ABLE75-01】AM `@COM_ABLE75`（`COMABLE_060_089_セックス.ERB:181-198`，
  //   アナル騎乗位 = 本作 **36 骑乘位肛交**）的**推倒专属门**：
  //
  //     `:189 IF TEQUIP:推倒`
  //     `:190     ;一定のＡ経験かＡ感覚か恋慕が必要`
  //     `:191     SIF EXP:Ａ経験 < 50 && ABL:Ａ感覚 < 3 && TALENT:恋慕 == 0 → RETURN 0`
  //     `:193     ;恋慕で無いなら、Ａ性交経験が必要`
  //     `:194     SIF TALENT:恋慕 == 0 && EXP:Ａ性交経験 == 0 → RETURN 0`
  //     `:196 ENDIF`
  //
  //   号对照：`EXP:Ａ経験` → 本作 **`exp:1 肛门经验`**；`ABL:Ａ感覚` → 本作 **`abl:3 肛门感觉`**；
  //   `TALENT:恋慕` → 本作 **`talent:85 爱慕`**；`TEQUIP:推倒` → 本作 **`tequip:158`**。
  //
  //   ⚠ **第二半（`:194`）未落、记档**：`EXP:Ａ性交経験` 是 AM 的「**肛门性交经验**」，
  //     本作 `yml/Exp.yml` 全表逐项核过 —— 有 `肛门经验:1`、`性交经验:5`（通用）、
  //     `肛门快乐经验:32`，但**没有「按孔分别的性交经验」这条轴** ✗。
  //     按操作者对缺轴的一贯口径（「**缺轴则明确留空并记档**」），
  //     不拿通用的 `性交经验` 去顶（那会把「只有阴交经验」的人也判成合格，属实质放宽）
  //     ⇒ 该半条**留空**，只落第一半（三轴齐全、可 1:1）。
  // ============================================================
  if (target_tequip(158)) {
    // TEQUIP:推倒
    if (target_exp(1) < 50 && target_abl(3) < 3 && target_talent(85) === 0)
      return deny('肛门还没开发够，又不爱你');
    // 【B1，2026-10-16 补】AM `:193-194` 的第二半：
    //   `;恋慕で無いなら、Ａ性交経験が必要`
    //   `SIF TALENT:恋慕 == 0 && EXP:Ａ性交経験 == 0 → RETURN 0`
    //   ⚠ 这条原先**因缺轴留空**（本作没有「按孔性交经验」）✗ —— B1 把
    //     `Ａ性交経験` 加成了本作 `exp:6`（增长点见 `com-analsex.js` 的
    //     `com_after_anal_sex`），这一半现在可以 1:1 落了 ✓。
    //   `TALENT:恋慕` → 本作 `talent:85 爱慕` ✓。
    if (target_talent(85) === 0 && target_exp(6) === 0)
      return deny('既不爱慕你，也没被插过后庭');
  }
  // AM `@COM_ABLE75:197-198` 的实行值门（阈值 40）【2026-10-23 操作者口径】**挪到执行前**
  //   （`exec-value-extra.js` 的 `36: 75`）：菜单不再灰、点下去打算式。
  return costume_blocked(target, 17)
    ? deny('特殊衣服挡着，先脱掉')
    : 1;
});

com_able_family.register(37, async () => {
  const target = era_flag.target;
  if (
    passout_state.get() > 0 ||
    target_talent(151) ||
    target_tequip(45) ||
    target_tequip(44)
  )
    return deny('对方现在没法用嘴侍奉');
  if (target_tequip(89) && target_abl(39) < 1)
    return deny('对方对兽奸还不够习惯');
  if (target_tequip(88) || target_tequip(90) || target_tequip(55))
    return deny('对方正被别的事占着');
  return costume_blocked(target, 0, false, true)
    ? deny('衣服挡着，先脱掉')
    : 1;
});

com_able_family.register(38, async () => {
  const target = era_flag.target;
  if (passout_state.get() > 0) return deny('对方正失神着');
  // 女性魔王可直接执行乳交（假阳具或百合双乳摩擦侍奉）
  if (
    target_tequip(44) ||
    target_tequip(89) ||
    target_tequip(88) ||
    target_tequip(90) ||
    target_tequip(55)
  )
    return deny('对方正被别的事占着');
  return costume_blocked(target, 0, false, true)
    ? deny('衣服挡着，先脱掉')
    : 1;
});

// —— train_message_b：30-38 的 B 文 ——

function target_name() {
  return chara_callname(era_flag.target);
}
function player_name() {
  return chara_callname(era_flag.player);
}

async function train_message_b_30() {
  let subject = target_tequip(89)
    ? '狗的'
    : target_tequip(88)
      ? `${monster_name(e_get(300))}的`
      : `${player_name()}的`;
  const organ =
    target_tequip(89) || target_tequip(88)
      ? '阴茎'
      : player_rod_label('秘处与敏感的阴蒂');
  const verb =
    !target_tequip(89) &&
    !target_tequip(88) &&
    !player_talent(121) &&
    !player_talent(122) &&
    !has_pband()
      ? '用纤指抚弄着'
      : '套弄着';
  era.print(
    `${target_name()}${target_talent(85) && !era_flag.assiplay && !target_tequip(89) ? '带着爱慕的表情、' : ''}${target_talent(76) ? '自发地' : ''}${verb}${subject}${organ}、不停摩擦侍奉着……`,
  );
  emit_player_rod_and_stature_flavor('hand');
}
async function train_message_b_31() {
  const target = target_name();
  const player = player_name();
  if (target_tequip(55)) {
    const arena_text = {
      201: `${player}兴奋地抓住倒下了的${target}的头、狠狠地将${
        player_talent(121) || player_talent(122)
          ? '阴茎'
          : (era.get('item:4') || 0) === 1
            ? '假阳具'
            : ''
      }捅进她的嘴里……`,
      202: `倒下了的${target}的头被最下层居民抓着，被充满污垢的阴茎捅进她嘴里了……`,
      203: `倒下了的${target}被命令舔舐霉菌狗的阴茎……`,
      204: `倒下了的${target}的头被兽人抓着，用长满瘤子的丑陋阴茎强行侵犯着她的嘴巴……`,
      205: `倒下了的${target}被命令舔舐腐烂猪的阴茎……`,
      206: `倒下了的${target}的头被抓着，整个人被提了起来、巨魔用那自傲的巨大阴茎狠狠地捅进她的嘴里……`,
    };
    const text = arena_text[game.train.死斗场敌种];
    if (text) era.print(text);
  }

  let suffix;
  if (target_tequip(89)) suffix = '狗的阴茎……';
  else if (target_tequip(88)) suffix = `${monster_name(e_get(300))}的性器……`;
  else if (target_tequip(55) && era_flag.assi !== era_flag.player)
    suffix = '怪物的阴茎……';
  else if (
    player_talent(122) ||
    (player_talent(121) && Math.floor(Math.random() * 2) === 0)
  ) {
    suffix = `${player}的阴茎……`;
  } else if (
    !player_talent(121) &&
    !player_talent(122) &&
    (era.get('item:4') || 0) !== 0 &&
    Math.floor(Math.random() * 8) === 0
  ) {
    suffix = `${player}的假阳具……`;
  } else {
    const clitoris = [
      (target_abl(13) >= 4 && target_talent(122)) ||
      (target_abl(13) >= 1 && !target_talent(122) && target_abl(22) >= 2) ||
      target_talent(85)
        ? `、吮吸着${player}的阴唇`
        : '',
      (target_abl(13) >= 4 && target_talent(122)) ||
      (target_abl(13) >= 1 && !target_talent(122) && target_abl(22) >= 3) ||
      target_talent(85)
        ? '、不时地将舌头伸进花瓣之间'
        : '',
    ].join('');
    suffix = `${player}的阴蒂${clitoris}…`;
  }
  const resisting31 = is_resisting(era_flag.target);
  era.print(
    `${target}${!resisting31 && target_talent(85) && !era_flag.assiplay && !target_tequip(89) && !target_tequip(55) ? '带着慈爱的表情、' : ''}${!resisting31 && target_talent(76) ? '主动地' : ''}${resisting31 ? '紧蹙着眉、顺从命令' : ''}用舌头仔细舔舐着${suffix}`,
  );
  emit_player_rod_and_stature_flavor('mouth');
}
async function train_message_b_32() {
  const organ = player_rod_label('敏感的娇躯与秘处');
  const action = target_talent(109)
    ? `努力地挤着单薄胸口蹭住${player_name()}那${organ}`
    : target_talent(110)
      ? `用两乳之间惊人的深深沟壑包裹住${player_name()}那${organ}`
      : target_talent(114)
        ? `用汹涌豪乳之间那深不可测的峡谷完全淹埋了${player_name()}那${organ}`
        : `用胸部贴紧${player_name()}那${organ}`;
  era.print(
    `${target_name()}${target_talent(85) && !era_flag.assiplay ? '带着情意绵绵的表情、' : ''}${action}、摩擦侍奉着。`,
  );
  emit_player_rod_and_stature_flavor('paizuri');
}
async function train_message_b_33() {
  let expression;
  if (
    (target_talent(85) || target_talent(76)) &&
    target_palam(5) > PALAMLV[5] &&
    target_abl(11) >= 5
  )
    expression = '浮现出沉醉在快感之中的表情、';
  else if (target_talent(85) && target_palam(5) > PALAMLV[5])
    expression = '正露出快被融化的神情、';
  else if (target_talent(76) && target_palam(5) > PALAMLV[5])
    expression = '带着恳求的眼神、';
  else if (target_palam(5) > PALAMLV[4]) expression = '嘴角流出了口水、';
  else if (
    (target_talent(85) || target_talent(76)) &&
    target_palam(5) > PALAMLV[3]
  )
    expression = '眼中充满着陶醉、';
  else if (target_talent(85)) expression = '露出被幸福包围的神情、';
  else if (target_talent(76)) expression = '用淫秽的眼神挑逗着、';
  else if (target_talent(36)) expression = '放荡地扭着腰、';
  else if (target_talent(22)) expression = '脸上染上了一片红霞、';
  else expression = '害羞地';
  const site = target_talent(132)
    ? '幼女的阴部'
    : target_talent(122)
      ? '两腿'
      : '阴唇';
  const organ33 = player_rod_label('秘处');
  era.print(
    `${target_name()}将${player_name()}的${organ33}夹在两腿之间、${expression}用${site}摩擦侍奉着${organ33}…`,
  );
}
async function train_message_b_34() {
  const target = target_name();
  const player = player_name();
  if (game.event.插着不拔 && era_flag.prevcom === 34 && target_tequip(89)) {
    era.print(`${target}大口喘着气、在狗的上面不停地摆动着腰……`);
    if (game.event.本次调教处女丧失) game.event.本次调教处女丧失 = 2;
  } else if (target_tequip(89)) {
    era.print(
      `${target}将狗仰面翻转、跨到了狗的身上、对准流浪狗勃起的阴茎，自己主动沉下腰插进去了……`,
    );
  } else if (target_tequip(88)) {
    era.print(
      `${target}跨坐在${monster_name(e_get(300))}的上方，对准勃起的阴茎、自己主动沉下腰插进去了……`,
    );
  } else if (
    game.event.插着不拔 &&
    (era_flag.prevcom === 34 ||
      (game.event.前前回指令 === 34 &&
        [120, 121].includes(era_flag.prevcom))) &&
    same_trainer()
  ) {
    era.print(
      `${target}剧烈喘着气、娇声呻吟着，在${player}的上面持续地扭动着腰肢……`,
    );
    if (game.event.本次调教处女丧失) game.event.本次调教处女丧失 = 2;
  } else if (
    game.event.插着不拔 &&
    ([20, 128, 129, 130, 21, 131, 132, 133, 134].includes(era_flag.prevcom) ||
      ([20, 128, 129, 130, 21, 131, 132, 133, 134].includes(
        game.event.前前回指令,
      ) &&
        [120, 121].includes(era_flag.prevcom))) &&
    same_trainer()
  ) {
    era.print(`${player}保持着抽插、将${target}抱起、从下方挺动着腰……`);
    if (game.event.本次调教处女丧失) game.event.本次调教处女丧失 = 2;
  } else {
    const organ34 = player_rod_label('假阳具');
    let text = `${target}跨到${player}的上面、慢慢地沉下了腰`;
    if (target_talent(132) && target_exp(0) === 0)
      text += `、用未经人事的幼女的秘裂、把${organ34}迎进去`;
    else if (target_exp(0) === 0) text += `、用未经人事的阴部、把${organ34}迎进去`;
    else text += '……';
    era.print(text);
    if (target_exp(0) >= EXPLV[3]) {
      const body = target_talent(99)
        ? '整个身子压上来'
        : target_talent(100)
          ? '娇小的身躯拼命地'
          : '';
      const pregnancy =
        target_talent(153) &&
        target_value('cflag', 110) <= era_flag.day_count + 10
          ? '抱着怀孕的大肚子、'
          : '';
      const breasts =
        target_talent(110) || target_talent(114)
          ? '高城深堑的傲人的双峰欢快地晃荡着、'
          : '';
      era.print(
        is_resisting(era_flag.target)
          ? `${target}${body}${pregnancy}${breasts}咬着唇、僵硬地按着指令起伏着腰身……`
          : `${target}${body}${pregnancy}${breasts}自己主动扭着腰……`,
      );
    }
    emit_player_rod_and_stature_flavor('cowgirl');
  }
}
async function train_message_b_35() {
  const skin = target_talent(255)
    ? '白皙'
    : target_talent(253)
      ? '褐色'
      : '';
  const action = target_talent(99)
    ? `完全包裹着${player_name()}、`
    : target_talent(100)
      ? `娇小的身体努力在${player_name()}身上推擦着、`
      : target_talent(110) || target_talent(114)
        ? `用丰满诱人的胸部擦蹭着${player_name()}的皮肤、`
        : `擦拭着${player_name()}的全身、`;
  era.print(
    `${target_name()}用泡沫涂满自己${skin}的肌肤、${target_talent(85) ? '带着情意殷殷的表情、' : ''}${action}爱抚着……`,
  );
}
async function train_message_b_36() {
  const target = target_name();
  const player = player_name();
  if (target_tequip(88)) {
    era.print(
      `${target}跨坐在${monster_name(e_get(300))}的上方，对准勃起的阴茎、自己主动沉下腰插进去了……`,
    );
  } else if (game.event.插着不拔 && era_flag.prevcom === 36 && same_trainer()) {
    era.print(`${target}紧紧地夹着体内的${player_rod_label('假阳具')}、再次开始扭动腰了……`);
  } else if (
    game.event.插着不拔 &&
    [26, 22, 28, 29].includes(era_flag.prevcom) &&
    same_trainer()
  ) {
    era.print(`${player}保持着抽插、将${target}抱起、从下方挺动着腰……`);
  } else {
    era.print(
      `${target}跨到${player}的上面、${target_palam(3) >= PALAMLV[4] ? '充满粘液的' : ''}肛门、慢慢地把整根${player_rod_label('假阳具')}吞入了……`,
    );
  }
  if (target_exp(0) >= EXPLV[3]) {
    const body = target_talent(99)
      ? '整个身子压上来'
      : target_talent(100)
        ? '娇小的身躯拼命地'
        : '';
    const breasts =
      target_talent(110) || target_talent(114)
        ? '高城深堑的傲人的双峰欢快地晃荡着、'
        : '';
    era.print(`${target}${body}${breasts}自己主动扭着腰……`);
  }
}
async function train_message_b_37() {
  era.print(
    target_tequip(89)
      ? `${target_name()}舔舐着狗的肛门……`
      : `${target_name()}细致地舔舐着${player_name()}的肛门……`,
  );
}
async function train_message_b_38() {
  const style =
    target_talent(83) || target_abl(20) > 2
      ? '践踏般'
      : target_talent(85) || target_talent(76)
        ? '精心地'
        : '';
  era.print(`${target_name()}用脚贴着${player_name()}的${player_rod_label('秘处')}${style}玩弄着……`);
}

/** A 消息：COM33 的公共股间性交射精分支。 */
// A 30-38 的射精文本属 A 消息的公共段（#402 合流到 train-message.js）：
// 股间射精、狗灌精、口/手/足射精链都在那里，本族不再另留一份拷贝（两份
// 同时跑会把同一行打两遍）。A 消息对 30-33/35/37/38 没有专属分支，故这些
// 号显式无操作；34/36 保留骑乘反应。
async function no_message_a() {
  return 0;
}

// A 文只有 TFLAG 链；按真实旗标注册在本族可达的 SELECTCOM，避免把九条写成错误的孤立指令分支。

/** A 消息：骑乘位的肛门快感增量反应。 */
function train_message_a_riding_reaction() {
  const target = target_name();
  const pleasure = era.get(`delta:${era_flag.target}:2`) || 0;
  if (pleasure < 299) {
    era.print(`${target}遵从命令、痛苦地扭动着腰身。看来、离获得快感还很远。`);
  } else if (pleasure < 1000) {
    era.print(`从${target}痛苦的表情中、寻找到一丝快乐的神色。`);
  } else if (pleasure < 3000) {
    era.print(`${target}一边扭动着腰、一边忍不住发出了可爱的呻吟。`);
  } else if (pleasure < 6000) {
    if (target_talent(110) || target_talent(114)) {
      era.print(
        `${player_name()}的眼前、${target}一双傲人的人间胸器正随着腰部运动上下跳跃着，完全沉浸在快感之中了。`,
      );
    }
    if (!target_talent(110)) {
      era.print(
        is_resisting(era_flag.target)
          ? `${target}嘴上仍硬撑着，腰肢却被深处涌上的快感牵着失了章法。`
          : `${target}已经习惯了吗，积极主动地扭动着腰肢、寻求着人间极乐。`,
      );
    }
  } else if (pleasure < 10000) {
    const body = target_talent(99)
      ? '修长的身体'
      : target_talent(100)
        ? '娇小的身体'
        : '';
    era.print(
      target_talent(32) || target_talent(71)
        ? `${target}${body}一边说着否定快感的话语，一边无法抑制地发出越来越高亢的呻吟。`
        : `${target}${body}拼命地在扭腰挺胸。发出的愉悦呻吟越来越高亢了。`,
    );
  } else {
    era.print(`${target}的腰身动作缓下来了，不过还是一副请继续侵犯我的表情。`);
  }
}

async function train_message_a_riding() {
  // 公共段（#402 合流到 train-message.js）在分发之前已跑完：这里只剩骑乘位
  // 自己的参数反应。同一 IF / ELSEIF 链：玩家性交射精时已走 TFLAG:2 段，
  // 不能再叠骑乘反应。
  if ((era.get('tflag:2') || 0) === 0) train_message_a_riding_reaction();
}

// —— get_adv_com CASE 30-34 ——
function same_trainer() {
  return era_flag.assiplay
    ? game.system.上次调教者是助手 !== 0
    : game.system.上次调教者是助手 === 0;
}
const adv_able = (id) => com_able_family.call(id, { whenMissing: 0 });

adv_com_family.register(30, async () => {
  if (
    same_trainer() &&
    [31, 123, 124, 125, 127].includes(era_flag.prevcom) &&
    (await adv_able(126)) === 1
  )
    return 126;
  return 30;
});
adv_com_family.register(31, async (rand, has_custom_rand) => {
  const prev = era_flag.prevcom;
  if (same_trainer() && [1, 4, 69].includes(prev) && (await adv_able(69)) === 1)
    return 69;
  if (same_trainer() && prev === 32 && (await adv_able(123)) === 1) return 123;
  if (same_trainer() && prev === 3 && (await adv_able(125)) === 1) return 125;
  if (same_trainer() && [31, 123, 125, 126].includes(prev)) {
    const cache_key = [
      era_flag.target,
      era_flag.player,
      era_flag.assiplay,
      prev,
      era.get('tflag:59') || 0,
      era.get('tflag:50') || 0,
    ].join('|');
    if (!has_custom_rand && com31_adv_cache && com31_adv_cache.key === cache_key) {
      if ((await adv_able(com31_adv_cache.adv)) === 1) {
        return com31_adv_cache.adv;
      }
      com31_adv_cache = null;
    }
    const advanced = rand(11) > 5 ? 124 : 127;
    if ((await adv_able(advanced)) === 1) {
      if (!has_custom_rand) {
        com31_adv_cache = { key: cache_key, adv: advanced };
      }
      return advanced;
    }
  }
  if (same_trainer() && prev === 30 && (await adv_able(126)) === 1) return 126;
  game.train.三人PLAY持续 = 0;
  if (prev === 64 && (await adv_able(64)) === 1) {
    game.train.三人PLAY持续 = 1;
    return 64;
  }
  if (
    // `(ASSIPLAY && TFLAG:50 == 0) || (ASSIPLAY == 0 && TFLAG:50) &&
    // TEQUIP:89 == 0` 按「&& 与 || 同优先级、左结合」读作
    // `(调教者切换两个分支) && TEQUIP:89 == 0`（#517）——不是 C 式
    // 「&& 优先」的「第二个分支各自带兽奸检查」。
    ((era_flag.assiplay && !game.system.上次调教者是助手) ||
      (!era_flag.assiplay && game.system.上次调教者是助手)) &&
    !target_tequip(89) &&
    [20, 21, 27].includes(prev) &&
    (await adv_able(64)) === 1
  )
    return 64;
  return 31;
});
adv_com_family.register(32, async () => {
  if (
    same_trainer() &&
    [31, 124, 125, 126, 127].includes(era_flag.prevcom) &&
    (await adv_able(123)) === 1
  )
    return 123;
  return 32;
});
adv_com_family.register(33, async () => {
  if (
    !era_flag.assiplay &&
    (era_flag.prevcom === 70 ||
      (game.system.上次调教者是助手 && era_flag.prevcom === 63)) &&
    (await adv_able(70)) === 1
  )
    return 70;
  return 33;
});
adv_com_family.register(34, async (rand) => {
  if (era_flag.prevcom !== 34 || player_abl(12) <= 2 || !same_trainer())
    return 34;
  if (Math.floor(game.train.自由调教跳转 / 1000) === 5) {
    const cached = game.train.自由调教跳转 % 1000;
    if ((await adv_able(cached)) === 1) return cached;
    game.train.自由调教跳转 = 0;
  }
  const lust = Math.min(level(target_palam(5)) + 1, 5);
  const score = lust * rand(11) + rand(11) * target_abl(2);
  const advanced = score >= 50 ? 121 : 120;
  if ((await adv_able(advanced)) === 1) {
    game.train.自由调教跳转 = 5000 + advanced;
    return advanced;
  }
  return 34;
});

// 【0.5.0 需求 4 补丁 2026-10-25】这 12 条的服务级判定段在 `service_order` 里
//   （阈值 14/24/30/20/24/30/24/23/22/20/30/20），登记后由菜单扫描静默探测：
//   未达线的行动不再出现在菜单里（原来会照画，点下去才打判定行并取消本回合）。
for (const id of [30, 31, 32, 33, 34, 35, 36, 37, 38, 212, 213, 214]) {
  exec_gate.register(id);
}

for (const [id, fn] of [
  [30, com30],
  [31, com31],
  [32, com32],
  [33, com33],
  [34, com34],
  [35, com35],
  [36, com36],
  [37, com37],
  [38, com38],
])
  com_family.register(id, fn);

for (const [id, fn] of [
  [30, train_message_b_30],
  [31, train_message_b_31],
  [32, train_message_b_32],
  [33, train_message_b_33],
  [34, train_message_b_34],
  [35, train_message_b_35],
  [36, train_message_b_36],
  [37, train_message_b_37],
  [38, train_message_b_38],
])
  train_message_b_family.register(id, fn);

for (const id of [30, 31, 32, 33, 35, 37, 38])
  train_message_a_family.register(id, no_message_a);
for (const id of [34, 36])
  train_message_a_family.register(id, train_message_a_riding);

// ═══════════════════════════════════════════════════════════════════════════
// 【2026-10-18 新号 209-214】AM 的「奉仕」六条 —— ⚠ **两批方向相反**
//   （操作者号段拍板 B —— `_port/decisions.json` 的
//    `am-verify-2026-10-18.ruling_3_新号`：预批 209-228，六号已定）
//
// == 方向：与 30/32/38 相反，抄错方向就是另一条指令 ==
//   **2026-10-19 操作者拍板订正**（原注把六条一律写成「你伺候她」，对 212-214 是**错的**）：
//     · **209/210/211** ＝ AM **10/11/12** —— 区段 `CSV/TRAIN.CSV:2`
//       「0～29番,愛撫(**調教者奉仕**)系」⇒ **你**伺候**她**，被刺激方 = TARGET；
//     · **212/213/214** ＝ AM **97/98/101** —— 区段 `CSV/TRAIN.CSV:84`
//       「90～119番,**奉仕系**指令」⇒ **她**伺候**你**，被刺激方 = **PLAYER**
//       （与本文件 30/32/38 同向，见 `EJAC_MIRROR` 段注 `:2213-2217`）。
//   两个区段的名字里都有「奉仕」，**主语相反** —— 只看「奉仕」二字会判反。
//   209/210/211 的方向判据取自 AM 原文，**不是推断**：
//     `COMF11_パイズリする.ERB:69` —
//       `%CALLNAME:PLAYER%用%TEXTS("胸部", PLAYER)%將%CALLNAME:TARGET%那
//        %TEXTS("阴茎：視覚", TARGET)%陰莖…開始摩擦起來……`
//     `COMABLE_000_029_愛撫.ERB:160` — `SIF PENIS(TARGET) == 0 → 拒`
//   ⇒ 门的「要阴茎」要的是**对象**的，不是调教者的。
//
// == 号位与名字 ==
//   AM 10/11/12 在本作是**别的指令**（10 振动宝石 / 11 壶虫 / 12 振动杖）；
//   AM 97/98/101 落在本作 `ADVANCED_COM_IDS` 与既有号段之间 ⇒ 按拍板
//   一律落**新号 209-214**（A7 段）。名字取 AM `CSV/TRAIN.csv` 的原文名
//   （逐条核过，与 `yml/TrainCommand.yml` / `train-name.js` 三处一致）：
//     10 给对方手交 / 11 给对方乳交 / 12 给对方足交 /
//     97 内褲冲 / 98 奉仕舐陰 / 101 尻素股
//
// == 权威文件（只读） ==
//   | 本作 | AM | AM 权威文件（`file:line`） | 门（`file:line`） |
//   |---|---|---|---|
//   | 209 | 10  | `COMF/COMF10_手コキする.ERB`   | `COMF/COMABLE_000_029_愛撫.ERB:128-141` |
//   | 210 | 11  | `COMF/COMF11_パイズリする.ERB` | 同上 `:143-162` |
//   | 211 | 12  | `COMF/COMF12_足コキする.ERB`   | 同上 `:164-174` |
//   | 212 | 97  | `COMF/COMF97_ぱんつコキ.ERB`   | `COMF/COMABLE_090_119_奉仕.ERB:144-160` |
//   | 213 | 98  | `COMF/COMF98_奉仕クンニ.ERB`   | 同上 `:163-175` |
//   | 214 | 101 | `COMF/COMF101_尻コキ.ERB`      | 同上 `:205-214` |
//
// == 轴对照（沿用本族既有表，写法同 `com-urethra.js:55-66`） ==
//   `SOURCE:0:情愛`→`src:3` ・ `性行動`→`src:4` ・ `達成感`→`src:5`
//   `不潔`→`src:8` ・ `露出`→`src:12` ・ `屈従`→`src:13`
//   **`逸脱`→`src:14`**（见下）・ `Ｃ快楽`→`src:0`
//
//   ⚠ **逸脱 走 `src:14`（本作「逃离」），不并入 13** —— 依据是操作者
//     2026-10-18 的**二次裁决**（`_port/decisions.json` 的
//     `ruling_4_逸脱槽`：「逸脱就是逃离…逸脱其实是日语汉字来的，这么看魔王
//     本身就有 14，全对啊」）。本文件是**魔王原版族**、本来就用 13+14 分开
//     （`com30` 的 `src.set(13, 500); src.set(14, 100)` ← AM 90 的
//     `屈従 500 / 逸脱 100`，见 `:428-429`）⇒ 六条都照此写。
//     （`com-bath/com-sex/com-sm/com-toy/com-urethra` 那几族把逸脱**并进 13**
//      —— ruling_4 的记档明写「两者都保留、不统一」，不是这里的错。）
//
// == 源值（逐条抄 AM `@SOURCE_COM##`） ==
//   | 本作 | AM 源值原文 | 本作落点 |
//   |---|---|---|
//   | 209 | `COMF10:40` 情愛 500 ・ `:41` 露出 600 ・ `:44-49` 達成感 =
//         `ABL:受虐属性*300`（0-5 档）/ `1500+(n-5)*200` ・ `:52-58`
//         `PENIS(TARGET)` 时 `Ｃ快楽 = CALCF("Ｃ刺激",1)` 再 `+= 500` |
//         `src:3 / src:12 / src:5 / src:0` |
//   | 210 | `COMF11:29-32` 情愛 1000 / 達成感 1000 / 露出 220 / 逸脱 50 ・
//         `:35-41` Ｃ快楽 同上 | `src:3 / src:5 / src:12 / src:14 / src:0` |
//   | 211 | `COMF12:30` 逸脱 500 ・ `:33-38` 達成感 = `ABL:受虐属性*800` /
//         `4000+(n-5)*300` ・ `:41-42` `TALENT:倒錯的 → ×1.80` ・
//         `:45-49` Ｃ快楽（`PENIS(TARGET)` 时 `+= 500`） |
//   | 212 | `COMF97:68` 不潔 = `COM_ORDER_STAIN("Ｐ","手")*10` ・ `:69`
//         欲情追加 = `CALCF("実行値による欲情追加")` ・ `:70` 屈従 500 ・
//         `:71` 逸脱 100 ・ `:64` `SOURCE_SERVICE_PLAY, "内褲冲"` |
//   | 213 | `COMF98:45` 不潔 = `COM_ORDER_STAIN("Ｖ","Ｍ")*100+100` ・ `:46`
//         欲情追加 ・ `:47` 屈従 1000 ・ `:48` 逸脱 500 ・
//         `:41` `SOURCE_SERVICE_PLAY, "奉仕舐陰"` |
//   | 214 | `COMF101:36` 欲情追加 ・ `:37` 屈従 1200 ・ `:38` 逸脱 50 |
//
//   体力（`SOURCE_DOWNBASE_HP` → `deltabase:0`；气力按本族惯例 ×2，
//   见 `com-urethra.js:588-593`）—— 取的是**查表后的实际值**，不是传进去的号：
//     209 `COMF10:38` 传 10 → `TRAIN/SOURCE.ERB:378-379` `CASE 0 TO 29` = **+50**
//     210 `COMF11:27` 传 11 → 同上 = **+50**
//     211 `COMF12:28` 传 12 → 同上 = **+50**
//     212 `COMF97:66` 传 97 → `SOURCE.ERB:428-430` `CASE TNUM("手淫"), TNUM("內褲冲")` = **+100**
//     213 `COMF98:43` 传 98 → `SOURCE.ERB:425-427` `CASE TNUM("肛門奉仕"), TNUM("奉仕舐陰")` = **+100**
//     214 —— `@SOURCE_COM101`（`COMF101:33-40`）**根本没有调 `SOURCE_DOWNBASE_HP`**
//         （全树 `CALL SOURCE_DOWNBASE_HP` = **75 处**逐条核过，**传 101 的 0 处**）
//         ⇒ 取 **0 = 不扣**，照 AM 原样。
//         **这不是漏做，是 AM 的行为**（记档在案）。
//
// == 明确未落（记档，不是静默丢弃） ==
//   ① `SOURCE_EXABL(src, "指靈活"/"舌靈活"/"施虐属性", PLAYER)`
//      （`COMF10:55` / `COMF11:38` / `COMF12:46`）：AM 的调教者技巧修正。
//      本作**没有** 指灵活/舌灵活/腰灵活 三条轴（`yml/Abl.yml` 逐项核过）
//      ⇒ 未落，快感略低于 AM。与 `com-urethra.js:83-84` 的同类记档同款。
//   ② `EQ_STAIN`（`COMF10:29` / `COMF11:22` / `COMF12:17-19` / `COMF97:49` /
//      `COMF98:33`）：AM 的部位槽含 **手 / Ｂ(胸) / 脚 / Ｍ(口) / 胖次**，
//      本作 `yml/Stain.yml` 只有 **阴茎2 / 阴道3 / 肛门4 / 胸部5** 四个场所
//      ⇒ 六条的污渍交换**全未落**（连近似都对不上：交换的一方恒是「手」等
//      本作没有的场所）。`COMF97:52` 的 `RESET_STAIN_EX, "Ｐ", PLAYER`
//      （用胖次擦掉调教者阴茎上的污渍）同理未落。
//   ③ 实行值门 `@COM_ORDER_COM97/98/101`（`COMF97:271` 阈值 **20** /
//      `COMF98:230` 阈值 **30** / `COMF101:172` 阈值 **20**）：本作
//      `COM_ORDER_GATES`（`com-order-com.js:129`）**没有这三个键**
//      ⇒ 按本作号查表会走到 `:499` 的 `if (!spec) return true` = **静默放行**
//      （2026-10-18 修 160-162 时正是这个坑）⇒ **不写死那类调用**，
//      改走**同族 `service_order` 套件 + AM 的阈值**（阈值本身照 AM 取）。
//      AM 里本作缺轴/缺位的项（`ABL:阴茎中毒`、`TALENT:掃除中毒`、
//      `COND("合意：お掃除")`）同样未落。
//   ④ `@FLAG_COM101`（`COMF101:30-31`）的 `TFLAG:好感度BOUNS += 1`：
//      本作全库无该旗标（grep 零命中）⇒ 未落。
//   ⑤ `COMF98:15` 的 `CALL SETFLAG_CLO, "下半身を脱がす", PLAYER`：本作无
//      `SETFLAG_CLO` / 服装剥除体系 ⇒ 未落（与 `com-bath.js:853-854` 的
//      `CHECK_CLO` 记档同源）。
//   ⑥ 门的**公共层** `COMABLE_DEF`（`COMABLE_DEF.ERB:7-547`，全树共用）：
//      本作由 `train-loop.js` 的 `scan_usable_commands` / `play-limit.js` /
//      `restraint.js` 承载，六条**不重复实现**。其中一条已知差集要记：
//      `:275` 的「对象手不能用则拒」（`COND("指の使用")`）名单里 AM 含 97（= 本作 **212 内褲冲**）——
//      ✅ **已落**：`restraint.js:430` 的 `HAND_BLOCKED_COMMANDS` 现在**含 212**
//      （同文件 `:420-424` 有 2026-10-18 按操作者「B 补」的订正注记）。
//      ⚠ 旧文案「刻意不含它 / 需另行拍板 / 本轮不动」**已过期** ——
//        2026-10-19 清账时回代码核出（铁律 12：账目与注释都会陈旧）。
//   ⚠ 另有两处「门的条件本作没有对应轴」，逐条记在各 able 的注释里：
//      `COND("指の使用", PLAYER)`（**调教者**的手，209/210）与
//      `CHECK_CLO("Ｖ露出可")`（209/210/211）、`CHECK_CLO("内褲冲")`（212）、
//      `COND("脚が無い")`（212，本作无拉米亚种族 —— `com-sex.js:1355` 同款记档）。
// ═══════════════════════════════════════════════════════════════════════════

/** AM `PENIS(X)` 的对应物（男人或扶她）—— `talent:122 男人` / `talent:121 扶她`。 */
const has_penis = (cid) => !!value('talent', cid, 122) || !!value('talent', cid, 121);

/** AM `CALCF("Ｃ刺激", 1)`（`COMF10:54` / `COMF11:37` / `COMF12:45`）= 本作 `calc_stimulus('C', ABL:0 阴蒂感觉, 1)`。 */
const c_stimulus_tier1 = () =>
  calc_stimulus('C', target_abl(0), 1, 0, era_flag.target);

/**
 * 体力的共用段：`deltabase:0` = AM `SOURCE_DOWNBASE_HP` **查表后的实际值**，
 * `deltabase:1` = 该值 ×2（AM 的调教流程没有气力轴，本族惯例见
 * `com-urethra.js:588-593`）。
 * @param {number} hp 查表值（50 / 100 / 0）
 */
function service_hp_drain(hp) {
  if (!hp) return;
  const cid = era_flag.target;
  lose(cid, 0, hp);
  lose(cid, 1, hp * 2);
}

/**
 * `ABL:受虐属性`（AM 0-10）→ 本作 `abl:21 抖M气质`（0-5）的 **AM 尺度值**。
 * 「本作 0-5、AM 0-10 ⇒ ×2」是本项目对 ABL 的一贯映射（`com-bath.js:121-122`、
 * `com-sex.js:1268-1269`）。
 */
const maso_scale = () => Math.min(target_abl(21) * 2, 10);

/**
 * AM `@SOURCE_SERVICE_PLAY` 的**基底**（`COMF/SOURCE_SERVICE_PLAY.ERB:7-24`，按
 * `ABL:奉仕精神` 分档给 `性行動`/`達成感`）：
 *   `CASE 0`→200/50 ・ `CASE 1`→500/200 ・ `CASE 2 TO 5`→500+(n−1)*100 / 200+(n−1)*50
 *   ・ `CASE 6 TO 10`→900+(n−5)*60 / 400+(n−5)*20 ・ `CASEELSE`→1200+(n−10)*30 / 500+(n−10)*10
 * @param {number} n AM 尺度的 `ABL:奉仕精神`（0-10）
 * @returns {[number, number]} `[性行動, 達成感]`
 */
function service_play_base(n) {
  if (n <= 0) return [200, 50];
  if (n === 1) return [500, 200];
  if (n <= 5) return [500 + (n - 1) * 100, 200 + (n - 1) * 50];
  if (n <= 10) return [900 + (n - 5) * 60, 400 + (n - 5) * 20];
  return [1200 + (n - 10) * 30, 500 + (n - 10) * 10];
}

/**
 * AM `@SOURCE_SERVICE_PLAY`（`SOURCE_SERVICE_PLAY.ERB:3-73`）的对应物：
 * 基底（`:7-24`）+ 部位项（`:26-61`）+ `ABL_SERVICE` 三档乘率（`:63-73`）。
 *
 * **本作口径（半抄半扩写 —— `_port/decisions.json` 的 `ruling_1_数值口径`）**：
 *   本作 `ABL:16 侍奉精神` / `ABL:12 技巧` 都是 0-5、AM 是 0-10 ⇒ ×2 后代入；
 *   AM 的部位技巧项 `ABL:指靈活`（`:29`）/ `ABL:舌靈活`（`:32/:37/:43`）本作
 *   **没有**这三条轴（`yml/Abl.yml` 逐项核过）⇒ 那几项取 0（记档）。
 *   本族用到的两个 `ARGS`：`"内褲冲"`（不在 AM 的部位 `SELECTCASE` 名单里
 *   ⇒ 只有基底与乘率）与 `"奉仕舐陰"`（`:36-40` 额外 ×1.80）。
 * @param {'内褲冲'|'奉仕舐陰'} genre AM `ARGS` 原串
 * @returns {{sei: number, achieve: number}}
 */
function service_play_axes(genre) {
  const n = Math.min(target_abl(16) * 2, 10); // 本作 0-5 → AM 0-10
  let [sei, achieve] = service_play_base(n);
  if (genre === '侍奉舔阴') {
    // `:36-40` `CASE "奉仕舐陰"` → `ABL_SERVICE += ABL:舌靈活`（未落）+ `TIMES 1.80`
    sei = times(sei, 1.8);
    achieve = times(achieve, 1.8);
  }
  // `:26` `ABL_SERVICE = ABL:技巧`；`:63-73` 三档乘率（百分比）
  const ability = Math.min(target_abl(12) * 2, 10);
  const rate =
    ability <= 5
      ? 100 + ability * 20
      : ability <= 10
        ? 200 + (ability - 5) * 10
        : 250 + (ability - 10) * 5;
  return {
    achieve: Math.trunc((achieve * rate) / 100),
    sei: Math.trunc((sei * rate) / 100),
  };
}

/**
 * AM `CALCF("実行値による欲情追加")`（`TRAIN/SETFLAG_EVENT.ERB:5202-5216`）的
 * 本作口径近似（**半抄半扩写**，`_port/decisions.json` 的 `ruling_1_数值口径`）。
 *
 * AM 原文：由两个旗标二选一 ——
 *   `:5203-5210` 两旗都在 → `LOCAL = 150 * MAX(ABL:奉仕精神, ABL:施虐属性)`；
 *                只有奉仕旗 → `150 * ABL:奉仕精神`；只有嗜虐旗 → `150 * ABL:施虐属性`；
 *   `:5216` `LOCAL = MULTIPLY(LOCAL, 100 + TCVAR:干劲)`。
 * 旗标由 `SETFLAG_EVENT.ERB:1537-1557` 的 `"快楽経験判定"` 置位：本族三条
 * （97/98/101 ∈ `90 TO 107`）**必置奉仕旗**（`:1540`）；嗜虐旗（`:1554-1556`）
 * 在同一号段上**还要 `TEQUIP:推倒`** ⇒ 本作落 `tequip:158`。
 *
 * ⚠ **`TCVAR:干劲` 未落**：它是该指令的实行值，而本作 `COM_ORDER_GATES`
 *   没有 97/98/101 的键（见头注 ③）⇒ 取**中性档** `(100+0)/100 = 1`，
 *   并把本作 0-5 的 ABL 按 AM 尺度 ×2 ⇒ 落点 = `150 × (2 × ABL)`。
 * @returns {number}
 */
function desire_addition() {
  const serve = target_abl(16);
  const sadist = target_tequip(158) ? target_abl(20) : 0; // `:1554-1556` 只在推倒时置嗜虐旗
  return 150 * Math.min(Math.max(serve, sadist) * 2, 10);
}

/**
 * 本族（30/31/33）既有射精结算曲线的镜像 —— 操作者口径允许
 * 「或参照本作 30/32/38 的同族数值作镜像，注明出处」
 * （`_port/decisions.json` 的 `ruling_1_数值口径`）。
 *
 * 只在 212/213/214 用：这三条的被刺激方是 **PLAYER**（AM `SAMEN_CHECK` →
 * `SAMEN_CHECK_PLAYER`，`TRAIN/EVENT_SHOOT.ERB:6-27`；`TFLAG` 归属号见
 * `facade/game-train.js` 的 `口中射精`=0 / `手中射精`=1 / `股间射精`=9）
 * —— 与 31/30/33 同向，镜像成立。
 * 209/210/211 的被刺激方是 **TARGET**（对象的阴茎），由既有事件层
 * `source-check.js` 的 `target_ejac_check` 按 `src:0 Ｃ快楽` 自动接管，
 * **不走这里**（AM 的 `@COM10`/`@COM12` 主路径本来也没调 `SAMEN_CHECK`；
 * `@COM11:15` 调了一次，但那是**调教者**的槽，与 `@COM_ABLE11:160`
 * 「要**对象**有阴茎」矛盾 ⇒ 判 AM 侧不一致，不照搬，记档）。
 */
const EJAC_MIRROR = {
  212: { base: [450, 1000, 1600, 2200, 2700, 3200], flag: 1, semen_exp: [1, 3] }, // ← com30（AM 90 手淫）
  213: { base: [1200, 1700, 2300, 3000, 3600, 4200], flag: 0, semen_exp: [3, 9] }, // ← com31（AM 91 口交(奴)）
  214: { base: [500, 1100, 2000, 3000, 3900, 4600], flag: 9, semen_exp: [1, 2] }, // ← com33（AM 93 素股）
};
const EJAC_TARGET_RATES = {
  10: [0.8, 0.9, 1, 1.1, 1.2, 1.3],
  13: [0.5, 0.8, 1.2, 1.5, 1.8, 2.4],
};
function settle_mirrored_ejaculation(id, src) {
  const m = EJAC_MIRROR[id];
  service_ejaculation({
    add_if:
      id === 213
        ? // AM `SETFLAG_EVENT.ERB:308-309` 对 90-119 无条件给 `PLAYER:絶頂許可`；
          // 且 `@COM_ABLE98:168` 只禁「调教者**是男人**」⇒ 女性/扶她都算。
          () => true
        : undefined,
    base: m.base,
    flag: m.flag,
    semen_exp: m.semen_exp,
    source: src,
    target_rates: EJAC_TARGET_RATES,
  });
}

// —— 209 给对方手交（AM 10 `COMF/COMF10_手コキする.ERB`）——

async function com209() {
  const cid = era_flag.target;
  era.print('给对方手交');
  await train_message_b();
  const src = source_helpers(cid);
  service_hp_drain(50);
  src.set(3, 500);
  src.set(4, 400 + target_abl(16) * 100);
  src.set(12, 600);
  const maso = maso_scale();
  src.set(5, Math.max(400, maso <= 5 ? maso * 300 : 1500 + (maso - 5) * 200));
  src.set(0, c_stimulus_tier1() + 500);
  same_sex_exp(cid, era_flag.player, 4);
  love_exp(cid, 1);
  game.train.快乐经验 = 1;
  return 1;
}

// —— 210 给对方乳交（AM 11 `COMF/COMF11_パイズリする.ERB`）——

async function com210() {
  const cid = era_flag.target;
  era.print('给对方乳交');
  await train_message_b();
  const src = source_helpers(cid);
  service_hp_drain(50);
  src.set(3, 1000);
  src.set(4, 600 + target_abl(16) * 120);
  src.set(5, 1000);
  src.set(12, 220);
  src.set(14, 50);
  src.set(0, c_stimulus_tier1() + 500);
  same_sex_exp(cid, era_flag.player, 6);
  love_exp(cid, 1);
  game.train.快乐经验 = 1;
  return 1;
}

// —— 211 给对方足交（AM 12 `COMF/COMF12_足コキする.ERB`）——

async function com211() {
  const cid = era_flag.target;
  era.print('给对方足交');
  await train_message_b();
  const src = source_helpers(cid);
  service_hp_drain(50);
  src.set(4, 400 + target_abl(16) * 100);
  src.set(14, 500);
  const maso = maso_scale();
  let achieve = Math.max(400, maso <= 5 ? maso * 800 : 4000 + (maso - 5) * 300);
  if (target_talent(80)) achieve = times(achieve, 1.8);
  src.set(5, achieve);
  src.set(0, c_stimulus_tier1() + 500);
  same_sex_exp(cid, era_flag.player, 4);
  love_exp(cid, 1);
  game.train.快乐经验 = 1;
  return 1;
}

// —— 212 内褲冲（AM 97 `COMF/COMF97_ぱんつコキ.ERB`）——

async function com212() {
  const cid = era_flag.target;
  // 实行值门：AM `@COM_ORDER_COM97`（`COMF97:223-271`）阈值 **20**（`:271`）。
  //   套件镜像同族 com30（AM 90 手淫，被刺激方同为 PLAYER）。AM 独有的
  //   `ABL:精液中毒`（`:238-242`）由 `poison` 项承载；`ABL:阴茎中毒`（`:243-246`）
  //   本作无该轴 ⇒ 未落（头注 ③）。
  const result = await service_order('隔内裤摩擦', 20, (parts, state) => {
    append_service_judge(parts, state, {
      lust: 1,
      service: 4,
      poison: 1,
      pleasure_mark: 1,
      dirty: { divider: 3 },
    });
    common_service_modifiers(parts, state, {
      lust_multiplier: 1,
      shame: 1,
      clean: 1,
      disgust: 3,
      devoted: 6,
      deny: 1,
      hates_men: 5,
      fond: 5,
      futa: 8,
    });
    append_dirty_penalty(parts, state, { divider: 3 });
  });
  if (!result.passed) return 0;
  await train_message_b();
  const src = source_helpers(cid);
  const y = dirty_penalty({ divider: 3 });
  service_hp_drain(100); // `:66` → `SOURCE.ERB:428-430`
  const axes = service_play_axes('隔内裤摩擦'); // `:64` `SOURCE_SERVICE_PLAY, "内褲冲"`
  src.set(4, axes.sei); // 性行動
  src.set(5, axes.achieve); // 達成感
  src.set(8, y * 10); // 不潔 ← `:68`（`COM_ORDER_STAIN("Ｐ","手")*10`，本作走同族脏度助手）
  src.set(11, desire_addition()); // 欲情追加 ← `:69`（近似，见函数头注）
  src.set(13, 500); // 屈従 ← `:70`
  src.set(14, 100); // 逸脱 ← `:71`（本作 slot14）
  settle_mirrored_ejaculation(212, src);
  same_sex_exp(cid, era_flag.player, 4);
  love_exp(cid, 1);
  game.train.快乐经验 = 1;
  game.train.屈服刻印结算 = 2; // `:37` `CALL SAMEN_CHECK`
  return 1;
}

// —— 213 奉仕舐陰（AM 98 `COMF/COMF98_奉仕クンニ.ERB`）——

async function com213() {
  const cid = era_flag.target;
  // 实行值门：AM `@COM_ORDER_COM98`（`COMF98:177-230`）阈值 **30**（`:230`）。
  //   套件镜像同族 com31（AM 91 口交(奴)，被刺激方同为 PLAYER 的阴部）。
  //   AM 独有的 `TALENT:掃除中毒 +15`（`:214-217`）/ `COND("合意：お掃除") +10`
  //   （`:218-221`）本作无对应 ⇒ 未落；`TALENT:男性 +10`（`:223-227`）可落。
  const result = await service_order('侍奉舔阴', 30, (parts, state) => {
    append_service_judge(parts, state, {
      lust: 1,
      service: 4,
      poison: 3,
      pleasure_mark: 1,
      dirty: {},
    });
    common_service_modifiers(parts, state, {
      lust_multiplier: 1,
      shame: 1,
      clean: 1,
      disgust: 3,
      devoted: 6,
      deny: 1,
      hates_men: 12,
      fond: 5,
      futa: 8,
    });
    // `:223-227` `IF TALENT:男性 → LOCAL += 10`
    if (target_talent(122))
      append_term(parts, state, name_of('talentname', 122), 10);
    append_dirty_penalty(parts, state, {});
  });
  if (!result.passed) return 0;
  await train_message_b();
  const src = source_helpers(cid);
  const y = dirty_penalty({});
  service_hp_drain(100); // `:43` → `SOURCE.ERB:425-427`
  const axes = service_play_axes('侍奉舔阴'); // `:41` `SOURCE_SERVICE_PLAY, "奉仕舐陰"`
  src.set(4, axes.sei);
  src.set(5, axes.achieve);
  src.set(8, y * 100 + 100); // 不潔 ← `:45`（`COM_ORDER_STAIN("Ｖ","Ｍ")*100 + 100`）
  src.set(11, desire_addition()); // 欲情追加 ← `:46`
  src.set(13, 1000); // 屈従 ← `:47`
  src.set(14, 500); // 逸脱 ← `:48`（本作 slot14）
  settle_mirrored_ejaculation(213, src);
  same_sex_exp(cid, era_flag.player, 7);
  love_exp(cid, 1);
  game.train.快乐经验 = 1;
  game.train.屈服刻印结算 = 2; // `:27` `CALL SAMEN_CHECK`
  return 1;
}

// —— 214 尻素股（AM 101 `COMF/COMF101_尻コキ.ERB`）——

async function com214() {
  const cid = era_flag.target;
  // 实行值门：AM `@COM_ORDER_COM101`（`COMF101:129-172`）阈值 **20**（`:172`）。
  //   套件镜像同族 com33（AM 93 素股）。AM 独有的 `TEQUIP:媚薬 → LOCAL += 6`
  //   （`:166-169`）可落（本作 `tequip:51 媚药`）。
  const result = await service_order('臀部素股', 20, (parts, state) => {
    append_service_judge(parts, state, {
      lust: 2,
      service: 4,
      poison: 1,
      pleasure_mark: 2,
      dirty: { divider: 3 },
    });
    common_service_modifiers(parts, state, {
      lust_multiplier: 3,
      shame: 1,
      deny: 3,
      hates_men: 7,
      fond: 3,
      futa: 8,
    });
    if (target_tequip(51)) append_term(parts, state, '媚药', 6); // `:166-169`
    append_dirty_penalty(parts, state, { divider: 3 });
  });
  if (!result.passed) return 0;
  await train_message_b();
  const src = source_helpers(cid);
  const axes = service_play_axes('臀部素股');
  src.set(4, axes.sei);
  src.set(5, axes.achieve);
  // `:33-40` 没有 `SOURCE_DOWNBASE_HP` ⇒ **不扣体力/气力**（AM 行为，见头注）
  src.set(11, desire_addition()); // 欲情追加 ← `:36`
  src.set(13, 1200); // 屈従 ← `:37`
  src.set(14, 50); // 逸脱 ← `:38`（本作 slot14）
  settle_mirrored_ejaculation(214, src);
  same_sex_exp(cid, era_flag.player, 6);
  love_exp(cid, 1);
  game.train.快乐经验 = 1;
  game.train.屈服刻印结算 = 2; // `:25` `CALL SAMEN_CHECK`
  return 1;
}

// —— 209-214 的可用性检查（AM `@COM_ABLE##`，逐条对号；早退序照 AM）——

/**
 * 209 ← AM `@COM_ABLE10`（`COMABLE_000_029_愛撫.ERB:128-141`）
 *
 * 逐行对照：
 *   `:130` `SIF COMABLE_DEF(10) → 拒` —— 公共层，本作由 train-loop 的
 *          `scan_usable_commands` / `play-limit.js` / `restraint.js` 承载
 *          （本文件各 able 的通行写法是在头部落 `tflag:899 失神` 一条，
 *           与 `com30` 等 30-38 一致）。
 *   `:133` `SIF !CHECK_CLO("Ｖ露出可") → 拒` —— **未落**：本作无 `CHECK_CLO`
 *          服装门体系（与 `com-bath.js:853-854` 同款记档）。
 *   `:136` `SIF COND("指の使用", PLAYER) == 0 → 拒` —— **未落**：判的是
 *          **调教者**的手（`COND` 真身在 `TRAIN/FUNCTION.ERB:1485-1488`，
 *          读 `TEQUIP:ARG:拘束` 的 bit20），而本作 `restraint.js:298-311` 的
 *          `limb_state` 只覆盖**对象**侧、调教者侧从无写点（`restraint.js:420-422`
 *          的记档：写成调教者侧的门会**永不触发**）⇒ 不写死门，记档。
 *   `:139` `SIF PENIS(TARGET) == 0 → 拒` —— **本条是方向的关键**：要的是
 *          **对象**有阴茎 ✓ 已落。
 * @returns {Promise<number>} 1 / 0
 */
async function able209() {
  if (passout_state.get() > 0) return deny('对方正失神着'); // 失神中
  if (!has_penis(era_flag.target)) return deny('对方没有阴茎'); // `:139`
  return 1;
}

/**
 * 210 ← AM `@COM_ABLE11`（`COMABLE_000_029_愛撫.ERB:143-162`）
 *   `:148` `SIF TALENT:PLAYER:男性 → 拒`（调教者是男人就没有胸）✓
 *   `:151` `COND("指の使用", PLAYER) == 0` —— 同 209，未落（记档）
 *   `:154` `SIF COND("貧乳", PLAYER) → 拒` → 本作 **`talent:109 贫乳`** ✓
 *          （号源：`com32` 的口上按 `target_talent(109)` 走「没多少的胸部」支，
 *            见 `train_message_b_32`）
 *   `:157` `!CHECK_CLO("Ｖ露出可")` —— 未落（记档）
 *   `:160` `SIF PENIS(TARGET) == 0 → 拒` ✓
 */
async function able210() {
  if (passout_state.get() > 0) return deny('对方正失神着');
  if (player_talent(122)) return deny('调教者是男人，没有胸'); // `:148` 调教者是男人
  if (player_talent(109) || player_talent(116)) return deny('你的胸部太小，夹不住'); // `:154` 调教者贫乳或绝壁
  if (!has_penis(era_flag.target)) return deny('对方没有阴茎'); // `:160`
  return 1;
}

/**
 * 211 ← AM `@COM_ABLE12`（`COMABLE_000_029_愛撫.ERB:164-174`）
 *   `:169` `!CHECK_CLO("Ｖ露出可")` —— 未落（记档）
 *   `:172` `SIF PENIS(TARGET) == 0 && ABL:受虐属性 < 2 → 拒` ✓
 *          ⚠ 尺度：AM 的 `ABL:受虐属性` 是 0-10，本作 `abl:21 抖M气质` 是 0-5
 *            ⇒ AM 的 `< 2` 按同比例取 **`< 1`**（取整口径同 `com-bath.js:196-198`）。
 */
async function able211() {
  if (passout_state.get() > 0) return deny('对方正失神着');
  if (!has_penis(era_flag.target) && target_abl(21) < 1)
    return deny('对方没有阴茎，也不爱受虐'); // `:172`
  return 1;
}

/**
 * 212 ← AM `@COM_ABLE97`（`COMABLE_090_119_奉仕.ERB:144-160`）
 *   `:149` `SIF CHECK_CLO("内褲冲") == 0 → 拒`（必须穿着「可用于内褲冲」的
 *          内裤）—— **未落**：本作无 `CHECK_CLO` 服装门体系；本作
 *          `com-cloth.js` 只管穿脱、没有「内裤能否用于内褲冲」这类属性
 *          （`grep CHECK_CLO` 在本作零命中，同 `com-bath.js:853-854` 记档）。
 *   `:152` `SIF PENIS(PLAYER) == 0 → 拒` ✓
 *   `:156` `SIF COND("脚が無い") → 拒`（拉米亚等无腿者）—— **未落**：本作
 *          没有该种族（`com-sex.js:1355` 同款记档：「`NameList.yml:2131`
 *          只是个名字」）。
 *   `:159-160` `CALL COM_ORDER_COM97, 1` —— **未落**（头注 ③），阈值 20 落在
 *          本函数体内的 `service_order` 上（同族 30/31/33 的既有分工）。
 */
async function able212() {
  if (passout_state.get() > 0) return deny('对方正失神着');
  if (!player_has_rod()) return deny('调教者得是男性/扶她或持有假阳具'); // `:152`
  const cid = era_flag.target;
  if (check_clo(cid, '着衣系统')) {
    if (
      !check_clo(cid, '内裤') &&
      !(had_train_entry_panty(cid) && (era.get(`cflag:${cid}:43`) || 0) >= 0)
    ) {
      return deny('身上与手边都没有完整内裤');
    }
  }
  return 1;
}

/**
 * 213 ← AM `@COM_ABLE98`（`COMABLE_090_119_奉仕.ERB:163-175`）
 *   `:168` `SIF TALENT:PLAYER:男性 → 拒` ✓
 *   `:171` `SIF TEQUIP:口枷 → 拒` → 本作 **`tequip:45 口塞`** ✓
 *          （号源：AM 的 口枷 在本作即 45 口塞，`com31`/`com32` 的 able
 *            都用 `target_tequip(45)` 作口部装备门）
 *   `:174` `CALL COM_ORDER_COM98, 1` —— **未落**（头注 ③），阈值 30 落在
 *          `service_order` 上。
 */
async function able213() {
  if (passout_state.get() > 0) return deny('对方正失神着');
  if (player_talent(122)) return deny('调教者是男人，做不了'); // `:168`
  if (target_tequip(45)) return deny('对方嘴上戴着口枷'); // `:171`
  return 1;
}

/**
 * 214 ← AM `@COM_ABLE101`（`COMABLE_090_119_奉仕.ERB:205-214`）
 *   `:210` `SIF PENIS(PLAYER) == 0 → 拒` ✓
 *   `:213` `CALL COM_ORDER_COM101, 1` —— **未落**（头注 ③），阈值 20 落在
 *          `service_order` 上。
 */
async function able214() {
  if (passout_state.get() > 0) return deny('对方正失神着');
  if (!player_has_rod()) return deny('调教者得是男性/扶她或持有假阳具'); // `:210`
  return 1;
}

// —— 209-214 的一行通用口上（译自 AM `@TRAIN_MESSAGE_COM##` 的主干语义）——

/** 209 ← AM `@TRAIN_MESSAGE_COM10`（`COMF10:90-118` 的 `ELSE` 支主干） */
async function message_b209() {
  const t = target_name();
  const p = player_name();
  era.print(`${p}将${t}的阴茎握在手中、用沾满前列液的手有节奏地撸动着……`);
}

/** 210 ← AM `@TRAIN_MESSAGE_COM11`（`COMF11:68-75` 的 `ELSE` 支主干） */
async function message_b210() {
  const t = target_name();
  const p = player_name();
  era.print(`${p}用胸部将${t}那挺立的阴茎夹住、开始摩擦侍奉起来……`);
}

/**
 * 211 ← AM `@TRAIN_MESSAGE_COM12`（`COMF12:55-69` 的**两支**都要）
 *
 * ```erb
 * :55 PRINTFORM %CALLNAME:PLAYER%將%CALLNAME:TARGET%的
 * :56 IF PENIS(TARGET)
 * :57     PRINTFORMW …的陰莖用柔軟的双脚輕輕服侍着……      ; ← 有那根
 * :58 ELSE
 * :67 ELSE
 * :68     PRINTFORMW 的股間用双脚溫柔的侍奉着……            ; ← 没有那根
 * ```
 *
 * ⚠ **2026-10-20 修·操作者拍板 C**：原先本函数**无条件**写「…的阴茎…」——
 *   而 `able211`（照 AM `@COM_ABLE12:172`）**允许「没有那根 + 抖M≥1」**的对象进来
 *   （`:2499-2503`），于是玛奥这类女性对象点了就打印「她的阴茎」⇒ 出戏。
 *   现在按 AM 的两支分流；女性支按操作者要求写成「足底刮阴」三档
 *   （档位取 `abl:21 抖M气质` 0-5，与 211 的達成感表同源）。
 *   台词总表见 `_port/out/211-台词总表.md`（供操作者审阅）。
 */
async function message_b211() {
  const t = target_name();
  const p = player_name();
  if (has_penis(era_flag.target)) {
    era.print(`${p}将${t}的阴茎用柔软的双脚轻轻服侍着……`);
    return;
  }
  // —— 女性支（AM `:68` 的 ELSE 支；本作按抖M分三档）——
  const maso = target_abl(21); // 0-5
  if (maso <= 1) {
    era.print(`${p}的脚心贴住${t}的胯间、顺着那道缝来回蹭着……`);
  } else if (maso <= 3) {
    era.print(`${p}用脚趾撩开${t}的软肉、脚心压着最敏感的地方慢慢碾着……`);
  } else {
    era.print(`${t}自己把腰往${p}的脚心里送、腿根一下下地颤着……`);
  }
}

/** 212 ← AM `@TRAIN_MESSAGE_COM97`（`COMF97:196-217` 的 `ELSE` 支主干） */
async function message_b212() {
  const cid = era_flag.target;
  const t = target_name();
  const p = player_name();
  const rod = player_rod_label('假阳具');
  if (check_clo(cid, '着衣系统')) {
    if (check_clo(cid, '内裤')) {
      if (check_clo(cid, '裙') || check_clo(cid, '连体裙')) {
        era.print(
          `${t}微微掀起裙摆，将还带着体温的内裤从腿间褪下，裹住${p}那${rod}来回撸动起来……`,
        );
      } else if (check_clo(cid, '裤') || check_clo(cid, '连体裤')) {
        era.print(
          `${t}先褪下外裤，再把贴身内裤退到脚踝取下，裹住${p}那${rod}来回撸动起来……`,
        );
      } else {
        era.print(
          `${t}顺着胯骨将贴身内裤直接滑落取下，裹住${p}那${rod}来回撸动起来……`,
        );
      }
    } else {
      era.print(
        `${t}伸手拾起方才脱在一旁、还留着余温的内裤，裹住${p}那${rod}来回撸动起来……`,
      );
    }
    return;
  }
  era.print(
    `${t}将刚刚脱下、还残留着热意的内裤裹住${p}那${rod}、噗嗤噗嗤地撸动起来……`,
  );
}

/** 213 ← AM `@TRAIN_MESSAGE_COM98`（`COMF98:119-170` 的 `ELSE` 支主干） */
async function message_b213() {
  const t = target_name();
  const p = player_name();
  era.print(`${t}将脸慢慢贴近${p}的胯间、用舌头仔细地舔舐起来……`);
}

/**
 * 214 ← AM `@TRAIN_MESSAGE_COM101`（`COMF101:103-127` 的 `ELSE` 支主干）
 *
 * ⚠ **旁白方向按操作者 2026-10-19 拍板改写**（不是移植笔误、也不是照抄）：
 *   AM 把 101 归在「90-119番,**奉仕系**指令」（`CSV/TRAIN.CSV:84`），
 *   且本条的结算走 `SAMEN_CHECK_PLAYER`（被刺激方 = **调教者**，见 `:2213-2217`）；
 *   但 AM 原句的主语写的是 PLAYER（`COMF101:104,121`
 *   `%CALLNAME:PLAYER%將%CALLNAME:TARGET%的…压在%TEXT_PENIS%上、用尻肉夹着開始了腰振…`）。
 *   两读都成立（谁动腰 / 谁出尻肉），操作者选「**她主动用尻肉伺候你**」⇒ 旁白改为以对象为主语。
 *   回滚点：本函数一行（恢复成 `p` 作主语即可）。
 */
async function message_b214() {
  const t = target_name();
  const p = player_name();
  era.print(`${t}将臀部贴上来、用尻肉夹住${p}的${player_rod_label('假阳具')}、自己摆动起腰肢……`);
}

for (const [id, fn] of [
  [209, com209],
  [210, com210],
  [211, com211],
  [212, com212],
  [213, com213],
  [214, com214],
])
  com_family.register(id, fn);

for (const [id, fn] of [
  [209, able209],
  [210, able210],
  [211, able211],
  [212, able212],
  [213, able213],
  [214, able214],
])
  com_able_family.register(id, fn);

for (const [id, fn] of [
  [209, message_b209],
  [210, message_b210],
  [211, message_b211],
  [212, message_b212],
  [213, message_b213],
  [214, message_b214],
])
  train_message_b_family.register(id, fn);

for (const id of [209, 210, 211, 212, 213, 214])
  train_message_a_family.register(id, no_message_a);

module.exports = { times };
