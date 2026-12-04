/**
 * @file 魔城领地·炼金工坊与魔导采集园交互界面（v0.6.4 新增，v0.6.5 全自动多炉化与去手动点炉，不消耗半日行动点）。
 *
 * 入口：
 *   - 主界面 `[111] 设施·设备` -> `[888] ⚗️ 魔城领地·炼金工坊与魔导采集园`
 *   - 主界面 `[102] 地下城` -> 顶栏 `[904] 领地工坊`
 *   - 主界面 `[110] 秘密实验室` -> `[88] 魔城炼金工坊`
 */

'use strict';

const era = require('#/era-electron');
const {
  emit_atelier_stage_ui,
  emit_generic_subpage_ui,
} = require('#/utils/subpage-ui-payload');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const {
  CFLAG_CORE_LV,
  CFLAG_ACTIVE_RECIPE,
  CFLAG_SUPERVISOR,
  CFLAG_MASTERY_EXP,
  CFLAG_LAST_DAY_GOLD,
  MAX_FACILITY_LV,
  ALCHEMY_MATERIALS,
  GATHER_SITES,
  ALCHEMY_RECIPES,
  ensure_atelier_init,
  get_auto_synthesis_batches,
  count_dungeon_workshops,
  get_atelier_material,
  add_atelier_material,
  get_alchemy_mastery_rank,
  CFLAG_GARDEN_WORKER,
  MAX_GARDEN_WORKERS,
  is_valid_atelier_supervisor,
  is_valid_garden_worker,
  get_garden_workers,
  evaluate_supervisor_bonus,
  get_current_supervisor,
  check_recipe_affordable,
} = require('#/system/atelier-homestead');
const { COLORS } = require('#/utils/text-style');
const { SCENE, with_scene } = require('#/page/components/scene-background');
const { print_button_grid } = require('#/utils/button-grid');
const { log_caught_error } = require('#/utils/safe-catch');

function clean_ui_parens(text) {
  return String(text || '')
    .replace(/\s*[（(]\s*([^）)]*)\s*[）)]/g, (_, inner) => (inner ? ` / ${inner}` : ''))
    .replace(/\s+\/\s+([，。；：｜])/g, '$1');
}

/**
 * 渲染并交互【魔城领地·炼金工坊与魔导采集园】主页面（不消耗半日）。
 */
