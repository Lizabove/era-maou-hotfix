/**
 * @file 读档钩子 EVENTLOAD（issue #137：C3 读档钩子与自动存档）。
 */

const era = require('#/era-electron');
const { can_be_campaign_boss } = require('#/utils/hero-rarity');
const { begin, STATE } = require('#/system/flow/begin-signal');
const { on, TIER } = require('#/system/event/registry');
const { ex_talentname_init } = require('#/chara/chara-ex');
const { chara_name_init } = require('#/chara/chara-name-list');
const { EXTRA_PRESET, SLOT_PRESET_FAITH_INIT } = require('#/chara/preset-stats');
const { resolve_talent_conflicts } = require('#/chara/chara-make-inherit');
const { is_fixed_body_chara } = require('#/chara/chara-body');
const {
  clear_non_offspring_family_relations,
  relation_rebuild,
} = require('#/chara/chara-family');
const { chara } = require('#/facade/chara');
const era_flag = require('#/era-utils/era-flag');
const { ensure_run_id } = require('#/event/ending-state');
const { log_caught_error } = require('#/utils/safe-catch');

const LEGACY_RANDOM_KISS_NAMES = new Set([
  '丈夫', '妻子', '前夫', '前妻', '亡夫', '亡妻',
  '亲爹', '亲妈', '哥哥', '姐姐', '弟弟', '妹妹',
  '故乡的恋人', '流氓', '窃贼', '强奸魔',
  '狩猎少年的痴女', '淫乱女家教', '女暴露狂',
  '青梅竹马', '男朋友', '女朋友', '初恋',
]);

/**
 * EVENTLOAD：读档成功后的固定钩子。
 */
