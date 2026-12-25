/**
 * @file 二周目入口：从 98 号结算档进入功勋商店。
 *
 * 按勾选项目继承，重置本局进度。只有新买断扣永久魔玉，
 * 继承和招募共享本轮预算，下次开局按永久余额重新计算。
 *
 * == 流程 ==
 *
 * 标题画面按 `[1] 新的猎物` → 先试读 `CLEAR_SLOT`（98 号通关档）：
 *
 *   1. **不存通关档 / 备注不是「一周目通关」** → 返回 false，
 *      标题照旧走一周目新游戏（`resetData` + 加 0 号 + `BEGIN FIRST`）；
 *   2. `era.loadData(98)` 失败（版本不认 / 文件丢失）→ 返回 false，同上；
 *   3. 读进来了但档内无结算资格（例如手动把半途档存进了 98）
 *      → `resetData()` 清场后返回 false，同上；
 *   4. 读进来了且档内校验通过 → 进入功勋商店：
 *      - 玩家主动选「取消并返回标题」→ `resetData()` 清场、零扣玉并返回 `0`（falsy），
 *        标题画面回到主循环（不误进一周目新档）；
 *      - 玩家选「启程」→ 清理商店场景 → 执行未勾选域清零与进度重置 → 生成候补与盖章 →
 *        买断与启停变更落 `global.sav` → 立刻 `auto_save()` 落 99 号自动档 → 返回 true，
 *        调用方 `begin(STATE.SHOP)` 直接进据点主菜单。
 *
 * **不重跑开局设置**（first-setting 的五个问答）也不重跑开场叙事：那些是
 * 一周目 FIRST 链的内容，二周目从「魔王已经醒着、城里已经有人」的状态
 * 起手，`STATE.SHOP` 正是 FIRST 链跑完后的落点（event-first.js 的出口）。
 *
 * == 为什么通关档在 98、且带两道校验 ==
 *
 * 99 是每日自动存档（page-save-load.js 的 AUTOSAVE_SLOT，auto_save 每天
 * 覆盖），通关档只能另找一格；98 是手动档 0-98 的最后一格，**仍可能被
 * 玩家手动覆盖**。所以这里不只看槽位存在：备注前缀必须是
 * `CLEAR_COMMENT_PREFIX`，且档内须有普通、败亡或天界结算资格（兼容旧版 2817 == 2）。
 * 双保险失效时退回一周目新游戏，绝不把半途档当成通关档带进二周目。
 */

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { can_inherit, reset_ending } = require('#/event/ending-state');
const { clear_garde_archive } = require('#/event/garde-rescue');
const {
  CLEAR_SLOT,
  CLEAR_COMMENT_PREFIX,
  has_valid_save,
  auto_save,
} = require('#/page/page-save-load');
// 【实绩 2026-10-24 P2】周目计数
const { counter_report_newloop, jade, reconcile_legacy_jade } = require('#/system/achievement-bus');
const { with_style } = require('#/utils/text-style');
const { emit_story_scene_ui } = require('#/utils/subpage-ui-payload');
// 【功勋商店 2026-10-24 P3】二周目开局兑换
const {
  merit_shop,
  apply_inheritance_choices,
  apply_merit_purchases,
} = require('#/page/page-merit-shop');
const { log_caught_error } = require('#/utils/safe-catch');

/** 二周目继承侵攻度但未随行对应界域女主时的待补领位掩码（cflag:0:9469）：
 *  bit0=人间界(35菲娅) / bit1=精灵界(31琼) / bit2=龙之山脉(32普林希斯) / bit3=天界(33嘉德) */
const SLOT_NGPLUS_MISSING_REALM_GIFTS = 9469;

/**
 * 98 号槽是否存在「像样的」通关档：备注存在且以「一周目通关」开头。
 * @returns {boolean}
 */
function clear_save_exists() {
  const comment = era.get(`global:saves:${CLEAR_SLOT}`);
  return has_valid_save(comment) && comment.startsWith(CLEAR_COMMENT_PREFIX);
}

