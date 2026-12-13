/**
 * @file 角色信息画面的标题行与状态块（show_info_title / show_block）。
 *
 * 两段是一体的：show_chara_info 开局无条件先打印标题行，页码 0/1 再打印
 * 状态块。等号线与年龄行只属前者。
 *
 * 有意偏离（各条都写了依据）：
 *   - 立绘分支不镜像：`立绘` 是旧引擎存档（SAVEDATA）里的开关，本项目没有对应设置，
 *     CHA_IMG 无引擎通道——kojo-dungeon-ravish.js 与 components/chara-bars.js
 *     同款处置。本文件只取无立绘分支（编号不带 12 空格前缀、年龄右对齐 48）；
 *   - 「同行拼接」改逐行：体力条后接体重/腰围文本本来占同一显示行，但引擎
 *     的 progress 格自带条后文字列且独占一整个 24 列网格，塞不进任意尾随
 *     文本，故体重/臀围两行各自成行。条与数值的语义面（chara-bars.js 的
 *     `(cur/max)`）不变，差的是排版；
 *   - 条后的对齐衬垫是 32 格字符条时代的对齐把戏，progress 格由引擎排版——
 *     与 chara-bars.js「名字后的全角对齐衬垫不镜像」同一条理由，不镜像；
 *   - 魔王判断化简为 `cid !== 0`：MASTER 是恒为 0 的角色号常量（page-chara-info.js
 *     同款精简）；
 *   - show_info_title 的身体数据生成按项目通例开成形参 `rand`（缺省真随机，
 *     用例显式注入）；
 *   - 受注任务名接 ere/dungeon/dungeon-quest.js 的既有 quest_select，本模块
 *     只做接入。
 */

const era = require('#/era-electron');
const { life_bar, vital_bar } = require('#/page/components/chara-bars');
const { char_body_generate_wapped, cup_size } = require('#/chara/chara-body');
const { roster_numbers } = require('#/chara/chara-portcflag');
const { get_look_info } = require('#/chara/look-info');
const { self_call } = require('#/kojo/kojo-text');
const { chara_callname, chara_name } = require('#/utils/callname-utils');
const {
  NBSP,
  display_width,
  pad_display,
  pad_left,
} = require('#/utils/display-width');
const { log_caught_error } = require('#/utils/safe-catch');

const default_rand = (n) => Math.floor(Math.random() * n);

// 素质编号（yml/Talent.yml 的名字表；本项目用编号 + 行尾注释寻址）
const TALENT_AIBA = 85; // 爱慕
const TALENT_INRAN = 76; // 淫乱
const TALENT_MAOU_SHADOW = 292; // 魔王之影（寿命倒计时的显示位）
const TALENT_MAN = 122; // 男人

/** FLAG:5 开局设置位图的分位（设置页对应开关的标签见各常量行尾注释） */
const BIT_AGE = 12; // 显示角色的年龄
const BIT_RACE_AGE = 13; // 使用不同种族的年龄设定
const BIT_HUMAN_AGE = 14; // 显示换算成人类的年龄
const BIT_SIZE = 15; // 显示三围数据

/** `SETCOLOR 255,100,100`（爱慕/淫乱标）→ 渲染层 CSS 色串 */
const ENAMORED_COLOR = '#ff6464';

function talent(cid, index) {
  return era.get(`talent:${cid}:${index}`) || 0;
}

/**
 * show_info_title：等号分割线 + 编号/名字/爱慕标 + 年龄行。
 * @param {number} cid 角色 ID
 * @param {(n: number) => number} [rand] 随机源（身体数据缺失时现生成用）
 */
