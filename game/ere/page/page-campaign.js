/**
 * @file 战役远征画面：campaign_menu + select_campaign + 主力派遣解锁 +
 *   6层深渊赐福（3选1构筑）+ 亲自督战实战闯关 + 终局首领级极品俘虏抓捕
 *   （#469 真身 + 0.5.6 战役 1~4 + 0.6.2 战役 5~10 + 0.6.4 Lv.50~500 阶梯解锁与肉鸽BD重构）。
 *
 * 调用点：
 *   - `ere/page/page-invasion.js` 的 `post_conquest_menu` [9] 与 `start_campaign` [9]。
 *   - `ere/page/page-halfday-hub.js` 的 `[5] ⚔ 远征猎场`（需人间界陷落 FLAG:82 != 0）。
 *   - `ere/page/page-campaign-1..10.js` 的 `campaign_ending_1..10` 调用 `reward_and_capture_campaign_boss`。
 */

'use strict';

const era = require('#/era-electron');
const { can_be_campaign_boss } = require('#/utils/hero-rarity');
const { wearing_cloth_able, wearing_cloth_all } = require('#/system/train/cloth');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { DispatchFamily } = require('#/system/dispatch/dispatch-family');
const { char_make_inport } = require('#/chara/char-make');
const { chara_make, rand_chara_make } = require('#/chara/chara-make');
const { add_chara_ex } = require('#/chara/chara-ex');
const { char_body_generate_wapped } = require('#/chara/chara-body');
const { resolve_talent_conflicts } = require('#/chara/chara-make-inherit');
const { clear_non_offspring_family_relations } = require('#/chara/chara-family');
const { record_wardrobe_unlock } = require('#/system/wardrobe');
const { get_look_info } = require('#/chara/look-info');
const { life_list_item, resolve_life_list_cid } = require('#/page/page-life-list');
const { roster_numbers, sort_by_number } = require('#/chara/chara-portcflag');
const {
  sort_unique_first,
  is_non_combatant_wife,
  get_free_random_hero_slots,
  get_free_special_hero_slots,
  is_random_hero,
  is_random_hero_slot,
  is_special_hero_occupant,
} = require('#/chara/chara-category');
const { change_screen } = require('#/page/components/screen-change');
const { SCENE, with_scene } = require('#/page/components/scene-background');
const { emit_ui } = require('#/utils/ui-bridge');
const { emit_generic_subpage_ui } = require('#/utils/subpage-ui-payload');
const {
  CAMPAIGN_OVERVIEW_BANNERS,
  get_campaign_banner_path,
} = require('#/utils/visual-asset-map');
const { party_del } = require('#/dungeon/dungeon-party');
const { chara } = require('#/facade/chara');
const { ptj_dispatch_state } = require('#/system/bank-ptj');
const { is_pending_removal, release_equipment } = require('#/event/event-execution-common');
const { cn_rebuild } = require('#/chara/chara-name');
const { chara_callname } = require('#/utils/callname-utils');
const { snapshot_chara, restore_chara } = require('#/utils/chara-snapshot');
const {
  CAMPAIGN_RECOMMENDED_LV,
  CAMPAIGN_STAGE_NAMES,
  ROGUELIKE_ARCHETYPES,
  get_max_cleared_campaign,
  get_cleared_campaign_mask,
  is_campaign_cleared,
  get_cleared_campaign_count,
  get_campaign_realm_req_text,
  set_max_cleared_campaign,
  is_campaign_unlocked,
  is_campaign_boss_captured,
  mark_campaign_boss_captured,
  reset_roguelike_run,
  prompt_floor_blessing_choice,
  auto_pick_floor_blessing,
  get_active_roguelike_bonuses,
  print_roguelike_build_summary,
  play_lulum_expedition_first_event,
} = require('#/system/campaign-roguelike');
const { log_caught_error } = require('#/utils/safe-catch');

/** 战役槽位号空间：SELECT_CAMPAIGN 的 `FOR LOCAL,1,21`（1-20） */
const CAMPAIGN_SLOT_IDS = Array.from({ length: 20 }, (_, i) => i + 1);

/** CAMPAIGN_NAME_{FLAG:400} 族：支持全部 10 个独立远征战役（1~10） */
const campaign_name_family = new DispatchFamily(
  'CAMPAIGN_NAME',
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
);
/** CAMPAIGN_EXIST_{槽位号} 族：战役选择菜单的存在性展示 */
const campaign_exist_family = new DispatchFamily(
  'CAMPAIGN_EXIST',
  CAMPAIGN_SLOT_IDS,
);
/** CAMPAIGN_SET_{槽位号} 族：选中战役后的初始设置 */
const campaign_set_family = new DispatchFamily(
  'CAMPAIGN_SET',
  CAMPAIGN_SLOT_IDS,
);

/** 每页行数 */
const NUM_PAGE = 24;

const default_rand = (n) => Math.floor(Math.random() * n);
const pick = (arr, rand) => arr[rand(arr.length)];

/** 各战役的咒印名称兜底表（与 yml/Talent.yml 361..370 对应） */
const SEAL_FALLBACK_NAMES = {
  361: '荒野猎印',
  362: '破誓圣印',
  363: '惑控魔印',
  364: '奥术秘印',
  365: '林地秘印',
  366: '深海潮印',
  367: '暗夜血印',
  368: '凛冬龙印',
  369: '天界圣印',
  370: '星界传奇印',
};

/** 各战役特产上位素质一览（用于菜单提示与通关俘虏播报） */
const CAMPAIGN_TRAIT_BADGES = {
  1: '[发情体质] [容易湿] [魅惑]',
  2: '[处女] [献身的] [容易陷落] [治愈]',
  3: '[巨乳] [魅惑] [擅用舌头] [V性向]',
  4: '[快速学习] [魔术] [魔法耐性] [阴蒂敏感]',
  5: '[母乳体质] [乳房敏感] [发情体质] [淫乳]',
  6: '[擅用舌头] [容易湿] [吸精体质] [歌姫]',
  7: '[吸精体质] [小恶魔] [谜之魅力] [淫核]',
  8: '[子宫性感] [私处敏感] [铁壁] [淫壶/斗姬]',
  9: '[处女] [子宫性感] [腸液分泌体質] [淫肛]',
  10: '[谜之魅力] [吸精体质] [子宫性感] [发情体质] [倾城]',
};

/**
 * 按当前激活的战役主题（1~10），为【猎场特产精锐俘虏】覆写符合猎场特色的
 * 出身、种族、外貌、即战力装备与【猎场特产上位素质】。
 * @param {number} cid 角色 ID
 * @param {number} campaign_id 战役编号（1..10）
 * @param {(n: number) => number} [rand]
 */
