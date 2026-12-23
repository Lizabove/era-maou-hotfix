/**
 * @file 王城耗时行动总枢（`[115] 审讯·内殿（费时）`）：
 *   将原本散落在 `[101] 能力显示`（不占时段）或 `[109] 侵略` 子菜单中的全部【消耗半日（STATE.TURNEND）】行动
 *   集中到主菜单「主要行动（占一个时段）」栏，让玩家一目了然地查看并执行所有耗半日的内政/审讯/剧场/孕育/婚仪/远征/诱敌行动。
 *   同时保留原各页面的快捷入口，并在原页面按钮上明确标注 `（耗半日）`。
 */

'use strict';

const era = require('#/era-electron');
const { chara } = require('#/facade/chara');
const { emit_inner_sanctum_stage_ui } = require('#/utils/subpage-ui-payload');
const era_flag = require('#/era-utils/era-flag');
const { heaven_access } = require('#/event/ending-state');
const { era_day_limit, is_sandbox_mode } = require('#/system/merit-rules');
const { change_screen } = require('#/page/components/screen-change');
const { SCENE, set_scene, with_scene } = require('#/page/components/scene-background');
const { chara_callname } = require('#/utils/callname-utils');
const { get_look_info } = require('#/chara/look-info');
const {
  can_interrogate,
  chara_interrogate,
} = require('#/chara/chara-interrogate');
const {
  can_run_theater,
  run_chara_theater_menu,
} = require('#/event/daily-living-scenes');
const {
  can_open_maternity_and_dynasty_menu,
  get_offspring_lineage_title,
  run_maternity_and_dynasty_menu,
} = require('#/chara/offspring-dynasty');
const {
  check_able_to_marriage,
  marriage,
} = require('#/chara/chara-marriage');
const { campaign_menu } = require('#/page/page-campaign');
const { run_chronicle_menu, is_chronicle_unlocked } = require('#/page/page-chronicle');
const { invasion_bait_menu } = require('#/invasion/invasion-bait');
const { sort_unique_first, get_category_badge } = require('#/chara/chara-category');
const {
  roster_numbers,
  sort_by_number,
  number_to_cid_map,
} = require('#/chara/chara-portcflag');
const { log_caught_error } = require('#/utils/safe-catch');

function get0(key) {
  return era.get(key) || 0;
}

/**
 * 列出所有可审讯俘虏并选择一人执行审讯
 * @returns {Promise<number>} 1 = 已消耗半日，0 = 取消返回
 */
async function select_and_run_interrogate() {
  const day = era_flag.day_count || 0;
  const numbers = roster_numbers();
  const candidates = sort_unique_first(
    sort_by_number(
      era.getAddedCharacters().filter((cid) => can_interrogate(cid)),
      numbers,
    ),
  );
  if (candidates.length === 0) {
    await era.printAndWait(
      '当前地牢中没有可审讯的未陷落战俘（自己人及已陷落角色不进审讯室）。',
    );
    return 0;
  }
  const by_num = number_to_cid_map(candidates, numbers);

  for (;;) {
    await change_screen();
    set_scene(SCENE.INTERROGATE);
    era.drawLine({ isSolid: true });
    era.print([
      {
        content: ' ▌【地牢审讯室 / 选择审讯对象（正式执行审讯消耗 1 个半日）】',
        color: '#ffd787',
        fontWeight: 'bold',
      },
    ]);
    era.print(
      ` 　※ 魔王当前气力：${chara(0).dungeon.气力}/${get0('maxbase:0:1')}　|　所持金：${era_flag.money} G`,
    );
    era.drawLine();

    for (const cid of candidates) {
      const last = get0(`cflag:${cid}:9310`);
      const cd_left = last > 0 ? Math.max(0, 5 - (day + 1 - last)) : 0;
      const badge = get_category_badge(cid);
      const obey = get0(`abl:${cid}:10`);
      const reb = get0(`mark:${cid}:3`);
      const faith = get0(`cflag:${cid}:152`);
      const hp = get0(`base:${cid}:0`);
      const max_hp = get0(`maxbase:${cid}:0`);
      const num = numbers.get(cid) ?? cid;
      era.printButton(
        `${badge.content} ${chara_callname(cid)}（顺从Lv${obey} / 反抗Lv${reb} / 信仰${faith} / HP ${hp}/${max_hp}）${cd_left > 0 ? ` [冷却剩${cd_left}天]` : ''}`,
        num,
        { disabled: cd_left > 0 },
      );
    }
    era.drawLine();
    era.printButton('返回耗时行动总枢（不占时段）', 999);
    const sel = await era.input();
    if (sel === 999) return 0;
    const picked_cid = by_num.get(sel);
    if (picked_cid !== undefined && candidates.includes(picked_cid)) {
      const res = await chara_interrogate(picked_cid);
      if (res === 1) return 1;
    }
  }
}

