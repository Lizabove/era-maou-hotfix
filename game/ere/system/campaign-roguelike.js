const era = require('#/era-electron');
const { register_handler } = require('#/system/event-bus-lite');
const { log_caught_error } = require('#/utils/safe-catch');

/**
 * 远征猎场（向着世界之外）10 阶梯推荐等级与首领等级配置
 * 战役 1 ~ 10 依次对应 Lv.50 ~ Lv.500（每阶 +50 级，必须通关前一阶方可解锁下一阶）
 */
const CAMPAIGN_RECOMMENDED_LV = {
  1: 50,
  2: 100,
  3: 150,
  4: 200,
  5: 250,
  6: 300,
  7: 350,
  8: 400,
  9: 450,
  10: 500,
};

const CAMPAIGN_STAGE_NAMES = {
  1: '《赤森谜路》',
  2: '《银翼修道院》',
  3: '《黄金沙海后宫》',
  4: '《星辉魔导塔》',
  5: '《古树圣所》',
  6: '《塞壬珊瑚殿》',
  7: '《鸦阁血堡》',
  8: '《白龙脊要塞》',
  9: '《天界浮空城》',
  10: '《星界英灵殿》',
};

/**
 * 存档槽位约定（挂在魔王 Master cflag:0:* 上，零污染全局 CSV）：
 * - cflag:0:9380 : 已通关的最高远征猎场编号（0 ~ 10，保留旧档兼容）
 * - cflag:0:9381 : 已首通抓获唯一首领的猎场位掩码（bit 1..10）
 * - cflag:0:9382 : 当前远征轮次已选的【深渊赐福】位掩码（bits 0..15 对应 16 种赐福）
 * - cflag:0:9383 : 当前远征轮次已选过赐福的层数位掩码（bits 1..6 对应第 1~6 层）
 * - cflag:0:9384 : 露露姆「初次征服人间界·向着世界之外」首访引导剧情已读标记（0/1）
 * - cflag:0:9397 : 实际已通关远征猎场位掩码（bit 1..10，支持自由跳图且兼容旧档 9380）
 */
const SLOT_MAX_CLEARED_STAGE = 9380;
const SLOT_BOSS_CAPTURED_MASK = 9381;
const SLOT_ACTIVE_BLESSING_MASK = 9382;
const SLOT_FLOOR_CHOSEN_MASK = 9383;
const SLOT_LULUM_INTRO_SEEN = 9384;
const SLOT_CLEARED_STAGE_MASK = 9397;

/**
 * 四大肉鸽流派定义与 2件套 / 3件套共鸣效果
 */
const ROGUELIKE_ARCHETYPES = {
  berserk: {
    id: 'berserk',
    name: '狂战破军',
    set2_name: '【破军之势（2件共鸣）】',
    set2_desc: '远征全队最终伤害额外 +25%，攻击力额外 +15%',
    set3_name: '【弑神狂潮（3件共鸣）】',
    set3_desc: '每次攻击后追加 1 道深渊剑气，直接额外斩杀敌军 25% 兵力并重创首领',
  },
  fortress: {
    id: 'fortress',
    name: '不朽铁壁',
    set2_name: '【铁壁战阵（2件共鸣）】',
    set2_desc: '远征全队受到的体力与气力伤害额外降低 25%',
    set3_name: '【不朽神躯（3件共鸣）】',
    set3_desc: '每回合自动恢复 18% 体力与气力，且将全队 45% 防御力附加至攻击力',
  },
  succubus: {
    id: 'succubus',
    name: '魅魔蚀心',
    set2_name: '【靡丽领域（2件共鸣）】',
    set2_desc: '异界守军全属性再降 18%，我方战技气力消耗降低 30%',
    set3_name: '【万魔臣服（3件共鸣）】',
    set3_desc: '开战首回合直接魅惑瓦解 35% 异界守军兵力，并转化恢复我方体力气力',
  },
  sovereign: {
    id: 'sovereign',
    name: '魔王契约',
    set2_name: '【王权加持（2件共鸣）】',
    set2_desc: '远征全队攻防全属性额外 +25%',
    set3_name: '【深渊主宰（3件共鸣）】',
    set3_desc: '全队最终伤害 ×1.45、受伤 ×0.65，且通关金币与经验奖励翻倍',
  },
};

/**
 * 16 种深渊赐福（4 大流派 × 4 种赐福）
 */