function apply_campaign_slave_theme(cid, campaign_id, rand = default_rand) {
  if (cid <= 0) return;
  const clear_jobs = () => {
    for (let t = 200; t < 228; t += 1) era.set(`talent:${cid}:${t}`, 0);
  };

  if (campaign_id === 1) {
    // 战役 1《赤森谜路》：巫女(206) / 弓手(208) / 魔物使(212) / 游侠(221)
    clear_jobs();
    const job_t = pick([206, 208, 212, 221], rand);
    era.set(`talent:${cid}:${job_t}`, 1);
    era.set(`talent:${cid}:314`, pick([0, 1, 2], rand)); // 人类 / 精灵 / 狼人
    era.set(`talent:${cid}:315`, pick([13, 16, 33, 39, 45, 50], rand));
    era.set(`talent:${cid}:316`, pick([7, 19, 35, 37, 46], rand));
    era.set(`talent:${cid}:300`, pick([3, 4, 8, 15, 16], rand));
    era.set(`talent:${cid}:306`, pick([4, 5, 7, 8], rand));
    era.set(`talent:${cid}:304`, pick([1, 4, 5, 11, 12], rand));
    era.set(`talent:${cid}:350`, 1); // 发情体质
    era.set(`talent:${cid}:42`, 1); // 容易湿
    era.set(`talent:${cid}:91`, 1); // 魅惑
  } else if (campaign_id === 2) {
    // 战役 2《银翼修道院》：神官(202) / 骑士(205) / 巫女(206) / 圣骑士(214)
    clear_jobs();
    const job_t = pick([202, 205, 206, 214], rand);
    era.set(`talent:${cid}:${job_t}`, 1);
    if (job_t === 202 || job_t === 206 || job_t === 214) era.set(`talent:${cid}:117`, 1); // 治愈
    era.set(`talent:${cid}:314`, pick([0, 0, 6], rand)); // 人类 或 天使族
    era.set(`talent:${cid}:315`, pick([28, 29, 31, 42, 51], rand));
    era.set(`talent:${cid}:316`, pick([1, 3, 4, 25, 43, 54], rand));
    era.set(`talent:${cid}:300`, pick([1, 5, 9, 12], rand));
    era.set(`talent:${cid}:306`, pick([1, 4, 5, 11], rand));
    era.set(`talent:${cid}:304`, pick([1, 4, 13, 18], rand));
    era.set(`talent:${cid}:0`, 1); // 处女
    era.set(`talent:${cid}:30`, 1); // 看重贞操
    era.set(`talent:${cid}:63`, 1); // 献身的
    era.set(`talent:${cid}:73`, 1); // 容易陷落
    era.set(`talent:${cid}:108`, 1); // 乳房敏感
    era.set(`cflag:${cid}:601`, 0); // 未婚
    era.set(`cflag:${cid}:152`, 85 + rand(16)); // 高信仰 85~100
    era.set(`cflag:${cid}:151`, 120 + rand(60));
  } else if (campaign_id === 3) {
    // 战役 3《黄金沙海后宫》：舞娘(217) / 吟游诗人(215) / 巫女(206) / 盗贼(203)
    clear_jobs();
    const job_t = pick([203, 206, 215, 217], rand);
    era.set(`talent:${cid}:${job_t}`, 1);
    era.set(`talent:${cid}:314`, pick([0, 7, 7], rand));
    era.set(`talent:${cid}:315`, pick([8, 22, 26, 32, 52, 56, 60], rand));
    era.set(`talent:${cid}:316`, pick([2, 21, 31, 41, 53], rand));
    era.set(`talent:${cid}:300`, pick([1, 3, 5, 10, 14], rand));
    era.set(`talent:${cid}:306`, pick([4, 7, 8, 9, 13], rand));
    era.set(`talent:${cid}:304`, pick([6, 12, 13, 18, 19], rand));
    era.set(`talent:${cid}:109`, 0);
    era.set(`talent:${cid}:110`, 1); // 巨乳
    era.set(`talent:${cid}:91`, 1); // 魅惑
    era.set(`talent:${cid}:52`, 1); // 擅用舌头
    era.set(`talent:${cid}:234`, 1); // Ｖ性向
    era.set(`talent:${cid}:87`, 1); // 小恶魔
    era.set(`cflag:${cid}:580`, 2500 + rand(2501));
  } else if (campaign_id === 4) {
    // 战役 4《星辉魔导塔》：魔法师(201) / 炼金术士(216) / 魔剑士(219) / 邪术师(222)
    clear_jobs();
    const job_t = pick([201, 201, 216, 219, 222], rand);
    era.set(`talent:${cid}:${job_t}`, 1);
    era.set(`talent:${cid}:241`, 1); // 魔术技能
    era.set(`talent:${cid}:314`, pick([0, 1, 1], rand));
    era.set(`talent:${cid}:315`, pick([1, 23, 27, 35, 37, 44, 46], rand));
    era.set(`talent:${cid}:316`, pick([15, 28, 34, 39, 47], rand));
    era.set(`talent:${cid}:300`, pick([3, 5, 8, 13, 14], rand));
    era.set(`talent:${cid}:306`, pick([1, 7, 11, 14], rand));
    era.set(`talent:${cid}:304`, pick([1, 4, 13, 18], rand));
    era.set(`talent:${cid}:15`, 1); // 高姿态
    era.set(`talent:${cid}:50`, 1); // 快速学习
    era.set(`talent:${cid}:102`, 1); // 阴蒂敏感
    era.set(`talent:${cid}:257`, 1); // 魔法耐性
  } else if (campaign_id === 5) {
    // 战役 5《古树圣所》：木精灵秘术射手 / 德鲁伊守林人 / 古树圣女
    clear_jobs();
    const job_t = pick([206, 208, 212, 221], rand);
    era.set(`talent:${cid}:${job_t}`, 1);
    era.set(`talent:${cid}:117`, 1); // 治疗
    era.set(`talent:${cid}:314`, pick([1, 1, 2], rand));
    era.set(`talent:${cid}:315`, pick([16, 33, 39, 49, 50, 103], rand));
    era.set(`talent:${cid}:316`, pick([7, 16, 33, 46, 58], rand));
    era.set(`talent:${cid}:300`, pick([1, 5, 7, 12, 16], rand));
    era.set(`talent:${cid}:306`, pick([4, 8, 9, 11], rand));
    era.set(`talent:${cid}:304`, pick([1, 4, 7, 11, 12], rand));
    era.set(`talent:${cid}:109`, 0);
    era.set(`talent:${cid}:110`, 1); // 巨乳
    era.set(`talent:${cid}:130`, 1); // 母乳体质
    era.set(`talent:${cid}:108`, 1); // 乳房敏感
    era.set(`talent:${cid}:42`, 1); // 容易湿
    era.set(`talent:${cid}:350`, 1); // 发情体质
    era.set(`talent:${cid}:231`, 1); // 淫乳
    era.set(`cflag:${cid}:580`, 1800 + rand(1501));
  } else if (campaign_id === 6) {
    // 战役 6《塞壬珊瑚殿》：歌姬 / 舞娘 / 风暴牧师 / 海盗千金
    clear_jobs();
    const job_t = pick([202, 203, 215, 217], rand);
    era.set(`talent:${cid}:${job_t}`, 1);
    era.set(`talent:${cid}:258`, 1); // 俊足
    era.set(`talent:${cid}:314`, pick([0, 1, 7], rand));
    era.set(`talent:${cid}:315`, pick([26, 32, 51, 53, 56, 60], rand));
    era.set(`talent:${cid}:316`, pick([20, 41, 49, 53, 56], rand));
    era.set(`talent:${cid}:300`, pick([5, 6, 11, 13, 14], rand));
    era.set(`talent:${cid}:306`, pick([1, 7, 10, 12], rand));
    era.set(`talent:${cid}:304`, pick([6, 12, 14, 19], rand));
    era.set(`talent:${cid}:52`, 1); // 擅用舌头
    era.set(`talent:${cid}:42`, 1); // 容易湿
    era.set(`talent:${cid}:348`, 1); // 吸精体质
    era.set(`talent:${cid}:276`, 1); // 冰之能力者
    era.set(`talent:${cid}:91`, 1); // 魅惑
    era.set(`talent:${cid}:185`, 1); // 歌姫
    era.set(`cflag:${cid}:580`, 2200 + rand(2001));
  } else if (campaign_id === 7) {
    // 战役 7《鸦阁血堡》：纯血血族贵女 / 卓尔刺客 / 暗夜邪术师
    clear_jobs();
    const job_t = pick([203, 207, 219, 222], rand);
    era.set(`talent:${cid}:${job_t}`, 1);
    era.set(`talent:${cid}:250`, 1); // 咒术
    era.set(`talent:${cid}:314`, pick([3, 3, 7], rand));
    era.set(`talent:${cid}:315`, pick([8, 22, 31, 38, 52, 98], rand));
    era.set(`talent:${cid}:316`, pick([8, 36, 38, 39, 53], rand));
    era.set(`talent:${cid}:300`, pick([3, 4, 5, 8, 15], rand));
    era.set(`talent:${cid}:306`, pick([4, 5, 7, 14], rand));
    era.set(`talent:${cid}:304`, pick([4, 8, 12, 13, 20], rand));
    era.set(`talent:${cid}:348`, 1); // 吸精体质
    era.set(`talent:${cid}:87`, 1); // 小恶魔
    era.set(`talent:${cid}:92`, 1); // 谜之魅力
    era.set(`talent:${cid}:102`, 1); // 阴蒂敏感
    era.set(`talent:${cid}:230`, 1); // 淫核
    era.set(`talent:${cid}:279`, 1); // 暗之能力者
    era.set(`talent:${cid}:111`, 1); // 快速回复
    era.set(`cflag:${cid}:580`, 3000 + rand(2501));
  } else if (campaign_id === 8) {
    // 战役 8《白龙脊要塞》：古龙血脉术士 / 重装圣武士 / 剑斗士 / 矮人铁匠
    clear_jobs();
    const job_t = pick([200, 205, 214, 218], rand);
    era.set(`talent:${cid}:${job_t}`, 1);
    era.set(`talent:${cid}:249`, 1); // 铁壁
    era.set(`talent:${cid}:314`, pick([5, 5, 11, 0], rand));
    era.set(`talent:${cid}:315`, pick([19, 24, 29, 30, 36, 40, 44, 102], rand));
    era.set(`talent:${cid}:316`, pick([15, 23, 30, 48, 50, 55], rand));
    era.set(`talent:${cid}:300`, pick([1, 4, 5, 9, 10], rand));
    era.set(`talent:${cid}:306`, pick([1, 4, 5, 11, 13], rand));
    era.set(`talent:${cid}:304`, pick([5, 9, 11, 17], rand));
    era.set(`talent:${cid}:349`, 1); // 子宫性感
    era.set(`talent:${cid}:104`, 1); // 私处敏感
    era.set(`talent:${cid}:41`, 1); // 不惧疼痛
    era.set(`talent:${cid}:188`, 1); // 斗姬
    era.set(`talent:${cid}:232`, 1); // 淫壶
    era.set(`talent:${cid}:276`, 1); // 冰之能力者
    era.set(`cflag:${cid}:580`, 3200 + rand(2501));
  } else if (campaign_id === 9) {
    // 战役 9《天界浮空城》：炽天神侍 / 天界候补主神 / 星界武僧
    clear_jobs();
    const job_t = pick([202, 211, 214, 219], rand);
    era.set(`talent:${cid}:${job_t}`, 1);
    era.set(`talent:${cid}:117`, 1); // 治疗
    era.set(`talent:${cid}:314`, pick([6, 6, 8], rand));
    era.set(`talent:${cid}:315`, pick([25, 29, 31, 42, 51, 55, 101], rand));
    era.set(`talent:${cid}:316`, pick([3, 4, 17, 43, 54], rand));
    era.set(`talent:${cid}:300`, pick([1, 5, 9, 10, 12], rand));
    era.set(`talent:${cid}:306`, pick([1, 4, 11, 13], rand));
    era.set(`talent:${cid}:304`, pick([1, 4, 13, 18, 19], rand));
    era.set(`talent:${cid}:0`, 1); // 处女
    era.set(`talent:${cid}:30`, 1); // 看重贞操
    era.set(`talent:${cid}:349`, 1); // 子宫性感
    era.set(`talent:${cid}:352`, 1); // 腸液分泌体質
    era.set(`talent:${cid}:106`, 1); // 肛门敏感
    era.set(`talent:${cid}:233`, 1); // 淫肛
    era.set(`talent:${cid}:278`, 1); // 光之能力者
    era.set(`cflag:${cid}:152`, 90 + rand(11));
    era.set(`cflag:${cid}:580`, 4000 + rand(3001));
  } else if (campaign_id === 10) {
    // 战役 10《星界英灵殿》：传奇半神 / 纯血魔族 / 堕天使 / 四柱统领
    clear_jobs();
    const job_t = pick([210, 211, 219, 222], rand);
    era.set(`talent:${cid}:${job_t}`, 1);
    era.set(`talent:${cid}:220`, 1); // 精英
    era.set(`talent:${cid}:314`, pick([1, 5, 8, 9], rand));
    era.set(`talent:${cid}:315`, pick([44, 46, 95, 97, 98, 101, 102, 104, 106], rand));
    era.set(`talent:${cid}:316`, pick([1, 15, 19, 27, 44, 58], rand));
    era.set(`talent:${cid}:300`, pick([1, 3, 5, 8, 9, 14], rand));
    era.set(`talent:${cid}:306`, pick([4, 7, 11, 13, 14], rand));
    era.set(`talent:${cid}:304`, pick([4, 12, 13, 18, 19], rand));
    era.set(`talent:${cid}:109`, 0);
    era.set(`talent:${cid}:110`, 1); // 巨乳
    era.set(`talent:${cid}:91`, 1); // 魅惑
    era.set(`talent:${cid}:92`, 1); // 谜之魅力
    era.set(`talent:${cid}:348`, 1); // 吸精体质
    era.set(`talent:${cid}:349`, 1); // 子宫性感
    era.set(`talent:${cid}:350`, 1); // 发情体质
    era.set(`talent:${cid}:50`, 1); // 快速学习
    era.set(`talent:${cid}:181`, 1); // 倾城
    era.set(`talent:${cid}:277`, 1); // 雷之能力者
    era.set(`talent:${cid}:${pick([230, 231, 232, 233], rand)}`, 1);
    era.set(`cflag:${cid}:580`, 5000 + rand(5001));
  }

  // v0.6.4：按战役 1~10 的阶梯等级（Lv.50 ~ Lv.500）赋予俘虏对应阶梯面板与初始战斗装备
  const rec_lv = CAMPAIGN_RECOMMENDED_LV[campaign_id] || campaign_id * 50;
  const theme_presets = {
    1: { outfit: 104, weapon: 55, armor: 62 },
    2: { outfit: 226, weapon: 53, armor: 63 },
    3: { outfit: 234, weapon: 59, armor: 68 },
    4: { outfit: 206, weapon: 55, armor: 64 },
    5: { outfit: 102, weapon: 55, armor: 62 },
    6: { outfit: 234, weapon: 59, armor: 68 },
    7: { outfit: 208, weapon: 54, armor: 65 },
    8: { outfit: 105, weapon: 56, armor: 67 },
    9: { outfit: 207, weapon: 53, armor: 66 },
    10: { outfit: 232, weapon: 58, armor: 69 },
  };
  const tp = theme_presets[campaign_id] || theme_presets[2];
  const target_lv = Math.max(25, Math.floor(rec_lv * 0.7));
  const target_atk = Math.max(28, Math.floor(rec_lv * 0.65));
  const target_def = Math.max(28, Math.floor(rec_lv * 0.65));
  const target_hp = Math.max(2100, 1800 + campaign_id * 280);
  chara(cid).chara.等级 = Math.max(chara(cid).chara.等级 || 1, target_lv);
  chara(cid).chara.基础攻击 = Math.max(chara(cid).chara.基础攻击 || 15, target_atk);
  chara(cid).chara.基础防御 = Math.max(chara(cid).chara.基础防御 || 15, target_def);
  chara(cid).dungeon.攻击力 = Math.max(chara(cid).dungeon.攻击力 || 15, target_atk);
  chara(cid).dungeon.防御力 = Math.max(chara(cid).dungeon.防御力 || 15, target_def);
  chara(cid).dungeon.体力上限 = Math.max(chara(cid).dungeon.体力上限 || 1500, target_hp);
  era.set(`maxbase:${cid}:1`, target_hp);
  chara(cid).dungeon.体力 = target_hp;
  chara(cid).dungeon.气力 = target_hp;
  era.set(`cflag:${cid}:172`, 3);
  era.set(`cflag:${cid}:173`, 3);
  era.set(`cflag:${cid}:41`, tp.outfit);
  era.set(`cflag:${cid}:42`, tp.acc || 0);
  era.set(`cflag:${cid}:45`, 0);
  era.set(`cflag:${cid}:46`, 0);
  wearing_cloth_all(cid);
  wearing_cloth_able(cid);
  record_wardrobe_unlock(cid, tp.outfit);
  era.set(`cflag:${cid}:550`, tp.weapon);
  era.set(`cflag:${cid}:553`, tp.armor);
  if (era.get(`talent:${cid}:0`) === 1) {
    era.set(`talent:${cid}:157`, 0);
    era.set(`talent:${cid}:330`, 1);
    era.set(`cflag:${cid}:601`, 0);
    era.set(`cflag:${cid}:15`, -1);
    era.set(`cflag:${cid}:16`, -1);
    for (const e_id of [0, 4, 5, 60, 62, 74]) {
      era.set(`exp:${cid}:${e_id}`, 0);
    }
    const fam = era.get(`talent:${cid}:320`) || 0;
    if (fam > 0) {
      const sibs = Math.trunc((fam % 1000000000) / 100000) * 100000;
      era.set(`talent:${cid}:320`, sibs + (fam % 10));
    }
  }
  resolve_talent_conflicts(cid);
  char_body_generate_wapped(cid, rand);
}

/**
 * 战役第 6 层通关结算：
 * 1. 解锁下一阶远征猎场（`set_max_cleared_campaign(campaign_id)`，图1 通关解锁图2……直至图10）；
 * 2. 发放阶梯金币/威望/经验大奖（享受【黄金掠夺令】与【深渊主宰】倍率加成）；
 * 3. 首次通关生擒该猎场唯一【位面首领（Lv.65 ~ Lv.515）】关入地牢；
 *    重复通关则生擒 1 名【猎场特产上位素质精锐俘虏】并为参战奴隶永久提升三维面板！
 */
/**
 * 十阶远征位面首领（图1~图10）权威固定人设、外貌三围、性格口上路由与素质矩阵表
 */