async function page_atelier() {
  ensure_atelier_init();

  while (true) {
    await require('#/page/components/screen-change').change_screen();
    const core_lv = era.get(`cflag:0:${CFLAG_CORE_LV}`) || 1;
    const active_recipe_id = era.get(`cflag:0:${CFLAG_ACTIVE_RECIPE}`) || 1;
    const mastery_exp = era.get(`cflag:0:${CFLAG_MASTERY_EXP}`) || 0;
    const mastery_rank = get_alchemy_mastery_rank();
    const last_gold = era.get(`cflag:0:${CFLAG_LAST_DAY_GOLD}`) || 0;
    const sup_raw = get_current_supervisor();
    const sup = {
      ...sup_raw,
      name: clean_ui_parens(sup_raw.name),
      tags: (sup_raw.tags || []).map(clean_ui_parens),
    };
    const workshop_count = count_dungeon_workshops();
    const batch_count = get_auto_synthesis_batches(core_lv, mastery_rank);
    const essence = require('#/page/page-treasury').get_succubus_essence();

    era.drawLine({ isSolid: true });
    era.print([
      {
        content: '【魔城领地 / 炼金工坊与采集园】',
        color: COLORS.Highlight || '#ffd700',
        fontWeight: 'bold',
      },
      {
        content: `　不消耗半日 / 所持金 ${era_flag.money} G / 精粹 ${essence} 枚`,
        color: COLORS.narration,
      },
    ]);
    era.print([
      { content: '　炼金大釜 ', color: '#b0bec5' },
      { content: `Lv.${core_lv}/${MAX_FACILITY_LV}`, color: '#7ec8ff', fontWeight: 'bold' },
      { content: ` / 日炼 ${batch_count} 炉`, color: '#66ff99' },
      { content: ' | 熟练 ', color: '#b0bec5' },
      { content: `Rank.${mastery_rank}`, color: '#7ec8ff', fontWeight: 'bold' },
      { content: ` / 经验 ${mastery_exp}`, color: '#b0bec5' },
      { content: ' | 昨日日结 ', color: '#b0bec5' },
      { content: `+${last_gold} G`, color: '#ffd700', fontWeight: 'bold' },
    ]);
    const garden_workers = get_garden_workers();
    const gw_names = garden_workers.length > 0 ? garden_workers.map((w) => w.name).join('、') : '暂未排班';
    era.print([
      { content: '　主管 ', color: '#b0bec5' },
      { content: `${sup.name}`, color: '#7ec8ff', fontWeight: 'bold' },
      { content: ` / ${sup.tags.join('/')}`, color: '#66ff99' },
      { content: ' | 魔导工坊 ', color: '#b0bec5' },
      { content: `${workshop_count} 座 +${workshop_count * 15}%`, color: '#7ec8ff' },
      { content: ' | 苦力 ', color: '#b0bec5' },
      { content: `${garden_workers.length}/${MAX_GARDEN_WORKERS} 人 +${garden_workers.length * 35}% / ${gw_names}`, color: '#66ff99' },
    ]);
    era.drawLine();

    // 1. 素材库存一览
    const render_mat_row = (slice, prefix) => {
      const spans = [{ content: prefix, color: COLORS.Highlight || '#ffd700' }];
      slice.forEach((m, i) => {
        if (i > 0) spans.push({ content: '　｜　', color: '#788490' });
        const cnt = get_atelier_material(m.idx);
        spans.push(
          { content: `${m.name} `, color: '#7ec8ff' },
          { content: `${cnt}个`, color: cnt >= 4 ? '#66ff99' : cnt > 0 ? '#ffb366' : '#ff6b6b', fontWeight: 'bold' },
          { content: ` / ${m.sell_price}G`, color: '#b0bec5' },
        );
      });
      era.print(spans);
    };
    render_mat_row(ALCHEMY_MATERIALS.slice(0, 3), '素材库上排　');
    render_mat_row(ALCHEMY_MATERIALS.slice(3, 6), '素材库下排　');
    era.drawLine();

    // 2. 四大领地采集设施与炼金大釜升级（两列网格 + 悬停说明）
    era.print([
      {
        content: '【大釜与采集园扩建】悬停按钮查看采集产出与岁币收益',
        color: COLORS.Highlight || '#ffd700',
      },
    ]);
    const core_upg_cost = core_lv * 1000;
    const next_batches = get_auto_synthesis_batches(
      Math.min(MAX_FACILITY_LV, core_lv + 1),
      mastery_rank,
    );
    const expand_grid = [];
    if (core_lv < MAX_FACILITY_LV) {
      expand_grid.push([
        10,
        `升级炼金大釜 Lv.${core_lv}➔${core_lv + 1} / ${core_upg_cost}G`,
        {
          color: era_flag.money >= core_upg_cost ? '#7ec8ff' : '#ffb366',
          title: `升级炼金大釜与工坊核心：当前 Lv.${core_lv} 每日 ${batch_count} 炉，升至 Lv.${core_lv + 1} 提升至每日 ${next_batches} 炉，并获赠基础触媒各 ×${next_batches}。费用 ${core_upg_cost} G。`,
        },
      ]);
    } else {
      expand_grid.push({
        content: `　炼金大釜 Lv.5 已满级 / ${batch_count}炉/日`,
        config: {
          color: '#66ff99',
          title: `神工万象大釜已达最高等级，每日换日自动炼成 ${batch_count} 炉。`,
        },
      });
    }

    for (const site of GATHER_SITES) {
      const lv = era.get(`cflag:0:${site.cflag}`) || 0;
      const cost = Math.floor(site.base_cost * (lv + 1));
      const action_word = lv === 0 ? '开辟' : '扩建';
      const site_desc = clean_ui_parens(site.desc);
      if (lv < MAX_FACILITY_LV) {
        expand_grid.push([
          10 + site.id,
          `${action_word}${site.name} Lv.${lv}➔${lv + 1} / ${cost}G`,
          {
            color: era_flag.money >= cost ? '#7ec8ff' : '#ffb366',
            title: `${site.name}：${site_desc}。升级费用 ${cost} G，基础岁币 +${site.passive_gold_per_lv * (lv + 1)} G/日，升级后当场献上首批采集素材。`,
          },
        ]);
      } else {
        expand_grid.push({
          content: `　${site.name} Lv.5 已满级`,
          config: {
            color: '#66ff99',
            title: `${site.name} 已达最高等级 Lv.5 / ${site_desc} / 基础岁币 +${site.passive_gold_per_lv * lv} G/日。`,
          },
        });
      }
    }
    print_button_grid(expand_grid, 2);
    era.drawLine();

    // 3. 六大炼金阵配方选择（两列网格 + 完整效果与消耗收入悬停）
    era.print([
      {
        content: `【自动炼金配方】每日自动运转 ${batch_count} 炉 / 悬停查看每炉消耗与产物效果`,
        color: COLORS.Highlight || '#ffd700',
      },
    ]);
    const recipe_grid = [];
    for (const r of ALCHEMY_RECIPES) {
      const is_active = r.id === active_recipe_id;
      const locked = core_lv < r.min_core_lv;
      const cost_per_batch = r.cost
        .map((c) => `${ALCHEMY_MATERIALS[c.mat_idx].name}×${c.count}`)
        .join(' + ');
      const cost_all = r.cost
        .map((c) => `${ALCHEMY_MATERIALS[c.mat_idx].name}×${c.count * batch_count}`)
        .join(' + ');
      const afford_all = check_recipe_affordable(r, batch_count);
      const afford_one = check_recipe_affordable(r, 1);
      const short_tag = is_active
        ? ' ★运转中'
        : locked
          ? ` 需大釜Lv.${r.min_core_lv}`
          : afford_all.ok
            ? ' / 可满额'
            : afford_one.ok
              ? ' / 部分足'
              : ' / 待采集';
      const tip_state = is_active
        ? `当前自动运转配方，每日 ${batch_count} 炉`
        : locked
          ? `需炼金大釜 Lv.${r.min_core_lv}`
          : afford_all.ok
            ? `满额 ${batch_count} 炉素材充足`
            : afford_one.ok
              ? '部分炉次充足，余炉自动转基础点金'
              : '素材待明日采集入库';
      const r_desc = clean_ui_parens(r.desc);
      recipe_grid.push([
        20 + r.id,
        `${r.name}${short_tag}`,
        {
          disabled: locked,
          color: is_active
            ? '#66ff99'
            : locked
              ? '#788490'
              : afford_all.ok
                ? '#7ec8ff'
                : '#ffb366',
          title: `设为自动配方【${r.name}】|状态：${tip_state}|消耗：每炉 ${cost_per_batch}，${batch_count} 炉共需 ${cost_all}|效果与产物：${r_desc}`,
        },
      ]);
    }
    print_button_grid(recipe_grid, 2);

    era.drawLine();
    print_button_grid(
      [
        [
          40,
          `主管：${sup.name}`,
          {
            color: '#7ec8ff',
            title: `委任或更换炼金工坊驻扎主管。当前主管 ${sup.name}，综合产出 +${sup.yield_pct}%、大成功率 +${sup.great_pct}%。`,
          },
        ],
        [
          45,
          `苦力排班 ${garden_workers.length}/${MAX_GARDEN_WORKERS}`,
          {
            color: '#66ff99',
            title: `编排魔导采集园苦力排班，1人1岗互斥。当前已排班 ${garden_workers.length}/${MAX_GARDEN_WORKERS} 人：${gw_names}，每名战俘提供 +35% 采集园素材与岁币产出。`,
          },
        ],
        [
          50,
          '冗余素材折现',
          {
            color: '#ffd700',
            title: '将各炼金素材超出保留安全线的库存一键通过商会折算为金币，溢价 +20%。',
          },
        ],
        [
          60,
          '万象大釜/灵材百炼',
          {
            color: '#ff99ff',
            title: '每批消耗 50 份溢出素材 + 50,000 G，凝练 淫魔精粹×3 + 力/守之种子各×2 + 命之种子×1 + 健体手册×1，支持多批连炼。',
          },
        ],
        [
          500,
          `综合宝库 / 精粹${essence}枚`,
          {
            color: '#ffb366',
            title: '打开魔城综合宝库：花费 淫魔精粹、当场服用能力种子与秘药，总览军械库并一键收缴俘虏行囊。',
          },
        ],
        [
          999,
          '返回上一页',
          {
            title: '返回上一界面，不消耗半日时段。',
          },
        ],
      ],
      3,
    );

    try {
      const atelierMaterials = ALCHEMY_MATERIALS.map((m) => ({
        idx: m.idx,
        name: m.name,
        count: get_atelier_material(m.idx),
        sellPrice: m.sell_price,
      }));
      const atelierFacilities = [
        {
          acc: 10,
          isCore: true,
          name: '炼金大釜与工坊核心',
          lv: core_lv,
          maxLv: MAX_FACILITY_LV,
          isMax: core_lv >= MAX_FACILITY_LV,
          actionWord: '升级',
          costText: `${core_upg_cost}G`,
          affordable: era_flag.money >= core_upg_cost,
          yieldNote:
            core_lv < MAX_FACILITY_LV
              ? `当前 ${batch_count} 炉/日 ➔ 升后 ${next_batches} 炉/日`
              : `神工万象大釜 ${batch_count} 炉/日`,
          desc: '决定每日换日自动炼成炉数与高阶炼金阵解锁上限。',
          tooltip:
            core_lv < MAX_FACILITY_LV
              ? `升级炼金大釜与工坊核心：当前 Lv.${core_lv} 每日 ${batch_count} 炉，升至 Lv.${core_lv + 1} 提升至每日 ${next_batches} 炉，并获赠基础触媒各 ×${next_batches}。费用 ${core_upg_cost} G。`
              : `神工万象大釜已达最高等级，每日换日自动炼成 ${batch_count} 炉。`,
        },
        ...GATHER_SITES.map((site) => {
          const lv = era.get(`cflag:0:${site.cflag}`) || 0;
          const cost = Math.floor(site.base_cost * (lv + 1));
          const site_desc = clean_ui_parens(site.desc);
          return {
            acc: 10 + site.id,
            id: site.id,
            isCore: false,
            name: site.name,
            lv,
            maxLv: MAX_FACILITY_LV,
            isMax: lv >= MAX_FACILITY_LV,
            actionWord: lv === 0 ? '开辟' : '扩建',
            costText: `${cost}G`,
            affordable: era_flag.money >= cost,
            yieldNote: `基础岁币 +${site.passive_gold_per_lv * Math.max(1, lv < MAX_FACILITY_LV ? lv + 1 : lv)} G/日`,
            desc: site_desc,
            tooltip:
              lv < MAX_FACILITY_LV
                ? `${site.name}：${site_desc}。升级费用 ${cost} G，基础岁币 +${site.passive_gold_per_lv * (lv + 1)} G/日，升级后当场献上首批采集素材。`
                : `${site.name} 已达最高等级 Lv.5 / ${site_desc} / 基础岁币 +${site.passive_gold_per_lv * lv} G/日。`,
          };
        }),
      ];
      const atelierRecipes = ALCHEMY_RECIPES.map((r) => {
        const is_active = r.id === active_recipe_id;
        const locked = core_lv < r.min_core_lv;
        const cost_per_batch = r.cost
          .map((c) => `${ALCHEMY_MATERIALS[c.mat_idx].name}×${c.count}`)
          .join(' + ');
        const cost_all = r.cost
          .map((c) => `${ALCHEMY_MATERIALS[c.mat_idx].name}×${c.count * batch_count}`)
          .join(' + ');
        const afford_all = check_recipe_affordable(r, batch_count);
        const afford_one = check_recipe_affordable(r, 1);
        const r_desc = clean_ui_parens(r.desc);
        const statusLabel = is_active
          ? '★ 运转中'
          : locked
            ? `需大釜Lv.${r.min_core_lv}`
            : afford_all.ok
              ? '可满额'
              : afford_one.ok
                ? '部分足'
                : '待采集';
        return {
          acc: 20 + r.id,
          id: r.id,
          name: r.name,
          active: is_active,
          locked,
          affordAll: afford_all.ok,
          affordOne: afford_one.ok,
          statusLabel,
          costPerBatch: cost_per_batch,
          costAll: cost_all,
          desc: r_desc,
          tooltip: `设为自动配方【${r.name}】|每炉 ${cost_per_batch}，${batch_count} 炉共需 ${cost_all}|效果：${r_desc}`,
        };
      });
      emit_atelier_stage_ui({
        essence,
        coreLv: core_lv,
        maxLv: MAX_FACILITY_LV,
        batchCount: batch_count,
        masteryRank: mastery_rank,
        masteryExp: mastery_exp,
        lastGold: last_gold,
        workshopCount: workshop_count,
        supervisor: {
          name: sup.name,
          yieldPct: sup.yield_pct,
          greatPct: sup.great_pct,
          tags: sup.tags || [],
        },
        gardenWorkerCount: garden_workers.length,
        maxGardenWorkers: MAX_GARDEN_WORKERS,
        gardenWorkerNames: gw_names,
        materials: atelierMaterials,
        facilities: atelierFacilities,
        recipes: atelierRecipes,
      });
    } catch (err) {
      log_caught_error('page/page-atelier:ui', err);
    }

    const sel = await era.input();
    if (sel === 999) {
      return 0;
    }
    if (sel === 60) {
      const total_mats = ALCHEMY_MATERIALS.reduce(
        (acc, m) => acc + get_atelier_material(m.idx),
        0,
      );
      const MAT_COST = 50;
      const GOLD_COST = 50000;
      if (total_mats < MAT_COST) {
        await era.printAndWait(`六类炼金素材总库存不足 ${MAT_COST} 份，当前合计 ${total_mats} 份！`);
        continue;
      }
      if (era_flag.money < GOLD_COST) {
        await era.printAndWait(`所持金不足 ${GOLD_COST} G！`);
        continue;
      }
      const max_b = Math.min(
        Math.floor(total_mats / MAT_COST),
        Math.floor(era_flag.money / GOLD_COST),
      );
      let batches = 1;
      if (max_b > 1 && ((era.version && era.version.engine !== undefined) || (era.print && era.print._s))) {
        era.drawLine();
        era.print(
          `请选择【万象大釜 / 灵材百炼】批次：当前素材合计 ${total_mats} 份，资金 ${era_flag.money} G，最多可连炼 ${max_b} 批：`,
        );
        era.printButton('精炼 1 批 / 耗 50 份素材 + 50,000 G', 1, {
          title: '消耗 50 份溢出素材与 50,000 G，凝练 淫魔精粹×3 + 四大种子/手册×6。',
        });
        if (max_b >= 5 && max_b !== 5) {
          era.printButton('连炼 5 批 / 耗 250 份素材 + 250,000 G', 5, {
            title: '消耗 250 份溢出素材与 250,000 G，凝练 淫魔精粹×15 + 四大种子/手册×30。',
          });
        }
        if (max_b >= 10 && max_b !== 10) {
          era.printButton('连炼 10 批 / 耗 500 份素材 + 500,000 G', 10, {
            title: '消耗 500 份溢出素材与 500,000 G，凝练 淫魔精粹×30 + 四大种子/手册×60。',
          });
        }
        era.printButton(
          `一键满额精炼 ${max_b} 批 / 耗 ${max_b * MAT_COST} 份素材`,
          max_b,
          {
            title: `消耗 ${max_b * MAT_COST} 份素材与 ${max_b * GOLD_COST} G，满额凝练 ${3 * max_b} 枚精粹与全套种子。`,
          },
        );
        era.printButton('取消返回', 999, { title: '返回炼金工坊主界面。' });
        const b_sel = Number(await era.input());
        if (b_sel === 999 || !Number.isFinite(b_sel) || b_sel <= 0) continue;
        batches = Math.min(max_b, Math.max(1, Math.floor(b_sel)));
      }
      let need_deduct = batches * MAT_COST;
      while (need_deduct > 0) {
        let best_idx = -1;
        let best_cnt = 0;
        for (const m of ALCHEMY_MATERIALS) {
          const c = get_atelier_material(m.idx);
          if (c > best_cnt) {
            best_cnt = c;
            best_idx = m.idx;
          }
        }
        if (best_idx < 0 || best_cnt <= 0) break;
        add_atelier_material(best_idx, -1);
        need_deduct -= 1;
      }
      const paid_gold = batches * GOLD_COST;
      era_flag.money -= paid_gold;
      era_exflag.legit_money -= paid_gold;
      const { add_succubus_essence } = require('#/page/page-treasury');
      add_succubus_essence(3 * batches);
      era.set('item:414', Math.min(99, (era.get('item:414') || 0) + 2 * batches));
      era.set('item:415', Math.min(99, (era.get('item:415') || 0) + 2 * batches));
      era.set('item:416', Math.min(99, (era.get('item:416') || 0) + 1 * batches));
      era.set('item:418', Math.min(99, (era.get('item:418') || 0) + 1 * batches));
      await era.printAndWait(
        `万象大釜轰鸣运转！消耗 ${batches * MAT_COST} 份高库存灵材与 ${paid_gold} G 催化剂，成功凝练出：【淫魔精粹】×${3 * batches}、【力之种子】×${2 * batches}、【守之种子】×${2 * batches}、【命之种子】×${batches}、【健体手册】×${batches}！`,
      );
      continue;
    }
    if (sel === 500) {
      await require('#/system/event-bus-lite').call_handler('page:show_panel_page', 0);
      continue;
    }
    if (sel >= 701 && sel <= 704) {
      await require('#/page/page-treasury').spend_succubus_essence(sel);
      continue;
    }

    // 升级炼金大釜（升级时同步补充基础炼金素材以匹配翻倍后的炉次消耗）
    if (sel === 10 && core_lv < MAX_FACILITY_LV) {
      if (era_flag.money < core_upg_cost) {
        await era.printAndWait(`所持金不足（需要 ${core_upg_cost} G）！`);
      } else {
        era_flag.money -= core_upg_cost;
        era_exflag.legit_money -= core_upg_cost;
        const new_lv = core_lv + 1;
        era.set(`cflag:0:${CFLAG_CORE_LV}`, new_lv);
        const new_b = get_auto_synthesis_batches(new_lv, mastery_rank);
        for (let m_idx = 0; m_idx < 4; m_idx += 1) {
          add_atelier_material(m_idx, new_b);
        }
        await era.printAndWait(
          `炼金大釜与工坊核心已升级至 Lv.${new_lv}！每日换日自动炼成炉数提升至 ${new_b} 炉/日，并获赠各基础触媒 ×${new_b} 以匹配多炉运转消耗！`,
        );
        try {
          await require('#/system/quest-bus').quest_state_daily();
        } catch (_) {
          log_caught_error('page/page-atelier:page_atelier', _);
        }
      }
      continue;
    }

    // 扩建四大采集设施（当场赠送与当前自动炉数匹配的采集素材包）
    if (sel >= 11 && sel <= 14) {
      const site = GATHER_SITES.find((s) => s.id === sel - 10);
      if (site) {
        const lv = era.get(`cflag:0:${site.cflag}`) || 0;
        const cost = Math.floor(site.base_cost * (lv + 1));
        if (lv >= MAX_FACILITY_LV) {
          await era.printAndWait(`【${site.name}】已达最高等级！`);
        } else if (era_flag.money < cost) {
          await era.printAndWait(`所持金不足（需要 ${cost} G）！`);
        } else {
          era_flag.money -= cost;
          era_exflag.legit_money -= cost;
          const next_lv = lv + 1;
          era.set(`cflag:0:${site.cflag}`, next_lv);
          const gift_lines = [];
          for (const y of site.yields) {
            const gift_cnt = Math.max(
              batch_count,
              Math.ceil((y.base + y.per_lv * next_lv) * 1.5),
            );
            add_atelier_material(y.mat_idx, gift_cnt);
            gift_lines.push(`${ALCHEMY_MATERIALS[y.mat_idx].name}×${gift_cnt}`);
          }
          await era.printAndWait(
            `【${site.name}】已成功升至 Lv.${next_lv}！每日采集产量与岁币同步提升，使役妖精当场献上了匹配多炉消耗的采集素材（${gift_lines.join('、')}）！`,
          );
          try {
            await require('#/system/quest-bus').quest_state_daily();
          } catch (_) {
            log_caught_error('page/page-atelier:page_atelier', _);
          }
        }
      }
      continue;
    }

    // 切换当前自动运转的炼金阵配方
    if (sel >= 21 && sel <= 26) {
      const r = ALCHEMY_RECIPES.find((item) => item.id === sel - 20);
      if (r && core_lv >= r.min_core_lv) {
        era.set(`cflag:0:${CFLAG_ACTIVE_RECIPE}`, r.id);
        era.set('cflag:0:9368', 1);
        await era.printAndWait(
          `已将主炼金阵切换为【${r.name}】！每日换日时将自动连续运转 ${batch_count} 炉。`,
        );
        try {
          await require('#/system/quest-bus').quest_state_daily();
        } catch (_) {
          log_caught_error('page/page-atelier:page_atelier', _);
        }
      }
      continue;
    }

    // 委任驻扎主管
    if (sel === 40) {
      await select_atelier_supervisor();
      try {
        await require('#/system/quest-bus').quest_state_daily();
      } catch (_) {
        log_caught_error('page/page-atelier:page_atelier', _);
      }
      continue;
    }

    // 编排采集园苦力
    if (sel === 45) {
      await select_garden_workers();
      continue;
    }

    // 冗余素材折现（保留当前 1 日自动炉数所需的底座素材）
    if (sel === 50) {
      let sold_gold = 0;
      const sold_details = [];
      const keep_floor = Math.max(4, batch_count);
      for (const m of ALCHEMY_MATERIALS) {
        const cur = get_atelier_material(m.idx);
        if (cur > keep_floor) {
          const excess = cur - keep_floor;
          const unit_val = Math.floor(m.sell_price * 1.2);
          const gain = excess * unit_val;
          add_atelier_material(m.idx, -excess);
          sold_gold += gain;
          sold_details.push(`${m.name}×${excess} / +${gain}G`);
        }
      }
      if (sold_gold <= 0) {
        await era.printAndWait(
          `当前各项素材库存均未超过多炉保留安全线 ${keep_floor} 个，无需折现。`,
        );
      } else {
        era_flag.money += sold_gold;
        era_exflag.legit_money += sold_gold;
        await era.printAndWait(
          `已将冗余素材通过魔界炼金商会溢价折现：${sold_details.join('、')}，共计入账 ${sold_gold} G！`,
        );
      }
      continue;
    }
  }
}

