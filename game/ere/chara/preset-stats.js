/**
 * @file 角色预设「等级 / 攻防四项 / 初始服装 / 初吻 / 善恶值 / 特殊体型」的**单补表**
 * （2026-10-24 操作者拍板「等级 C / 攻防全补」，2026-10-27 扩充全量 Chara*.yml CFLAG/CSTR 补偿与银黑桃数值曲线平滑）。
 *
 * 为什么需要这张表：引擎的 `initCharaTable` 只初始化 `yml/CFlag.yml` 里
 * **登记过**的下标（0.4.0 前从引擎包 `background.js` 反查确认——它遍历的是
 * `Object.values(staticData[table])`，空表即空遍历），而本作 `CFlag.yml` 与
 * `CStr.yml` 是空表 ⇒ `Chara<n>.yml` 的「フラグ」（等级 9、攻防 11-14、初吻 16、
 * 初始服装 41/42、善恶值 151、专属标记 420/800、菲娅 10 岁体型 451-457、
 * 葵希罗神装与所持金 520/550-580）与「CSTR」（60 一人称）**全不落 data**。
 *
 * 各入场点（及研究所复活）调用 `apply_preset_stats(cid)` 即可一次性按
 * `game/yml/Chara<n>.yml` 补齐，表外角色是 no-op。
 */
const era = require('#/era-electron');
const { chara } = require('#/facade/chara');
const { FIXED_HEROINE_BODY, under_bust } = require('#/chara/chara-body');
const { log_caught_error } = require('#/utils/safe-catch');

/** 标记角色已完成预设初始信仰初始化/旧档迁移，避免后续合法降信仰再读档或重套预设时被误覆写 */
const SLOT_PRESET_FAITH_INIT = 9470;

/** 角色号 → [等级, 攻击力, 防御力, 基础攻击, 基础防御]（保持 5 元数组契约不变） */
const PRESET = {
  // 【本地裁决 2026-10-28】云端补丁在这里加过 `17: [1, 15, 15, 15, 15]`（玛奥）。
  // 未接：`apply_preset_stats` 的全部调用点都是字面量（24/34/35/33/36/狂王/结局补号），
  // 没有任何入口会传 17，这一行是死配置；玛奥的初始值由她自己的登场流程写。
  // 她的 `EXTRA_PRESET` 仍保留——读档钩子会按它补旧档的初吻/善恶/收藏位。
  // 圣灵骑士四门（东 黑方片 / 西 白梅花 / 南 银黑桃 / 北 金红桃）
  // 0.6.0 曲线平滑：南门 21 银黑桃（忍者）由陡峭的 LV550/1450/1475 下修平滑至 LV460/1180/1020，消除断崖卡关
  22: [105, 240, 350, 240, 350],
  23: [315, 1020, 620, 1020, 620],
  21: [460, 1150, 950, 1150, 950],
  20: [700, 2100, 2450, 2100, 2450],
  // 圣灵骑士的两名护卫侧角色（侵略页 seiei_battle_body 里登场）
  18: [50, 150, 200, 150, 200],
  19: [50, 200, 150, 200, 150],
  // 专属神将阶梯面板：莉莉(LV35) / 精灵圣女·琼(LV120) / 龙皇女·普林希斯(LV240) / 天界下任主神·嘉德(LV420) / 人类幼公主·菲娅(LV1内政专精)
  24: [35, 110, 110, 110, 110],
  31: [120, 410, 260, 410, 260],
  32: [240, 640, 820, 640, 820],
  33: [420, 1300, 1200, 1300, 1200],
  35: [1, 15, 15, 15, 15],
  // 狂王替身（葵希罗）与狂王本体
  34: [780, 2550, 2300, 2400, 2200],
  36: [880, 2850, 2450, 2650, 2300],
};

/**
 * 11 位具名特殊角色在 `game/yml/Chara<n>.yml` 中的其余 フラグ (CFLAG) 与 CSTR 预设值。
 * 逐项严格对照 Chara17/20/21/22/23/24/31/32/33/34/35.yml。
 */