const CAMPAIGN_BOSS_CONFIGS = {
  1: {
    name: '白露',
    title: '被邪教推上神坛的「活体香炉」药师娘',
    self_pronoun: '我',
    gold: 5500,
    prestige: 5,
    exp_bonus: 220,
    lv: 65,
    atk: 75,
    def: 75,
    job_talent: 216, // 炼金术士/药师
    skill_talent: 250, // 咒术
    personality_talent: 162, // 懦弱 (K2)
    race: 0, // 人类
    make_race: 0,
    origin: 16, // 采药人
    reason: 37, // 被狂信徒强行奉为神女锁在祭坛
    skin: 255, // 白皙
    bust: 109, // 贫乳 (B杯)
    hair_color: 7, // 绿发
    hair_state: 1, // 直发
    hair_length: 201, // 长发
    hair_cut: 1,
    hair_style: 8, // 麻花辫
    lip_type: 5, // 薄唇
    eye_color: 3, // 绿色
    eye_type: 5, // 水汪汪眼
    body_type: 80, // 纤细
    nipple_type: 1,
    pubic_type: 20,
    charm_point: 12,
    habit: 12,
    like_thing: 10,
    age_human: 17,
    age_race: 17,
    height: 1530, // 153.0cm
    weight: 430,  // 43.0kg
    b: 800,       // 80.0cm -> B cup
    w: 540,       // 54.0cm
    h: 790,       // 79.0cm
    cup_expect: 'B',
    base_talents: [0, 10, 40, 42, 60, 102, 108],
    extra_talents: [91, 350, 357],
    abls: { 10: 2, 11: 2, 16: 2 },
    faith: 20,
    karma: 40,
    personal_gold: 2200,
    gear: { outfit: 104, under: 4, socks: 5, weapon: 55, armor: 62 },
    desc: '因汗液与体液自带奇异催情花香，被赤森邪教徒强行推上祭坛当「活体香炉」供奉的怯懦人类采药少女，在祭坛崩塌时吓得抱头蹲防，被远征军顺手抱回了地牢！',
  },
  2: {
    name: '克拉拉',
    title: '架空老院长的「腹黑账房」代理修女长',
    self_pronoun: '人家',
    gold: 8000,
    prestige: 6,
    exp_bonus: 300,
    lv: 115,
    atk: 115,
    def: 130,
    job_talent: 202, // 神官
    skill_talent: 242, // 法术
    personality_talent: 175, // 伶俐 (K15)
    race: 0, // 人类
    make_race: 0,
    origin: 15, // 商人
    reason: 2, // 敛财与做假账
    skin: 255, // 白皙
    bust: 0, // 标准普乳 (C杯)
    hair_color: 2, // 栗发
    hair_state: 1, // 直发
    hair_length: 150, // 中长发
    hair_cut: 2,
    hair_style: 4, // 束发
    lip_type: 2,
    eye_color: 4, // 金色
    eye_type: 11, // 狐狸眼
    body_type: 101,
    nipple_type: 2,
    pubic_type: 60,
    charm_point: 18,
    habit: 15,
    like_thing: 1, // 金钱
    age_human: 20,
    age_race: 20,
    height: 1580, // 158.0cm
    weight: 475,  // 47.5kg
    b: 845,       // 84.5cm -> C cup
    w: 560,       // 56.0cm
    h: 830,       // 83.0cm
    cup_expect: 'C',
    base_talents: [0, 16, 21, 52, 81, 102, 108],
    extra_talents: [117, 130, 356, 360],
    abls: { 10: 1, 12: 3, 16: 3 },
    faith: 35,
    karma: -20,
    personal_gold: 6800,
    gear: { outfit: 226, under: 4, socks: 5, weapon: 53, armor: 63 },
    desc: '表面向北境领主哭穷化缘，背地里在银翼修道院地窖酿私酒放高利贷的腹黑账房修女长，算盘还没打完就被远征军连人带小金库一锅端回了魔王城！',
  },
  3: {
    name: '奈菲尔',
    title: '王庭破产出来接私活的「拜金艳舞姬」',
    self_pronoun: '妾身',
    gold: 10500,
    prestige: 7,
    exp_bonus: 380,
    lv: 165,
    atk: 160,
    def: 145,
    job_talent: 217, // 舞娘
    skill_talent: 258, // 俊足（灵动舞步）
    personality_talent: 166, // 恶女 (K6)
    race: 0, // 人类
    make_race: 0,
    origin: 8, // 贵族
    reason: 5, // 替破产王室还债
    skin: 253, // 褐色肌肤
    bust: 0, // 标准匀称 (D杯)
    hair_color: 1, // 金发
    hair_state: 2, // 卷发
    hair_length: 201, // 长发
    hair_cut: 1,
    hair_style: 2, // 侧马尾
    lip_type: 3, // 丰润
    eye_color: 3, // 翠绿
    eye_type: 13, // 桃花眼
    body_type: 101,
    nipple_type: 5,
    pubic_type: 50,
    charm_point: 50,
    habit: 1,
    like_thing: 1,
    age_human: 21,
    age_race: 21,
    height: 1650, // 165.0cm
    weight: 510,  // 51.0kg
    b: 900,       // 90.0cm -> D cup
    w: 570,       // 57.0cm
    h: 880,       // 88.0cm
    cup_expect: 'D',
    base_talents: [16, 26, 33, 52, 63, 70, 91, 92, 102, 104],
    extra_talents: [181, 349, 352, 358],
    abls: { 11: 3, 12: 4, 16: 3, 17: 2 },
    faith: 10,
    karma: -30,
    personal_gold: 5500,
    gear: { outfit: 234, under: 6, socks: 8, weapon: 54, armor: 64 },
    desc: '因黄金沙海王庭财政破产而不得不蒙面在绿洲赌场跳艳舞赚外快的落魄第一王女，发现魔王城比自家王宫阔绰得多后，半推半就地跟着远征军搬进了地牢！',
  },
  4: {
    name: '薇薇安',
    title: '把自己改造成魔导人偶的「社恐宅女塔主」',
    self_pronoun: '本塔主',
    gold: 13000,
    prestige: 8,
    exp_bonus: 460,
    lv: 215,
    atk: 215,
    def: 185,
    job_talent: 201, // 魔法师
    skill_talent: 242, // 法术
    personality_talent: 172, // 智慧 (K12)
    race: 12, // 人造人（霍姆克鲁斯）
    make_race: 0,
    origin: 1, // 学生/学者
    reason: 14, // 闭门研究禁忌炼金术
    skin: 255, // 白皙
    bust: 109, // 贫乳 (A杯)
    hair_color: 5, // 银发
    hair_state: 1, // 直发
    hair_length: 201, // 长发
    hair_cut: 3, // 姬发式齐刘海
    hair_style: 1, // 散发
    lip_type: 5,
    eye_color: 6, // 紫色
    eye_type: 7, // 半睁死鱼眼
    body_type: 50, // 娇小骨感
    nipple_type: 1,
    pubic_type: 0, // 光滑无毛
    charm_point: 15,
    habit: 10,
    like_thing: 12,
    age_human: 18,
    age_race: 84,
    height: 1490, // 149.0cm
    weight: 405,  // 40.5kg
    b: 755,       // 75.5cm -> A cup
    w: 510,       // 51.0cm
    h: 750,       // 75.0cm
    cup_expect: 'A',
    base_talents: [0, 15, 21, 50, 62, 100, 102, 104, 106, 108],
    extra_talents: [88, 348, 354, 355, 356, 373, 383],
    abls: { 12: 3, 14: 2 },
    faith: 0,
    karma: 0,
    personal_gold: 5000,
    gear: { outfit: 103, under: 3, socks: 4, weapon: 55, armor: 65 },
    desc: '极度讨厌出门社交、干脆将自身肉体炼成「痛觉与快感神经放大三倍」活体霍姆克鲁斯的星辉魔导塔宅女塔主，在实验室断电后像猫一样被远征军从法阵里拎了出来！',
  },
  5: {
    name: '椿',
    title: '冬眠刚醒就被迫营业的「树精大德鲁伊」',
    self_pronoun: '妾身',
    gold: 15000,
    prestige: 9,
    exp_bonus: 550,
    lv: 265,
    atk: 235,
    def: 255,
    job_talent: 221, // 游侠/德鲁伊
    skill_talent: 242, // 自然法术
    personality_talent: 160, // 慈爱 (K0)
    race: 13, // 树精（德鲁伊）
    make_race: 1,
    origin: 17, // 隐士
    reason: 19, // 守护古树苗床
    skin: 255, // 白皙
    bust: 110, // 巨乳 (G杯)
    hair_color: 7, // 翠绿发
    hair_state: 6, // 蓬松卷发
    hair_length: 250, // 极长发
    hair_cut: 1,
    hair_style: 10, // 侧编发
    lip_type: 3, // 丰润
    eye_color: 4, // 琥珀金
    eye_type: 2, // 温和垂眼
    body_type: 150, // 丰腴
    nipple_type: 5,
    pubic_type: 100,
    charm_point: 20,
    habit: 8,
    like_thing: 8,
    age_human: 24,
    age_race: 320,
    height: 1680, // 168.0cm
    weight: 560,  // 56.0kg
    b: 990,       // 99.0cm -> G cup
    w: 610,       // 61.0cm
    h: 940,       // 94.0cm
    cup_expect: 'G',
    base_talents: [24, 35, 51, 60, 63, 104, 108, 111, 130],
    extra_talents: [117, 348, 350, 358, 360],
    abls: { 10: 2, 11: 2, 16: 4 },
    faith: 60,
    karma: 120,
    personal_gold: 5500,
    gear: { outfit: 104, under: 2, socks: 2, weapon: 56, armor: 66 },
    desc: '与古树共生三百年、说话慢吞吞且浑身散发甜润树汁奶香的树精大德鲁伊，原本还在树洞里冬眠打盹，迷迷糊糊间就被远征军连着藤蔓摇篮一起抬进了魔王城！',
  },
  6: {
    name: '梅露辛',
    title: '靠海豚音炸鱼的「偶像病塞壬歌姬」',
    self_pronoun: '人家',
    gold: 17500,
    prestige: 10,
    exp_bonus: 650,
    lv: 315,
    atk: 295,
    def: 270,
    job_talent: 215, // 吟游诗人/歌姬
    skill_talent: 241, // 魔术（深海魔音）
    personality_talent: 161, // 自信家 (K1)
    race: 14, // 塞壬（海妖）
    make_race: 1,
    origin: 51, // 歌女
    reason: 11, // 举办巡回演唱会
    skin: 255, // 白皙
    bust: 0, // 标准普乳 (C杯)
    hair_color: 13, // 水蓝发
    hair_state: 6, // 波浪发
    hair_length: 201, // 长发
    hair_cut: 1,
    hair_style: 5, // 双马尾
    lip_type: 3, // 水润
    eye_color: 2, // 蓝色
    eye_type: 13, // 闪亮大眼
    body_type: 101,
    nipple_type: 3,
    pubic_type: 50,
    charm_point: 33,
    habit: 1,
    like_thing: 11,
    age_human: 19,
    age_race: 110,
    height: 1610, // 161.0cm
    weight: 480,  // 48.0kg
    b: 860,       // 86.0cm -> C cup
    w: 560,       // 56.0cm
    h: 850,       // 85.0cm
    cup_expect: 'C',
    base_talents: [0, 16, 26, 28, 33, 52, 91, 92, 106, 185],
    extra_talents: [181, 349, 357, 359, 375],
    abls: { 11: 2, 12: 4, 16: 3 },
    faith: 15,
    karma: 10,
    personal_gold: 6200,
    gear: { outfit: 234, under: 6, socks: 8, weapon: 54, armor: 66 },
    desc: '患有重度偶像病、把远征军攻城误以为是「狂热粉丝团来抢前排握手券」的深海塞壬头牌歌姬，一路还在给魔物签名就被装进水晶球押回了魔王城！',
  },
  7: {
    name: '伊丽莎白',
    title: '晕血且怕蒜的「家里蹲末代血族女伯爵」',
    self_pronoun: '本伯爵',
    gold: 20000,
    prestige: 11,
    exp_bonus: 780,
    lv: 365,
    atk: 355,
    def: 330,
    job_talent: 222, // 邪术师
    skill_talent: 250, // 血咒
    personality_talent: 177, // 傲岸 (K17)
    race: 3, // 吸血鬼
    make_race: 3,
    origin: 8, // 贵族
    reason: 10, // 被迫出棺营业
    skin: 255, // 苍白细腻
    bust: 109, // 贫乳 (B杯)
    hair_color: 5, // 银白发
    hair_state: 1, // 直发
    hair_length: 201, // 长发
    hair_cut: 3, // 齐刘海
    hair_style: 6, // 双螺旋卷
    lip_type: 5, // 樱唇带小虎牙
    eye_color: 5, // 猩红
    eye_type: 3, // 吊眼梢
    body_type: 80, // 纤巧
    nipple_type: 2,
    pubic_type: 10,
    charm_point: 41,
    habit: 18,
    like_thing: 6,
    age_human: 18,
    age_race: 410,
    height: 1600, // 160.0cm
    weight: 465,  // 46.5kg
    b: 825,       // 82.5cm -> B cup
    w: 550,       // 55.0cm
    h: 820,       // 82.0cm
    cup_expect: 'B',
    base_talents: [0, 11, 15, 16, 61, 80, 91, 102, 108, 245],
    extra_talents: [350, 359, 374, 380],
    abls: { 11: 3, 12: 3, 15: 2 },
    faith: 0,
    karma: -80,
    personal_gold: 7500,
    gear: { outfit: 208, under: 6, socks: 8, weapon: 57, armor: 67 },
    desc: '端着高脚杯自诩暗夜真祖，实际上杯里装的是蔓越莓汁（因为天生晕血只能靠吸食粘膜津液维生）的家里蹲血族女伯爵，连同她最爱的天鹅绒棺材一起被抬进了地牢！',
  },
  8: {
    name: '赫尔薇尔',
    title: '冷面寡言却怕摸尾巴的「半龙重装督军」',
    self_pronoun: '我',
    gold: 23000,
    prestige: 12,
    exp_bonus: 920,
    lv: 415,
    atk: 420,
    def: 410,
    job_talent: 219, // 魔剑士
    skill_talent: 241, // 剑术
    personality_talent: 164, // 冷静 (K4)
    race: 15, // 半龙人
    make_race: 5,
    origin: 19, // 骑士/军人
    reason: 1, // 镇守白龙脊边疆
    skin: 255, // 白皙
    bust: 0, // 标准紧致 (D杯)
    hair_color: 6, // 冰蓝发
    hair_state: 1, // 直发
    hair_length: 180, // 中长发
    hair_cut: 2,
    hair_style: 3, // 高马尾
    lip_type: 1,
    eye_color: 4, // 竖瞳金眸
    eye_type: 3, // 凛冽丹凤眼
    body_type: 101,
    nipple_type: 1,
    pubic_type: 60,
    charm_point: 45,
    habit: 22,
    like_thing: 4,
    age_human: 22,
    age_race: 180,
    height: 1710, // 171.0cm
    weight: 545,  // 54.5kg
    b: 925,       // 92.5cm -> D cup
    w: 580,       // 58.0cm
    h: 880,       // 88.0cm
    cup_expect: 'D',
    base_talents: [0, 12, 15, 18, 20, 30, 41, 102, 106, 246, 264],
    extra_talents: [233, 352, 372, 373, 375],
    abls: { 0: 2, 2: 2 },
    faith: 40,
    karma: 70,
    personal_gold: 7200,
    gear: { outfit: 105, under: 1, socks: 3, weapon: 58, armor: 68 },
    desc: '镇守白龙脊要塞、平时冷若冰霜惜字如金的半龙重装女督军，唯独尾椎与龙尾根部是致命敏感带，在混战中被远征军一把攥住尾巴根后瞬间全身脱力遭生擒！',
  },
  9: {
    name: '乌列尔',
    title: '苦修走火入魔的「狂信异端审问官」',
    self_pronoun: '本审判官',
    gold: 26500,
    prestige: 14,
    exp_bonus: 1100,
    lv: 465,
    atk: 465,
    def: 460,
    job_talent: 214, // 圣骑士/审判官
    skill_talent: 242, // 圣光裁决
    personality_talent: 176, // 虔诚 (K16)
    race: 16, // 炽天使
    make_race: 6,
    origin: 22, // 异端审问官
    reason: 40, // 净化世间色欲异端
    skin: 255, // 白皙
    bust: 110, // 巨乳 (E杯)
    hair_color: 1, // 金发
    hair_state: 1, // 直发
    hair_length: 201, // 长发
    hair_cut: 2,
    hair_style: 9, // 盘发
    lip_type: 1,
    eye_color: 2, // 苍蓝
    eye_type: 3, // 威严眼
    body_type: 101,
    nipple_type: 1,
    pubic_type: 40,
    charm_point: 49,
    habit: 47,
    like_thing: 15,
    age_human: 23,
    age_race: 650,
    height: 1660, // 166.0cm
    weight: 520,  // 52.0kg
    b: 930,       // 93.0cm -> E cup
    w: 580,       // 58.0cm
    h: 900,       // 90.0cm
    cup_expect: 'E',
    base_talents: [0, 15, 20, 30, 32, 71, 80, 102, 104, 108, 245],
    extra_talents: [232, 348, 355, 371, 372, 377],
    abls: { 10: 1, 15: 3 },
    faith: 100,
    karma: 180,
    personal_gold: 8000,
    gear: { outfit: 207, under: 4, socks: 5, weapon: 58, armor: 69 },
    desc: '天界审判庭最严苛的狂信异端审问官，长期靠自我鞭笞压抑体内汹涌的色欲，落入魔王之手后竟把调教凌辱当成「神赐的终极苦修试炼」，眼神狂热地被押入地牢！',
  },
  10: {
    name: '阿斯托莉亚',
    title: '守望空殿千年的「星界半神女武神」',
    self_pronoun: '本座',
    gold: 32000,
    prestige: 18,
    exp_bonus: 1400,
    lv: 515,
    atk: 540,
    def: 530,
    job_talent: 200, // 勇者/半神女武神
    skill_talent: 241, // 神枪术
    personality_talent: 163, // 高贵 (K3)
    race: 17, // 星界半神
    make_race: 6,
    origin: 8, // 神裔王族
    reason: 45, // 独自守望诸神黄昏后的空殿
    skin: 255, // 白皙
    bust: 110, // 巨乳 (F杯)
    hair_color: 10, // 暗金星辉发
    hair_state: 6, // 华丽长卷发
    hair_length: 260, // 极长发
    hair_cut: 1,
    hair_style: 12, // 皇冠披发
    lip_type: 3, // 丰润
    eye_color: 4, // 璀璨金瞳
    eye_type: 13, // 丹凤威严眼
    body_type: 101,
    nipple_type: 5,
    pubic_type: 80,
    charm_point: 49,
    habit: 1,
    like_thing: 13,
    age_human: 24,
    age_race: 999,
    height: 1720, // 172.0cm
    weight: 550,  // 55.0kg
    b: 980,       // 98.0cm -> F cup
    w: 590,       // 59.0cm
    h: 920,       // 92.0cm
    cup_expect: 'F',
    base_talents: [0, 15, 50, 91, 92, 102, 104, 106, 108, 245, 277],
    extra_talents: [181, 232, 348, 349, 350, 352],
    abls: { 0: 3, 1: 3, 2: 3, 3: 3, 11: 3, 12: 4 },
    faith: 50,
    karma: 40,
    personal_gold: 9000,
    gear: { outfit: 232, under: 6, socks: 8, weapon: 58, armor: 69 },
    desc: '诸神黄昏后独自镇守星界英灵殿千年的最后一位半神女武神，在被远征军正面击碎神枪与孤高神格的那一刻，反而露出如释重负的微红叹息，甘愿戴上枷锁步入魔王城！',
  },
};