on(
  'EVENTLOAD',
  async () => {
    // 通信只在独立工作副本内处理。单独加载共享槽没有关联的主队，不能借用旧 999 档继续游戏。
    if (era_flag.last_load_no >= 1000 && era_flag.last_load_no < 1020) {
      await era.printAndWait('这是通信共享档，请载入正常进度后从跨档通信菜单登记。');
      begin(STATE.TITLE);
    }
    const globalLoaded = await era.loadGlobal();
    // 同一天、同一时段也可能是另一份存档。只在实际读入后清空，取消读档不影响当前推荐。
    require('#/system/lulum-advice').reset_sticky();
    require('#/event/line-common').migrate_line_flags();
    if (era_flag.last_load_no >= 0 && era_flag.last_load_no <= 99) {
      // 仅采信档内原有的周目标识；不得把载入时临时补出的 ID 当作历史通关凭证。
      let notice = '';
      if (globalLoaded !== false) {
        try {
          notice = await require('#/system/achievement-bus').reconcile_legacy_jade();
        } catch (err) {
          log_caught_error('event/event-load:jade', err);
          notice = '旧档魔玉对账未完成，余额未更改。请检查存档目录后重新读档。';
        }
      }
      ensure_run_id(era_flag.last_load_no);
      if (notice) await era.printAndWait(notice);
    }
    chara_name_init();
    ex_talentname_init();
    if (
      typeof era.getCharactersInTrain === 'function' &&
      era.getCharactersInTrain().length > 0
    ) {
      try {
        era.endTrain();
      } catch (_) {}
    }

    for (const cid of era.getAddedCharacters()) {
      if (cid === 0) {
        era.set('ex_talent:0:200', 1);
      }
      // v0.8.1：清洗旧档 17 玛奥 / 23 白梅花误挂的 480（麻痹），补齐 17/23/35 的 383（童颜），
      // 清洗 34/36 残留的空号 talent:2 与远征首领误挂的 talent:152（不受洗脑）。
      if (cid === 17 || cid === 23) {
        if ((era.get(`talent:${cid}:480`) || 0) !== 0) {
          era.set(`talent:${cid}:480`, 0);
        }
        if ((era.get(`talent:${cid}:383`) || 0) === 0) {
          era.set(`talent:${cid}:383`, 1);
        }
      }
      if (cid === 31 && [206, 212].includes(era.get('cflag:31:41') || 0)) {
        era.set('cflag:31:41', 238);
      }
      if (cid === 35 && (era.get('talent:35:383') || 0) === 0) {
        era.set('talent:35:383', 1);
      }
      if (cid === 36 && (era.get(`talent:${cid}:2`) || 0) !== 0) {
        era.set(`talent:${cid}:2`, 0);
      }
      // 先清理旧版把共享咒印当作身份写入的首领编号，再执行首领专属迁移。
      require('#/chara/chara-isekai').repair_isekai_identity(cid);
      const loaded_boss_stage = Number(era.get(`cflag:${cid}:9387`) || 0);
      if (!can_be_campaign_boss(cid)) {
        if (cid > 0 && cid < 200 && loaded_boss_stage) era.set(`cflag:${cid}:9387`, 0);
      } else if (loaded_boss_stage === 0) {
        for (let bs = 1; bs <= 10; bs += 1) {
          if (era.get(`talent:${cid}:${360 + bs}`) &&
              require('#/page/page-campaign').matches_legacy_boss(cid, bs)) {
            era.set(`cflag:${cid}:9387`, bs);
            break;
          }
        }
      } else if (loaded_boss_stage >= 1 && loaded_boss_stage <= 10) {
        const seal_slot = 360 + loaded_boss_stage;
        const has_seal = (era.get(`talent:${cid}:${seal_slot}`) || 0) !== 0;
        const stage_captured =
          ((era.get('cflag:0:9381') || 0) & (1 << loaded_boss_stage)) !== 0;
        if (!has_seal && !stage_captured) {
          era.set(`cflag:${cid}:9387`, 0);
        }
      }
      if (
        (era.get(`cflag:${cid}:9387`) || 0) > 0 &&
        (era.get(`talent:${cid}:152`) || 0) !== 0
      ) {
        era.set(`talent:${cid}:152`, 0);
      }
      // 读档自愈：移除未达洗脑三阶却误带的【魔界傀儡】(376)（兼容任意历史残留角色，含图 7 / 图 10 首领）
      const post_boss_stage = Number(era.get(`cflag:${cid}:9387`) || 0);
      if (
        cid > 0 &&
        (era.get(`talent:${cid}:376`) || 0) !== 0 &&
        (era.get(`cflag:${cid}:9391`) || 0) < 85
      ) {
        era.set(`talent:${cid}:376`, 0);
      }
      // 读档自愈：修复旧版 chara-make 误将 EX 行囊 414/416/421 写成相对偏移 1/3/8（壶虫/肛门虫/乳头夹）
      if (cid > 0) {
        const legacy_ex_item_map = { 1: 414, 3: 416, 8: 421 };
        for (let slot = 560; slot <= 564; slot += 1) {
          const cur_item = era.get(`cflag:${cid}:${slot}`) || 0;
          if (legacy_ex_item_map[cur_item]) {
            era.set(`cflag:${cid}:${slot}`, legacy_ex_item_map[cur_item]);
          }
        }
        // 读档自愈：清洗旧档异界勇者残留的随机品质档位与本地随机勇者误攀的血缘手足关系
        if ((era.get(`cflag:${cid}:999`) || 0) === 1) {
          if ((era.get(`cflag:${cid}:9319`) || 0) !== 0) {
            era.set(`cflag:${cid}:9319`, 0);
          }
          clear_non_offspring_family_relations(cid);
        }
        // 读档自愈：清洗旧档位面首领 / 异界勇者从 char_make 继承的「处女但有性/生育经验、随机故乡初吻对象」
        const is_preset_boss_or_isekai =
          (post_boss_stage >= 1 && post_boss_stage <= 10) ||
          (era.get(`cflag:${cid}:999`) || 0) === 1;
        if (is_preset_boss_or_isekai) {
          if ((era.get(`talent:${cid}:0`) || 0) === 1 && (era.get(`cflag:${cid}:71`) || 0) === 0) {
            era.set(`exp:${cid}:0`, 0);
            era.set(`exp:${cid}:5`, 0);
            era.set(`exp:${cid}:60`, 0);
            if ((era.get(`cflag:${cid}:15`) || 0) > 0) {
              era.set(`cflag:${cid}:15`, -1);
              era.set(`cstr:${cid}:3`, '');
            }
          }
          const kiss_name = era.get(`cstr:${cid}:4`) || '';
          if (
            (era.get(`cflag:${cid}:307`) || 0) === 0 &&
            ((era.get(`cflag:${cid}:10`) || 0) === 0 || LEGACY_RANDOM_KISS_NAMES.has(kiss_name))
          ) {
            era.set(`cflag:${cid}:16`, -1);
            era.set(`cstr:${cid}:4`, '');
          }
        }
      }
      if (cid === 37) {
        const prev_job = era.get('talent:37:315') || 0;
        if (prev_job === 21 || prev_job === 0 || prev_job === 94) {
          era.set('talent:37:315', 95);
        }
        if ((era.get('talent:37:316') || 0) === 91) {
          era.set('talent:37:316', 95);
        }
        if (
          (era.get('talent:37:211') || 0) === 1 &&
          (era.get('talent:37:213') || 0) === 0
        ) {
          era.set('talent:37:211', 0);
          era.set('talent:37:213', 1);
        }
        if (
          (era.get('cflag:37:455') || 0) === 955 ||
          (era.get('cflag:37:455') || 0) === 915
        ) {
          era.set('cflag:37:455', 930);
          era.set('cflag:37:458', 251);
          era.set('cflag:37:459', 679);
        }
        // 0.7.1：肤色判定改为 255(白皙) → 253(褐) → 244(蓝) 后，244 保留给魅魔四件套；
        // 只清洗「旧档 244=1 且没有 255」的情况（旧档缺白皙，会打出蓝皮），
        // 新档 Chara37 同时带 255 ⇒ 244 保留、地文仍出「白皙的」。
        if ((era.get('talent:37:244') || 0) === 1 && (era.get('talent:37:255') || 0) === 0) {
          era.set('talent:37:244', 0);
          era.set('talent:37:255', 1);
        }
      }
      // v1.0.5：清洗旧档非露露姆角色（尤其召唤精英魔物）误抽到 95（露露姆专属出身/四百九十八年旧约）的穿帮
      if (cid !== 37) {
        // v1.1.2：清洗旧档非露露姆角色误挂 213（魔界女仆长，露露姆专属）→ 改为通用 223（女仆长）
        if ((era.get(`talent:${cid}:213`) || 0) !== 0) {
          era.set(`talent:${cid}:213`, 0);
          era.set(`talent:${cid}:223`, 1);
        }
        if ((era.get(`talent:${cid}:316`) || 0) === 95) {
          era.set(`talent:${cid}:316`, 96 + (Math.abs(cid) % 5));
        }
        const is_elite_or_summon =
          (era.get(`talent:${cid}:220`) || 0) === 1 ||
          (cid >= 200 && cid !== 222);
        if (is_elite_or_summon && (era.get(`talent:${cid}:315`) || 0) === 95) {
          era.set(`talent:${cid}:315`, 96 + (Math.abs(cid) % 5));
        }
      }
      // 【2026-10-27 专属角色旧档 CFLAG/CSTR 缺失补偿】
      // 因 CFlag.yml / CStr.yml 为空表，此前入队的 20~24、31~35 会丢失初始服装 CFLAG:41、
      // 特殊角色标记 CFLAG:800、菲娅 10 岁幼女三围 CFLAG:451..457 以及嘉德/菲娅自称 CSTR:60。
      const extra = EXTRA_PRESET[cid];
      if (extra) {
        const view = chara(cid);
        // 修复旧档特殊角色（如侵略获得的 31 琼 / 32 普林希斯 / 33 嘉德 / 35 菲娅等）因 CFlag.yml 为空表导致 CFLAG:16 未落盘而显示「[初吻对象：不明]」的问题
        if (
          extra.kiss !== undefined &&
          (era.get(`cflag:${cid}:16`) || 0) === 0 &&
          !(era.get(`cstr:${cid}:4`) || '') &&
          (era.get(`cflag:${cid}:307`) || 0) === 0
        ) {
          view.train.初吻对象 = extra.kiss;
        }
        // 【本地裁决 2026-10-28】云端补丁在本位置原有一段「已爱慕/淫乱 + cflag:307 === 1
        // → cflag:307=0、初吻对象=-1、cflag:798=1」的旧档改写，本仓库**未接**：
        // 它把玩家已成立的「推开初吻」翻回「未初吻」，属语义改写（ADR-0006 判定表），
        // 不是「空槽补缺」，应单独拍板；不随 0.6.0 静默改玩家进度。
        if (
          extra.cloth !== undefined &&
          (era.get(`cflag:${cid}:41`) || 0) === 0
        ) {
          view.train.上衣类型 = extra.cloth;
          if ((era.get(`cflag:${cid}:40`) || 0) === 0) {
            try {
              const { wearing_cloth_able } = require('#/system/train/cloth');
              wearing_cloth_able(cid);
            } catch (_) {
              /* 兜底 */
              log_caught_error('event/event-load:top', _);
            }
          }
        }
        if (
          extra.special_cloth !== undefined &&
          (era.get(`cflag:${cid}:42`) || 0) === 0
        ) {
          view.chara.特别服装类型 = extra.special_cloth;
        }
        if (extra.body && (era.get(`cflag:${cid}:451`) || 0) === 0) {
          view.chara.年龄 = extra.body[0];
          view.chara.种族年龄 = extra.body[1];
          view.chara.身高 = extra.body[2];
          view.chara.体重 = extra.body[3];
          view.chara.胸围 = extra.body[4];
          view.chara.腰围 = extra.body[5];
          view.chara.臀围 = extra.body[6];
        }
        if (
          extra.sp_code !== undefined &&
          (era.get(`cflag:${cid}:800`) || 0) === 0
        ) {
          era.set(`cflag:${cid}:800`, extra.sp_code);
        }
        if (extra.self_call && !(era.get(`cstr:${cid}:60`) || '')) {
          era.set(`cstr:${cid}:60`, extra.self_call);
        }
        if (
          extra.faith !== undefined &&
          (era.get(`cflag:${cid}:${SLOT_PRESET_FAITH_INIT}`) || 0) === 0
        ) {
          const cur_faith = era.get(`cflag:${cid}:152`) || 0;
          const interrogated = (era.get(`cflag:${cid}:9311`) || 0) > 0;
          const collapsed_or_blasphemer =
            (era.get(`talent:${cid}:9`) || 0) !== 0 || // 崩坏
            (era.get(`talent:${cid}:282`) || 0) !== 0; // 亵渎者
          const fallen =
            collapsed_or_blasphemer ||
            (era.get(`talent:${cid}:85`) || 0) !== 0 || // 爱慕
            (era.get(`talent:${cid}:76`) || 0) !== 0; // 淫乱
          const route_31 = cid === 31 ? (era.get('exflag:2808') || 0) : 0;
          const route_31_pre_drop =
            cid === 31 &&
            (era.get('talent:31:315') || 0) === 12 &&
            (route_31 === 0 || route_31 === 10 || route_31 === 11 || route_31 === 110 || route_31 === 111);
          const need_repair =
            !interrogated &&
            !collapsed_or_blasphemer &&
            ((!fallen && cur_faith < extra.faith) ||
              (route_31_pre_drop && cur_faith < 20));
          if (need_repair) {
            era.set(`cflag:${cid}:152`, extra.faith);
            if (cid === 31) {
              era.set('portcflag:31:琼·信仰净差', 0);
            }
          }
          era.set(`cflag:${cid}:${SLOT_PRESET_FAITH_INIT}`, 1);
        }
      }

      if ((era.get(`maxbase:${cid}:0`) || 0) < 600) {
        era.set(`maxbase:${cid}:0`, 600);
      }
      if ((era.get(`maxbase:${cid}:1`) || 0) < 100) {
        era.set(`maxbase:${cid}:1`, 100);
      }
      if (cid > 0) {
        // 旧档自愈：自定义角色因捏人页未选态 -0 === 0 误亮而遗留 talent:308(体型) / 302(发长) === 0
        if ((era.get(`talent:${cid}:308`) || 0) === 0) {
          const has_look =
            (era.get(`talent:${cid}:300`) || 0) > 0 ||
            (era.get(`talent:${cid}:305`) || 0) > 0;
          if (has_look) {
            const repaired_body =
              (era.get(`talent:${cid}:115`) || 0) !== 0
                ? 202
                : (era.get(`talent:${cid}:100`) || 0) !== 0
                  ? 2
                  : 102;
            era.set(`talent:${cid}:308`, repaired_body);
          }
        }
        if (
          (era.get(`talent:${cid}:300`) || 0) > 0 &&
          (era.get(`talent:${cid}:302`) || 0) === 0
        ) {
          era.set(`talent:${cid}:302`, 102);
        }
        resolve_talent_conflicts(cid);
        if ((era.get(`talent:${cid}:314`) || 0) === 0 && !is_fixed_body_chara(cid)) {
          const hAge = era.get(`cflag:${cid}:451`) || 0;
          if (hAge > 0 && (era.get(`cflag:${cid}:452`) || 0) !== hAge) {
            era.set(`cflag:${cid}:452`, hAge);
          }
        }
        try {
          require('#/chara/chara-make').apply_elite_monster_keywords(cid);
        } catch (_) {
          log_caught_error('event/event-load:apply_elite_monster_keywords', _);
        }
      }
      try {
        require('#/page/page-chara-wardrobe-equip').sanitize_equip_slots(cid);
      } catch (_) {
        log_caught_error('event/event-load:sanitize_equip_slots', _);
      }
      if (
        (cid === 0 || (cid < 100 && (era.get(`cflag:${cid}:605`) || 0) === 0)) &&
        (era.get(`ex_talent:${cid}:2`) || 0) !== 0
      ) {
        era.set(`ex_talent:${cid}:2`, 0);
      }
      try {
        require('#/chara/offspring-dynasty').sync_crowned_offspring_obedience(cid);
      } catch (_) {
        log_caught_error('event/event-load:sync_crowned_offspring_obedience', _);
      }
    }
    relation_rebuild();

    // 旧档衍生金融业务清算 —— 若旧存档有未到期定期公债本金（cflag:0:9421），
    // 自动 100% 退回魔王现金（flag:0），并清零已下线的借贷/公债/保险标志位（保留 9001 活期存款与 9002 结息日）。
    const old_bond = era.get('cflag:0:9421') || 0;
    if (old_bond > 0) {
      era_flag.money = (era_flag.money || 0) + old_bond;
      era.set('exflag:4444', (era.get('exflag:4444') || 0) + old_bond);
    }
    for (const ex_slot of [9003, 9004, 9005]) {
      if ((era.get(`exflag:${ex_slot}`) || 0) !== 0) {
        era.set(`exflag:${ex_slot}`, 0);
      }
    }
    for (const b_slot of [9420, 9421, 9422, 9423, 9426, 9427, 9428, 9429]) {
      if ((era.get(`cflag:0:${b_slot}`) || 0) !== 0) {
        era.set(`cflag:0:${b_slot}`, 0);
      }
    }

    require('#/system/guide-main').migrate_legacy_load();

    // 读档自愈：非消耗型调教器具（0..23 含壶虫 1 / 肛门虫 3 / 乳头夹 8，以及 32/36/43/47）持有超过 1 件时自动收敛为 1 件
    for (let id = 0; id < 24; id += 1) {
      if ((era.get(`item:${id}`) || 0) > 1) era.set(`item:${id}`, 1);
    }
    for (const id of [32, 36, 43, 47]) {
      if ((era.get(`item:${id}`) || 0) > 1) era.set(`item:${id}`, 1);
    }

    try {
      await require('#/chara/lulum-repair').ensure_lulum();
    } catch (_) {
      /* 增益层：补人失败也不许挡读档 */
      log_caught_error('event/event-load:top', _);
    }
    try {
      await require('#/page/page-campaign').heal_missing_cleared_campaign_bosses();
    } catch (_) {
      /* 增益层：旧档补发漏抓首领失败也不许挡读档 */
      log_caught_error('event/event-load:heal_campaign_bosses', _);
    }
  },
  TIER.NORMAL,
);