const ROGUELIKE_BLESSINGS = [
  // 0..3: ⚔️ 狂战破军
  {
    id: 0,
    code: 'berserk_bloodblade',
    archetype: 'berserk',
    name: '【嗜血魔刃】',
    short: '伤害+35%/吸血20%',
    desc: '远征全队造成伤害提升 35%，每次攻击命中后恢复自身 20% 最大体力。',
  },
  {
    id: 1,
    code: 'berserk_gale',
    archetype: 'berserk',
    name: '【疾风连斩】',
    short: '攻击+30%/必抢先手/连击+1',
    desc: '远征全队攻击力提升 30%，每回合必定抢夺先手（速度+25），且额外追加 1 次斩击。',
  },
  {
    id: 2,
    code: 'berserk_sunder',
    archetype: 'berserk',
    name: '【深渊破甲】',
    short: '无视守军35%防御/对首领伤害+45%',
    desc: '攻击直接贯穿异界守军 35% 防御力，且对各层精英与首领（Boss）伤害额外提升 45%。',
  },
  {
    id: 3,
    code: 'berserk_desperate',
    archetype: 'berserk',
    name: '【背水神威】',
    short: '攻防+25%/半血狂怒1.7倍伤',
    desc: '全队攻防提升 25%；当体力低于 60% 时激发狂怒，伤害提升至 1.7 倍且受伤减半。',
  },
  // 4..7: 🛡️ 不朽铁壁
  {
    id: 4,
    code: 'fortress_dragonscale',
    archetype: 'fortress',
    name: '【古龙鳞障】',
    short: '防御+40%/全减伤35%',
    desc: '远征全队防御力提升 40%，受到异界守军的体力与气力伤害降低 35%。',
  },
  {
    id: 5,
    code: 'fortress_thorns',
    archetype: 'fortress',
    name: '【荆棘魔甲】',
    short: '防御+25%/受击反震斩杀守军',
    desc: '防御力提升 25%；守军每次攻击我方时，会受到强力荆棘反震，直接震死 2~5 名进攻守军！',
  },
  {
    id: 6,
    code: 'fortress_fountain',
    archetype: 'fortress',
    name: '【丰饶圣泉】',
    short: '立即回满65%体力气力/战后回复40%',
    desc: '选定当场恢复远征队 65% 最大体力与气力，且每层战斗结束后自动恢复 40% 体力与气力。',
    immediate_heal: 0.65,
  },
  {
    id: 7,
    code: 'fortress_aegis',
    archetype: 'fortress',
    name: '【不灭圣盾】',
    short: '免疫陷阱与减益/致命伤锁血不败',
    desc: '免疫异界迷宫内一切陷阱伤害与能力下降，且遭受致命伤害时触发圣盾保留 600 点体力不败退。',
  },
  // 8..11: 🔮 魅魔蚀心
  {
    id: 8,
    code: 'succubus_mist',
    archetype: 'succubus',
    name: '【催淫魔雾】',
    short: '开战削弱敌军30%攻防/回气力35%',
    desc: '开战即释放粉色魔雾，令全体异界守军攻击与防御下降 30%，并当场恢复我方 35% 气力。',
    immediate_mp_heal: 0.35,
  },
  {
    id: 9,
    code: 'succubus_drain',
    archetype: 'succubus',
    name: '【吸精夺魄】',
    short: '攻击吸取气力20%/伤害+35%',
    desc: '每次攻击吸取异界守军精气，恢复我方 20% 最大气力，且将充沛气力转化为 +35% 额外伤害。',
  },
  {
    id: 10,
    code: 'succubus_devotion',
    archetype: 'succubus',
    name: '【背德欢愉】',
    short: '陷落/高顺从奴隶全属性+50%',
    desc: '将对魔王的爱欲化为战力：远征奴隶若已陷落（爱慕/淫乱）或顺从≥3，全队攻防直接提升 50%！',
  },
  {
    id: 11,
    code: 'succubus_charm',
    archetype: 'succubus',
    name: '【深渊魅惑】',
    short: '每回合魅惑守军自相残杀削减40%兵力',
    desc: '战斗中每回合释放魅惑魔眼，令整列异界守军陷入狂乱自相残杀，直接削减 40% 兵力！',
  },
  // 12..15: 👑 魔王契约
  {
    id: 12,
    code: 'sovereign_giantslayer',
    archetype: 'sovereign',
    name: '【越级征伐】',
    short: '跨级挑战攻防+60%/减伤40%',
    desc: '当远征队员等级不超过猎场推荐等级时，激发越级征伐神威：全队攻防与伤害 +60%、受伤降低 40%！',
  },
  {
    id: 13,
    code: 'sovereign_grail',
    archetype: 'sovereign',
    name: '【万象圣杯】',
    short: '每持1枚赐福攻防+14%/立即回血50%',
    desc: '立即恢复 50% 体力与气力；当前已持有的每枚深渊赐福，使全队攻防再额外叠加 +14%！',
    immediate_heal: 0.5,
  },
  {
    id: 14,
    code: 'sovereign_majesty',
    archetype: 'sovereign',
    name: '【魔王军威】',
    short: '附加魔王等级与威望面板/攻防+30%',
    desc: '魔王亲赐军威加持，远征全队攻防直接附加（魔王等级×4 + 魔王威望×3）点固定值，并再提升 30%！',
  },
  {
    id: 15,
    code: 'sovereign_plunder',
    archetype: 'sovereign',
    name: '【黄金掠夺令】',
    short: '全队攻防+25%/远征金币与经验+75%',
    desc: '全队攻防提升 25%，且每层踏破与通关结算获得的金币，战斗经验与素质觉醒率提升 75%！',
  },
];