/**
 * 列出所有可开启后宫剧场的角色并执行
 * @returns {Promise<number>} 1 = 已消耗半日，0 = 取消返回
 */
async function select_and_run_theater() {
  const today_key = (era_flag.day_count || 0) + 1;
  const numbers = roster_numbers();
  const candidates = sort_unique_first(
    sort_by_number(
      era.getAddedCharacters().filter((cid) => can_run_theater(cid)),
      numbers,
    ),
  );
  if (candidates.length === 0) {
    await era.printAndWait(
      '当前城内待机角色不足 2 人，暂无法开启后宫劝降/争宠/共侍剧场。',
    );
    return 0;
  }
  const by_num = number_to_cid_map(candidates, numbers);

  for (;;) {
    await change_screen();
    era.drawLine({ isSolid: true });
    era.print([
      {
        content: ' ▌【魔王城互动剧场 / 选择主角（主动开启剧场消耗 1 个半日）】',
        color: '#ff87d7',
        fontWeight: 'bold',
      },
    ]);
    era.print(
      ' 　※ 可触发【恶堕前辈劝降新人】、【寝宫门外争宠修罗场】或【母女/姐妹/同门共侍】事件。',
    );
    era.drawLine();

    for (const cid of candidates) {
      const done_today = get0(`cflag:${cid}:9315`) === today_key;
      const badge = get_category_badge(cid);
      const state_tag = get0(`talent:${cid}:85`)
        ? '<爱慕>'
        : get0(`talent:${cid}:76`)
          ? '<淫乱>'
          : '<未陷落>';
      const job_label =
        get_look_info(cid, '职业') === '无'
          ? get_look_info(cid, '成为勇者前的生活') || '村女'
          : get_look_info(cid, '职业');
      const num = numbers.get(cid) ?? cid;
      era.printButton(
        `${badge.content} ${chara_callname(cid)} ${state_tag}（${job_label}）${done_today ? ' [今日已演]' : ''}`,
        num,
        { disabled: done_today },
      );
    }
    era.drawLine();
    era.printButton('返回耗时行动总枢（不占时段）', 999);
    const sel = await era.input();
    if (sel === 999) return 0;
    const picked_cid = by_num.get(sel);
    if (picked_cid !== undefined && candidates.includes(picked_cid)) {
      const res = await run_chara_theater_menu(picked_cid);
      if (res === 1) return 1;
    }
  }
}

/**
 * 列出所有可进入孕育与魔裔血脉殿堂的角色并执行
 * @returns {Promise<number>} 1 = 已消耗半日，0 = 取消返回
 */