function show_info_title(cid, rand = default_rand) {
  era.drawLine({ isSolid: true });

  // 名字：魔王（cid === 0）与其余角色在 ere 侧同源（callname:-1，
  // 见 callname-utils 头注），仍按两个函数取以留住语义分野
  const name = cid === 0 ? chara_name(cid) : chara_callname(cid);
  const color = require('#/utils/hero-rarity').get_hero_name_color(cid);
  const number = roster_numbers().get(cid) ?? cid;
  const title = [{ content: `NO.${pad_display(String(number), 3)} ` }];
  title.push({
    content: pad_display(name, 12),
    title: '当前角色的名字；本页展示该角色已经公开的信息。能力等级、刻印与战斗属性是不同的参数，详细说明见主菜单 [998] 教程与帮助。',
    ...(color ? { color } : {}),
  });
  // 爱慕优先于淫乱，两者都不命中时补五个全角空格对齐
  if (talent(cid, TALENT_AIBA) !== 0) {
    title.push({
      content: '　<爱慕>　',
      color: ENAMORED_COLOR,
      title: '爱慕：已经爱上你了。影响到一定阶段才会出现，会影响她的台词和部分事件。',
    });
  } else if (talent(cid, TALENT_INRAN) !== 0) {
    title.push({
      content: '　<淫乱>　',
      color: ENAMORED_COLOR,
      title: '淫乱：身体已经完全习惯了快感，性方面的成长和反应都更快。',
    });
  } else {
    title.push({ content: '　　　　　' });
  }

  // 年龄串（三段依次叠加；位 12 未开时为空串）与末尾的影寿命段
  let age_str = '';
  let shadow_str = '';
  if (getbit(BIT_AGE) && cid !== 0) {
    // 身体数据尚未生成时现生成（生成后 CFLAG:451 非 0）
    if ((era.get(`cflag:${cid}:451`) || 0) === 0) {
      char_body_generate_wapped(cid, rand);
    }
    age_str = getbit(BIT_RACE_AGE)
      ? `${era.get(`cflag:${cid}:452`) || 0} 岁` // 种族年龄
      : `${era.get(`cflag:${cid}:451`) || 0} 岁`; // 人类年龄
    if (
      getbit(BIT_RACE_AGE) &&
      getbit(BIT_HUMAN_AGE) &&
      (era.get(`cflag:${cid}:451`) || 0) !== (era.get(`cflag:${cid}:452`) || 0)
    ) {
      // 换算人类年龄（{..., 3} 是右对齐宽 3）
      age_str += ` (换算人类${pad_left(String(era.get(`cflag:${cid}:451`) || 0), 3)} 岁)`;
    }
    if (talent(cid, TALENT_MAOU_SHADOW) !== 0) {
      // 寿命倒计时（{CFLAG:820, 3} 同样右对齐宽 3）。单列一段，悬停能说明
      // 「魔王之影」是什么；整行仍补到 48 格。
      shadow_str = ` [寿命还有${pad_left(String(era.get(`cflag:${cid}:820`) || 0), 3)} 天]`;
    }
  }
  // 年龄行同样入标题行：右对齐宽 48（位 12 未开时为空白）
  const age_pad = Math.max(0, 48 - display_width(shadow_str));
  title.push({ content: pad_left(age_str, age_pad) });
  if (shadow_str !== '') {
    title.push({
      content: shadow_str,
      title: '魔王之影：以影的身份存在。剩余寿命就翻在这行末尾。',
    });
  }
  era.print(title);
}

/**
 * FLAG:5 的位测试（各消费点写法一致，收一处）。
 * @param {number} bit 位号
 * @returns {boolean}
 */
function getbit(bit) {
  return (((era.get('flag:5') || 0) >> bit) & 1) !== 0;
}

/**
 * `{CFLAG:n:45x / 10}.{CFLAG:n:45x % 10}`：三围的「整数.小数」写法，
 * 整数部分右对齐宽 3。
 * @param {number} cid 角色 ID
 * @param {number} index CFLAG 下标（453 身高 / 454 体重 / 455 胸围 /
 *   456 腰围 / 457 臀围）
 * @returns {string}
 */
function size_str(cid, index) {
  const value = era.get(`cflag:${cid}:${index}`) || 0;
  return `${pad_left(String(Math.trunc(value / 10)), 3)}.${value % 10}`;
}

/**
 * show_block：一人称行 + 身高三围行 + 体力/气力条（带受注任务）。
 *
 * 受注中的任务名（页码 1）/ 障碍聚合（页码 2）/ 讨伐对象（页码 3）分别
 * 拼在两条状态行后，条件见文件尾的 quest_guard。FLAG:8 位 3 = 勇者的
 * 任务揭示板。
 *
 * @param {number} cid 角色 ID
 * @returns {Promise<void>}
 */