/**
 * 二周目要重置的「本局进度」清单（数值来源与语义见各行的尾注）。
 *
 * **不在这里动的**（= 全带）：角色列表与 `addCharacter` 装进来的全部数据、
 * CFLAG（等级 CFLAG:9 / 好感 CFLAG:2 / 各项数值）、TALENT、ITEM、
 * `flag:10004` 金钱、`EX_FLAG:4444` 非作弊资金追踪器（与金钱成对，动一个
 * 就会让回合结算的反作弊判定失准——见 event-first.js 的注释）、
 * `EX_FLAG:99` 威望、550-555 实绩终身计数器。
 * **重置 / 二周目口径**：时间轴、五界与天神宫侵攻进度、悬赏告示板（含 `flag:510..549`、
 * `flag:585..594`、`cflag:0:9400..9419`、`cflag:0:9520..9539`）、五界关隘犒赏掩码
 * `9450..9454`、全角色线 `exflag:2805..2817/2821` 与 `flag:224..226/2815..2816`，
 * 以及置 `flag:580 = 10` / `flag:583 = 1`（老手/二周目跳过新手引导与 0 号首单强插）。
 */
function reset_run_progress() {
  require('#/system/lulum-advice').reset_sticky();
  counter_report_newloop(); // 【实绩】周目数 +1
  reset_ending();
  clear_garde_archive();
  const prev_day = era_flag.day_count || 0;
  // 开场和 99 自动档早于据点的日期修正，直接写入第 1 日上午。
  era_flag.day_count = 0; // flag:10000
  era_flag.time = 0; // flag:10003（0 = 上午）
  era_flag.month = 1; // flag:10001
  era_flag.date = 1; // flag:10002
  era_flag.weekday = 0;

  // 本局尚未开始调教，不沿用上一局的临时角色或换位状态。
  era_flag.player = 0;
  era_flag.assiplay = 0;
  era_flag.master_backup = 0;
  era_flag.target_backup = -1;
  era_flag.assi_backup = -1;

  // —— 一周目主线截止（0 = 未起步；Normal End 与终章都能再触发）——
  era_exflag.first_run_deadline = 0; // exflag:2801

  // —— 四界侵攻度 / 征服标记（flag:81/82/86/87/88/89/90/91）——
  era_flag.human_realm_invasion = 0;
  era_flag.human_realm_fallen = 0;
  era_flag.elf_realm_invasion = 0;
  era_flag.elf_realm_conquered = 0;
  era_flag.dragon_realm_invasion = 0;
  era_flag.dragon_realm_conquered = 0;
  era_flag.heaven_invasion = 0;
  era_flag.heaven_conquered = 0;

  // —— 天神宫（FLAG:101 侵攻度 / FLAG:102 SINDO 位，与 K2 口上同槽）——
  era.set('flag:101', 0);
  era.set('flag:102', 0);

  // —— 其它本局进度（不重置就会带着「已攻陷 / 战役进行中」开局）——
  era_flag.arcana_fort_stage = 0; // flag:92 圣灵骑士堡垒四门位掩码
  era_flag.human_realm_event_stage = 0; // flag:93 人间界侵略事件进度
  era_flag.hero_campaign_active = 0; // flag:400 勇者战役中
  era_flag.campaign_story_progress = 0; // flag:401 战役剧情进度

  // —— 天神宫 / 狂王城 / 全角色个人线阶段重置（支持二周目继承角色重走全结局）——
  era_exflag.shrine_invasion = 0; // exflag:101 天神宫侵攻度
  era_exflag.shrine_stage = 0; // exflag:102 天神宫阶段
  era_exflag.heaven_finale_stage = 0; // exflag:2817 天界终章阶段
  era.set('flag:223', 0); // flag:223 莉莉登场済（已在队时 k_11_lily 自带 get_chara(24)>0 防重入；未继承角色时允许二周目正常触发）
  era_flag.crazylord_entered = 0; // flag:224 狂王替身登场
  era_flag.crazylord_castle = 0; // flag:225 狂王城开启
  era_flag.route_double = 0; // flag:226 葵希罗线
  era_flag.route_34 = 0; // flag:2815 狂王线
  era_flag.rebellion_ending = 0; // flag:2816 叛乱结局位
  for (let f = 2805; f <= 2816; f += 1) era.set(`exflag:${f}`, 0);
  era.set('exflag:2821', 0);
  for (let f = 9032; f <= 9037; f += 1) era.set(`exflag:${f}`, 0);
  let boss_mask = 0;
  for (const cid of era.getAddedCharacters ? era.getAddedCharacters() : []) {
    if (cid > 0) {
      era.set(`cflag:${cid}:515`, 0);
      era.set(`cflag:${cid}:9310`, 0); // 清零跨周目审讯冷却
      // 召回通关档中仍处于异界远征中（cflag:cid:1 === 12）的已继承角色，避免因战役进度重置而永久滞留远征态
      if ((era.get(`cflag:${cid}:1`) || 0) === 12) {
        era.set(`cflag:${cid}:1`, 0);
        era.set(`cflag:${cid}:507`, 0);
      }
      // 平移怀孕预产期与产后育儿日（cflag:cid:110 存绝对天数），防止 day_count 归零后孕期/育儿期被拉长超百日
      const due_day = era.get(`cflag:${cid}:110`) || 0;
      if (due_day > 0 && prev_day > 0) {
        const is_nursing = (era.get(`talent:${cid}:154`) || 0) !== 0;
        const shifted_due = due_day - prev_day;
        era.set(`cflag:${cid}:110`, is_nursing ? Math.max(-4, shifted_due) : Math.max(1, shifted_due));
      }
      const b_stage = era.get(`cflag:${cid}:9387`) || 0;
      if (b_stage >= 1 && b_stage <= 10 && (era.get(`cflag:${cid}:1`) || 0) !== -1) {
        boss_mask |= 1 << b_stage;
      }
    }
  }
  era.set('cflag:0:9380', 0);
  era.set('cflag:0:9397', 0);
  era.set('cflag:0:9381', boss_mask);
  era.set('cflag:0:9382', 0);
  era.set('cflag:0:9383', 0);
  era.set('cflag:0:9384', 0);

  // 博物馆展品数按本周目归零（确保二周目 60 天「造型王」挑战口径真实；已获称号 talent:0:329 随魔王保留）
  era.set('flag:84', 0);

  // —— 悬赏运行态（2026-10-24 自查补：每周目一块新告示板）——
  // 500-508 卡/已接/进度/累计/教程掩码/毕业位 + 510-549 各条完成次数 +
  // 556 赏金加成位全部归零；**550-555 实绩终身计数器不在其列**（人口生意
  // 等成就读的是终身累计）。560-570 是调教菜单序列槽（com-register，
  // 2026-10-24 审计从 550-560 挪来避让实绩计数器），按本局进度一并归零。
  for (let f = 500; f <= 508; f += 1) era.set(`flag:${f}`, 0); // 508=换批次数（§2.43）
  for (let f = 510; f <= 549; f += 1) era.set(`flag:${f}`, 0);
  for (let f = 585; f <= 594; f += 1) era.set(`flag:${f}`, 0); // 40-49 号悬赏完成数
  for (let c = 9400; c <= 9419; c += 1) era.set(`cflag:0:${c}`, 0); // 50-69 号悬赏完成数
  for (let c = 9520; c <= 9539; c += 1) era.set(`cflag:0:${c}`, 0); // 70-89 号悬赏完成数
  era.set('cflag:0:9385', 0); // 主线章节归零
  require('#/system/atelier-resonance').reset_run(); // 本周目神装记录、残响和定向次数，保留精粹
  for (let c = 9450; c <= 9454; c += 1) era.set(`cflag:0:${c}`, 0); // 五界关隘犒赏掩码与据点战报阶段归零
  era.set(`cflag:0:${SLOT_NGPLUS_MISSING_REALM_GIFTS}`, 0); // 清零上轮未领界域贡品标记
  for (let f = 560; f <= 570; f += 1) era.set(`flag:${f}`, 0); // comseq 长度+序列槽
  era.set('flag:556', 0);
  // 银行计息日与按天数/回合打戳的轻量标记归零，避免 day_count 重置后首日倒挂或撞键跳过
  era_exflag.bank_interest_day = 0;
  era.set('cflag:0:9321', 0); // 本回合调教标记
  era.set('cflag:0:9375', 0); // 地下城单回合房间时间戳
  era.set('cflag:0:9429', 0); // 打工每日密函掉落日键
  era.set('cflag:0:9440', 0); // 今日新婚魔妃 ID
  // 【2026-10-25 1A 修】二周目老手不再重走一周目的十段强制新手引导（防 0.4.0 旧通关档进二周目弹引导）
  era.set('flag:580', 10);
  era.set('flag:582', 0);
  era.set('flag:583', 1); // 二周目亦不再向悬赏板强塞 0 号首单「初次调教」
  try {
    require('#/system/stronghold/maou-cult').reset_cult_on_ng_plus();
  } catch (_) {}
}