async function select_and_run_dynasty() {
  const numbers = roster_numbers();
  const candidates = sort_unique_first(
    sort_by_number(
      era
        .getAddedCharacters()
        .filter((cid) => can_open_maternity_and_dynasty_menu(cid)),
      numbers,
    ),
  );
  if (candidates.length === 0) {
    await era.printAndWait(
      '当前城内暂无处于【妊娠】、【育儿中】的角色或已诞生的【魔裔王女】。',
    );
    return 0;
  }
  const by_num = number_to_cid_map(candidates, numbers);

  for (;;) {
    await change_screen();
    era.drawLine({ isSolid: true });
    era.print([
      {
        content:
          ' ▌【魔裔血脉与孕育殿堂 / 选择对象（探望/胎教/固本/母女传承消耗 1 个半日）】',
        color: '#ffd700',
        fontWeight: 'bold',
      },
    ]);
    era.drawLine();

    for (const cid of candidates) {
      const tags = [];
      if (get0(`talent:${cid}:153`)) tags.push('【妊娠中】');
      if (get0(`talent:${cid}:154`)) tags.push('【育儿哺乳中】');
      if (get0(`cflag:${cid}:9351`) === 1) tags.push('[已魔血胎教]');
      if (get0(`cflag:${cid}:9342`) === 1) tags.push('[永久母乳固本]');
      const lineage = get_offspring_lineage_title(cid);
      if (lineage) tags.push(`〖${lineage}〗`);
      const num = numbers.get(cid) ?? cid;
      era.printButton(
        `${chara_callname(cid)} ${tags.join(' ')}`,
        num,
      );
    }
    era.drawLine();
    era.printButton('返回耗时行动总枢（不占时段）', 999);
    const sel = await era.input();
    if (sel === 999) return 0;
    const picked_cid = by_num.get(sel);
    if (picked_cid !== undefined && candidates.includes(picked_cid)) {
      const res = await run_maternity_and_dynasty_menu(picked_cid);
      if (res === 1) return 1;
    }
  }
}

/**
 * 列出所有可办理魔宫婚礼或强制赐婚的城内在籍角色并执行
 * @returns {Promise<number>} 1 = 已消耗半日，0 = 取消返回
 */
async function select_and_run_marriage() {
  const numbers = roster_numbers();
  const candidates = sort_unique_first(
    sort_by_number(
      era
        .getAddedCharacters()
        .filter(
          (cid) =>
            cid > 0 &&
            get0(`cflag:${cid}:1`) === 0 &&
            check_able_to_marriage(cid) !== 1,
        ),
      numbers,
    ),
  );
  if (candidates.length === 0) {
    await era.printAndWait('当前城内没有可办理魔宫婚礼或赐婚的在籍眷属（侵攻中的勇者需先俘虏入城）。');
    return 0;
  }
  const by_num = number_to_cid_map(candidates, numbers);

  for (;;) {
    await change_screen();
    era.drawLine({ isSolid: true });
    era.print([
      {
        content:
          ' ▌【魔宫婚仪与赐婚殿堂 / 选择对象（完成婚礼或赐婚消耗 1 个半日）】',
        color: '#ff87d7',
        fontWeight: 'bold',
      },
    ]);
    era.drawLine();

    for (const cid of candidates) {
      const fav = get0(`cflag:${cid}:2`);
      const num = numbers.get(cid) ?? cid;
      era.printButton(`${chara_callname(cid)} [好感：${fav}]`, num);
    }
    era.drawLine();
    era.printButton('返回耗时行动总枢（不占时段）', 999);
    const sel = await era.input();
    if (sel === 999) return 0;
    const picked_cid = by_num.get(sel);
    if (picked_cid !== undefined && candidates.includes(picked_cid)) {
      const res = await marriage(picked_cid);
      if (res === 1) return 1;
    }
  }
}

/**
 * 主菜单 `[115] 审讯·内殿（费时）` 主入口：
 * 汇总所有原本藏在子页面的「消耗半日（STATE.TURNEND）」行动。
 * @returns {Promise<number>} 1 = 已执行耗半日行动（触发 STATE.TURNEND），0 = 仅浏览未执行（不耗半日）
 */