async function show_block(cid, opts = {}) {
  // 非魔王判断（化简见文件头）。三围行要用它；收行不镜像（#596 起——
  // ere 的 print 自成一行，收行由引擎负责）
  const is_not_master = cid !== 0;
  const show_size = getbit(BIT_SIZE) && is_not_master;

  if (is_not_master) {
    let block_age = '';
    if (getbit(BIT_AGE)) {
      if ((era.get(`cflag:${cid}:451`) || 0) === 0) {
        char_body_generate_wapped(cid);
      }
      const h_age = era.get(`cflag:${cid}:451`) || 0;
      const r_age = era.get(`cflag:${cid}:452`) || 0;
      block_age = getbit(BIT_RACE_AGE) ? `${r_age} 岁` : `${h_age} 岁`;
      if (getbit(BIT_RACE_AGE) && getbit(BIT_HUMAN_AGE) && h_age !== r_age) {
        block_age += `（换算人类 ${h_age} 岁）`;
      }
      if (talent(cid, TALENT_MAOU_SHADOW) !== 0) {
        block_age += ` [寿命余 ${era.get(`cflag:${cid}:820`) || 0} 天]`;
      }
    }
    // 一人称行：左对齐宽 14，并排展示年龄（现代壳层顶栏不渲染经典标题行，由此处稳态承接）
    const age_suffix = block_age ? `　年龄：${block_age}` : '';
    era.print(`自称：${pad_display(self_call(cid), 14)}${age_suffix}`);
    // [8] 一人称重设：仅在可交互角色详情页渲染，只读快照（如俘虏凌辱/处决预览）不渲染此按钮
    if (!opts || !opts.readonly) {
      era.printButton('重设自称 ', 8);
    }
  }

  if (show_size) {
    // 身高三围行（罩杯括号接在同一行尾）
    const bust = [
      // 前导两格（3 个空格减去 1 个命令分隔符，见 chara-info-abl-mark.js 文件头）
      { content: '\u00A0\u00A0' },
      {
        content: `身高 ${size_str(cid, 453)} cm\u3000B ${size_str(cid, 455)} cm`,
      },
    ];
    if (talent(cid, TALENT_MAN) === 0) {
      bust.push({ content: pad_display(`(${cup_size(cid)})`, 7) });
    } else {
      bust.push({ content: NBSP.repeat(7) }); // （男性不显示罩杯，补 7 格保持行宽）
    }
    era.print(bust);
  }

  // 受注任务名（页码 1；页码 0 时检查不成立）
  if (quest_guard(cid)) {
    await quest_now()(cid, '名前', 1);
  }
  // 条自身成行，此处不补空行
  // 体力条（「同行拼接」的说明见文件头）
  life_bar(cid);
  if (show_size) {
    // 体重/腰围行
    era.print(`体重 ${size_str(cid, 454)} kg\u3000W ${size_str(cid, 456)} cm`);
  }
  if (quest_guard(cid)) {
    await quest_now()(cid, '名前', 2);
  }
  // 同上，条自身成行
  // 气力条
  vital_bar(cid);
  if (show_size) {
    // 臀围行（对齐衬垫不镜像，见文件头）
    era.print(` H ${size_str(cid, 457)} cm`);
  }
  if (quest_guard(cid)) {
    await quest_now()(cid, '名前', 3);
  }
  // 【2026-10-26 拍板 2A】战斗与职阶四维面板（职阶 / 等级 / 攻击 / 防御 / 魔力 / 敏捷）
  show_combat_panel(cid);
}

/**
 * show_combat_panel：展示角色的职阶、等级与战斗四维（攻击/防御/魔力/敏捷）。
 * @param {number} cid 角色 ID
 */