function get_max_cleared_campaign() {
  return Number(era.get(`cflag:0:${SLOT_MAX_CLEARED_STAGE}`) || 0);
}

/**
 * 读取实际已通关的远征猎场位掩码（bit 1..10）：
 * - 新档/通关写入后优先使用 cflag:0:9397，跳图通关不会误标未打过的低阶图；
 * - 若 9397 为 0 但旧档或单测已写 cflag:0:9380 > 0，则兼容回退为 1..9380 连续位。
 */
function get_cleared_campaign_mask() {
  const raw_mask = Number(era.get(`cflag:0:${SLOT_CLEARED_STAGE_MASK}`) || 0) & 0x7fe;
  const boss_mask = Number(era.get(`cflag:0:${SLOT_BOSS_CAPTURED_MASK}`) || 0) & 0x7fe;
  if (raw_mask > 0) {
    return raw_mask | boss_mask;
  }
  const legacy_max = Math.max(0, Math.min(10, get_max_cleared_campaign()));
  if (legacy_max > 0) {
    const legacy_bits = ((1 << (legacy_max + 1)) - 2) & 0x7fe;
    return legacy_bits | boss_mask;
  }
  return boss_mask;
}

function is_campaign_cleared(stage) {
  const s = Number(stage);
  if (s < 1 || s > 10) return false;
  return (get_cleared_campaign_mask() & (1 << s)) !== 0;
}

function get_cleared_campaign_count() {
  const mask = get_cleared_campaign_mask();
  let cnt = 0;
  for (let s = 1; s <= 10; s += 1) {
    if ((mask & (1 << s)) !== 0) cnt += 1;
  }
  return cnt;
}

function get_campaign_realm_req_text(stage) {
  const s = Number(stage);
  if (s >= 9) return '需征服天界';
  if (s >= 7) return '需征服龙之山';
  if (s >= 4) return '需征服精灵界';
  return '征服人间界即开放';
}

function set_max_cleared_campaign(stage) {
  const s = Number(stage);
  if (s >= 1 && s <= 10) {
    const next_mask = (get_cleared_campaign_mask() | (1 << s)) & 0x7fe;
    era.set(`cflag:0:${SLOT_CLEARED_STAGE_MASK}`, next_mask);
  }
  const cur = get_max_cleared_campaign();
  if (s > cur) {
    era.set(`cflag:0:${SLOT_MAX_CLEARED_STAGE}`, s);
  }
}

function is_campaign_unlocked(stage) {
  const s = Number(stage);
  if (s <= 1) return true;
  // v1.0.9+ 放开 1->10 顺序锁，保留四界进度锁：
  // 图 1~3 人间界即开放；图 4~6 需征服精灵界(flag:87)；图 7~8 需征服龙之山(flag:89)；图 9~10 需征服天界(flag:91)
  if (Number(era.get('cflag:0:9') || 0) > 0 && Number(era.get('flag:82') || 0) !== 0) {
    if (s >= 4 && Number(era.get('flag:87') || 0) === 0) return false;
    if (s >= 7 && Number(era.get('flag:89') || 0) === 0) return false;
    if (s >= 9 && Number(era.get('flag:91') || 0) === 0) return false;
  }
  return true;
}

function is_campaign_boss_captured(stage) {
  const mask = Number(era.get(`cflag:0:${SLOT_BOSS_CAPTURED_MASK}`) || 0);
  return (mask & (1 << Number(stage))) !== 0;
}

function mark_campaign_boss_captured(stage) {
  const mask = Number(era.get(`cflag:0:${SLOT_BOSS_CAPTURED_MASK}`) || 0);
  era.set(`cflag:0:${SLOT_BOSS_CAPTURED_MASK}`, mask | (1 << Number(stage)));
}