async function run_halfday_hub() {
  for (;;) {
    await change_screen();

    set_scene(SCENE.HAREM);
    const interrogatable_cnt = era
      .getAddedCharacters()
      .filter((cid) => can_interrogate(cid)).length;
    const theater_cnt = era
      .getAddedCharacters()
      .filter((cid) => can_run_theater(cid)).length;
    const dynasty_cnt = era
      .getAddedCharacters()
      .filter((cid) => can_open_maternity_and_dynasty_menu(cid)).length;
    const marriage_cnt = era
      .getAddedCharacters()
      .filter(
        (cid) =>
          cid > 0 &&
          get0(`cflag:${cid}:1`) === 0 &&
          check_able_to_marriage(cid) !== 1,
      ).length;
    const human_fallen = era_flag.human_realm_fallen !== 0;

    era.drawLine({ isSolid: true });
    era.print([
      {
        content: ' ▌【魔王城耗时行动总枢 / 审讯 / 剧场 / 孕育 / 婚仪 / 远征 / 鸣钟】',
        color: '#ffd787',
        fontWeight: 'bold',
      },
    ]);
    era.print(
      ' 　※ 本页集中列出消耗 1 个半日时段的专项行动，浏览与取消不占时段。',
    );
    era.print(
      ` 　※ 所持金：${era_flag.money} G　|　魔王体力：${get0('base:0:0')}/${get0('maxbase:0:0')}　|　魔王气力：${chara(0).dungeon.气力}/${get0('maxbase:0:1')}`,
    );
    era.drawLine();

    era.printButton(
      '地牢审讯',
      1,
      {
        title: `针对城内未陷落战俘、当前可审讯 ${interrogatable_cnt} 人的出身、负债与信仰弱点进行攻心审讯；耗 1 个半日、魔王 20% 气力上限与战俘 50% 体力上限。`,
      },
    );
    era.printButton(
      '后宫互动剧场',
      2,
      {
        title: `开启【恶堕前辈劝降新人】、【寝宫门外争宠修罗场】或【母女/姐妹同城共侍】剧场，当前可参演 ${theater_cnt} 人；耗 1 个半日。`,
      },
    );
    era.printButton(
      '孕育室与魔裔血脉殿堂',
      3,
      {
        title: `探望孕室/育儿室、当前 ${dynasty_cnt} 人，办理魔血胎教、哺乳固本、母女同床传承或魔裔王女赐名与四路线册封。`,
      },
    );
    era.printButton(
      '魔宫婚礼与赐婚',
      4,
      {
        title: `为城内在籍眷属、当前可选 ${marriage_cnt} 人举办魔王婚礼，或强制赐婚给魔物、野狗与同僚；不卡好感，侵攻中勇者需先俘虏入城，耗 1 个半日。`,
      },
    );
    if (human_fallen) {
      era.printButton(
        '向着世界之外',
        5,
        {
          title:
            '进入远征猎场：派遣自家培养的部下出征，每层自选深渊赐福并击败守军生擒位面首领。',
        },
      );
    }
    era.printButton(
      '魔界诱饵（立即鸣钟）',
      6,
      {
        title:
          '定制特征悬赏通缉令定向吸引特定勇者来袭；执行立即鸣钟诱敌消耗 1 个半日并立即生成 1 名定制勇者。',
      },
    );
    const chronicle_open = is_chronicle_unlocked();
    if (chronicle_open) {
      era.printButton(
        '万界回想屋',
        7,
        {
          title:
            '检阅并回放已解锁的结局、角色觉醒剧场、日常羁绊与历代魔裔家谱，不占时段。',
        },
      );
    }

    const { stage: heaven_stage, early: can_coronate, deadline } = heaven_access();
    const privilege_title = '狂王胜绩 / 永久特权说明';
    const privilege_info = !deadline || can_coronate ? '' :
      '曾击败狂王，已永久获得天界真结局的到期资格。' +
      (is_sandbox_mode() ? '沙盒没有期限，不会自动结算。' : `本局第 ${era_day_limit()} 天到期时生效。`) +
      '主动加冕仍需本局征服四界四堡或开启天界终章。';
    if (heaven_stage >= 2) {
      era.printButton(
        '结束本周目 / 王座轮回',
        8,
        {
          title:
            '将当前最新进度刷新保存至 98 号通关档，并选择前往标题画面开启下一周目或重温万界加冕盛典。',
        },
      );
    } else if (can_coronate) {
      era.printButton(
        '万界加冕盛典',
        8,
        {
          title:
            '主动进入天界终章/万界加冕演出，同时点亮双主线结局图鉴并保存 98 号二周目继承通关档，结束后可选择继续游玩。',
        },
      );
    } else if (privilege_info) {
      era.printButton(privilege_title, 8, { title: privilege_info });
    }

    era.drawLine();
    era.printButton('返回据点主菜单', 999);

    try {
      const sanctumCards = [
        {
          acc: 1,
          title: '地牢审讯',
          costsTurn: true,
          count: interrogatable_cnt,
          badge: `可审讯 ${interrogatable_cnt} 人`,
          tone: 'crimson',
          summary: '针对未陷落战俘的出身、负债与信仰弱点攻心审讯，耗魔王 20% 气力上限。',
          tooltip: `针对城内未陷落战俘、当前可审讯 ${interrogatable_cnt} 人的出身、负债与信仰弱点进行攻心审讯；耗 1 个半日、魔王 20% 气力上限与战俘 50% 体力上限。`,
        },
        {
          acc: 2,
          title: '后宫互动剧场',
          costsTurn: true,
          count: theater_cnt,
          badge: `可参演 ${theater_cnt} 人`,
          tone: 'rose',
          summary: '开启前辈劝降、寝宫争宠修罗场或母女姐妹同城共侍剧场。',
          tooltip: `开启恶堕前辈劝降新人、寝宫门外争宠修罗场或母女姐妹同城共侍剧场，当前可参演 ${theater_cnt} 人；耗 1 个半日。`,
        },
        {
          acc: 3,
          title: '孕育室与魔裔血脉殿堂',
          costsTurn: true,
          count: dynasty_cnt,
          badge: `在室 ${dynasty_cnt} 人`,
          tone: 'gold',
          summary: '探望孕室与育儿室，办理魔血胎教、哺乳固本与魔裔王女赐名册封。',
          tooltip: `探望孕室/育儿室、当前 ${dynasty_cnt} 人，办理魔血胎教、哺乳固本、母女同床传承或魔裔王女赐名与四路线册封。`,
        },
        {
          acc: 4,
          title: '魔宫婚礼与赐婚',
          costsTurn: true,
          count: marriage_cnt,
          badge: `可选 ${marriage_cnt} 人`,
          tone: 'rose',
          summary: '为城内在籍眷属举办魔王婚礼或强制赐婚给魔物、野狗与同僚，不卡好感。',
          tooltip: `为城内在籍眷属、当前可选 ${marriage_cnt} 人举办魔王婚礼，或强制赐婚给魔物、野狗与同僚；不卡好感，侵攻中勇者需先俘虏入城，耗 1 个半日。`,
        },
      ];
      if (human_fallen) {
        sanctumCards.push({
          acc: 5,
          title: '向着世界之外',
          costsTurn: true,
          badge: '远征猎场',
          tone: 'arcane',
          summary: '派遣自家部下出征，每层自选深渊赐福并生擒位面首领。',
          tooltip: '进入远征猎场：派遣自家培养的部下出征，每层自选深渊赐福并击败守军生擒位面首领。',
        });
      }
      sanctumCards.push({
        acc: 6,
        title: '魔界诱饵',
        costsTurn: true,
        badge: '立即鸣钟',
        tone: 'crimson',
        summary: '定制悬赏通缉令定向吸引特定勇者来袭，立即鸣钟生成 1 名定制勇者。',
        tooltip: '定制特征悬赏通缉令定向吸引特定勇者来袭；执行立即鸣钟诱敌消耗 1 个半日并立即生成 1 名定制勇者。',
      });
      if (chronicle_open) {
        sanctumCards.push({
          acc: 7,
          title: '万界回想屋',
          costsTurn: false,
          badge: '图鉴回放',
          tone: 'arcane',
          summary: '检阅并回放已解锁的结局、觉醒剧场、日常羁绊与魔裔家谱。',
          tooltip: '检阅并回放已解锁的结局、角色觉醒剧场、日常羁绊与历代魔裔家谱，不占时段。',
        });
      }
      if (heaven_stage >= 2) {
        sanctumCards.push({
          acc: 8,
          title: '结束本周目 / 王座轮回',
          costsTurn: false,
          badge: '二周目入口',
          tone: 'gold',
          summary: '刷新保存 98 号通关档，前往标题画面开启下一周目或重温加冕盛典。',
          tooltip: '将当前最新进度刷新保存至 98 号通关档，并选择前往标题画面开启下一周目或重温万界加冕盛典。',
        });
      } else if (can_coronate) {
        sanctumCards.push({
          acc: 8,
          title: '万界加冕盛典',
          costsTurn: false,
          badge: '终章解锁',
          tone: 'gold',
          summary: '进入天界终章加冕演出，点亮双主线结局并保存 98 号继承通关档。',
          tooltip: '主动进入天界终章/万界加冕演出，同时点亮双主线结局图鉴并保存 98 号二周目继承通关档，结束后可选择继续游玩。',
        });
      } else if (privilege_info) {
        sanctumCards.push({
          acc: 8, title: privilege_title, costsTurn: false, tone: 'gold',
          badge: '仅查看', summary: privilege_info, tooltip: privilege_info,
        });
      }
      emit_inner_sanctum_stage_ui({
        maouHp: `${get0('base:0:0')}/${get0('maxbase:0:0')}`,
        maouMp: `${chara(0).dungeon.气力}/${get0('maxbase:0:1')}`,
        cards: sanctumCards,
      });
    } catch (err) {
      log_caught_error('page/page-halfday-hub:ui', err);
    }

    const choice = await era.input();
    if (choice === 999) return 0;

    let sub_ret = 0;
    if (choice === 1) {
      sub_ret = await select_and_run_interrogate();
    } else if (choice === 2) {
      sub_ret = await select_and_run_theater();
    } else if (choice === 3) {
      sub_ret = await select_and_run_dynasty();
    } else if (choice === 4) {
      sub_ret = await select_and_run_marriage();
    } else if (choice === 5) {
      if (!human_fallen) {
        await era.printAndWait(
          '*【次元屏障尚未开启】唯有先通过 [109] 侵略 彻底征服人间界，方能开启「向着世界之外（远征猎场）」！*',
        );
        continue;
      }
      sub_ret = await campaign_menu();
      if (sub_ret === 1) {
        try { await require('#/system/quest-bus').quest_report('campaign'); } catch (_) {
          log_caught_error('page/page-halfday-hub:run_halfday_hub', _);
        }
      }
    } else if (choice === 6) {
      sub_ret = await with_scene(SCENE.INVASION, () => invasion_bait_menu());
    } else if (choice === 7 && is_chronicle_unlocked()) {
      await run_chronicle_menu();
      sub_ret = 0;
    } else if (choice === 8 && privilege_info) {
      await change_screen();
      await era.printAndWait(privilege_info);
      continue;
    } else if (choice === 8 && can_coronate) {
      const { ending_heaven_final } = require('#/event/event-ending');
      if ((era.get('exflag:2817') || 0) >= 2) {
        const { CLEAR_SLOT, CLEAR_COMMENT_PREFIX } = require('#/page/page-save-load');
        const { begin, STATE } = require('#/system/flow/begin-signal');
        const is_hardcore_clear = (era.get('exflag:9031') || 0) === 3;
        era.drawLine();
        if (is_hardcore_clear) {
          era.print('当前为硬核模式（按硬核规则不写入 98 号二周目继承档）。');
        } else {
          await era.saveData(CLEAR_SLOT, CLEAR_COMMENT_PREFIX);
          era.print('已将当前最新魔城进度刷新保存至 98 号通关档。');
        }
        era.printButton('结束本周目', 1);
        era.printButton('重温加冕盛典', 2);
        era.printButton('继续留在魔城', 3);
        const sub_c = await era.input();
        if (sub_c === 1) {
          if (era.print && era.print._s) {
            begin(STATE.TITLE);
          } else {
            era.quit();
          }
        } else if (sub_c === 2) {
          await ending_heaven_final();
        }
        return 0;
      }
      if ((era.get('exflag:2817') || 0) < 1) {
        era.set('exflag:2817', 1);
      }
      await ending_heaven_final();
      return 0;
    }
    try {
      await require('#/system/quest-bus').quest_state_daily();
    } catch (_) {
      log_caught_error('page/page-halfday-hub:run_halfday_hub', _);
    }
    if (sub_ret === 1) return 1;
  }
}

module.exports = {
  run_halfday_hub,
};