/**
 * 将指定角色槽位覆写为第 campaign_id 图位面首领的 100% 确定性固定人设与面板（零随机残留）。
 * @param {number} cid 目标角色槽位 ID
 * @param {number} campaign_id 战役编号 (1..10)
 * @param {{ preview?: boolean }} [options] preview=true 时展示首领战满额等级攻防，preview=false 时按生擒入牢次元枷锁态设置
 */
function apply_campaign_boss_preset(cid, campaign_id, options = {}) {
  const cfg = CAMPAIGN_BOSS_CONFIGS[campaign_id] || CAMPAIGN_BOSS_CONFIGS[1];
  const is_preview = Boolean(options && options.preview);
  const seal_slot = 360 + campaign_id;

  // 1. 固定真名与自称
  era.set(`callname:${cid}:-1`, cfg.name);
  era.set(`callname:${cid}:-2`, cfg.name);
  era.set(`cstr:${cid}:60`, cfg.self_pronoun || '我');
  era.set(`cstr:${cid}:31`, cfg.self_pronoun || '我');

  // 2. 清空全部随机素质、能力、随机性经验、刻印宝珠、初吻初体验与随机家族残留，杜绝 chara_make 残留
  for (let t = 0; t <= 500; t += 1) {
    era.set(`talent:${cid}:${t}`, 0);
  }
  for (let a = 0; a <= 70; a += 1) {
    era.set(`abl:${cid}:${a}`, 0);
  }
  for (let e = 0; e <= 100; e += 1) {
    era.set(`exp:${cid}:${e}`, 0);
  }
  for (let m = 0; m <= 10; m += 1) {
    era.set(`mark:${cid}:${m}`, 0);
  }
  for (let j = 0; j <= 100; j += 1) {
    era.set(`juel:${cid}:${j}`, 0);
  }
  era.set(`cflag:${cid}:15`, -1);
  era.set(`cflag:${cid}:16`, -1);
  era.set(`cstr:${cid}:3`, '');
  era.set(`cstr:${cid}:4`, '');
  for (const fslot of [601, 604, 605, 608, 609, 610]) {
    era.set(`cflag:${cid}:${fslot}`, 0);
  }
  for (let ext = 1; ext < 10; ext += 1) {
    if ((era.get(`c_relation_sub:${cid}:${ext}`) || 0) !== 0) {
      era.set(`c_relation_sub:${cid}:${ext}`, 0);
    }
  }
  if (!is_preview) {
    clear_non_offspring_family_relations(cid);
  }

  // 3. 写入职阶、技能、固定性格（口上路由）、肤色、胸围、咒印与固定素质矩阵
  era.set(`talent:${cid}:${cfg.job_talent}`, 1);
  if (cfg.skill_talent) era.set(`talent:${cid}:${cfg.skill_talent}`, 1);
  if (cfg.personality_talent) era.set(`talent:${cid}:${cfg.personality_talent}`, 1);
  if (cfg.skin) era.set(`talent:${cid}:${cfg.skin}`, 1);
  if (cfg.bust) era.set(`talent:${cid}:${cfg.bust}`, 1);
  era.set(`talent:${cid}:${seal_slot}`, 1);
  for (const bt of cfg.base_talents || []) {
    era.set(`talent:${cid}:${bt}`, 1);
  }
  for (const et of cfg.extra_talents || []) {
    era.set(`talent:${cid}:${et}`, 1);
  }

  // 4. 写入固定外貌与出身契机编码 (300..317)
  era.set(`talent:${cid}:300`, cfg.hair_color);
  era.set(`talent:${cid}:301`, cfg.hair_state || 1);
  era.set(`talent:${cid}:302`, cfg.hair_length || 201);
  era.set(`talent:${cid}:303`, cfg.hair_cut || 1);
  era.set(`talent:${cid}:304`, cfg.hair_style);
  era.set(`talent:${cid}:305`, cfg.eye_type || 2);
  era.set(`talent:${cid}:306`, cfg.eye_color);
  era.set(`talent:${cid}:307`, cfg.lip_type || 3);
  era.set(`talent:${cid}:308`, cfg.body_type || 101);
  era.set(`talent:${cid}:309`, cfg.nipple_type || 1);
  era.set(`talent:${cid}:310`, cfg.pubic_type || 80);
  era.set(`talent:${cid}:311`, cfg.pubic_type || 80);
  era.set(`talent:${cid}:312`, cfg.charm_point || 12);
  era.set(`talent:${cid}:313`, cfg.habit || 1);
  era.set(`talent:${cid}:314`, cfg.race);
  era.set(`talent:${cid}:321`, cfg.race);
  era.set(`talent:${cid}:315`, cfg.origin);
  era.set(`talent:${cid}:316`, cfg.reason);
  era.set(`talent:${cid}:317`, cfg.like_thing || 10);

  // 5. 写入固定年龄与身高体重三围 (cflag:451..457)
  era.set(`cflag:${cid}:451`, cfg.age_human);
  era.set(`cflag:${cid}:452`, cfg.age_race);
  era.set(`cflag:${cid}:453`, cfg.height);
  era.set(`cflag:${cid}:454`, cfg.weight);
  era.set(`cflag:${cid}:455`, cfg.b);
  era.set(`cflag:${cid}:456`, cfg.w);
  era.set(`cflag:${cid}:457`, cfg.h);
  const underbust = Math.trunc((cfg.height * (43100 + (cfg.body_type || 101))) / 100000);
  era.set(`cflag:${cid}:459`, underbust);
  era.set(`cflag:${cid}:458`, Math.max(0, cfg.b - underbust));

  // 6. 写入固定初始能力 (ABL)
  for (const [k, v] of Object.entries(cfg.abls || {})) {
    era.set(`abl:${cid}:${Number(k)}`, v);
  }

  // 7. 写入战斗四维、体力气力、信仰、善恶、嫁妆与首领专属标记 cflag:9387
  const boss_hp = Math.max(2200, 1800 + campaign_id * 300);
  // 【方案B1】十阶位面首领入狱保留 80% 关底等级（Lv.52 ~ Lv.412），消除后三图首领腰斩断层
  const sealed_lv = Math.min(420, Math.max(35, Math.floor(cfg.lv * 0.8)));
  const sealed_atk = Math.min(380, Math.max(40, Math.floor(cfg.atk * 0.8)));
  const sealed_def = Math.min(380, Math.max(40, Math.floor(cfg.def * 0.8)));
  const use_lv = is_preview ? cfg.lv : sealed_lv;
  const use_atk = is_preview ? cfg.atk : sealed_atk;
  const use_def = is_preview ? cfg.def : sealed_def;

  chara(cid).invasion.状态 = 0;
  chara(cid).chara.等级 = use_lv;
  chara(cid).chara.基础攻击 = use_atk;
  chara(cid).chara.基础防御 = use_def;
  chara(cid).dungeon.攻击力 = use_atk;
  chara(cid).dungeon.防御力 = use_def;
  chara(cid).dungeon.体力上限 = boss_hp;
  era.set(`maxbase:${cid}:1`, boss_hp);
  chara(cid).dungeon.体力 = boss_hp;
  chara(cid).dungeon.气力 = boss_hp;
  era.set(`cflag:${cid}:152`, cfg.faith);
  era.set(`cflag:${cid}:151`, cfg.karma);
  era.set(`cflag:${cid}:580`, cfg.personal_gold);
  era.set(`cflag:${cid}:9387`, campaign_id);

  // 8. 写入固定服装与武具
  const bg = cfg.gear || { outfit: 104, under: 6, socks: 8, weapon: 55, armor: 62 };
  era.set(`cflag:${cid}:172`, bg.under);
  era.set(`cflag:${cid}:173`, bg.under);
  era.set(`cflag:${cid}:41`, bg.outfit);
  era.set(`cflag:${cid}:42`, bg.acc || 0);
  era.set(`cflag:${cid}:45`, 0);
  era.set(`cflag:${cid}:46`, 0);
  era.set(`cflag:${cid}:170`, bg.socks);
  era.set(`cflag:${cid}:171`, 0);
  wearing_cloth_all(cid);
  wearing_cloth_able(cid);
  if (!is_preview) {
    record_wardrobe_unlock(cid, bg.outfit);
  }
  era.set(`cflag:${cid}:550`, bg.weapon);
  era.set(`cflag:${cid}:553`, bg.armor);
  resolve_talent_conflicts(cid);
}

// 仅补录有独立身份依据的旧首领。改过姓名的角色仍可用预设的固定档案识别。
function matches_legacy_boss(cid, stage) {
  const cfg = CAMPAIGN_BOSS_CONFIGS[stage];
  if (!cfg || !can_be_campaign_boss(cid) || !era.get(`talent:${cid}:${360 + stage}`)) return false;
  if (is_campaign_boss_captured(stage) &&
      [chara_callname(cid), era.get(`callname:${cid}:-2`)].includes(cfg.name)) return true;
  return era.get(`cflag:${cid}:451`) === cfg.age_human &&
    era.get(`cflag:${cid}:452`) === cfg.age_race &&
    era.get(`cflag:${cid}:453`) === cfg.height &&
    era.get(`talent:${cid}:315`) === cfg.origin;
}

/**
 * 查找城内已生擒的第 campaign_id 图位面首领角色 ID（未生擒或已除名返回 0）。
 * @param {number} campaign_id 1..10
 * @returns {number}
 */
function find_captured_campaign_boss_cid(campaign_id) {
  const cfg = CAMPAIGN_BOSS_CONFIGS[campaign_id];
  if (!cfg) return 0;
  const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
  for (const cid of added) {
    if (!can_be_campaign_boss(cid)) continue;
    if (is_pending_removal(cid) || (era.get(`cflag:${cid}:1`) || 0) === -1) continue;
    if ((era.get(`cflag:${cid}:9387`) || 0) === campaign_id) return cid;
  }
  // 旧档查询只在已有生擒记录时补录，咒印还须与姓名或固定档案相符。
  if (is_campaign_boss_captured(campaign_id)) {
    for (const cid of added) {
      if (!can_be_campaign_boss(cid) || era.get(`cflag:${cid}:9387`)) continue;
      if (is_pending_removal(cid) || (era.get(`cflag:${cid}:1`) || 0) === -1) continue;
      if (matches_legacy_boss(cid, Number(campaign_id))) {
        era.set(`cflag:${cid}:9387`, campaign_id);
        return cid;
      }
    }
  }
  return 0;
}

/**
 * 在侵攻/远征界面打开第 campaign_id 图位面首领的「同个人面板（show_chara_info 5页全览）」：
 * - 若已生擒入城，直接展示城内实时角色面板（反映最新调教进度、好感与刻印）；
 * - 若尚未生擒，使用临时预览槽 211 渲染 100% 确定性的首领五页个人面板，退出时自动清理零残留。
 * @param {number} campaign_id 1..10
 * @param {(n: number) => number} [rand]
 */