function show_combat_panel(cid) {
  const job = get_look_info(cid, '职业') || '无';
  const lv = era.get(`cflag:${cid}:9`) || 1;
  const c11 = era.get(`cflag:${cid}:11`) || 0;
  const c12 = era.get(`cflag:${cid}:12`) || 0;
  const c13 = era.get(`cflag:${cid}:13`) || 0;
  const c14 = era.get(`cflag:${cid}:14`) || 0;
  const atk = c11 || c13 || 15;
  const def = c12 || c14 || 15;
  const mag = c13 || c11 || 15;
  const spd = c14 || c12 || 15;
  // 【2026-10-27 合入云端补丁】〖色气头衔〗：恶堕阶职走完整头衔 + 被动悬停；
  // 仅陷落（未转恶堕职）给过渡头衔。**惰性 require**：chara-job-change 顶层
  // 已 require 本文件的邻居 look-info，顶层再引会成为装载期的环。
  let dark_frag = [];
  try {
    const { get_corrupted_title, get_dark_job_info } = require('#/chara/chara-job-change');
    const c_title = get_corrupted_title(cid);
    if (c_title) {
      const info = get_dark_job_info(cid);
      dark_frag = [
        {
          content: ` 〖${c_title}〗`,
          color: '#ff87d7',
          title: info
            ? `恶堕专属阶职【${info.name}】的色气头衔|专属被动：${info.passive_desc}`
            : '陷落状态的过渡头衔。满 20 级或已陷落（爱慕 / 淫乱 / 屈服刻印 Lv3）即可在本页 [转职] 晋升恶堕专属阶职。',
        },
      ];
    }
  } catch (_) {
    /* 兜底：头衔只是装饰，取不到就不打 */
    log_caught_error('page/components/chara-info-title:show_combat_panel', _);
  }
  if (cid === 0 && dark_frag.length === 0) {
    const prestige = era.get('exflag:99') || 0;
    const maou_title =
      prestige >= 300
        ? '君临四界之霸主'
        : prestige >= 150
          ? '威震魔界之魔王'
          : '苏醒之不死魔王';
    dark_frag = [
      {
        content: ` 〖${maou_title}〗`,
        color: '#ffaa44',
        title: `魔王尊号（当前魔界威望：${prestige}）。统御地下城万魔、支配阶下囚并向四界发起侵攻的最高主宰。`,
      },
    ];
  }
  let stat_title =
    '战斗四维属性：决定地下城迎击勇者，圣灵骑士堡垒决战与死斗场肉搏时的伤害、减伤、法术威力与先手顺序。';
  let aura_frag = [];
  if (
    require('#/system/equip/weapon-restore').is_full_moon_window(
      require('#/era-utils/era-flag').day_count || 0,
    )
  ) {
    const race_t = era.get(`talent:${cid}:314`) || 0;
    const is_nightborn = race_t === 2 || race_t === 3;
    const is_beastblood =
      !is_nightborn &&
      (Boolean(era.get(`talent:${cid}:124`)) ||
        (Boolean(era.get(`talent:${cid}:220`)) &&
          [1, 9, 10, 12].includes(era.get(`talent:${cid}:319`) || 0)));
    if (is_nightborn) {
      const nb_label = race_t === 3 ? '吸血鬼' : '人狼';
      aura_frag.push({
        content: ' [满月夜裔/攻防×1.50]',
        color: '#ffd700',
        title: `满月之夜（每 14 日双周满月 3 天窗口）：${nb_label}夜裔共鸣激活，实战攻击力与防御力提升至 1.50 倍！`,
      });
    } else if (is_beastblood) {
      aura_frag.push({
        content: ' [满月兽血/攻防×1.25]',
        color: '#ffd700',
        title: '满月之夜（每 14 日双周满月 3 天窗口）：兽血共鸣激活，实战攻击力与防御力提升至 1.25 倍！',
      });
    }
  }
  try {
    const {
      get_atk_def_breakdown,
      get_combat_resonance_breakdown,
      get_wife_boon_status,
      get_expedition_boss_perk_status,
      get_economy_tax_breakdown,
    } = require('#/chara/combat-aura-summary');
    const { get_homefront_wife_boons } = require('#/chara/chara-category');
    const atk_def_bd = get_atk_def_breakdown(cid);
    const res_bd = get_combat_resonance_breakdown(cid);
    stat_title = `${atk_def_bd.tooltip}\n\n${res_bd.tooltip}`;
    const wife_st = get_wife_boon_status(cid);
    const boss_st = get_expedition_boss_perk_status(cid);
    if (wife_st) {
      aura_frag = [
        {
          content: `　${wife_st.badge}`,
          color: wife_st.active ? '#ffd787' : '#888888',
          title: wife_st.tooltip,
        },
      ];
    } else if (cid === 0) {
      const boons = get_homefront_wife_boons();
      const econ = get_economy_tax_breakdown();
      let boss_badges = [];
      try {
        boss_badges = require('#/system/expedition-boss-perks').get_active_expedition_perk_badges();
      } catch (_) {
        log_caught_error('page/components/chara-info-title:boss_badges', _);
      }
      const boss_tip =
        boss_badges.length > 0
          ? `\n\n【已激活远征首领权能 (${boss_badges.length}/10)】${boss_badges.join(' / ')}`
          : '';
      aura_frag = [
        {
          content: `　[★后方光环：${boons.active_wives.length}/4${boss_badges.length > 0 ? `|首领权能：${boss_badges.length}/10` : ''}|税率：${econ.rest_tax_pct >= 0 ? '+' : ''}${econ.rest_tax_pct}%]`,
          color: '#ffd787',
          title: `${boons.summary_text || '【后方伴侣营地祝福】当前无生效光环（需玛奥/莉莉/菲娅/露露姆在城且陷落）'}${boss_tip}\n\n${econ.tooltip}`,
        },
      ];
    } else if (boss_st) {
      aura_frag = [
        {
          content: `　${boss_st.short_badge}`,
          color: boss_st.t2_on ? '#ffd787' : boss_st.t1_on ? '#88ddff' : '#888888',
          title: boss_st.tooltip,
        },
        {
          content: `　[★共鸣：+${res_bd.dmg_pct}%伤/-${res_bd.dr_pct}%免|统帅：×${(res_bd.leader_pct / 100).toFixed(2)}]`,
          color: res_bd.active ? '#88ddff' : '#888888',
          title: res_bd.tooltip,
        },
      ];
    } else {
      aura_frag = [
        {
          content: `　[★共鸣：+${res_bd.dmg_pct}%伤/-${res_bd.dr_pct}%免|统帅：×${(res_bd.leader_pct / 100).toFixed(2)}]`,
          color: res_bd.active ? '#88ddff' : '#888888',
          title: res_bd.tooltip,
        },
      ];
    }
  } catch (_) {
    log_caught_error('page/components/chara-info-title:show_combat_panel', _);
  }
  era.print([
    {
      content: ` [职阶：${job}]`,
      title:
        '角色的战斗职阶；影响初始四维倾向、战斗特技与升级成长。满 20 级或已陷落（爱慕 / 淫乱 / 屈服刻印 Lv3）即可在角色详情页转职，并可解锁八大恶堕专属阶职。',
    },
    ...dark_frag,
    {
      content: `　LV ${lv}`,
      title: (() => {
        try {
          const { get_current_stage_lv_cap } = require('#/dungeon/dungeon-lvup');
          const cap_info = get_current_stage_lv_cap(cid);
          return `当前战斗等级（当前【魔界威权等级锁】上限：Lv.${cap_info.cap} / ${cap_info.stage_name}｜${cap_info.next_hint}；溢出战斗经验完整保留不丢失）。`;
        } catch (_) {
          return '当前战斗等级；通过地下城迎击、外出侵略或死斗场积累战斗经验提升。';
        }
      })(),
    },
    {
      content: `　攻击：${atk}　防御：${def}　魔力：${mag}　敏捷：${spd}`,
      title: stat_title,
    },
    ...aura_frag,
  ]);
}

/**
 * quest_select 的**惰性**取用：dungeon-quest.js 顶层 require 了
 * dungeon-battle.js，而后者顶层又 require 回 dungeon-quest（#178 的既有写法）；
 * 本文件经 chara-make → page-chara-info-show 被更早拉进那条链时，顶层引入
 * 会把 dungeon-quest 变成半成品（dungeon-battle 捕到的 `quest_mod` 缺函数）。
 * 只有受注任务那一条支路用它，就在用到处取。
 * @returns {Function} dungeon-quest 的 quest_select
 */
function quest_now() {
  return require('#/dungeon/dungeon-quest').quest_select;
}

/**
 * 受注任务段的检查：该角色接了任务（CFLAG:534 == 1）、处于任务中
 * （CFLAG:1 == 2，勇者状态）、且任务揭示板功能开着（FLAG:8 位 3）。
 * @param {number} cid 角色 ID
 * @returns {boolean}
 */
function quest_guard(cid) {
  return (
    (era.get(`cflag:${cid}:534`) || 0) === 1 &&
    (era.get(`cflag:${cid}:1`) || 0) === 2 &&
    (((era.get('flag:8') || 0) >> 3) & 1) !== 0
  );
}

module.exports = { show_block, show_combat_panel, show_info_title };