function get_active_blessing_mask() {
  return Number(era.get(`cflag:0:${SLOT_ACTIVE_BLESSING_MASK}`) || 0);
}

function set_active_blessing_mask(mask) {
  era.set(`cflag:0:${SLOT_ACTIVE_BLESSING_MASK}`, Number(mask) || 0);
}

function get_floor_chosen_mask() {
  return Number(era.get(`cflag:0:${SLOT_FLOOR_CHOSEN_MASK}`) || 0);
}

function set_floor_chosen_mask(mask) {
  era.set(`cflag:0:${SLOT_FLOOR_CHOSEN_MASK}`, Number(mask) || 0);
}

function reset_roguelike_run() {
  set_active_blessing_mask(0);
  set_floor_chosen_mask(0);
}

function get_active_blessings() {
  const mask = get_active_blessing_mask();
  return ROGUELIKE_BLESSINGS.filter((b) => (mask & (1 << b.id)) !== 0);
}

function get_archetype_counts() {
  const active = get_active_blessings();
  const counts = {
    berserk: 0,
    fortress: 0,
    succubus: 0,
    sovereign: 0,
  };
  for (const b of active) {
    if (counts[b.archetype] !== undefined) {
      counts[b.archetype] += 1;
    }
  }
  return counts;
}

function get_active_synergies() {
  const counts = get_archetype_counts();
  const list = [];
  for (const key of Object.keys(ROGUELIKE_ARCHETYPES)) {
    const arch = ROGUELIKE_ARCHETYPES[key];
    const c = counts[key] || 0;
    if (c >= 2) {
      list.push({
        archetype: key,
        tier: 2,
        name: arch.set2_name,
        desc: arch.set2_desc,
      });
    }
    if (c >= 3) {
      list.push({
        archetype: key,
        tier: 3,
        name: arch.set3_name,
        desc: arch.set3_desc,
      });
    }
  }
  return list;
}

function find_expedition_members() {
  if (typeof era.getAddedCharacters === 'function') {
    return era
      .getAddedCharacters()
      .filter((cid) => cid > 0 && Number(era.get(`cflag:${cid}:1`) || 0) === 12);
  }
  const total = Number(era.get('flag:24') || 0);
  const members = [];
  for (let cid = 1; cid < total; cid += 1) {
    if (Number(era.get(`cflag:${cid}:1`) || 0) === 12) {
      members.push(cid);
    }
  }
  return members;
}

function apply_immediate_blessing_effect(blessing) {
  if (!blessing) return;
  const members = find_expedition_members();
  if (!members.length) return;
  if (blessing.immediate_heal) {
    for (const cid of members) {
      const max_hp = Number(era.get(`maxbase:${cid}:0`) || 1000);
      const max_mp = Number(era.get(`maxbase:${cid}:1`) || 500);
      const cur_hp = Number(era.get(`base:${cid}:0`) || 0);
      const cur_mp = Number(era.get(`base:${cid}:1`) || 0);
      era.set(
        `base:${cid}:0`,
        Math.min(max_hp, cur_hp + Math.floor(max_hp * blessing.immediate_heal)),
      );
      era.set(
        `base:${cid}:1`,
        Math.min(max_mp, cur_mp + Math.floor(max_mp * blessing.immediate_heal)),
      );
    }
  } else if (blessing.immediate_mp_heal) {
    for (const cid of members) {
      const max_mp = Number(era.get(`maxbase:${cid}:1`) || 500);
      const cur_mp = Number(era.get(`base:${cid}:1`) || 0);
      era.set(
        `base:${cid}:1`,
        Math.min(
          max_mp,
          cur_mp + Math.floor(max_mp * blessing.immediate_mp_heal),
        ),
      );
    }
  }
}

/**
 * 在远征每一层（1 ~ 6 层）触发「深渊赐福 · 3选1 深渊构筑」
 * @param {number} floor 当前层数 (1..6)
 * @param {function(number):number} [rand_fn] 随机函数
 */