const EXTRA_PRESET = {
  17: {
    kiss: -1, // CFLAG:16 未初吻
    karma: 0,
    named: 1, // CFLAG:420
    favorite: 1, // 默认收藏保护，防自动处刑误杀
  },
  20: {
    max_hp: 28000,
    max_en: 18000,
    ex_talents: [804, 803],
    kiss: 993, // CFLAG:16 初吻对象为狂王
    cloth: 105, // CFLAG:41 微风背心
    karma: 128, // CFLAG:151
    named: 1,
    favorite: 1,
  },
  21: {
    kiss: -1,
    cloth: 110, // CFLAG:41 忍者服
    karma: 128,
    named: 1,
    favorite: 1,
    max_hp: 11000,
    max_en: 10500,
    ex_talents: [806, 808],
  },
  22: {
    max_hp: 4200,
    max_en: 1600,
    ex_talents: [803, 807],
    kiss: -1,
    cloth: 292, // CFLAG:41 全副武装
    karma: 128,
    named: 1,
    favorite: 1,
  },
  23: {
    max_hp: 6200,
    max_en: 8500,
    ex_talents: [806, 805],
    kiss: -1,
    cloth: 5, // CFLAG:41 修道服
    special_cloth: 83, // CFLAG:42 眼镜
    karma: 128,
    named: 1,
    favorite: 1,
  },
  24: {
    max_hp: 2800,
    max_en: 2200,
    kiss: -1,
    cloth: 201, // CFLAG:41 连衣裙
    karma: 99,
    named: 1,
    favorite: 1,
  },
  31: {
    max_hp: 4800,
    max_en: 6500,
    ex_talents: [802, 808],
    kiss: -1,
    cloth: 238, // CFLAG:41 圣女服
    karma: 99,
    faith: 100, // CFLAG:152 初始信仰值
    named: 1,
    weapon: -1,
    sp_code: 1, // CFLAG:800 = 1
    favorite: 1,
  },
  32: {
    max_hp: 12000,
    max_en: 7000,
    ex_talents: [803, 807],
    kiss: -1,
    cloth: 208, // CFLAG:41 晚礼服
    talents: [245, 246, 264],
    karma: 99,
    named: 1,
    weapon: -1,
    sp_code: 2, // CFLAG:800 = 2
    favorite: 1,
  },
  33: {
    max_hp: 19000,
    max_en: 22000,
    ex_talents: [804, 808, 810],
    kiss: -1,
    cloth: 239, // CFLAG:41 天界羽衣
    karma: 200,
    faith: 100, // CFLAG:152 初始信仰值
    named: 1,
    weapon: -1,
    sp_code: 3, // CFLAG:800 = 3
    self_call: '本宫', // CSTR:60
    favorite: 1,
  },
  34: {
    max_hp: 30000,
    max_en: 25000,
    kiss: -1,
    cloth: 252, // CFLAG:41 紧身衣
    karma: 0,
    named: 1,
    target_floor: 8, // CFLAG:520 = 8
    weapon: 410050, // CFLAG:550
    ring_a: 10016, // CFLAG:551
    ring_b: 10017, // CFLAG:552
    money: 1000000, // CFLAG:580
    sp_code: 4, // CFLAG:800 = 4（狂王替身，免疫魔的诱惑）
    favorite: 1,
  },
  35: {
    max_hp: 1800,
    max_en: 1800,
    kiss: -1,
    cloth: 131, // CFLAG:41 公主服
    karma: 99,
    named: 1,
    body: [10, 10, 1270, 280, 590, 550, 650], // CFLAG:451..457（10岁 127cm 幼女体型）
    weapon: -1,
    sp_code: 5, // CFLAG:800 = 5
    self_call: '菲娅', // CSTR:60
    favorite: 1,
  },
  36: {
    kiss: -1,
    cloth: 252, // CFLAG:41 紧身衣
    karma: -100, // CFLAG:151 善恶 -100
    named: 1,
    max_hp: 38000,
    max_en: 32000,
    target_floor: 8, // CFLAG:520 = 8
    weapon: 40, // CFLAG:550 王者制式长剑（避免细剑+10的35%连击与先制叠加秒人）
    ring_a: 10016, // CFLAG:551
    ring_b: 10017, // CFLAG:552
    money: 1000000, // CFLAG:580
    sp_code: 4, // CFLAG:800 = 4（狂王本体）
    favorite: 1,
  },
};

/**
 * 把该角色的预设等级、攻防四项及 Chara<n>.yml 中的预设 CFLAG/CSTR 写进存档。
 * 表外角色不写任何字段，返回 false。
 * @param {number} cid 角色号（预设号，扁平化后即 ID）
 * @returns {boolean} 是否写过
 */