async function inspect_campaign_boss_panel(campaign_id, rand = default_rand) {
  const { show_chara_info } = require('#/page/page-chara-info-show');
  const PREVIEW_SLOT = 211;
  let cur_stage = campaign_id >= 1 && campaign_id <= 10 ? campaign_id : 1;
  let sub_page = 0; // 默认打开第 1 页（状态+素质+能力），支持切 -2(总览) / 0 / 1 / 2 / 3 / 4(个人志)

  const SUB_PAGE_NAMES = {
    '-2': '一屏全览页',
    0: '第1页/基础状态与素质能力',
    1: '第2页/刻印与经验记录',
    2: '第3页/外观三围与着装',
    3: '第4页/上位素质觉醒条件',
    4: '第5页/个人志与心境档案',
  };

  for (;;) {
    await change_screen();
    const cfg = CAMPAIGN_BOSS_CONFIGS[cur_stage] || CAMPAIGN_BOSS_CONFIGS[1];
    const captured_cid = find_captured_campaign_boss_cid(cur_stage);
    const unlocked = is_campaign_unlocked(cur_stage);
    const boss_captured_flag = is_campaign_boss_captured(cur_stage) || captured_cid > 0;
    const sealed_lv = Math.min(260, Math.max(35, Math.floor(cfg.lv * 0.55)));
    const sealed_atk = Math.min(240, Math.max(40, Math.floor(cfg.atk * 0.55)));
    const sealed_def = Math.min(240, Math.max(40, Math.floor(cfg.def * 0.55)));

    const status_str =
      captured_cid > 0
        ? `✓ 已生擒入城（城内编号 NO.${captured_cid} / 展示实时调教面板）`
        : boss_captured_flag
          ? '✓ 曾生擒过该首领（展示首领初始档案）'
          : unlocked
            ? '位面已解锁 / 踏破第 6 层即可生擒入狱'
            : `位面未解锁（需先通关第 ${cur_stage - 1} 图）`;

    era.drawLine();
    era.print([
      {
        content: ` ▌【十阶远征位面首领个人面板 / 第 ${cur_stage}/10 图${CAMPAIGN_STAGE_NAMES[cur_stage] || ''}】`,
        color: '#ffd787',
        fontWeight: 'bold',
      },
      {
        content: `　|　当前视图：【${SUB_PAGE_NAMES[String(sub_page)] || '第1页'}】`,
        color: '#88ccff',
      },
    ]);
    era.print(
      ` 　• 首领真名与尊号：「${cfg.name}」——【${cfg.title}】　|　状态：${status_str}`,
    );
    era.print(
      ` 　• 首领战满额战力：Lv.${cfg.lv}（攻 ${cfg.atk} / 防 ${cfg.def}）　➔　生擒入牢次元枷锁态：Lv.${sealed_lv}（攻 ${sealed_atk} / 防 ${sealed_def} | 随身嫁妆 ${cfg.personal_gold} G）`,
    );

    if (captured_cid > 0) {
      await show_chara_info(captured_cid, sub_page, rand);
    } else {
      const had_211 = (era.getAddedCharacters ? era.getAddedCharacters() : []).includes(PREVIEW_SLOT);
      const saved_211 = had_211 ? snapshot_chara(PREVIEW_SLOT) : null;
      if (!had_211) {
        era.addCharacter(PREVIEW_SLOT);
        await add_chara_ex(PREVIEW_SLOT);
      }
      try {
        apply_campaign_boss_preset(PREVIEW_SLOT, cur_stage, { preview: true });
        await show_chara_info(PREVIEW_SLOT, sub_page, rand);
      } finally {
        if (had_211 && saved_211) {
          restore_chara(PREVIEW_SLOT, saved_211);
        } else if (!had_211) {
          party_del(PREVIEW_SLOT);
          era.removeCharacter(PREVIEW_SLOT);
          cn_rebuild();
        }
      }
    }

    era.drawLine();
    const intro_on = ((era.get('flag:5') || 0) & 2048) !== 0;
    era.printButton('◀ 上一页（状态/外观/个人志）', 101, {
      title: '向前切换个人面板子页（第1页状态素质 ⇄ 第2页刻印经验 ⇄ 第3页外观着装 ⇄ 第4页觉醒条件 ⇄ 第5页个人志）。',
    });
    era.printButton('下一页（状态/外观/个人志） ▶', 102, {
      title: '向后切换个人面板子页（第1页状态素质 ➔ 第2页刻印经验 ➔ 第3页外观着装 ➔ 第4页觉醒条件 ➔ 第5页个人志）。',
    });
    era.printButton(sub_page === -2 ? '切回分页模式(第1页)' : '一屏总览页(-2页)', 100, {
      title: '在一屏内同时展开状态、全部素质、能力、经验、外观与三围。',
    });
    era.printButton('直达第5页/个人志与传记', 105, {
      title: '直接查看该位面首领的专属身世传记，战力评估与六档心境自白。',
    });
    era.printButton(
      `切换档案视角（当前：${intro_on ? '口上自我介绍' : '客观档案纪要'}）`,
      19,
      {
        title: '在客观第三人称档案与首领第一人称口上自我介绍之间切换。',
      },
    );
    era.println();
    for (let s = 1; s <= 10; s += 1) {
      const bcfg = CAMPAIGN_BOSS_CONFIGS[s];
      const cap = find_captured_campaign_boss_cid(s) > 0 || is_campaign_boss_captured(s);
      era.printButton(
        `${s === cur_stage ? '★' : ''}[图${s}]${bcfg.name}${cap ? '(已擒)' : ''}`,
        s,
        {
          title: `查看第 ${s} 图${CAMPAIGN_STAGE_NAMES[s] || ''}首领【${bcfg.title}】「${bcfg.name}」（Lv.${bcfg.lv}）的个人面板。`,
        },
      );
    }
    era.println();
    era.printButton('返回上一级', 999, { title: '关闭位面首领个人面板预览。' });

    const ans = await era.input();
    if (ans === 999) return 0;
    if (ans === 100) {
      sub_page = sub_page === -2 ? 0 : -2;
      continue;
    }
    if (ans === 105) {
      sub_page = 4;
      continue;
    }
    if (ans === 101) {
      if (sub_page === -2) sub_page = 4;
      else sub_page = sub_page <= 0 ? 4 : sub_page - 1;
      continue;
    }
    if (ans === 102) {
      if (sub_page === -2) sub_page = 0;
      else sub_page = sub_page >= 4 ? 0 : sub_page + 1;
      continue;
    }
    if (ans === 19) {
      const cur_f5 = era.get('flag:5') || 0;
      era.set('flag:5', (cur_f5 & 2048) !== 0 ? cur_f5 - 2048 : cur_f5 + 2048);
      continue;
    }
    if (ans >= 1 && ans <= 10) {
      cur_stage = ans;
      continue;
    }
  }
}

/**
 * 十阶远征位面首领图鉴总表 + 选人进入个人面板预览（供 [109] 侵略 与 [115] 远征猎场 调用）。
 * @param {number} [initial_stage=0] 若传入 1..10 则直接打开对应首领的个人面板
 * @param {(n: number) => number} [rand]
 */
async function show_campaign_boss_pokedex(initial_stage = 0, rand = default_rand) {
  if (initial_stage >= 1 && initial_stage <= 10) {
    return await inspect_campaign_boss_panel(initial_stage, rand);
  }
  const strip_ui_parens = (s) =>
    String(s || '')
      .replace(/\s*[（(]\s*([^）)]*)\s*[）)]/g, (_, inner) => (inner ? ` / ${inner}` : ''))
      .replace(/\s+\/\s+([，。；：｜])/g, '$1');
  for (;;) {
    await change_screen();
    era.drawLine();
    era.print([
      {
        content: ' ▌【向着世界之外 / 十阶位面首领图鉴】不占时段 / 悬停查看双阶权能与简介',
        color: '#ffd787',
        fontWeight: 'bold',
      },
    ]);
    era.print(
      ' 　点击任意位面首领编号 [1]~[10] 可查阅完整 5 页个人面板，包含外貌三围、性格口上、上位素质与个人传记，未征服亦可查阅。',
    );
    era.drawLine();

    for (let s = 1; s <= 10; s += 1) {
      const cfg = CAMPAIGN_BOSS_CONFIGS[s];
      const cap_cid = find_captured_campaign_boss_cid(s);
      const unlocked = is_campaign_unlocked(s);
      const badge =
        cap_cid > 0
          ? `✓已生擒/NO.${cap_cid}`
          : is_campaign_boss_captured(s)
            ? '✓曾生擒'
            : unlocked
              ? '可讨伐'
              : '未解锁';
      const cup =
        cfg.cup_expect ||
        (cfg.b - cfg.w >= 400
          ? 'I'
          : cfg.b - cfg.w >= 380
            ? 'H'
            : cfg.b - cfg.w >= 340
              ? 'G'
              : 'F');
      const size_summary = `${Math.trunc(cfg.height / 10)}cm / B${Math.trunc(cfg.b / 10)}(${cup})/W${Math.trunc(cfg.w / 10)}/H${Math.trunc(cfg.h / 10)}`;
      const perk_lines = require('#/system/expedition-boss-perks').get_boss_perk_status_lines(s);
      era.printButton(
        `[图${s}｜${badge}] 「${cfg.name}」【${cfg.title}】 / Lv.${cfg.lv} ｜ ${size_summary} | 特产：${strip_ui_parens(CAMPAIGN_TRAIT_BADGES[s])}`,
        s,
        {
          title: `${strip_ui_parens(cfg.desc)}\n${strip_ui_parens(perk_lines.tier1_line)}\n${strip_ui_parens(perk_lines.tier2_line)}\n点击查看「${cfg.name}」的完整 5 页个人面板。`,
        },
      );
    }
    era.drawLine();
    era.printButton('返回', 999, { title: '返回上一级菜单。' });

    const res = await era.input();
    if (res === 999) return 0;
    if (res >= 1 && res <= 10) {
      await inspect_campaign_boss_panel(res, rand);
    }
  }
}

function evict_random_hero_slot(evict_cid) {
  try {
    release_equipment(evict_cid);
  } catch (_) {}
  party_del(evict_cid);
  if (era_flag.target === evict_cid) era_flag.target = -1;
  if (era_flag.assi === evict_cid) era_flag.assi = -1;
  era.removeCharacter(evict_cid);
  cn_rebuild();
}

async function reward_and_capture_campaign_boss(campaign_id, rand) {
  const rand_n = rand ?? default_rand;
  const cfg = CAMPAIGN_BOSS_CONFIGS[campaign_id] || CAMPAIGN_BOSS_CONFIGS[1];
  const rogue = get_active_roguelike_bonuses(0);
  const reward_mult = rogue.reward_mult || 1.0;
  const final_gold = Math.floor(cfg.gold * reward_mult);
  const final_exp = Math.floor(cfg.exp_bonus * reward_mult);

  const was_cleared = is_campaign_cleared(campaign_id);
  set_max_cleared_campaign(campaign_id);
  try {
    await require('#/system/quest-bus').quest_report('trap_catch');
    await require('#/system/quest-bus').quest_state_daily();
  } catch (_) {
    log_caught_error('page/page-campaign:reward_and_capture_campaign_boss', _);
  }
  const first_boss_capture =
    !is_campaign_boss_captured(campaign_id) ||
    find_captured_campaign_boss_cid(campaign_id) === 0;

  // 1. 发放通关金币与威望
  era_flag.money += final_gold;
  era_exflag.legit_money += final_gold;
  era_exflag.prestige = (era_exflag.prestige || 0) + cfg.prestige;

  // 为全城所有拥有该战役咒印的角色发放远征战斗经验与属性锤炼奖励
  const seal_slot = 360 + campaign_id;
  const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
  for (const c of added) {
    if (c > 0 && (era.get(`talent:${c}:${seal_slot}`) || 0) !== 0) {
      era.add(`exp:${c}:80`, final_exp);
      era.add(`exp:${c}:81`, first_boss_capture ? 2 : 1);
      if (!first_boss_capture) {
        // 重复通关额外锤炼出征主力三维（0.6.9 收敛为 +2/+2/+50）
        chara(c).chara.基础攻击 = (chara(c).chara.基础攻击 || 20) + 2;
        chara(c).chara.基础防御 = (chara(c).chara.基础防御 || 20) + 2;
        chara(c).dungeon.攻击力 = chara(c).chara.基础攻击;
        chara(c).dungeon.防御力 = chara(c).chara.基础防御;
        chara(c).dungeon.体力上限 = (chara(c).dungeon.体力上限 || 1500) + 50;
      }
    }
  }

  era.drawLine();
  era.print(` ❖ 【远征凯旋战利品结算 / 第 ${campaign_id} 图${CAMPAIGN_STAGE_NAMES[campaign_id] || ''}】 ❖`);
  era.print(
    ` ★ 掠夺远征猎场财宝：金币 +${final_gold} G | 魔王威望 +${cfg.prestige} | 参战奴隶战斗经验 +${final_exp}（武勋章+1）！`,
  );
  if (!was_cleared) {
    era.print(
      ` ★★ 已铭刻第 ${campaign_id} 图${CAMPAIGN_STAGE_NAMES[campaign_id]}首通战绩（当前累计通关 ${get_cleared_campaign_count()} / 10 图）！`,
    );
  }

  // 唯一首领先取空闲高号；重复通关的精锐俘虏仍受普通编制限制。
  const free_slots = first_boss_capture
    ? get_free_special_hero_slots()
    : get_free_random_hero_slots(true);

  if (free_slots.length === 0 && first_boss_capture) {
    // 【P0修复】首次生擒唯一位面首领时若64席随机勇者栏位已满，自动遣散/赎金折算1名未沦陷且未婚的普通随机勇者俘虏腾出栏位，杜绝唯一首领丢失
    const cur_added = era.getAddedCharacters ? era.getAddedCharacters() : [];
    const evict_candidates = cur_added.filter(
      (c) =>
        is_random_hero_slot(c) && is_random_hero(c) &&
        !is_special_hero_occupant(c) &&
        (era.get(`cflag:${c}:9387`) || 0) === 0 &&
        (era.get(`cflag:${c}:601`) || 0) === 0 &&
        (era.get(`talent:${c}:153`) || 0) === 0 &&
        (era.get(`talent:${c}:154`) || 0) === 0,
    );
    evict_candidates.sort((a, b) => {
      const fallen_a = (era.get(`talent:${a}:85`) || 0) + (era.get(`talent:${a}:76`) || 0);
      const fallen_b = (era.get(`talent:${b}:85`) || 0) + (era.get(`talent:${b}:76`) || 0);
      if (fallen_a !== fallen_b) return fallen_a - fallen_b;
      return (era.get(`cflag:${a}:2`) || 0) - (era.get(`cflag:${b}:2`) || 0);
    });
    if (evict_candidates.length > 0) {
      const evict_cid = evict_candidates[0];
      const evict_name = chara_callname(evict_cid);
      evict_random_hero_slot(evict_cid);
      era_flag.money += 5000;
      era_exflag.legit_money += 5000;
      free_slots.push(evict_cid);
      era.print(
        ` ※ 地牢随机勇者栏位已满，已自动将普通战俘「${evict_name}」折算为 +5,000 G 赎金遣散，为位面首领【${cfg.title}】「${cfg.name}」腾出专属囚室！`,
      );
    }
  }

  if (free_slots.length === 0) {
    era_flag.money += 5000;
    era_exflag.legit_money += 5000;
    await era.printAndWait(
      ` ※ 由于地牢随机勇者栏位已满，生擒的【${cfg.title}】「${cfg.name}」已折算为额外赎金 +5,000 G 入库！`,
    );
    return 0;
  }

  const boss_cid = first_boss_capture ? free_slots[0] : pick(free_slots, rand_n);
  era.addCharacter(boss_cid);
  await add_chara_ex(boss_cid);
  era.set('flag:402', 1);
  await chara_make(boss_cid, -1, cfg.make_race ?? 0, rand, boss_cid, undefined, {
    skip_bait: first_boss_capture,
  });
  era.set('flag:402', 0);

  if (!first_boss_capture) {
    // 重复通关：生擒携带该猎场全套上位素质的【异界上位精锐俘虏】（避免同一位面唯一首领无限重复克隆）
    apply_campaign_slave_theme(boss_cid, campaign_id, rand_n);
    era.set(`talent:${boss_cid}:${seal_slot}`, 1);
    era.set(`talent:${boss_cid}:220`, 1);
    chara(boss_cid).invasion.状态 = 0;
    const badge_str_repeat = CAMPAIGN_TRAIT_BADGES[campaign_id] || '';
    era.drawLine();
    era.print(
      ` ★ 异界精锐生擒（重复征伐战利品）：【${CAMPAIGN_STAGE_NAMES[campaign_id]} / 上位精锐俘虏】「${chara_callname(boss_cid)}」！`,
    );
    if (badge_str_repeat) {
      era.print(` ★ 俘虏自带猎场特产上位素质：${badge_str_repeat}`);
    }
    era.print(' ★ 参战奴隶在重复征伐中获得深渊洗礼：基础攻击+2、基础防御+2、体力上限+50！');
    await era.waitAnyKey();
    return boss_cid;
  }

  mark_campaign_boss_captured(campaign_id);

  // 首次通关：写入 100% 确定性的位面首领固定真名、外貌三围、性格口上路由与素质矩阵
  apply_campaign_boss_preset(boss_cid, campaign_id, { preview: false });

  const boss_name = chara_callname(boss_cid);
  const badge_str = CAMPAIGN_TRAIT_BADGES[campaign_id] || '';
  era.drawLine();
  era.print(` ★ 首领生擒：【${cfg.title}】「${boss_name}」（首领战 Lv.${cfg.lv} ➔ 入牢封印 Lv.${chara(boss_cid).chara.等级}）！`);
  if (badge_str) {
    era.print(` ★ 首领自带上位素质：${badge_str}`);
  }
  era.print(` 　${cfg.desc}`);
  await era.waitAnyKey();
  try {
    await require('#/page/page-chara-info-show').show_chara_info(
      boss_cid,
      -2,
      rand,
    );
    await era.waitAnyKey();
  } catch (_) {
    /* 测试环境兜底 */
    log_caught_error('page/page-campaign:reward_and_capture_campaign_boss', _);
  }
  return boss_cid;
}