async function prompt_floor_blessing_choice(floor, rand_fn) {
  const f = Math.max(1, Math.min(6, Number(floor) || 1));
  const floor_mask = get_floor_chosen_mask();
  if ((floor_mask & (1 << f)) !== 0) {
    return null;
  }

  const mask = get_active_blessing_mask();
  const available = ROGUELIKE_BLESSINGS.filter((b) => (mask & (1 << b.id)) === 0);
  if (available.length === 0) {
    set_floor_chosen_mask(floor_mask | (1 << f));
    return null;
  }

  const rng =
    typeof rand_fn === 'function'
      ? rand_fn
      : (n) => Math.floor(Math.random() * n);

  // 抽取最多 3 个不重复的候选赐福
  const pool = [...available];
  const choices = [];
  while (choices.length < 3 && pool.length > 0) {
    const idx = Math.max(0, Math.min(pool.length - 1, rng(pool.length)));
    choices.push(pool.splice(idx, 1)[0]);
  }

  const counts = get_archetype_counts();
  era.drawLine();
  await era.printAndWait(
    `✦ 【深渊回响 / 第 ${f} / 6 层深渊赐福（三选一）】 ✦`,
  );
  era.print(
    '异界裂隙中涌现出三道深渊权能结晶！请选择一项赐福烙印在远征队身上（凑齐同流派 2 / 3 件可激活强力套装共鸣）：',
  );

  for (let i = 0; i < choices.length; i += 1) {
    const b = choices[i];
    const arch = ROGUELIKE_ARCHETYPES[b.archetype];
    const cur_count = counts[b.archetype] || 0;
    const next_count = cur_count + 1;
    let resonance_hint = `（当前流派 ${cur_count} 件`;
    if (next_count === 2) {
      resonance_hint += ` ➔ 选定即激活 2件共鸣${arch.set2_name}！）`;
    } else if (next_count === 3) {
      resonance_hint += ` ➔ 选定即激活 3件终极共鸣${arch.set3_name}！）`;
    } else {
      resonance_hint += '）';
    }
    era.printButton(
      `${arch.name} · ${b.name} ${b.short} ${resonance_hint}`,
      i + 1,
    );
    era.print(`    └ ${b.desc}`);
  }
  era.drawLine();

  const sel = Number(await era.input());
  const picked_idx =
    sel >= 1 && sel <= choices.length ? sel - 1 : 0;
  const picked = choices[picked_idx];

  const new_mask = mask | (1 << picked.id);
  set_active_blessing_mask(new_mask);
  set_floor_chosen_mask(floor_mask | (1 << f));
  apply_immediate_blessing_effect(picked);

  const arch = ROGUELIKE_ARCHETYPES[picked.archetype];
  const new_counts = get_archetype_counts();
  await era.printAndWait(
    `获得了深渊赐福：${arch.name} · ${picked.name}！`,
  );
  if (new_counts[picked.archetype] === 2) {
    await era.printAndWait(
      `★ 流派共鸣觉醒！已凑齐 2 件【${arch.name}】，激活 ${arch.set2_name}：${arch.set2_desc}！`,
    );
  } else if (new_counts[picked.archetype] === 3) {
    await era.printAndWait(
      `★★ 终极流派共鸣觉醒！已凑齐 3 件【${arch.name}】，激活 ${arch.set3_name}：${arch.set3_desc}！`,
    );
  }

    // v0.9.3 次元远征飞艇（item:95）首层额外赠送 1 次深渊赐福刻印
  if (f === 1 && (era.get('item:95') || 0) > 0 && pool.length > 0) {
    const extra_picked = pool[0];
    set_active_blessing_mask(get_active_blessing_mask() | (1 << extra_picked.id));
    apply_immediate_blessing_effect(extra_picked);
    const ex_arch = ROGUELIKE_ARCHETYPES[extra_picked.archetype];
    await era.printAndWait(
      `【次元远征飞艇/首层双赐福】星界导流阵列额外为您刻印了第 2 道赐福：${ex_arch.name} · ${extra_picked.name}！`,
    );
  }
  return picked;
}

/**
 * 换日自主推进时，为当前层（1 ~ 6 层）自动择优烙印 1 项【深渊赐福】（零阻塞、优先凑齐同流派 2/3 件共鸣）。
 * @param {number} floor 当前层数 (1..6)
 * @param {function(number):number} [rand_fn] 随机函数
 */