/**
 * 选择在城待命角色担任炼金工坊驻扎主管（v0.6.5：跳过 37 号露露姆防重复选择，排除外出打工与人彘角色）。
 */
async function select_atelier_supervisor() {
  era.drawLine();
  era.print(
    '请选择要委任为【炼金工坊驻扎主管】的眷属 / 仅限在城待命角色，外出打工或出击角色不可兼任：',
  );
  const default_sup = evaluate_supervisor_bonus(0);
  era.printButton(
    `${default_sup.name} / 综合产出 +${default_sup.yield_pct}% / 大成功 +${default_sup.great_pct}%`,
    0,
    {
      title: `由 ${default_sup.name} 执掌工坊：综合产出 +${default_sup.yield_pct}%、大成功率 +${default_sup.great_pct}%|特性：${default_sup.tags.join('、')}`,
    },
  );
  const added = era.getAddedCharacters();
  const candidates = [];
  for (const cid of added) {
    // 跳过魔王(0)与已作为默认选项[0]的露露姆(37)，彻底修复露露姆重复选主管白嫖加成的 Bug
    if (cid === 0 || cid === 37) continue;
    if (!is_valid_atelier_supervisor(cid)) continue;
    const info = evaluate_supervisor_bonus(cid);
    candidates.push(info);
    era.printButton(
      `${info.name} / 综合产出 +${info.yield_pct}% / 大成功 +${info.great_pct}%`,
      cid,
      {
        title: `委任 ${info.name} 担任工坊主管：综合产出 +${info.yield_pct}%、大成功率 +${info.great_pct}%|特性：${info.tags.join('、')}`,
      },
    );
  }
  era.printButton('取消', 999, { title: '保持当前主管不变，返回工坊主页。' });

  const pick = await era.input();
  if (pick === 999) return;
  era.set('cflag:0:9377', 1); // 标记工坊主管已正式委任/配置
  try {
    await require('#/system/quest-bus').quest_report('atelier_supervisor_set');
  } catch (_) {
    log_caught_error('page/page-atelier:select_atelier_supervisor', _);
  }
  if (pick === 0) {
    era.set(`cflag:0:${CFLAG_SUPERVISOR}`, 0);
    await era.printAndWait(`已由【${default_sup.name}】执掌魔城炼金工坊。`);
    try {
      await require('#/system/quest-bus').quest_state_daily();
    } catch (_) {
      log_caught_error('page/page-atelier:select_atelier_supervisor', _);
    }
    return;
  }
  const chosen = candidates.find((c) => c.cid === pick);
  if (chosen) {
    era.set(`cflag:${chosen.cid}:${CFLAG_GARDEN_WORKER}`, 0);
    era.set(`cflag:0:${CFLAG_SUPERVISOR}`, chosen.cid);
    await era.printAndWait(
      `已委任【${chosen.name}】驻扎执掌魔城炼金工坊 / ${chosen.tags.join('、')}！`,
    );
    try {
      await require('#/system/quest-bus').quest_state_daily();
    } catch (_) {
      log_caught_error('page/page-atelier:select_atelier_supervisor', _);
    }
  }
}