function apply_preset_stats(cid) {
  const row = PRESET[cid];
  if (!row) return false;
  const view = chara(cid);
  view.chara.等级 = row[0]; // CFLAG:cid:9
  view.dungeon.攻击力 = row[1]; // CFLAG:cid:11
  view.dungeon.防御力 = row[2]; // CFLAG:cid:12
  view.chara.基础攻击 = row[3]; // CFLAG:cid:13
  view.chara.基础防御 = row[4]; // CFLAG:cid:14

  const extra = EXTRA_PRESET[cid];
  if (extra) {
    if (extra.max_hp !== undefined) {
      era.set(`maxbase:${cid}:0`, extra.max_hp);
      view.dungeon.体力 = extra.max_hp;
    }
    if (extra.max_en !== undefined) {
      era.set(`maxbase:${cid}:1`, extra.max_en);
      view.dungeon.气力 = extra.max_en;
    }
    if (extra.kiss !== undefined && (era.get(`cflag:${cid}:16`) || 0) === 0) {
      view.train.初吻对象 = extra.kiss;
    }
    if (Array.isArray(extra.talents)) {
      for (const tid of extra.talents) {
        if (!era.get(`talent:${cid}:${tid}`)) era.set(`talent:${cid}:${tid}`, 1);
      }
    }
    if (Array.isArray(extra.ex_talents)) {
      for (const etid of extra.ex_talents) {
        if (!era.get(`ex_talent:${cid}:${etid}`)) {
          era.set(`ex_talent:${cid}:${etid}`, 1);
        }
      }
    }
    if (extra.cloth !== undefined && ((era.get(`cflag:${cid}:41`) || 0) === 0 || (cid === 31 && (era.get('cflag:31:41') === 206 || era.get('cflag:31:41') === 212)) || (cid === 32 && era.get('cflag:32:41') === 25) || (cid === 33 && era.get('cflag:33:41') === 207))) {
      view.train.上衣类型 = extra.cloth;
      view.train.上衣上状态 = 0;
      view.train.上衣下状态 = 0;
      // 同步计算初始着衣位域 CFLAG:40（若后续调用 wearing_cloth_able 会再次幂等刷新）
      try {
        const { wearing_cloth_able } = require('#/system/train/cloth');
        wearing_cloth_able(cid);
      } catch (_) {
        /* 兜底 */
        log_caught_error('chara/preset-stats:apply_preset_stats', _);
      }
    }
    if (
      extra.special_cloth !== undefined &&
      (era.get(`cflag:${cid}:42`) || 0) === 0
    ) {
      view.chara.特别服装类型 = extra.special_cloth;
      view.train.着衣状态 = (view.train.着衣状态 || 0) | 64;
    }
    if (extra.karma !== undefined && (era.get(`cflag:${cid}:151`) || 0) === 0) {
      view.chara.善恶值 = extra.karma;
    }
    if (extra.faith !== undefined) {
      if (
        (era.get(`cflag:${cid}:152`) || 0) === 0 &&
        (era.get(`cflag:${cid}:${SLOT_PRESET_FAITH_INIT}`) || 0) === 0
      ) {
        era.set(`cflag:${cid}:152`, extra.faith);
      }
      era.set(`cflag:${cid}:${SLOT_PRESET_FAITH_INIT}`, 1);
    }
    if (extra.named !== undefined) {
      view.chara.命名检查 = extra.named;
    }
    const fixed_body = extra.body || FIXED_HEROINE_BODY[cid];
    if (fixed_body && (era.get(`cflag:${cid}:451`) || 0) === 0) {
      view.chara.年龄 = fixed_body[0];
      view.chara.种族年龄 = fixed_body[1];
      view.chara.身高 = fixed_body[2];
      view.chara.体重 = fixed_body[3];
      view.chara.胸围 = fixed_body[4];
      view.chara.腰围 = fixed_body[5];
      view.chara.臀围 = fixed_body[6];
      const under = cid === 37 ? 679 : under_bust(cid, fixed_body[2]);
      era.set(`cflag:${cid}:459`, under);
      era.set(`cflag:${cid}:458`, cid === 37 ? 251 : Math.max(0, fixed_body[4] - under));
    }
    if (extra.target_floor !== undefined) {
      view.dungeon.目标阶层 = extra.target_floor;
    }
    if (
      extra.weapon !== undefined &&
      (era.get(`cflag:${cid}:550`) || 0) === 0
    ) {
      view.chara.武装 = extra.weapon;
    }
    if (
      extra.ring_a !== undefined &&
      (era.get(`cflag:${cid}:551`) || 0) === 0
    ) {
      view.event.装饰 = extra.ring_a;
    }
    if (
      extra.ring_b !== undefined &&
      (era.get(`cflag:${cid}:552`) || 0) === 0
    ) {
      view.event.装饰2 = extra.ring_b;
    }
    if (extra.money !== undefined && (era.get(`cflag:${cid}:580`) || 0) === 0) {
      view.dungeon.所持金 = extra.money;
    }
    if (extra.sp_code !== undefined) {
      era.set(`cflag:${cid}:800`, extra.sp_code);
    }
    if (extra.self_call && !(era.get(`cstr:${cid}:60`) || '')) {
      era.set(`cstr:${cid}:60`, extra.self_call);
    }
    if (extra.favorite && era.get(`cflag:${cid}:700`) === undefined) {
      view.chara.收藏 = 1;
    }
    if ((era.get(`cflag:${cid}:40`) || 0) === 0 && (era.get(`cflag:${cid}:41`) || 0) > 0) {
      try {
        const { wearing_cloth_able } = require('#/system/train/cloth');
        wearing_cloth_able(cid);
      } catch (_) {
        /* 兜底 */
        log_caught_error('chara/preset-stats:apply_preset_stats', _);
      }
    }
  }
  return true;
}

module.exports = { PRESET, EXTRA_PRESET, SLOT_PRESET_FAITH_INIT, apply_preset_stats };