function auto_pick_floor_blessing(floor, rand_fn, opts = {}) {
  const silent = Boolean(opts && opts.silent);
  const f = Math.max(1, Math.min(6, Number(floor) || 1));
  const floor_mask = get_floor_chosen_mask();
  if ((floor_mask & (1 << f)) !== 0) {
    return null;
  }

  const mask = get_active_blessing_mask();
  const available = ROGUELIKE_BLESSINGS.filter((b) => (mask & (1 << b.id)) === 0);
  if (available.length === 0) {
    set_floor_chosen_mask(floor_mask | (1 << f));
    return null;
  }

  const rng =
    typeof rand_fn === 'function'
      ? rand_fn
      : (n) => Math.floor(Math.random() * n);

  const pool = [...available];
  const choices = [];
  while (choices.length < 3 && pool.length > 0) {
    const idx = Math.max(0, Math.min(pool.length - 1, rng(pool.length)));
    choices.push(pool.splice(idx, 1)[0]);
  }

  // 智能优先选择已有流派件数最多的候选（更容易凑出 2 件 / 3 件共鸣）
  const counts = get_archetype_counts();
  choices.sort((a, b) => (counts[b.archetype] || 0) - (counts[a.archetype] || 0));
  const picked = choices[0];

  set_active_blessing_mask(mask | (1 << picked.id));
  set_floor_chosen_mask(floor_mask | (1 << f));
  apply_immediate_blessing_effect(picked);

  const arch = ROGUELIKE_ARCHETYPES[picked.archetype];
  const new_counts = get_archetype_counts();
  if (!silent) {
    era.print(
      ` ✦ [远征自动构筑 / 第 ${f} 层] 远征队汲取了深渊赐福：${arch.name} · ${picked.name}（${picked.short}）`,
    );
    if (new_counts[picked.archetype] === 2) {
      era.print(
        `   ★ 流派共鸣觉醒！已凑齐 2 件【${arch.name}】，激活 ${arch.set2_name}：${arch.set2_desc}`,
      );
    } else if (new_counts[picked.archetype] === 3) {
      era.print(
        `   ★★ 终极流派共鸣觉醒！已凑齐 3 件【${arch.name}】，激活 ${arch.set3_name}：${arch.set3_desc}`,
      );
    }
  }

  if (f === 1 && (era.get('item:95') || 0) > 0 && pool.length > 0) {
    const extra_picked = pool[0];
    set_active_blessing_mask(get_active_blessing_mask() | (1 << extra_picked.id));
    apply_immediate_blessing_effect(extra_picked);
    if (!silent) {
      const ex_arch = ROGUELIKE_ARCHETYPES[extra_picked.archetype];
      era.print(
        `   【次元远征飞艇/首层双赐福】额外刻印第 2 道赐福：${ex_arch.name} · ${extra_picked.name}`,
      );
    }
  }
  return picked;
}

/**
 * 计算当前远征队在战斗与探索中享有的全部深渊构筑加成
 * @param {number} [leader_cid] 远征队长角色 ID
 */