/**
 * 二周目保底班底：
 *   - 若未勾选「后宫随行（继承角色）」，自动保底补回初始村娘玛奥(17)与专属助手露露姆(37)，防二周目变空城死档；
 *   - 若勾选了继承角色但通关档来自 0.5.0 前（无 37 号露露姆），同样补入露露姆。
 * @param {boolean} kept_chara 是否勾选了继承角色
 */
async function ensure_ngplus_base_cast(kept_chara) {
  try {
    const { add_chara_ex } = require('#/chara/chara-ex');
    const { init_portcflag } = require('#/chara/chara-portcflag');
    const { char_body_generate_wapped } = require('#/chara/chara-body');
    const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
    if (!kept_chara && !added.includes(17)) {
      era.addCharacter(17);
      await add_chara_ex(17);
      init_portcflag(17);
      era.set('cflag:17:420', 1);
      era.set('cflag:17:9', 1);
      era.set('cflag:17:1', 0);
      era.set('cflag:17:11', 15);
      era.set('cflag:17:12', 15);
      era.set('cflag:17:13', 15);
      era.set('cflag:17:14', 15);
      era.set('cflag:17:16', -1);
      era.set('cflag:17:450', 31);
      char_body_generate_wapped(17);
    }
    const added_now = era.getAddedCharacters ? era.getAddedCharacters() : [];
    if (!added_now.includes(37)) {
      era.addCharacter(37);
      await add_chara_ex(37);
      init_portcflag(37);
      char_body_generate_wapped(37);
    }
  } catch (_) {
    /* 增益层：桩环境缺依赖时不阻断 */
    log_caught_error('page/page-newgame-plus:ensure_ngplus_base_cast', _);
  }

  // 先定目标，再复用选人页的助手判定（排除当前目标）。旧档缺现选值时才看历史。
  const { is_trainable, is_assistable } = require('#/page/page-select-target');
  const added_ids = (era.getAddedCharacters ? era.getAddedCharacters() : []).filter((cid) => cid > 0);
  const targets = kept_chara
    ? [era_flag.target, era.get('flag:1'), era_flag.target_record, 17, ...added_ids]
    : [17];
  era_flag.target = targets.find((cid) => is_trainable(cid) === 0) ?? -1;
  const solo = kept_chara && era.get('cflag:0:9396') === 1 && era_flag.assi < 1;
  const assistants = kept_chara
    ? [era_flag.assi, era.get('flag:2'), era_flag.assi_record, 37]
    : [37];
  era_flag.assi = solo ? -1 : assistants.find((cid) =>
    is_assistable(cid) === 0 && era.get(`cflag:${cid}:9343`) !== 1,
  ) ?? -1;
  // 后续候补生成、回合结算及调教结束都会读取对应的记录槽。
  era.set('flag:1', era_flag.target);
  era.set('flag:2', era_flag.assi);
  era_flag.target_record = era_flag.target;
  era_flag.assi_record = era_flag.assi;
}