async function select_campaign() {
  for (;;) {
    await change_screen();
    const cleared_cnt = get_cleared_campaign_count();
    era.drawLine();
    era.print(' ▌【请选择远征猎场 / 向着世界之外 / Lv.50 ~ Lv.500 十阶梯位面副本】');
    era.print(
      ` 　※ 远征铁则：仅限派遣魔城亲自培养的奴隶出征；随四界征服进度自由挑图（人间1~3 / 精灵4~6 / 龙山7~8 / 天界9~10），当前已通关 ${cleared_cnt} / 10 图。`,
    );
    era.print(
      ' 　※ 深渊赐福构筑：6 层推进途中每层可从 3 项【深渊赐福】择 1 叠加，凑齐同流派 2/3 件激活套装共鸣。',
    );
    era.drawLine();
    for (const slot of CAMPAIGN_SLOT_IDS) {
      await campaign_exist_family.call(slot, { whenMissing: 0, args: [slot] });
    }
    era.drawLine();
    era.printButton(
      '查看十阶位面首领图鉴与个人面板 / 未征服亦可查阅素质三围与传记',
      88,
      {
        title:
          '不占时段；随时查看第 1~10 图位面首领 / 白露至阿斯托莉亚 / 的完整 5 页个人面板、固定外貌三围、口上性格与特产上位素质。',
      },
    );
    era.printButton('返回', 999, { title: '返回上一级画面。' });

    try {
      const campaignGallery = Array.from({ length: 10 }, (_, idx) => {
        const stage = idx + 1;
        return {
          stage,
          acc: stage,
          name: CAMPAIGN_STAGE_NAMES[stage] || `第 ${stage} 图`,
          recLv: CAMPAIGN_RECOMMENDED_LV[stage] || stage * 50,
          unlocked: is_campaign_unlocked(stage),
          cleared: is_campaign_cleared(stage),
          image: get_campaign_banner_path(stage),
        };
      });
      emit_generic_subpage_ui({
        subpage: 'expedition',
        title: '异界远征 / 十阶梯位面猎场',
        bannerImage: CAMPAIGN_OVERVIEW_BANNERS.demon_muster,
        chips: [`已通关 ${cleared_cnt} / 10 图`],
        quickActions: [
          { acc: 88, label: '首领图鉴' },
          { acc: 999, label: '返回', isExit: true },
        ],
        campaignGallery,
      });
    } catch (err) {
      log_caught_error('page/page-campaign:select_campaign_ui', err);
    }

    const result = await era.input();
    if (result === 999) {
      return 0;
    }
    if (result === 88) {
      await show_campaign_boss_pokedex(0);
      continue;
    }
    if (result >= 1 && result <= 10) {
      if (!is_campaign_unlocked(result)) {
        const realm_req =
          result >= 9
            ? '【天界】'
            : result >= 7
              ? '【龙之山】'
              : result >= 4
                ? '【精灵之森】'
                : '【人间界】';
        await era.printAndWait(
          `*【位面封印未解】需先在 [109] 侵略 中彻底征服${realm_req}，才能撕开第 ${result} 图${CAMPAIGN_STAGE_NAMES[result] || ''}（推荐 Lv.${result * 50}）的次元屏障！*`,
        );
        continue;
      }
      reset_roguelike_run();
      await campaign_set_family.call(result, { whenMissing: 0, args: [] });
      era_flag.campaign_story_progress = 0; // FLAG:401 = 0 深度重置
      return 0;
    }
  }
}

/**
 * 派遣子菜单一页：渲染列表 + 翻页/返回按钮。
 */
function render_dispatch_page(no_page, candidate_ids) {
  const active = era_flag.hero_campaign_active || 1;
  const rec_lv = CAMPAIGN_RECOMMENDED_LV[active] || active * 50;
  era.drawLine();
  era.print(
    `选择要派往第 ${active} 图${CAMPAIGN_STAGE_NAMES[active] || ''}（推荐等级 Lv.${rec_lv}）的主力奴隶（已陷落/屈服Lv3/顺从Lv3或等级≥20 将自动获赐通行咒印）`,
  );
  const boons_camp = require('#/chara/chara-category').get_homefront_wife_boons();
  if (boons_camp.summary_text) {
    era.print([{ content: ` ${boons_camp.summary_text}`, color: '#ffd787' }]);
  }
  era.print('要派遣谁呢？');
  era.drawLine();
  if (candidate_ids.length === 0) {
    era.print(
      '※ 当前无可派遣的战斗人员（注：玛奥/莉莉/菲娅/露露姆等内政眷属需先在 [101] 能力显示 -> [2] 职业转职 中转职为战斗职业方可出征）。',
    );
  }
  const window_ids = candidate_ids.slice(
    no_page * NUM_PAGE,
    (no_page + 1) * NUM_PAGE,
  );
  for (const cid of window_ids) {
    life_list_item(cid);
  }
  era.printButton('- 上一页', 1000, { title: '翻到上一页角色列表。' });
  era.printButton('返  回', 999, { title: '结束派遣并返回远征猎场主菜单。' });
  era.printButton('- 下一页', 1001, { title: '翻到下一页角色列表。' });
}

/**
 * 历史兼容保留接口（v0.6.4 起主菜单已移除买随机向导按钮，仅保留函数供旧探针调用）。
 */
async function recruit_campaign_slave(rand) {
  const active = era_flag.hero_campaign_active || 1;
  const gold_cost = 3000 + active * 1500;
  const mp_cost = Math.max(200, Math.floor((era.get('maxbase:0:1') || 1000) * 0.35));
  if (era_flag.money < gold_cost || chara(0).dungeon.气力 < mp_cost) {
    return 0;
  }
  const rand_n = rand ?? default_rand;
  const recruited = await rand_chara_make(
    rand,
    () => char_make_inport(1, rand_n),
    true,
  );
  if (recruited === 0) return 0;
  apply_campaign_slave_theme(recruited, active, rand_n);
  era_flag.money -= gold_cost;
  era_exflag.legit_money -= gold_cost;
  chara(0).dungeon.气力 -= mp_cost;
  const talent_slot = active + 360;
  era.set(`talent:${recruited}:${talent_slot}`, 1);
  return recruited;
}

/**
 * 历史兼容保留接口（v0.6.4 起主菜单已移除跳过副本强袭掠夺按钮，仅保留函数供旧探针调用）。
 */
async function plunder_campaign_elite_hero(rand) {
  const active = era_flag.hero_campaign_active;
  if (active < 1) return 0;
  const gold_cost = 4000 + active * 1500;
  const mp_cost = 300;
  if (era_flag.money < gold_cost || chara(0).dungeon.气力 < mp_cost) {
    return 0;
  }
  const rand_n = rand ?? default_rand;
  const occupied = new Set(era.getAddedCharacters ? era.getAddedCharacters() : []);
  const free_slots = [];
  for (let s = 1; s <= 16; s += 1) {
    if (!occupied.has(s)) free_slots.push(s);
  }
  if (free_slots.length === 0) return 0;

  for (;;) {
    const cid = pick(free_slots, rand_n);
    era.addCharacter(cid);
    await add_chara_ex(cid);
    era.set('flag:402', 1);
    await chara_make(cid, -1, 0, rand, cid);
    era.set('flag:402', 0);

    apply_campaign_slave_theme(cid, active, rand_n);
    const talent_slot = active + 360;
    era.set(`talent:${cid}:${talent_slot}`, 1);
    era.set(`talent:${cid}:220`, 1);
    chara(cid).invasion.状态 = 0;

    const ans = await era.input();
    if (ans === 1) {
      party_del(cid);
      era.removeCharacter(cid);
      cn_rebuild();
      if (era_flag.money < gold_cost + 800) return 0;
      era_flag.money -= 800;
      era_exflag.legit_money -= 800;
      continue;
    }
    if (ans === 3) {
      party_del(cid);
      era.removeCharacter(cid);
      cn_rebuild();
      return 0;
    }
    if (ans === 2) {
      era_flag.money -= gold_cost;
      era_exflag.legit_money -= gold_cost;
      chara(0).dungeon.气力 -= mp_cost;
      await era.waitAnyKey();
      return cid;
    }
  }
}

/**
 * 派遣分支：奴隷派遣（仅限城内自己培养的主力奴隶刻印咒印出征）。
 */
async function dispatch_campaign_slave(no_page) {
  const talent_slot = era_flag.hero_campaign_active + 360;
  const slot_name =
    era.get(`talentname:${talent_slot}`) ||
    SEAL_FALLBACK_NAMES[talent_slot] ||
    '远征咒印';
  for (;;) {
    await change_screen();
    const numbers = roster_numbers();
    const candidate_ids = sort_unique_first(
      sort_by_number(
        era.getAddedCharacters().filter((c) => {
          if (c <= 0 || is_non_combatant_wife(c)) return false;
          if (is_pending_removal(c)) return false;
          if ((era.get(`cflag:${c}:9343`) || 0) === 1) return false;
          if (chara(c).stronghold.魔王之影) return false;
          if (ptj_dispatch_state(c).active) return false;
          if ((era.get(`base:${c}:0`) || 0) < 1) return false;
          const st = chara(c).invasion.状态;
          if (st !== 0 && st !== 12) return false;
          // 仅展示已驯服/顺从/陷落/士兵化/魔裔或已持本次咒印的角色，彻底排除未调教战俘与已处死/示众/放逐角色
          return (
            (era.get(`talent:${c}:${talent_slot}`) || 0) !== 0 ||
            (era.get(`cflag:${c}:0`) || 0) > 0 ||
            (era.get(`talent:${c}:254`) || 0) !== 0 ||
            (era.get(`talent:${c}:220`) || 0) !== 0 ||
            (era.get(`talent:${c}:85`) || 0) !== 0 ||
            (era.get(`talent:${c}:76`) || 0) !== 0 ||
            (era.get(`mark:${c}:2`) || 0) >= 3 ||
            (era.get(`abl:${c}:10`) || 0) >= 3 ||
            (era.get(`cflag:${c}:9`) || 0) >= 20 ||
            (era.get(`ex_talent:${c}:2`) || 0) !== 0
          );
        }),
        numbers,
      ),
    );
    const max_page = Math.max(
      0,
      Math.ceil(candidate_ids.length / NUM_PAGE) - 1,
    );
    render_dispatch_page(no_page, candidate_ids);
    const result = await era.input();
    if (result === 999) {
      return no_page;
    }
    if (result === 1000) {
      if (no_page > 0) no_page -= 1;
      continue;
    }
    if (result === 1001) {
      if (no_page < max_page) no_page += 1;
      continue;
    }
    const picked_cid = resolve_life_list_cid(result, numbers);
    if (picked_cid <= 0 || !candidate_ids.includes(picked_cid)) {
      continue;
    }
    if (chara(picked_cid).dungeon.体力 < 1) {
      continue;
    }
    if (chara(picked_cid).stronghold.魔王之影) {
      era.print(`由于${chara_callname(picked_cid)}是魔王之影而无法派遣`);
      await era.waitAnyKey();
      continue;
    }
    if (chara(picked_cid).invasion.状态 === 12) {
      era.print(`${chara_callname(picked_cid)}已经被派遣了`);
      await era.waitAnyKey();
      continue;
    }
    if (chara(picked_cid).invasion.状态 !== 0) {
      era.print(`${chara_callname(picked_cid)}当前无法被派遣`);
      await era.waitAnyKey();
      continue;
    }

    // 若尚未持有该战役咒印，检查是否已陷落/屈服Lv3/顺从Lv3/等级>=20
    if ((era.get(`talent:${picked_cid}:${talent_slot}`) || 0) === 0) {
      const can_bestow =
        (era.get(`cflag:${picked_cid}:0`) || 0) > 0 ||
        (era.get(`talent:${picked_cid}:254`) || 0) !== 0 ||
        (era.get(`talent:${picked_cid}:220`) || 0) !== 0 ||
        (era.get(`talent:${picked_cid}:85`) || 0) !== 0 ||
        (era.get(`talent:${picked_cid}:76`) || 0) !== 0 ||
        (era.get(`mark:${picked_cid}:2`) || 0) >= 3 ||
        (era.get(`abl:${picked_cid}:10`) || 0) >= 3 ||
        (era.get(`cflag:${picked_cid}:9`) || 0) >= 20 ||
        (era.get(`ex_talent:${picked_cid}:2`) || 0) !== 0;
      if (!can_bestow) {
        era.print(
          `无法派遣没有【${slot_name}】且尚未顺从（需爱慕/淫乱/屈服Lv3/顺从Lv3或LV≥20）的奴隶`,
        );
        await era.waitAnyKey();
        continue;
      }
      era.set(`talent:${picked_cid}:${talent_slot}`, 1);
      era.print(
        `★ 魔王亲自在 ${chara_callname(picked_cid)} 身上烙下了【${slot_name}】，准许她作为主力出征！`,
      );
    }

    chara(picked_cid).invasion.状态 = 12;
    require('#/system/equip/weapon-restore').weapon_restore(picked_cid);
    chara(picked_cid).dungeon.侵攻阶层 = Math.max(
      1,
      (era_flag.campaign_story_progress || 0) + 1,
    );
    chara(picked_cid).invasion.回城标志 = 0;
    chara(picked_cid).dungeon.目标阶层 = 6;
    chara(picked_cid).invasion.存档点 = 1;
    era.print(
      `派遣了${chara_callname(picked_cid)}（Lv.${chara(picked_cid).chara.等级 || 1}）前往远征猎场第 ${chara(picked_cid).dungeon.侵攻阶层} 层！`,
    );
    era.print(
      '※ 远征队每日换日自动推进（达标主力 Lv.>推荐等级 1人推1层/6日、2人推2层/3日、3人+推3层/2日）；也可点 [3] 亲自督战额外推 1 层并手选赐福。',
    );
    await era.waitAnyKey();
  }
}