function get_active_roguelike_bonuses(leader_cid) {
  const mask = get_active_blessing_mask();
  const has = (id) => (mask & (1 << id)) !== 0;
  const counts = get_archetype_counts();
  const active_count = get_active_blessings().length;

  const campaign = Number(era.get('flag:400') || 1);
  const rec_lv = CAMPAIGN_RECOMMENDED_LV[campaign] || campaign * 50;
  const leader_lv =
    leader_cid > 0 ? Number(era.get(`cflag:${leader_cid}:9`) || 1) : 1;

  let atk_mult = 1.0;
  let def_mult = 1.0;
  let flat_atk = 0;
  let flat_def = 0;
  let dmg_mult = 1.0;
  let boss_dmg_mult = 1.0;
  let taken_dmg_mult = 1.0;
  let enemy_stat_mult = 1.0;
  let armor_pierce = 0;
  let speed_bonus = 0;
  let extra_strikes = 0;
  let lifesteal_ratio = 0;
  let mp_leech_ratio = 0;
  let thorns_kill_min = 0;
  let thorns_kill_max = 0;
  let charm_cull_ratio = 0;
  let opening_cull_ratio = 0;
  let post_battle_heal_ratio = 0;
  let turn_regen_ratio = 0;
  let def_to_atk_ratio = 0;
  let trap_immune = false;
  let death_save_hp = 0;
  let desperate_fury = false;
  let reward_mult = 1.0;

  // 0: 嗜血魔刃（0.6.9 平衡校准：收敛乘区膨胀）
  if (has(0)) {
    dmg_mult *= 1.2;
    lifesteal_ratio += 0.12;
  }
  // 1: 疾风连斩
  if (has(1)) {
    atk_mult += 0.18;
    speed_bonus += 20;
    extra_strikes += 1;
  }
  // 2: 深渊破甲
  if (has(2)) {
    armor_pierce = Math.max(armor_pierce, 0.22);
    boss_dmg_mult *= 1.25;
  }
  // 3: 背水神威
  if (has(3)) {
    atk_mult += 0.15;
    def_mult += 0.15;
    desperate_fury = true;
  }
  // 4: 古龙鳞障
  if (has(4)) {
    def_mult += 0.25;
    taken_dmg_mult *= 0.78;
  }
  // 5: 荆棘魔甲
  if (has(5)) {
    def_mult += 0.18;
    thorns_kill_min += 1;
    thorns_kill_max += 3;
  }
  // 6: 丰饶圣泉
  if (has(6)) {
    post_battle_heal_ratio += 0.28;
  }
  // 7: 不灭圣盾
  if (has(7)) {
    trap_immune = true;
    death_save_hp = Math.max(death_save_hp, 600);
  }
  // 8: 催淫魔雾
  if (has(8)) {
    enemy_stat_mult *= 0.85;
  }
  // 9: 吸精夺魄
  if (has(9)) {
    mp_leech_ratio += 0.14;
    dmg_mult *= 1.18;
  }
  // 10: 背德欢愉
  if (has(10)) {
    let devoted = true;
    if (leader_cid > 0) {
      const love = Number(era.get(`talent:${leader_cid}:85`) || 0);
      const lewd = Number(era.get(`talent:${leader_cid}:76`) || 0);
      const obey = Number(era.get(`abl:${leader_cid}:10`) || 0);
      devoted = love !== 0 || lewd !== 0 || obey >= 3;
    }
    if (devoted) {
      atk_mult += 0.25;
      def_mult += 0.25;
    } else {
      atk_mult += 0.12;
      def_mult += 0.12;
    }
  }
  // 11: 深渊魅惑
  if (has(11)) {
    charm_cull_ratio = Math.max(charm_cull_ratio, 0.18);
  }
  // 12: 越级征伐
  if (has(12)) {
    if (leader_lv <= rec_lv + 20) {
      atk_mult += 0.28;
      def_mult += 0.28;
      dmg_mult *= 1.15;
      taken_dmg_mult *= 0.8;
    } else {
      atk_mult += 0.12;
      def_mult += 0.12;
    }
  }
  // 13: 万象圣杯
  if (has(13)) {
    atk_mult += active_count * 0.08;
    def_mult += active_count * 0.08;
  }
  // 14: 魔王军威
  if (has(14)) {
    const master_lv = Number(era.get('cflag:0:9') || 20);
    const fame = Number(era.get('exflag:99') || 30);
    flat_atk += master_lv * 2 + fame * 1;
    flat_def += master_lv * 2 + fame * 1;
    atk_mult += 0.15;
    def_mult += 0.15;
  }
  // 15: 黄金掠夺令
  if (has(15)) {
    atk_mult += 0.15;
    def_mult += 0.15;
    reward_mult *= 1.35;
  }

  // 【v0.8.1 魔王霸权·万魔远征(9B)】：异界远征全队受伤害 -15%，通关金币与经验奖励 +20%
  try {
    if (require('#/chara/maou-sovereign-talent').has_maou_talent('9B')) {
      taken_dmg_mult *= 0.85;
      reward_mult *= 1.2;
    }
  } catch (_) {
    log_caught_error('system/campaign-roguelike:get_active_roguelike_bonuses', _);
  }

  // 流派套装共鸣加成
  if (counts.berserk >= 2) {
    dmg_mult *= 1.15;
    atk_mult += 0.1;
  }
  if (counts.berserk >= 3) {
    extra_strikes += 1;
    boss_dmg_mult *= 1.2;
  }
  if (counts.fortress >= 2) {
    taken_dmg_mult *= 0.82;
  }
  if (counts.fortress >= 3) {
    turn_regen_ratio += 0.12;
    def_to_atk_ratio += 0.25;
  }
  if (counts.succubus >= 2) {
    enemy_stat_mult *= 0.88;
  }
  if (counts.succubus >= 3) {
    opening_cull_ratio = Math.max(opening_cull_ratio, 0.22);
  }
  if (counts.sovereign >= 2) {
    atk_mult += 0.15;
    def_mult += 0.15;
  }
  if (counts.sovereign >= 3) {
    dmg_mult *= 1.25;
    taken_dmg_mult *= 0.8;
    reward_mult *= 1.4;
  }

  return {
    active_count,
    counts,
    atk_mult,
    def_mult,
    flat_atk,
    flat_def,
    dmg_mult,
    boss_dmg_mult,
    taken_dmg_mult,
    enemy_stat_mult,
    armor_pierce,
    speed_bonus,
    extra_strikes,
    lifesteal_ratio,
    mp_leech_ratio,
    thorns_kill_min,
    thorns_kill_max,
    charm_cull_ratio,
    opening_cull_ratio,
    post_battle_heal_ratio,
    turn_regen_ratio,
    def_to_atk_ratio,
    trap_immune,
    death_save_hp,
    desperate_fury,
    reward_mult,
  };
}

/**
 * 渲染当前已激活的深渊赐福与套装共鸣面板摘要
 */