/**
 * 编排魔导采集园苦力（1人1岗互斥：最多 4 人，与工坊主管、地城迎击、介绍所打工、调教室严格互斥）。
 */
async function select_garden_workers() {
  for (;;) {
    await require('#/page/components/screen-change').change_screen();
    try {
      emit_generic_subpage_ui({
        subpage: 'atelier-workers',
        title: '魔导采集园苦力排班',
        quickActions: [
          { acc: 990, label: '清空排班' },
          { acc: 999, label: '返回工坊', isExit: true },
        ],
      });
    } catch (err) {
      log_caught_error('page/page-atelier:workers_ui', err);
    }
    const cur_workers = get_garden_workers();
    const cur_set = new Set(cur_workers.map((w) => w.cid));
    era.drawLine();
    era.print(
      `【魔导采集园苦力排班】已排班 ${cur_workers.length}/${MAX_GARDEN_WORKERS} 人 | 采集增产 +${cur_workers.length * 35}%`,
    );
    era.print(
      '　※ 1人1岗规则：仅限在城待命的战俘或眷属；若被调入调教室、派去驻防、打工或委任主管，将自动解除苦力排班。',
    );
    const added = era.getAddedCharacters();
    const valid_ids = [];
    const worker_grid = [];
    for (const cid of added) {
      if (!is_valid_garden_worker(cid)) continue;
      valid_ids.push(cid);
      const active = cur_set.has(cid);
      const name = era.get(`callname:${cid}:-1`) || `角色#${cid}`;
      worker_grid.push([
        cid,
        `${active ? '★排班中' : '　待命中'} ${name}`,
        {
          color: active ? '#66ff99' : '#7ec8ff',
          title: active
            ? `点击解除 ${name} 的采集园苦力排班。`
            : `派 ${name} 前往魔导采集园干活，每名苦力提供 +35% 采集素材与岁币产出。`,
        },
      ]);
    }
    if (valid_ids.length === 0) {
      era.print('　当前城内暂无空闲角色可供排班');
    } else {
      print_button_grid(worker_grid, 2);
    }
    print_button_grid(
      [
        [990, '一键清空全部排班', { title: '解除当前所有魔导采集园苦力排班。' }],
        [999, '返回炼金工坊', { title: '返回魔城领地炼金工坊主界面。' }],
      ],
      2,
    );
    const pick = await era.input();
    if (pick === 999) return;
    if (pick === 990) {
      for (const cid of added) {
        era.set(`cflag:${cid}:${CFLAG_GARDEN_WORKER}`, 0);
      }
      await era.printAndWait('已清空全部魔导采集园苦力排班。');
      continue;
    }
    if (valid_ids.includes(pick)) {
      if (cur_set.has(pick)) {
        era.set(`cflag:${pick}:${CFLAG_GARDEN_WORKER}`, 0);
      } else if (cur_workers.length >= MAX_GARDEN_WORKERS) {
        await era.printAndWait(`魔导采集园最多同时容纳 ${MAX_GARDEN_WORKERS} 名苦力，请先解除一人！`);
      } else {
        era.set(`cflag:${pick}:${CFLAG_GARDEN_WORKER}`, 1);
      }
    }
  }
}

const { register_handler: _reg_atelier_bus } = require('#/system/event-bus-lite');
_reg_atelier_bus('page:atelier', (...args) =>
  (module.exports.page_atelier || page_atelier)(...args),
);

module.exports = {
  page_atelier: (...args) => with_scene(SCENE.ATELIER, () => page_atelier(...args)),
};