/** 本半日是否已执行过手动「亲自督战」（用于防止同一次换日结算内连续触发自动推进导致残血双战） */
let campaign_supervised_this_turn = false;

function mark_campaign_supervised_this_turn() {
  campaign_supervised_this_turn = true;
}

function consume_campaign_supervised_this_turn() {
  const was = campaign_supervised_this_turn;
  campaign_supervised_this_turn = false;
  return was;
}

/**
 * 亲自督战·率队闯关推进 1 层（加速手段：耗半日 + 手动 3选1 深渊赐福 + 触发异界守军实战）：
 * - 远征队在未手动督战时每日换日会自动推进 1 层；亲自督战可额外加速推进并精准手选赐福流派（最高 1 天推 2 层）。
 * - 督战完成后置 `campaign_supervised_this_turn = true` 与 `CFLAG:cid:530 = 1`，避免同半日换日时无回复连续双战。
 */
async function advance_campaign_step(rand = default_rand) {
  const active = era_flag.hero_campaign_active;
  if (active < 1) return 0;
  const dispatched = era
    .getAddedCharacters()
    .filter((cid) => cid > 0 && chara(cid).invasion.状态 === 12);
  if (dispatched.length === 0) {
    await era.printAndWait(
      '*当前尚未派遣任何奴隶进入远征猎场，请先点击 [2] 派遣自己培养的奴隶出征！*',
    );
    return 0;
  }
  const step_gold = 1500 + active * 500;
  if (era_flag.money < step_gold) {
    await era.printAndWait(
      `*补给军费不足！推进本猎场需要 ${step_gold} G 军费（当前仅 ${era_flag.money} G）！*`,
    );
    return 0;
  }
  const base_step_mp = require('#/chara/maou-sovereign-talent').has_maou_talent('7B')
    ? 150
    : 250;
  const has_airship = (era.get('item:95') || 0) > 0;
  const step_mp = has_airship ? Math.floor(base_step_mp * 0.65) : base_step_mp;
  if (chara(0).dungeon.气力 < step_mp) {
    await era.printAndWait(
      `*魔王气力不足 ${step_mp} 点，无法进行水晶球魔力督战！*`,
    );
    return 0;
  }
  for (const cid of dispatched) {
    const max_hp = era.get(`maxbase:${cid}:0`) || 1500;
    if ((chara(cid).dungeon.体力 || 0) <= 320) {
      await era.printAndWait(
        `*远征队员 ${chara_callname(cid)} 当前体力过低（${chara(cid).dungeon.体力}/${max_hp}），请先休整或选择恢复类深渊赐福！*`,
      );
      return 0;
    }
  }

  era_flag.money -= step_gold;
  era_exflag.legit_money -= step_gold;
  chara(0).dungeon.气力 -= step_mp;
  const {
    campaign_story_family,
    campaign_ending,
  } = require('#/dungeon/dungeon');
  const { dungeon_party_battle } = require('#/dungeon/dungeon-battle');

  const cur_prog = era_flag.campaign_story_progress || 0;
  const target_floor = Math.min(6, cur_prog + 1);
  const rec_lv = CAMPAIGN_RECOMMENDED_LV[active] || active * 50;

  for (const cid of dispatched) {
    chara(cid).dungeon.侵攻阶层 = target_floor;
    era.set(`cflag:${cid}:530`, 0);
  }

  // 1. 触发本层【深渊赐福 · 3选1 肉鸽构筑】
  await prompt_floor_blessing_choice(target_floor, rand);

  era.drawLine();
  era.print(
    ` ▌【水晶球魔力督战 / 第 ${target_floor} / 6 层（猎场推荐 Lv.${rec_lv}）】（耗半日 / 军费-${step_gold}G / 气力-${step_mp}）`,
  );
  print_roguelike_build_summary();

  // 2. 播放本层水晶球渗透剧情
  if (cur_prog < 6) {
    await campaign_story_family.call(active, { whenMissing: 0, args: [] });
  }

  // 3. 率领远征队与本层强化的异界守军（600~609）展开实战（享受深渊赐福与套装共鸣）！
  const leader_cid = dispatched[0];
  era.drawLine();
  era.print(
    ` 远征主力「${chara_callname(leader_cid)}」（Lv.${chara(leader_cid).chara.等级 || 1}）率队迎战第 ${target_floor} 层异界守军！`,
  );
  await dungeon_party_battle(leader_cid, rand, { d20: 100 });

  // 检查队长是否在战斗中力竭败退（death_check 会将败北角色状态置为 0）
  if (chara(leader_cid).invasion.状态 !== 12) {
    for (const cid of dispatched) {
      party_del(cid);
      chara(cid).invasion.状态 = 0;
      chara(cid).invasion.回城标志 = 0;
      chara(cid).dungeon.体力 = Math.max(500, chara(cid).dungeon.体力 || 500);
      chara(cid).dungeon.气力 = Math.max(300, chara(cid).dungeon.气力 || 300);
      era.set(`cflag:${cid}:530`, 1);
    }
    era.drawLine();
    await era.printAndWait(
      ` ※ 远征队在第 ${target_floor} 层遭遇强敌阻击力竭不支，已被魔王的紧急空间法阵安全召回据点！（建议提升奴隶等级至 Lv.${rec_lv} 左右或搭配防守/越级深渊赐福后再战）`,
    );
    mark_campaign_supervised_this_turn();
    return 1;
  }

  // 4. 战斗胜利：推进层数、发放经验，并标记 CFLAG:530 = 1 防止 TURNEND 二次结算
  era_flag.campaign_story_progress = target_floor;
  const rogue = get_active_roguelike_bonuses(leader_cid);
  const exp_mult_8b = require('#/chara/maou-sovereign-talent').has_maou_talent('8B')
    ? 1.25
    : 1.0;
  const { get_current_stage_lv_cap } = require('#/dungeon/dungeon-lvup');
  const camp_stage_cap = Math.max(active * 50, get_current_stage_lv_cap(1).cap || 50);
  // v1.0.7：远征每层经验对齐百日60%容错模型（6层+通关≈当期部下锁×190，让远征队100天内可自循环直通图10）
  const exp_gain = Math.floor(
    Math.max(45 + active * 25, Math.floor(camp_stage_cap * 21)) *
      (rogue.reward_mult || 1) *
      exp_mult_8b,
  );
  const floor_gold = Math.floor((400 + active * 250) * (rogue.reward_mult || 1));
  era_flag.money += floor_gold;
  era_exflag.legit_money += floor_gold;

  for (const cid of dispatched) {
    const next_f = Math.min(6, target_floor + 1);
    chara(cid).dungeon.侵攻阶层 = next_f;
    chara(cid).invasion.回城标志 = 0;
    era.add(`exp:${cid}:80`, exp_gain);
    era.set(`cflag:${cid}:530`, 1); // 标记本日已行动，避免 TURNEND 重复跑 run_dungeon
  }
  era.print(
    ` ★ 第 ${target_floor} 层突破成功！缴获异界战利品 +${floor_gold} G，参战队员获得 +${exp_gain} 战斗经验！`,
  );

  if (era_flag.campaign_story_progress >= 6) {
    era.drawLine();
    era.print(' ★★ 远征军已踏破全部 6 层防线，直抵位面核心王座，首领决战与终局生擒开始！');
    await era.waitAnyKey();
    await campaign_ending();
  } else if ((era.version && era.version.engine !== undefined) || (era.print && era.print._s)) {
    await era.waitAnyKey();
  }
  try {
    await require('#/system/quest-bus').quest_state_daily();
  } catch (_) {
    log_caught_error('page/page-campaign:advance_campaign_step', _);
  }
  mark_campaign_supervised_this_turn();
  return 1;
}

/**
 * 每日换日自动推进 1 层远征进度（零半日/零军费/零魔王气力消耗）：
 * - 由 `turnend-settle.js` 在换日（`era_flag.time === 0`）且本半日未执行亲自督战时自动调用。
 * - 自动择优汲取本层深渊赐福并执行异界守军实战；突破满 6 层后自动触发 `campaign_ending()` 结算与首领生擒。
 */
async function auto_advance_campaign_step(rand = default_rand) {
  const active = era_flag.hero_campaign_active;
  if (active < 1) return 0;
  const dispatched = era
    .getAddedCharacters()
    .filter((cid) => cid > 0 && chara(cid).invasion.状态 === 12);
  if (dispatched.length === 0) return 0;

  const low_hp_members = dispatched.filter(
    (cid) => (chara(cid).dungeon.体力 || 0) <= 320,
  );
  if (low_hp_members.length > 0) {
    const low_names = low_hp_members.map((c) => chara_callname(c)).join('、');
    era.drawLine();
    era.print(
      ` ▌【远征前线休整 / 第 ${active} 图 ${CAMPAIGN_STAGE_NAMES[active] || ''}】队员 ${low_names} 体力偏低，远征队今日在异界营地休整恢复，待体力充沛后再自动推进。`,
    );
    return 0;
  }

  const { campaign_ending } = require('#/dungeon/dungeon');
  const { dungeon_party_battle } = require('#/dungeon/dungeon-battle');

  const cur_prog = era_flag.campaign_story_progress || 0;
  const rec_lv = CAMPAIGN_RECOMMENDED_LV[active] || active * 50;
  // 按达标主力人头数（等级 > 猎场推荐等级）计算每日自动推进层数：0~1人=1层(6日) / 2人=2层(3日) / 3人+=3层(2日)
  const qualified_cnt = dispatched.filter(
    (cid) => (chara(cid).chara.等级 || 1) > rec_lv,
  ).length;
  const daily_steps = Math.max(1, Math.min(3, qualified_cnt));
  const start_floor = Math.min(6, cur_prog + 1);
  const target_floor = Math.min(6, cur_prog + daily_steps);
  const floors_gained = Math.max(1, target_floor - cur_prog);

  for (const cid of dispatched) {
    chara(cid).dungeon.侵攻阶层 = target_floor;
    era.set(`cflag:${cid}:530`, 0);
  }

  era.drawLine();
  const floor_span_text =
    floors_gained > 1
      ? `连破第 ${start_floor}~${target_floor} / 6 层（达标主力 ${qualified_cnt} 人，推荐 Lv.${rec_lv}）`
      : `第 ${target_floor} / 6 层（推荐 Lv.${rec_lv}）`;
  era.print(
    ` ▌【异界远征自主推进 / 第 ${active} 图 ${CAMPAIGN_STAGE_NAMES[active] || ''} ${floor_span_text}】`,
  );

  // 1. 无阻塞自动择优获取本轮推进各层深渊赐福（多层级合为单行播报，防止刷屏轰炸）
  if (floors_gained === 1) {
    auto_pick_floor_blessing(target_floor, rand);
  } else {
    const picked_list = [];
    for (let f = start_floor; f <= target_floor; f += 1) {
      const p = auto_pick_floor_blessing(f, rand, { silent: true });
      if (p) {
        const arch = ROGUELIKE_ARCHETYPES[p.archetype];
        picked_list.push(`${arch ? arch.name : ''}·${p.name}`);
      }
    }
    if (picked_list.length > 0) {
      era.print(
        ` ✦ [远征自动构筑 / 第 ${start_floor}~${target_floor} 层] 远征队连汲深渊赐福：${picked_list.join('、')}`,
      );
    }
  }

  // 2. 率队迎战本轮最深层异界守军（仅触发 1 场代表战，杜绝多场战斗地文刷屏）
  const leader_cid = dispatched[0];
  era.print(
    ` 远征主力「${chara_callname(leader_cid)}」（Lv.${chara(leader_cid).chara.等级 || 1}）自动率队迎战第 ${target_floor} 层异界守军！`,
  );
  await dungeon_party_battle(leader_cid, rand, { d20: 100 });

  // 3. 战败保护：紧急空间法阵安全召回据点
  if (chara(leader_cid).invasion.状态 !== 12) {
    for (const cid of dispatched) {
      party_del(cid);
      chara(cid).invasion.状态 = 0;
      chara(cid).invasion.回城标志 = 0;
      chara(cid).dungeon.体力 = Math.max(500, chara(cid).dungeon.体力 || 500);
      chara(cid).dungeon.气力 = Math.max(300, chara(cid).dungeon.气力 || 300);
      era.set(`cflag:${cid}:530`, 1);
    }
    era.print(
      ` ※ 远征队在自主推进第 ${target_floor} 层时遭遇强敌阻击力竭不支，已被空间法阵安全召回据点（建议提升至 Lv.${rec_lv} 左右或亲自督战手选深渊赐福后再战）。`,
    );
    await era.waitAnyKey();
    return 1;
  }

  // 4. 胜利结算：推进层数、按实际推进层数发放汇总战利品与战斗经验
  era_flag.campaign_story_progress = target_floor;
  const rogue = get_active_roguelike_bonuses(leader_cid);
  const exp_mult_8b = require('#/chara/maou-sovereign-talent').has_maou_talent('8B')
    ? 1.25
    : 1.0;
  const { get_current_stage_lv_cap } = require('#/dungeon/dungeon-lvup');
  const camp_stage_cap = Math.max(active * 50, get_current_stage_lv_cap(1).cap || 50);
  // v1.0.7：远征每层经验对齐百日60%容错模型（6层+通关≈当期部下锁×190，让远征队100天内可自循环直通图10）
  const single_exp_gain = Math.floor(
    Math.max(45 + active * 25, Math.floor(camp_stage_cap * 21)) *
      (rogue.reward_mult || 1) *
      exp_mult_8b,
  );
  const single_floor_gold = Math.floor((400 + active * 250) * (rogue.reward_mult || 1));
  const exp_gain = single_exp_gain * floors_gained;
  const floor_gold = single_floor_gold * floors_gained;
  era_flag.money += floor_gold;
  era_exflag.legit_money += floor_gold;

  for (const cid of dispatched) {
    const next_f = Math.min(6, target_floor + 1);
    chara(cid).dungeon.侵攻阶层 = next_f;
    chara(cid).invasion.回城标志 = 0;
    era.add(`exp:${cid}:80`, exp_gain);
    era.set(`cflag:${cid}:530`, 1);
  }
  era.print(
    floors_gained > 1
      ? ` ★ 远征队凭 ${qualified_cnt} 名达标主力一日连破第 ${start_floor}~${target_floor} / 6 层！合计缴获战利品 +${floor_gold} G，参战队员获得 +${exp_gain} 战斗经验。`
      : ` ★ 远征队自主突破第 ${target_floor} / 6 层！缴获战利品 +${floor_gold} G，参战队员获得 +${exp_gain} 战斗经验。`,
  );

  if (era_flag.campaign_story_progress >= 6) {
    era.drawLine();
    era.print(' ★★ 远征军已自主踏破全部 6 层防线，直抵位面核心王座，首领决战与终局生擒开始！');
    await era.waitAnyKey();
    await campaign_ending();
  }
  return 1;
}