function print_roguelike_build_summary() {
  const active = get_active_blessings();
  const synergies = get_active_synergies();
  if (active.length === 0) {
    era.print('【深渊赐福】当前尚未刻印赐福（每层推进时可进行 3选1 构筑）');
    return;
  }
  const names = active
    .map((b) => `${ROGUELIKE_ARCHETYPES[b.archetype].name.slice(0, 2)}${b.name}`)
    .join(' / ');
  const max_bless = 6 + ((era.get('item:95') || 0) > 0 ? 1 : 0);
  era.print(`【深渊赐福（已刻印 ${active.length}/${max_bless}）】${names}`);
  if (synergies.length > 0) {
    const syn_text = synergies.map((s) => `${s.name}`).join(' · ');
    era.print(`【激活流派共鸣】${syn_text}`);
  }
}

/**
 * 露露姆初次征服人间界后的「向着世界之外（远征猎场）」首访引导事件
 */
async function play_lulum_expedition_first_event() {
  const human_fallen = Number(era.get('flag:82') || 0) !== 0;
  if (!human_fallen) return false;
  const seen = Number(era.get(`cflag:0:${SLOT_LULUM_INTRO_SEEN}`) || 0) !== 0;
  if (seen) return false;

  era.set(`cflag:0:${SLOT_LULUM_INTRO_SEEN}`, 1);
  era.drawLine();
  await era.printAndWait('✦ 【初次事件 / 向着世界之外的次元裂隙】 ✦');
  await era.printAndWait(
    '露露姆扑闪着恶魔翅膀飞到王座旁，笑吟吟地指向魔城天穹外浮现的十座异界星门：',
  );
  await era.printAndWait(
    '「恭喜魔王大人将整个人间界彻底踩在脚下❤ 不过呀，人间界的疆土对您来说已经太狭小了呢♪」',
  );
  await era.printAndWait(
    '「随着人间界臣服，通往次元彼端的『向着世界之外（远征猎场）』已经正式为您敞开！您可以从 [109] 侵略 或 [115] 审讯/内殿 随时进入。」',
  );
  await era.printAndWait(
    '「异界共有十座阶梯猎场（推荐等级 Lv.50 ~ Lv.500），必须先踏破前一图，才能撕开下一座位面的封印！」',
  );
  await era.printAndWait(
    '「那里无法雇佣廉价的临时向导，只能派遣您亲自调教培养的精锐奴隶出征；但在深入 6 层迷宫的途中，每层都能从三道『深渊赐福』中任选其一进行深渊构筑（若在商店 [996] 造出【次元远征飞艇】，不仅推进气力省 35%，第 1 层还能直接拿双倍赐福哦♪）！」',
  );
  await era.printAndWait(
    '「最诱人的是，镇守十座位面的女首领全都拥有【双阶机制权能】：只要将她首次生擒关进地牢，当场就会全军激活【一阶权能】；等把她拉进调教室彻底征服（取得【爱慕】或【淫乱】），更会觉醒逆天的【二阶权能】（比如第 4 图薇薇安让带兵攻城器械威力×1.5、第 5 图椿每半日全军回 35% 体气、第 10 图阿斯托莉亚让全军等级锁上限再+50级）❤」',
  );
  era.drawLine();
  return true;
}

module.exports = {
  CAMPAIGN_RECOMMENDED_LV,
  CAMPAIGN_STAGE_NAMES,
  ROGUELIKE_ARCHETYPES,
  ROGUELIKE_BLESSINGS,
  SLOT_MAX_CLEARED_STAGE,
  SLOT_BOSS_CAPTURED_MASK,
  SLOT_ACTIVE_BLESSING_MASK,
  SLOT_FLOOR_CHOSEN_MASK,
  SLOT_LULUM_INTRO_SEEN,
  SLOT_CLEARED_STAGE_MASK,
  get_max_cleared_campaign,
  get_cleared_campaign_mask,
  is_campaign_cleared,
  get_cleared_campaign_count,
  get_campaign_realm_req_text,
  set_max_cleared_campaign,
  is_campaign_unlocked,
  is_campaign_boss_captured,
  mark_campaign_boss_captured,
  get_active_blessing_mask,
  set_active_blessing_mask,
  get_floor_chosen_mask,
  set_floor_chosen_mask,
  reset_roguelike_run,
  get_active_blessings,
  get_archetype_counts,
  get_active_synergies,
  prompt_floor_blessing_choice,
  auto_pick_floor_blessing,
  get_active_roguelike_bonuses,
  print_roguelike_build_summary,
  play_lulum_expedition_first_event,
};

register_handler('campaign:active_synergies', get_active_synergies);