/**
 * 二周目开局：试读 98 号通关档并按功勋商店选择结转。
 *
 * 成功时**不改转场**——由调用方（page-title.js）`begin(STATE.SHOP)`；
 * 这样本函数可以被静默驱动（探针/mock）而不必捕获 BeginSignal。
 *
 * @returns {Promise<boolean | 0>} true = 已开启二周目；0 = 取消或结算失败，返回标题；false = 无有效通关档（走一周目新档）
 */
async function start_second_run() {
  // ⓪ 现行会话若为硬核模式（exflag:9031 === 3），直接拦截二周目继承/功勋转生
  if ((era.get('exflag:9031') || 0) === 3) {
    era.drawLine();
    era.print('【硬核模式禁止继承】当前存档为硬核模式，禁止进入二周目继承与功勋转生。');
    await era.waitAnyKey();
    return 0;
  }
  // ① 槽位与备注
  if (!clear_save_exists()) {
    return false;
  }
  // ② 读档（引擎拒读：版本/文件丢失 → false）
  if (!(await era.loadData(CLEAR_SLOT))) {
    return false;
  }
  // 清理旧版通关/败亡档可能残留的未闭合调教表，防止 removeCharacter 后孤儿 ID 在下局首回合炸 nextTurnInTrain
  if (
    typeof era.getCharactersInTrain === 'function' &&
    era.getCharactersInTrain().length > 0
  ) {
    try {
      era.endTrain();
    } catch (_) {}
  }
  // ③ 档内校验：普通、败亡和天界结算均可继承，天界终章阶段不再代写。
  if (!can_inherit()) {
    // 读错了（手动档被存进 98）：清场，让调用方走一周目新游戏
    era.resetData();
    return false;
  }
  // ③.1 硬核模式通关档禁止二周目继承与功勋转生（清理残留槽位后走一周目全新开局）
  if ((era.get('exflag:9031') || 0) === 3) {
    era.drawLine();
    era.print('【硬核模式禁止继承】检测到 98 号槽残留硬核模式存档，已自动清理该槽位，即将开启全新一周目。');
    await era.waitAnyKey();
    if (typeof era.rmData === 'function') {
      await era.rmData(CLEAR_SLOT);
    }
    era.resetData();
    return false;
  }
  // ③.4 侵攻度快照（reset 会清零，继承项要在重置之后凭快照恢复；
  //     【2026-10-25 1A 修】天界侵攻度真名为 heaven_invasion，修复原 heaven_realm_invasion 拼写导致天界归零的缺陷）
  const invade_snapshot = {
    human: Math.max(era_flag.human_realm_invasion || 0, (era_flag.human_realm_fallen || 0) !== 0 ? 10000 : 0),
    elf: Math.max(era_flag.elf_realm_invasion || 0, (era_flag.elf_realm_conquered || 0) !== 0 ? 20000 : 0),
    dragon: Math.max(era_flag.dragon_realm_invasion || 0, (era_flag.dragon_realm_conquered || 0) !== 0 ? 35000 : 0),
    heaven: Math.max(era_flag.heaven_invasion || 0, (era_flag.heaven_conquered || 0) !== 0 ? 50000 : 0),
    human_fallen: (era_flag.human_realm_fallen || 0) !== 0 || (era_flag.human_realm_invasion || 0) >= 10000 ? 1 : 0,
    elf_conquered: (era_flag.elf_realm_conquered || 0) !== 0 || (era_flag.elf_realm_invasion || 0) >= 20000 ? 2 : 0,
    dragon_conquered: (era_flag.dragon_realm_conquered || 0) !== 0 || (era_flag.dragon_realm_invasion || 0) >= 35000 ? 2 : 0,
    heaven_conquered: (era_flag.heaven_conquered || 0) !== 0 || (era_flag.heaven_invasion || 0) >= 50000 ? 2 : 0,
    campaign_max: era.get('cflag:0:9380') || 0,
    campaign_cleared_mask: era.get('cflag:0:9397') || 0,
    arcana_fort_stage: era_flag.arcana_fort_stage || 0,
    gate_masks: [9450, 9451, 9452, 9453, 9454].map((c) => era.get(`cflag:0:${c}`) || 0),
  };
  // ③.4b 远征首领生擒与二阶真名觉醒快照（支持功勋商店 [8] 位面真名 独立跨周目继承）
  let snap_cap_mask = era.get('cflag:0:9381') || 0;
  let snap_awk_mask = era.get('cflag:0:9388') || 0;
  for (const cid of era.getAddedCharacters ? era.getAddedCharacters() : []) {
    const st = era.get(`cflag:${cid}:9387`) || 0;
    if (st >= 1 && st <= 10) {
      snap_cap_mask |= 1 << st;
      if ((era.get(`cflag:${cid}:9389`) || 0) === 1 || (era.get(`talent:${cid}:85`) || 0) === 1 || (era.get(`talent:${cid}:76`) || 0) === 1) {
        snap_awk_mask |= 1 << st;
      }
    }
  }
  for (let s = 1; s <= 10; s += 1) {
    if (era.get(`global:boss_awaken:${s}`)) {
      snap_cap_mask |= 1 << s;
      snap_awk_mask |= 1 << s;
    }
  }
  const boss_awaken_snapshot = { cap_mask: snap_cap_mask, awk_mask: snap_awk_mask };
  // ③.5 读 98 不经 EVENTLOAD。先独立核对旧账，取消购物也不会丢失补偿。
  let initialNotice;
  try {
    initialNotice = await reconcile_legacy_jade();
  } catch (err) {
    log_caught_error('page/page-newgame-plus:legacy_jade', err);
    era.print('【旧档魔玉核对失败】本次未扣款。请检查全局存档后再试，即将返回标题。');
    await era.waitAnyKey();
    era.resetData();
    return 0;
  }
  const cart = await merit_shop(initialNotice);
  if (!cart) {
    // 玩家主动选择「取消并返回标题」：清掉临时载入的 98 号槽内存态，零扣玉返回 0
    era.resetData();
    return 0;
  }

  // ③.6 未勾选的继承域 → 清回初始（必须在重置之前，对载入全量做减法）
  apply_inheritance_choices(cart.inherit, cart.inherit_charas);
  const kept_any_chara = Boolean(
    cart.inherit.chara &&
      (!Array.isArray(cart.inherit_charas) || cart.inherit_charas.length > 0),
  );
  // 通关档从 98 号槽直接载入，不经过 EVENTLOAD。只迁移确实继承的旧角色。
  if (kept_any_chara) require('#/event/line-common').migrate_line_flags();
  // ④ 重置本局进度（时间轴、四界、天神宫、各线、悬赏板）
  reset_run_progress();
  // ④.1 保底班底（未继承任何角色时补回玛奥17与露露姆37，防空城死档）
  await ensure_ngplus_base_cast(kept_any_chara);
  // ④.2 继承侵攻度与四界臣服旗标（方案E1：直通终盘沙盒，解锁 Stage 11 Lv.500 威权锁与十阶位面远征；
  //      B1：对应专属角色未随行时记录待补领位掩码，缺失圣灵骑士的堡垒位清零允许重打）
  let missing_gift_notice = '';
  if (cart.inherit.invade) {
    era_flag.human_realm_invasion = invade_snapshot.human;
    era_flag.elf_realm_invasion = invade_snapshot.elf;
    era_flag.dragon_realm_invasion = invade_snapshot.dragon;
    era_flag.heaven_invasion = invade_snapshot.heaven;
    era_flag.human_realm_fallen = invade_snapshot.human_fallen;
    era_flag.elf_realm_conquered = invade_snapshot.elf_conquered;
    era_flag.dragon_realm_conquered = invade_snapshot.dragon_conquered;
    era_flag.heaven_conquered = invade_snapshot.heaven_conquered;
    era.set('cflag:0:9380', invade_snapshot.campaign_max);
    era.set('cflag:0:9397', invade_snapshot.campaign_cleared_mask);

    const kept_now = new Set(era.getAddedCharacters ? era.getAddedCharacters() : []);
    let kept_fort_mask = 0;
    let cleared_fort_count = 0;
    const FORT_KNIGHTS = [
      [22, 1], // 东·黑方片
      [21, 2], // 南·银黑桃
      [23, 4], // 西·白梅花
      [20, 8], // 北·金红桃
    ];
    for (const [k_cid, bit] of FORT_KNIGHTS) {
      if ((invade_snapshot.arcana_fort_stage & bit) !== 0) {
        if (kept_now.has(k_cid)) {
          kept_fort_mask |= bit;
        } else {
          cleared_fort_count += 1;
        }
      }
    }
    era_flag.arcana_fort_stage = kept_fort_mask;

    let missing_gift_mask = 0;
    const missing_names = [];
    if (invade_snapshot.human_fallen !== 0 && !kept_now.has(35)) {
      missing_gift_mask |= 1;
      missing_names.push('人间界公主(菲娅)');
    }
    if (invade_snapshot.elf_conquered !== 0 && !kept_now.has(31)) {
      missing_gift_mask |= 2;
      missing_names.push('精灵圣女(琼)');
    }
    if (invade_snapshot.dragon_conquered !== 0 && !kept_now.has(32)) {
      missing_gift_mask |= 4;
      missing_names.push('龙族公主(普林希斯)');
    }
    if (invade_snapshot.heaven_conquered !== 0 && !kept_now.has(33)) {
      missing_gift_mask |= 8;
      missing_names.push('天使下任主神(嘉德)');
    }
    era.set(`cflag:0:${SLOT_NGPLUS_MISSING_REALM_GIFTS}`, missing_gift_mask);
    const notes = [];
    if (missing_names.length > 0) {
      notes.push(`待补领界域贡品：${missing_names.join('、')}（可在侵略页 [10] 传召或再次出兵满 100% 领取）`);
    }
    if (cleared_fort_count > 0) {
      notes.push(`${cleared_fort_count} 座未随行圣灵骑士堡垒已重置，可重打俘获`);
    }
    if (notes.length > 0) {
      missing_gift_notice = `※ ${notes.join('；')}。`;
    }

    for (let i = 0; i < 5; i += 1) {
      era.set(`cflag:0:${9450 + i}`, invade_snapshot.gate_masks[i] || 0);
    }
    era.set('cflag:0:9381', (era.get('cflag:0:9381') || 0) | boss_awaken_snapshot.cap_mask);
  }
  // ④.3 继承远征首领二阶真名觉醒状态（勾选 boss_awaken，或勾选 chara 随行时同步保留已觉醒位；三项均未勾时清零 cflag:0:9381）
  if (cart.inherit.boss_awaken) {
    era.set('cflag:0:9381', (era.get('cflag:0:9381') || 0) | boss_awaken_snapshot.cap_mask);
    era.set('cflag:0:9388', boss_awaken_snapshot.awk_mask);
    for (const cid of era.getAddedCharacters ? era.getAddedCharacters() : []) {
      const st = era.get(`cflag:${cid}:9387`) || 0;
      if (st >= 1 && st <= 10 && (boss_awaken_snapshot.awk_mask & (1 << st)) !== 0) {
        era.set(`cflag:${cid}:9389`, 1);
      }
    }
  } else if (kept_any_chara) {
    let chara_awk_mask = 0;
    for (const cid of era.getAddedCharacters ? era.getAddedCharacters() : []) {
      const st = era.get(`cflag:${cid}:9387`) || 0;
      if (st >= 1 && st <= 10 && (era.get(`cflag:${cid}:9389`) || 0) === 1) {
        chara_awk_mask |= 1 << st;
      }
    }
    era.set('cflag:0:9388', chara_awk_mask);
  } else {
    era.set('cflag:0:9388', 0);
    if (!cart.inherit.invade) {
      era.set('cflag:0:9381', 0);
    }
  }
  // 在日期和班底重置后再生成故事页头，避免把通关日显示为启程日。
  try {
    await era.clear();
    emit_story_scene_ui('二周目 / 轮回启程');
  } catch (err) {
    log_caught_error('page/page-newgame-plus:scene_transition', err);
  }
  // ④.5 买断与启停保存失败时，商店已撤销本单；不要写入 99 号自动档。
  let settlement;
  try {
    settlement = await apply_merit_purchases(cart);
  } catch (err) {
    log_caught_error('page/page-newgame-plus:merit_settlement', err);
    era.print('【功勋商店结算失败】本次未扣款，未写入 99 号自动存档，即将返回标题。');
    await era.waitAnyKey();
    era.resetData();
    return 0;
  }
  const { spent, budgetUsed } = settlement;
  const balance = jade();

  // ④.6 二周目开局立即落 99 号自动存档，杜绝重载/闪退后「魔玉已扣但继承进度全失」
  let auto_saved = false;
  try {
    if (typeof era.saveData === 'function') {
      auto_saved = await auto_save();
    }
  } catch (err) {
    log_caught_error('page/page-newgame-plus:auto_save', err);
  }

  // 开场叙述（地文），包进 narrative 上下文；【二周目】标题行按打印层规则保持白色
  await with_style('narrative', async () => {
    era.drawLine();
    era.print('【二周目】');
    era.print('上一轮的终章已经落幕，你在功勋商店签下了新的轮回血契。');
    era.print('露露姆早已将王座与调教室擦拭一新，等待着你开启新一轮的征途。');
    era.print('四大界域的征服旗帜已经重置，新的猎物正在门外等候。');
    era.print(`永久魔玉：本次买断扣 ${spent} 枚，余额 ${balance} 枚。`);
    era.print(`本轮预算：继承和招募占用 ${budgetUsed} 点，剩 ${balance - budgetUsed} 点。下次按永久余额重置，不累积。`);
    if (missing_gift_notice) {
      era.print(missing_gift_notice);
    }
    if (auto_saved) {
      era.print('（二周目开局继承状态已自动保存至 99 号自动存档。）');
    } else {
      era.print('（99 号自动存档失败，不影响已保存的买断项。请进入据点后立即手动存档。）');
    }
    await era.waitAnyKey();
  });
  return true;
}

module.exports = {
  SLOT_NGPLUS_MISSING_REALM_GIFTS,
  clear_save_exists,
  ensure_ngplus_base_cast,
  reset_run_progress,
  start_second_run,
};