/**
 * 撤回所有战役派遣中的奴隶并重置当前战役选择与深渊赐福。
 */
/**
 * 自动巡检并补发旧存档因 64 席随机勇者满员而漏抓的已通关位面首领（如 save8.sav 第 8 图赫尔薇尔）。
 */
async function heal_missing_cleared_campaign_bosses(rand) {
  const cleared_mask = get_cleared_campaign_mask();
  if (cleared_mask <= 0) return;

  for (let s = 1; s <= 10; s += 1) {
    if ((cleared_mask & (1 << s)) === 0) continue;
    if (is_campaign_boss_captured(s) && find_captured_campaign_boss_cid(s) > 0) {
      continue;
    }
    const existing_cid = find_captured_campaign_boss_cid(s);
    if (existing_cid > 0) {
      mark_campaign_boss_captured(s);
      continue;
    }
    const cfg = CAMPAIGN_BOSS_CONFIGS[s];
    if (!cfg) continue;

    let free_slots = get_free_special_hero_slots();
    if (free_slots.length === 0) {
      const cur_added = era.getAddedCharacters ? era.getAddedCharacters() : [];
      const evict_candidates = cur_added.filter(
        (c) =>
          is_random_hero_slot(c) && is_random_hero(c) &&
          !is_special_hero_occupant(c) &&
          (era.get(`cflag:${c}:9387`) || 0) === 0 &&
          (era.get(`cflag:${c}:601`) || 0) === 0 &&
          (era.get(`talent:${c}:153`) || 0) === 0 &&
          (era.get(`talent:${c}:154`) || 0) === 0,
      );
      evict_candidates.sort((a, b) => {
        const fallen_a = (era.get(`talent:${a}:85`) || 0) + (era.get(`talent:${a}:76`) || 0);
        const fallen_b = (era.get(`talent:${b}:85`) || 0) + (era.get(`talent:${b}:76`) || 0);
        if (fallen_a !== fallen_b) return fallen_a - fallen_b;
        return (era.get(`cflag:${a}:2`) || 0) - (era.get(`cflag:${b}:2`) || 0);
      });
      if (evict_candidates.length > 0) {
        const evict_cid = evict_candidates[0];
        evict_random_hero_slot(evict_cid);
        free_slots = [evict_cid];
      }
    }
    if (free_slots.length === 0) continue;

    const boss_cid = free_slots[0];
    era.addCharacter(boss_cid);
    await add_chara_ex(boss_cid);
    era.set('flag:402', 1);
    await chara_make(boss_cid, -1, cfg.make_race ?? 0, rand, boss_cid, undefined, { skip_bait: true });
    era.set('flag:402', 0);
    mark_campaign_boss_captured(s);
    apply_campaign_boss_preset(boss_cid, s, { preview: false });
    cn_rebuild();
    await era.printAndWait(
      `★ 【异界首领押送补录】此前踏破第 ${s} 图${CAMPAIGN_STAGE_NAMES[s] || ''}时因地牢满员滞留的唯一位面首领【${cfg.title}】「${cfg.name}」已正式押送入城（ID:${boss_cid}）！`,
    );
  }
}

async function abort_current_campaign() {
  const prog = era_flag.campaign_story_progress || 0;
  const active_stage = era_flag.hero_campaign_active || 0;
  if (
    prog > 0 &&
    ((era.version && era.version.engine !== undefined) || (era.print && era.print._s))
  ) {
    era.drawLine();
    era.print(
      `当前远征猎场【${CAMPAIGN_STAGE_NAMES[active_stage] || ''}】已推进至第 ${prog}/6 层！确认要撤回全部远征成员并重置本轮深渊赐福与层数进度吗？`,
    );
    era.printButton('确认撤军并重置进度', 1);
    era.printButton('取消返回（保留当前进度）', 0);
    const confirm_sel = await era.input();
    if (confirm_sel !== 1) {
      return;
    }
  }
  for (const cid of era.getAddedCharacters()) {
    if (cid > 0 && chara(cid).invasion.状态 === 12) {
      party_del(cid);
      chara(cid).invasion.状态 = 0;
      chara(cid).invasion.回城标志 = 0;
    }
  }
  reset_roguelike_run();
  era_flag.hero_campaign_active = 0;
  era_flag.campaign_story_progress = 0;
  await era.printAndWait('已撤回全部远征奴隶并重置深渊赐福链接，可重新选择远征猎场。');
}

/**
 * campaign_menu（无参）：战役主菜单。
 * 强制校验人间界陷落（FLAG:82 != 0），并在首次进入时播放露露姆「向着世界之外」引导剧情。
 */
async function campaign_menu(rand) {
  await heal_missing_cleared_campaign_bosses(rand);
  if ((era.get('flag:82') || 0) === 0) {
    await era.printAndWait(
      '*【次元屏障尚未开启】唯有先彻底征服人间界（人间界陷落），方能打开通往「向着世界之外（异界远征猎场）」的星门！*',
    );
    return 0;
  }

  await play_lulum_expedition_first_event();

  let dispatch_page = 0;
  for (;;) {
    await change_screen();
    era.drawLine();
    const active = era_flag.hero_campaign_active;
    emit_ui('state', {
      slot: 'expedition',
      stage: active || 0,
      title: CAMPAIGN_STAGE_NAMES[active] || '',
      bannerImage:
        active > 0
          ? get_campaign_banner_path(active)
          : CAMPAIGN_OVERVIEW_BANNERS.demon_muster,
    });
    const cleared_cnt = get_cleared_campaign_count();
    if (active > 0) {
      const rec_lv = CAMPAIGN_RECOMMENDED_LV[active] || active * 50;
      era.print(
        `当前远征目标：第 ${active} / 10 图 / 推荐等级 Lv.${rec_lv} | 累计已通关：${cleared_cnt} / 10 图`,
      );
      await campaign_name_family.call(active, { whenMissing: 0, args: [] });
      const prog = era_flag.campaign_story_progress || 0;
      const dispatched = era
        .getAddedCharacters()
        .filter((cid) => cid > 0 && chara(cid).invasion.状态 === 12);
      const qual_cnt = dispatched.filter(
        (c) => (chara(c).chara.等级 || 1) > rec_lv,
      ).length;
      const cur_speed = Math.max(1, Math.min(3, qual_cnt));
      const team_str =
        dispatched.length > 0
          ? dispatched
              .map(
                (c) =>
                  `${chara_callname(c)} / Lv.${chara(c).chara.等级 || 1} / HP ${chara(c).dungeon.体力}/${era.get(`maxbase:${c}:0`) || 1500} / 第${chara(c).dungeon.侵攻阶层 || 1}层`,
              )
              .join('、')
          : '暂未派遣，请先点击 [2] 派遣自己培养的奴隶出征';
      era.print(
        `水晶球突破进度：已突破 ${prog} / 6 层 / 待攻坚第 ${Math.min(6, prog + 1)} 层 | 远征队伍：${team_str}`,
      );
      era.print(
        `推进节奏：当前每日换日自动推进 ${cur_speed} 层（达标主力 Lv.>${rec_lv} 共 ${qual_cnt} 人：1人6日 / 2人3日 / 3人+2日） ｜ [3] 亲自督战可额外推 1 层并手选赐福`,
      );
      print_roguelike_build_summary();
      if (CAMPAIGN_BOSS_CONFIGS[active]) {
        const bcfg = CAMPAIGN_BOSS_CONFIGS[active];
        const cap_cid = find_captured_campaign_boss_cid(active);
        era.print(
          `本猎场坐镇首领：【${bcfg.title}】「${bcfg.name}」 / Lv.${bcfg.lv} ｜ ${cap_cid > 0 ? `已生擒入狱 NO.${cap_cid}` : '未生擒'}`,
        );
      }
      if (CAMPAIGN_TRAIT_BADGES[active]) {
        era.print(
          `本猎场首领与精锐特产上位素质：${String(CAMPAIGN_TRAIT_BADGES[active]).replace(/[（()）]/g, '')}`,
        );
      }
    } else {
      era.print(
        `当前选择的远征猎场：无 | 累计已通关：${cleared_cnt} / 10 图 / 随四界征服进度自由挑图`,
      );
    }
    era.drawLine();
    if (active === 0) {
      era.printButton(
        '行动选择 / 开启异界远征猎场 1~10 / Lv.50 ~ Lv.500 阶梯解锁',
        0,
        {
          title:
            '不占时段；从十座阶梯远征猎场：图1 Lv.50 赤森谜路 至 图10 Lv.500 星界英灵殿 中选择已解锁的位面开启远征。',
        },
      );
      era.printButton(
        '查看十阶位面首领图鉴与个人面板 / 含固定人设、三围与素质',
        8,
        {
          title:
            '不占时段；在出征前查阅全部 10 位远征位面首领 / 白露至阿斯托莉亚 / 的 5 页个人面板、固定外貌三围与上位素质。',
        },
      );
    } else {
      const s_gold = 1500 + active * 500;
      const s_mp = require('#/chara/maou-sovereign-talent').has_maou_talent('7B')
        ? 150
        : 250;
      const rec_lv = CAMPAIGN_RECOMMENDED_LV[active] || active * 50;
      era.printButton(
        `派遣主力奴隶出征 / 仅限城内亲手培养的奴隶 / 推荐 Lv.${rec_lv}`,
        2,
        {
          title:
            '不占时段；指派城内自己培养的待机奴隶进入远征猎场，已陷落、屈服Lv3、顺从Lv3 或 LV≥20 的主力角色将自动获赐通行咒印。派遣后每日换日自动推进（达标主力 Lv.>推荐等级 1人6日/2人3日/3人+2日），也可随时点 [3] 亲自督战额外推 1 层。',
        },
      );
      era.printButton(
        `亲自督战/加速闯关 1 层 / 耗半日 / ${s_gold} G + ${s_mp}气力 / 当前 ${era_flag.campaign_story_progress || 0}/6 层`,
        3,
        {
          title:
            `加速推进手段（消耗 1 个半日时段）：远征队每日换日按达标主力人数自动推进 1~3 层；亲自督战可支付 ${s_gold} G 军费与魔王 ${s_mp} 气力额外立即推进 1 层，并手动 3 选 1 构筑【深渊赐福】流派，突破满 6 层即可生擒位面首领。`,
        },
      );
      era.printButton(
        '撤回远征队 / 切换其它远征猎场',
        4,
        {
          title:
            '不占时段；将所有正在远征中的奴隶安全召回魔王城待机，重置当前深渊赐福以便切换其它猎场。',
        },
      );
      const cur_bcfg = CAMPAIGN_BOSS_CONFIGS[active] || CAMPAIGN_BOSS_CONFIGS[1];
      era.printButton(
        `查看本猎场首领「${cur_bcfg.name}」【${cur_bcfg.title}】个人面板`,
        7,
        {
          title: `不占时段；打开第 ${active} 图位面首领「${cur_bcfg.name}」的完整 5 页个人面板，含外貌三围、性格口上、全部素质与个人志。`,
        },
      );
      era.printButton(
        '查看全部十阶位面首领图鉴总表',
        8,
        {
          title: '不占时段；浏览全部 10 位远征位面首领图鉴并任意切换查看个人面板。',
        },
      );
    }
    era.drawLine();
    era.printButton('返回', 999, { title: '返回上一级画面。' });

    if (active === 0) {
      try {
        emit_generic_subpage_ui({
          subpage: 'expedition',
          title: '异界远征集结厅',
          bannerImage: CAMPAIGN_OVERVIEW_BANNERS.demon_muster,
          chips: [`已通关 ${cleared_cnt} / 10 图`],
          quickActions: [
            { acc: 0, label: '选择位面猎场', accent: 'primary' },
            { acc: 8, label: '首领图鉴' },
            { acc: 999, label: '返回', isExit: true },
          ],
        });
      } catch (err) {
        log_caught_error('page/page-campaign:campaign_menu_ui', err);
      }
    }

    const result = await era.input();
    if (result === 999) {
      return 0;
    }
    if (result === 0 && active === 0) {
      await select_campaign();
      continue;
    }
    if (result === 8) {
      await show_campaign_boss_pokedex(0, rand);
      continue;
    }
    if (result === 7 && active > 0) {
      await inspect_campaign_boss_panel(active, rand);
      continue;
    }
    if (result === 2 && active > 0) {
      dispatch_page = await dispatch_campaign_slave(dispatch_page);
    } else if (result === 3 && active > 0) {
      if ((await advance_campaign_step(rand)) === 1) return 1;
    } else if (result === 4 && active > 0) {
      await abort_current_campaign();
    }
  }
}

module.exports = {
  CAMPAIGN_BOSS_CONFIGS,
  CAMPAIGN_TRAIT_BADGES,
  apply_campaign_boss_preset,
  apply_campaign_slave_theme,
  matches_legacy_boss,
  find_captured_campaign_boss_cid,
  heal_missing_cleared_campaign_bosses,
  inspect_campaign_boss_panel,
  show_campaign_boss_pokedex,
  campaign_exist_family,
  campaign_menu: (...args) =>
    with_scene(SCENE.EXPEDITION, async () => {
      try {
        return await campaign_menu(...args);
      } finally {
        emit_ui('state', {
          slot: 'expedition',
          stage: 0,
          title: '',
          bannerImage: '',
        });
      }
    }),
  campaign_name_family,
  campaign_set_family,
  plunder_campaign_elite_hero,
  recruit_campaign_slave,
  advance_campaign_step,
  auto_advance_campaign_step,
  mark_campaign_supervised_this_turn,
  consume_campaign_supervised_this_turn,
  reward_and_capture_campaign_boss,
  select_campaign,
};
