/**
 * @file 处刑改写：批量处刑与自动处刑（issue #543，阶段 6 S2）。
 *
 * 两个玩家入口接在本文件：主菜单 [103]（page/page-shop.js 的 usershop，
 * 批量处刑入口）与 EVENTTURNEND 的
 * FLAG:5 位 3 开关（system/turnend-settle.js，设置页 [3] 勇者自动处刑）。
 * 处刑本体（BANISHMENT/PUBLIC_EXECUTION/GROTESQUE/MUSEUM 与公共结算）是
 * #348 落的真身，本文件只做入口、批量循环与三处内联分支（肉便器/士兵化/
 * 固定示众/释放），下游直接复用不重写。
 *
 * 移植说明（有意偏离，均注明依据）：
 *   - CLEARLINE 局部重绘与补行排版不镜像（ere 控制台是滚动视图，翻页走
 *     整屏重绘——page-select-target.js 的同款先例）；
 *     `CUSTOMDRAWLINE =` 只画一条线、随即被 `CLEARLINE LINECOUNT`
 *     清掉，同样不镜像；其余行是普通 `DRAWLINE`，用默认线型
 *     （`isSolid` 只对 `CUSTOMDRAWLINE` 那一类，本屏不出现）；
 *     `,N,LEFT/RIGHT` 列宽
 *     填充不复刻（按钮正文被引擎折叠连续空白，PR #30/#53 同款）；
 *   - 列表行渲染为按钮（纯文本 + INPUT 实机点不动——PR #53 通则），
 *     快捷键沿用既有编号 = 角色 ID；[SP]（青）与【处刑认可】（红）的
 *     SETCOLOR 不复刻——按钮无法只染标签本身，整按钮染色会曲解原意
 *     （page-select-target.js 沦陷标签的同款结论）；由此引擎只回传
 *     已打印编号，「键入未显示编号也能切换标签」的隐藏通道不可达；
 *   - 快捷键 = 角色 ID 的列表行与固定编号的 [121]/[1999]-[2001] 同屏：
 *     后代 ID 必须落在固定编号之上才不撞号（chara-pregnancy.js 的
 *     FIRST_CHILD_ID = 100000，issue #560 的结论；静态检查见
 *     test/child-id-collision.test.js）；
 *   - 列表显示条件读 EX_FLAG:9000 位 1，与 [101] 水晶球开关的
 *     位 2 不同位：被隐藏的是带 EX_TALENT:1（近卫）的角色
 *     （`!EX_TALENT:1 || (EX_TALENT:2 && 位 1)`，逐字同原版 EXECUTION.ERB:31）。
 *     **位 1 的正确语义是「铁石心肠（后代可处刑、可迎击）」**——原版
 *     MOD_SWITCH.ERB:5-7 的位表是「位 0 魔界银行 / 位 1 铁石心肠 /
 *     位 2 打工」；本注释此前把位 1 写成「打工开关」，是错的，此处订正。
 *     位 1 在移植侧另有两个读点：event-execution.js:52、
 *     page-chara-number-swap.js:128。
 *     ⚠ 该位**不是外挂内容而是主线开关**（原件由 CONFIG.ERB 的 MODLIST
 *     可切换），移植删掉 MOD 开关入口（#540/#542）后它全库无写点、恒 0，
 *     于是带 EX_TALENT:1 的角色**永久不可处刑 / 不可换号**——这属于移植侧
 *     功能缺口，不宜以「该位在无 MOD 时同样恒 0」为由一笔带过。
 *   - 删除角色后「COUNT = 1; TARGET = 0」的重扫依赖删除的序号
 *     重排（每删一人，当轮末位角色被跳过一次）；ere 是稳定角色 ID（#21
 *     扁平化），重扫等价为「从头再扫一遍剩余角色」——序号重排的跳位是
 *     那处旧缺陷的副作用，不扩散（event-execution-common.js 对双重删除
 *     的同款结论）。求饶/受限播报在重扫中重复出现，属既有行为；
 *   - 士兵化与固定示众不清处刑标签，下轮扫描以「已经士兵化
 *     了」播报跳过——按原样保留；
 *   - 博物馆入口的取消分支条件（`;ELSEIF RESULT == 100`）被注释：
 *     两行仍属上面那条 `ELSEIF RESULT >= 10 && RESULT != 100` 的分支
 *     体，而该体第一条就是 `GOTO INPUT_LOOP`，故取消体不可达；0-9 与隐藏的
 *     100 按「假条件落到 ENDIF 之后」执行，处理体可达
 *     ——ere 的 museum（#347）按处理体实现，与之一致，本文件直接复用（该
 *     取消分支的登记结论原先说反了，已订正）；
 *   - NO_PAGE 是函数静态变量：`JUMP 批量处刑` 只重执行开头三行，只显式
 *     重置 处刑中/可处刑/TFLAG:16，NO_PAGE 不在其中，故翻页位置跨重启与跨
 *     调用都保留（模块级 no_page）；可处刑的清零点在进入函数处，进入函数
 *     与 JUMP 都重置、`GOTO 处刑介面` 不清，故落在 restart 循环内的局部量；
 *   - `PRINTLC` 是「左对齐打印」，**不换行**（旧引擎
 *     PRINTC 系的例子：连续 `PRINTLC` 打在同一行，只在排满 PRINTCPERLINE
 *     列时自动换行；技能指南 print-system.md 那句「PRINTLC 还会换行」是错的
 *     ——勘误与正确语义见 CONTEXT.md「输出 API 的排版与对齐」，#562）。故
 *     下一行的 `PRINTL` 只收 [121] 那一行、再下一行才是一个空行；
 *     不显示 [121] 时那两个空行。ere 的 `printButton` 自成一行，
 *     等价于两行合并——于是显示 [121] 时按钮后只 `println` 一次；
 *   - 处刑会话要 TFLAG:16/510/530/500（口上改写通道）。EraElectron 的
 *     tflag 桶只在 beginTrain/endTrain 之间存在，调教外二段寻址落
 *     「key error in getter/setter」（app.asar 寻址层；test/
 *     tstr-train-table.test.js 的正对照）；商店上下文直接读写
 *     TFLAG（旧引擎的 TFLAG 是常驻全局）。为整段会话开一个空窗口：
 *     beginTrain(0) 只建表，gotjewel 恒空、endTrain 的结算是精确无操作
 *     （turnend-settle.js 的同款先例；对照 game-train.js 为单句口上选
 *     闭包通道而非开窗的结论——这里是四条通道的整段交互会话，开窗的
 *     改动面更小）。
 */

'use strict';

const era = require('#/era-electron');
const { change_screen } = require('#/page/components/screen-change');
const { call_handler } = require('#/system/event-bus-lite');
// 0.6.0：自己人排除（处刑名单）
const { is_inner_circle, is_unique_cast } = require('#/chara/chara-category');
const {
  roster_numbers,
  sort_by_number,
  number_to_cid_map,
} = require('#/chara/chara-portcflag');
const { search_family } = require('#/chara/chara-family');
const { exucution_koujo } = require('#/kojo/kojo-system');
const {
  video_maturo,
  video_maturo2,
} = require('#/system/stronghold/sell-video');
const { get_job_name } = require('#/page/page-select-target');
const { banishment } = require('#/event/event-banishment');
const {
  apply_prestige,
  dispose_character,
  get,
  is_pending_removal,
  release_equipment,
  she,
} = require('#/event/event-execution-common');
const { grotesque } = require('#/event/event-grotesque');
const { museum } = require('#/event/event-museum');
const { public_execution } = require('#/event/event-public-execution');
const {
  SLOT_LIVING_DOLL,
  SLOT_PERM_LACTATE,
  SLOT_PILLORY_START_DAY,
  play_execution_persona_prelude,
  run_living_modification_menu,
  run_pillory_rescue_menu,
} = require('#/event/execution-persona-theater');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const era_exflag = require('#/era-utils/era-exflag');
const era_flag = require('#/era-utils/era-flag');
const { chara_callname } = require('#/utils/callname-utils');
const { get_hero_name_color } = require('#/utils/hero-rarity');
const { NBSP } = require('#/utils/display-width'); // #577：对齐补位 NBSP 化
const { print_button_grid } = require('#/utils/button-grid');

// 每页 12 人，保证角色列表 + 底部动作/翻页栏一屏内完整可见
const NUM_PAGE = 12;

const EXEC_FILTER_LABELS = [
  '全部可处刑对象',
  '隐藏专属与收藏[☆]',
  '仅看已勾选【处刑认可】',
];

/**
 * no_page / filter_mode（#DIM 静态变量语义）：跨调用与重启保留位置与视图。
 */
let no_page = 0;
let filter_mode = 0;

/**
 * 【v1.3.3】处刑名单筛选视图随存档持久化：cflag:0:9466（0 全部 / 1 隐藏专属与收藏 /
 * 2 仅看已勾选）。模块级 filter_mode 在重启/读档后会回到 0，故进入处刑界面时
 * 从存档槽读回、切换时写回，存档时是什么视图读档后就是什么视图。
 */
const SLOT_EXEC_FILTER_MODE = 9466;
function load_filter_mode() {
  const v = Number(era.get(`cflag:0:${SLOT_EXEC_FILTER_MODE}`) || 0);
  return Number.isInteger(v) && v >= 0 && v < EXEC_FILTER_LABELS.length ? v : 0;
}
function save_filter_mode(v) {
  era.set(`cflag:0:${SLOT_EXEC_FILTER_MODE}`, v);
}

/** 方法界面循环的出口信号（对应两个 GOTO 目标）。 */
const DONE = Symbol('done'); // 回列表（GOTO 处刑介面）
const RESTART = Symbol('restart'); // 整界面重启（JUMP 批量处刑）

function default_rand(n) {
  return Math.floor(Math.random() * n);
}

/**
 * sp_chara：特殊角色判定。定义住在判死的立绘
 * 文件里，但本体是纯素质查询、批量处刑列表要用，照式移植。
 * @param {number} cid 角色 ID
 * @returns {boolean}
 */
function sp_chara(cid) {
  return (
    [165, 167, 168, 169, 170, 171].some((id) => get(`talent:${cid}:${id}`)) ||
    [4, 101, 102, 103, 104, 105].some((id) => get(`ex_talent:${cid}:${id}`))
  );
}

/**
 * 列表显示条件：状态 0/7；带 EX_TALENT:1 的角色默认不列出，只有
 * 同时带 EX_TALENT:2 且 EX_FLAG:9000 位 1 置位时例外（见文件头「EX_FLAG 位」节）。
 * @param {number} cid
 * @returns {boolean}
 */
function listable(cid) {
  // 0.6.0 + 0.6.3：自己人（露露姆 37 + 魔王直属后代）默认不进处刑台；但若后代在成人礼中被选了【铁石心肠·贬为阶下囚】（cflag:9355 === 1）或开启了位 1，则允许处刑
  const demoted_child =
    get(`ex_talent:${cid}:2`) !== 0 &&
    (get(`cflag:${cid}:9355`) === 1 || (era_exflag.mod_switch_bits & 2) !== 0);
  if (is_inner_circle(cid) && !demoted_child) return false;
  const state = get(`cflag:${cid}:1`);
  return (
    (state === 0 || state === 7) &&
    (!get(`ex_talent:${cid}:1`) || demoted_child)
  );
}

/**
 * 一行角色：名前 / 职业 / 等级 + 标签。CFLAG:0 = 出售资格、
 * CFLAG:700 = 收藏、TALENT:254 = 魔之刻印（士兵化）、CFLAG:777 = 待处刑
 * 标签（见文件头）。
 * @param {number} cid
 * @returns {string}
 */
function roster_row(cid) {
  // LV 后的冒号照既有界面；page-select-target
  // 没有冒号是它自己的写法，不是先例
  let row = `${chara_callname(cid)} ${get_job_name(cid)} LV:${get(`cflag:${cid}:9`)}`;
  if (get(`cflag:${cid}:0`) > 0 && cid !== 0) row += ' [售]';
  if (get(`cflag:${cid}:700`)) row += ' [☆]';
  if (get(`talent:${cid}:254`)) row += ' [兵]';
  if (sp_chara(cid)) row += ' [SP]';
  if (get(`cflag:${cid}:${SLOT_LIVING_DOLL}`) === 1) row += ' [匣中人彘]';
  else if (get(`cflag:${cid}:${SLOT_PERM_LACTATE}`) === 1) row += ' [催乳改造]';
  if (chara(cid).patch.待处刑标签) row += ' 【处刑认可】';
  return row;
}

/**
 * 收集当前筛选视图下可显示在处刑台名单中的角色 ID 列表。
 * @param {number[]} added 已加入角色
 * @param {number} mode 0=全部 1=隐藏专属与收藏[☆] 2=仅看已勾选【处刑认可】
 * @returns {number[]}
 */
function collect_candidates(added, mode = 0, numbers) {
  const out = [];
  for (const cid of added) {
    if (cid <= 0) continue;
    if (chara(cid).invasion.状态 === 8) continue;
    if (!listable(cid)) continue;
    if (mode === 1 && (is_unique_cast(cid) || get(`cflag:${cid}:700`) !== 0)) {
      continue;
    }
    if (mode === 2 && !chara(cid).patch.待处刑标签) {
      continue;
    }
    out.push(cid);
  }
  return sort_by_number(out, numbers || roster_numbers());
}

/**
 * 渲染当前页角色列表，快捷键 = 换号后的显示编号。
 * @param {number[]} page_items 当前页角色 ID 切片
 * @param {Map<number, number>} [numbers] 编号映射表
 */
function print_roster(page_items, numbers) {
  if (page_items.length === 0) {
    era.print(
      '（当前筛选视图下暂无可处刑对象，可点击下方 [2002] 切换筛选视图）',
      { color: '#8e9aa8' },
    );
    return;
  }
  const num_map = numbers || roster_numbers();
  for (const cid of page_items) {
    const color = get_hero_name_color(cid);
    const num = num_map.get(cid) ?? cid;
    era.printButton(roster_row(cid), num, color ? { color } : undefined);
  }
}

/**
 * $待处刑：找下一个带标签目标。士兵化的两类受限目标先播报
 * 后跳过（NO 17-40 = 【不受洗脑】的角色段，TALENT:254 = 已士兵化）。
 * @param {number} method TFLAG:16 的当前值（口上可改写）
 * @returns {Promise<number>} 目标角色 ID；无目标返回 -1
 */
async function next_tagged(method) {
  for (const cid of era.getAddedCharacters()) {
    // 已在示众台处刑剃除
    if (chara(cid).invasion.状态 === 8) continue;
    if (method === 5 && chara(cid).patch.待处刑标签) {
      const unbrainwashable = cid >= 17 && cid <= 40; // INRANGE(NO,17,40)
      const soldiered = get(`talent:${cid}:254`) !== 0;
      if (unbrainwashable) {
        await era.printAndWait(
          `${chara_callname(cid)}拥有【不受洗脑】，无法进行士兵化洗脑。`,
        );
      }
      if (soldiered) {
        await era.printAndWait(`${chara_callname(cid)}已经士兵化了。`);
      }
      if (unbrainwashable || soldiered) continue;
    }
    if (chara(cid).patch.待处刑标签) {
      era.println(); // PRINTL
      return cid;
    }
  }
  return -1;
}

/**
 * 进行处刑 的 4 号分支：做成肉便器。与旧 exucution 的同段
 * （event-execution.js 的 make_toilet）三处不同：本作改写版用 SHE(A) 代
 * 硬编码「她」、C 敏感段按扶她/男人分支阴茎文案、
 * SUISEI_STR 按水晶球录像开关统一由 video_maturo() 写入首个空槽。结尾接公共结算（装备
 * 回收 + 除名 + 经验），经验文案用本文件的写法。
 * @param {number} cid
 */
async function make_toilet(cid) {
  if ((era.get('cflag:0:9349') || 0) === 0) {
    const prelude_res = await play_execution_persona_prelude(cid, '活体肉便器改造');
    if (prelude_res.spared) {
      game.event.犬射精或处刑口上 = -2;
      return 0;
    }
  }
  game.invasion.肉便器数 += 1; // FLAG:83
  apply_prestige(cid); // EX_FLAG:99
  // ：FAMILY = CFLAG:A:605 → FAMILY:1 = % 10 → CALL SEARCH_FAMILY, A
  // → FAMILY:2 = RESULT。末句 `M = FAMILY:2` 省略：M 在本文件里
  // 只有这一处写、全库无读（该函数内也没再引用），赋不赋都一样
  const family_id = search_family(cid); // FAMILY:2（search_family 内部做 % 10）
  const name = chara_callname(cid);
  const prelude = get(`talent:${cid}:85`)
    ? `深爱着你的${name}不知道自己为什么要被做成肉便器，不停地高叫着你的名字，请求饶恕。`
    : '';
  // PRINTFORM 与其后 PRINTFORML 是同一条显示行（PRINTFORM 不换行），
  // 其后的 PRINTFORML/PRINTL 也不等待——只有 PRINTW 等待
  era.print(
    `${prelude}但${chara_callname(0)}依然给${name}烙上了封锁所有力量的封印，`,
  );
  era.print(`被吸收了全部力量的${she(cid)}，身体变成淫靡的肉块了。`);
  era.print('作为地下城里怪物的慰问品被使用着，');
  await era.printAndWait('今后别说重新当勇者，就连看一眼阳光也不可能了吧。');

  if (get(`talent:${cid}:原种族`) === 1) {
    await era.printAndWait(`精灵族的${name}在丑陋的兽人中广受好评。`);
  }
  if (get(`abl:${cid}:32`) > 0 || get(`talent:${cid}:擅用舌头`)) {
    await era.printAndWait(
      `${name}作为精液便器，每天都心怀欢喜地把精液喝光了。`,
    );
  }
  if (get(`abl:${cid}:33`) > 0 || get(`abl:${cid}:22`) > 2) {
    await era.printAndWait(
      `作为女子便器的${name}获得了很高的评价。阴部、肛门有污垢也毫不在意，老老实实地把她们舔高潮了。`,
    );
  }
  if (get(`abl:${cid}:21`) > 0) {
    await era.printAndWait(
      `沐浴在骂声中的${name}腿间开始湿润，脸上浮现起恍惚的笑容。`,
    );
  }
  if (get(`abl:${cid}:17`) > 0) {
    await era.printAndWait(
      `${name}在地下城的大街上展露痴态。不管是不是怪物，对所有路过的客人，均热情献媚。`,
    );
  }
  if (get(`abl:${cid}:16`) > 0) {
    await era.printAndWait(
      `完全崩坏了的${name}连自我都失去了，只有在侍奉肉棒时能感觉到喜悦。`,
    );
  }
  if (get(`abl:${cid}:2`) > 3) {
    await era.printAndWait(
      `被数之不尽的阴茎抽插，${name}的私处完全扩张，失去弹性了。最近的对象，全是巨魔和马这样有巨根的。`,
    );
  }
  if (get(`abl:${cid}:3`) > 3) {
    await era.printAndWait(
      `已经算不上是性器官，${name}的肛门，被极限扩张，关都关不上了。可是哪怕这样，只要有肉棒在直肠射精，${she(cid)}还是兴奋得快疯了似的。`,
    );
  }
  if (get(`talent:${cid}:85`)) {
    await era.printAndWait(`${name}把所有的阴茎都幻想成深爱的你的模样。`);
  }
  if (get(`talent:${cid}:104`) || get(`talent:${cid}:232`)) {
    await era.printAndWait(
      `${name}对被什么东西插入并不在意，用卑微的话语哀求着打种。`,
    );
  }
  if (get(`talent:${cid}:106`) || get(`talent:${cid}:233`)) {
    await era.printAndWait(
      `${name}的肛门特别有感觉，恶魔们特意把${she(cid)}的肛门改造成能怀孕的样子。`,
    );
  }
  if (get(`talent:${cid}:102`) || get(`talent:${cid}:230`)) {
    if (get(`talent:${cid}:121`) || get(`talent:${cid}:122`)) {
      await era.printAndWait(
        `${name}的阴茎膨胀了起来，一鞭子下去，${she(cid)}就精液四射，口水横流地绝顶了。`,
      );
    } else {
      await era.printAndWait(
        `${name}的阴蒂又大又肿，一鞭子下去，${she(cid)}就爱液四射，口水横流地绝顶了。`,
      );
    }
  }
  if (get(`talent:${cid}:108`) || get(`talent:${cid}:231`)) {
    await era.printAndWait(
      `${name}的乳头被恶魔们改造过，现在可以插入乳头里性交了。`,
    );
  }
  if (get(`talent:${cid}:241`) || get(`talent:${cid}:250`)) {
    await era.printAndWait(
      `有魔力的${name}，头部完全被头罩包裹，强制地被削弱了魔力。`,
    );
  }
  if (get(`talent:${cid}:242`)) {
    await era.printAndWait(
      `有神圣之力的${name}，被恶魔们强制肛交了无数次，完全堕落为恶魔的力量了。`,
    );
  }
  if (get(`talent:${cid}:121`) && game.invasion.肉便器数 >= 2) {
    const penis = get(`talent:${cid}:318`);
    if (penis === 1) {
      era.print(`扶她巨根的${name}被改造成更大的阴茎，`);
      await era.printAndWait('奉命去侵犯其它的肉便器了。');
    } else if (penis === 2) {
      era.print(`扶她短小包茎的${name}为了发泄性欲压在其它肉便器身上。`);
      await era.printAndWait('但即使激烈地摆动腰身，也无法令对方满足。');
    } else if (penis === 3) {
      era.print(`扶她包茎的${name}哪怕洗澡，也不剥开包皮清洗里面的污垢。`);
      await era.printAndWait('而是让其它肉便器用口服侍清洁。');
    } else {
      era.print(`扶她的${name}积极地侵犯着其它肉便器，`);
      await era.printAndWait('巨大的阴囊生产了大量的精液，射到周围都是。');
    }
  }
  const charm_lines = {
    12: '作为魅力点的美乳，现在变成一堆丑陋膨胀的肉块了。',
    14: '作为魅力点的臀部曲线，现在变成一团下流膨胀的肉块了。',
    21: '作为魅力点的性器，现在正变成奇怪的肉块。',
    22: '作为魅力点的光泽的头发，现在完全褪色了。',
    23: '作为魅力点的大屁股，现在变成了充满下流气息的成熟桃子。',
  };
  const charm_line = charm_lines[get(`talent:${cid}:312`)];
  if (charm_line) await era.printAndWait(charm_line);
  // 的后半截 `TALENT:317 == 11` 没写角色下标、读的是 TARGET；此处写
  // ${cid} —— 进入本分支前 TARGET 已设为该角色、之后到本行没有任何 TARGET 写入点（该分支
  // 全段无 TARGET），两者等价
  if (get(`talent:${cid}:317`) === 4 || get(`talent:${cid}:317`) === 11) {
    await era.printAndWait(
      `${name}双眼空虚，在重复着谁的名字。也许正在妄想和爱人拥抱吧。`,
    );
  }
  await era.printAndWait(`现在的肉便器数量：${game.invasion.肉便器数}`); // PRINTFORMW
  const title = `肉便器${name}`;
  if (family_id >= 0) era.set(`cstr:${family_id}:5`, title);
  era.set('tstr:30', title);
  video_maturo(cid);
  return dispose_character(cid, {
    experience_message: (experience) =>
      `《封印吸收了力量，使你获得了${experience}的经验值！》`,
  });
}

/**
 * 5 号分支：士兵化。与旧 exucution 的差异：意识残存句改写、
 * 战力变化带具体数值、可迎击播报、SUISEI_STR 按槽位记标题。不除名（GOTO
 * LABEL_EXIT，公共结算被跳过）。
 * @param {number} cid
 */
async function keep_as_soldier(cid) {
  const name = chara_callname(cid);
  chara(cid).chara.魔之刻印 = 1; // TALENT:254
  era.print(`在${name}的身体上刻上了服从的刻印，`);
  await era.printAndWait(
    '只残留一点点的意识和记忆，随时可以下命令去把勇者杀光。',
  );
  chara(cid).chara.基础攻击 = Math.trunc(chara(cid).chara.基础攻击 / 2);
  chara(cid).chara.基础防御 = Math.trunc(chara(cid).chara.基础防御 / 2);
  era.print(
    `法术的副作用导致其战斗力下降了！攻击变成${chara(cid).chara.基础攻击}，防御变成${chara(cid).chara.基础防御}`,
  );
  era.print(`${name}可以于迎击名单中派遣出场了！`);
  const title = `魔王傀儡${name}`;
  era.set(`cstr:${cid}:30`, title); // CSTR:30（无下标 = TARGET）
  era.set('tstr:30', title);
  chara(cid).patch.待处刑标签 = 0;
  video_maturo2(cid);
}

/**
 * 6 号分支：固定示众。CFLAG:1 = 8，之后不再列入任何扫描。
 * @param {number} cid
 */
async function keep_on_display(cid) {
  const name = chara_callname(cid);
  chara(cid).invasion.状态 = 8;
  era.set(`cflag:${cid}:${SLOT_PILLORY_START_DAY}`, era_flag.day_count || 0);
  era.print(`把${name}的屁股抬高，扣在固定的枷锁上，`);
  await era.printAndWait('任由怪物们发泄性欲，');
  if (get(`talent:${cid}:9`) === 1) {
    await era.printAndWait('被玩坏了的奴隶，什么都意识不到，在痴笑着。');
  } else if (get(`talent:${cid}:76`) === 1) {
    await era.printAndWait('淫乱的奴隶，不如说，正在享受现在的样子。');
  } else {
    await era.printAndWait('悲哀的奴隶，对今后将发生的制裁害怕极了。');
  }
  const title = `魔族公厕${name}`;
  era.set(`cstr:${cid}:30`, title);
  era.set('tstr:30', title);
  video_maturo2(cid);
}

/**
 * 7 号分支：消除记忆后释放。没收所持金、复位冒险状态、夹持
 * 善恶/好感、清处刑标签；不除名。
 * @param {number} cid
 */
async function release_without_memory(cid) {
  const name = chara_callname(cid);
  const money = chara(cid).dungeon.所持金; // CFLAG:580
  await era.printAndWait(
    `将${name}身上${money}的金钱掏空之后，并清除所有地下城的记忆丢出去了。`,
  );
  await era.printAndWait(`昏昏沉沉的${name}醒来之后，再次开始了冒险……`);
  era_flag.money += money; // MONEY
  era_exflag.legit_money += money; // EX_FLAG:4444
  chara(cid).dungeon.所持金 = 0;
  // 侵入阶层・侵攻度・侵攻中・再起点
  chara(cid).dungeon.侵攻阶层 = 1;
  era.set(`cflag:${cid}:502`, 0);
  chara(cid).invasion.状态 = 2;
  chara(cid).dungeon.再起点 = 3;
  if (chara(cid).chara.善恶值 < -50) chara(cid).chara.善恶值 = -50;
  if (chara(cid).chara.好感度 > 20) chara(cid).chara.好感度 = 20;
  chara(cid).patch.待处刑标签 = 0; // 去除处刑标签
}

/**
 * 进行处刑：对单个目标执行当前处分。口上先于分发（
 * EXUCUTION_KOUJO 可改写 TFLAG:16 改道）；0-3 号的下游各自完成除名，
 * 取消（输入 100）时置 TFLAG:16 = -1 并跳回批量处刑——本函数以 restart 信号回传。
 * @param {number} cid 目标
 * @param {number} method TFLAG:16 的进入值
 * @param {Function} rand_n 随机源
 * @returns {Promise<{restart: boolean, method: number}>}
 */
async function execute_one(cid, method, rand_n) {
  // TARGET = A
  era_flag.target = cid;
  game.event.犬射精或处刑口上 = method;
  await exucution_koujo(cid, method, rand_n); // TRYCALLFORM EXUCUTION_KOUJO_K{N}
  const result = game.event.犬射精或处刑口上;

  const name = chara_callname(cid);
  if (result === 0) {
    era.print(`${chara_callname(0)}把${name}从地下城里永久驱逐了。`);
    await banishment(cid, rand_n);
  } else if (result === 1) {
    era.print(`${chara_callname(0)}把${name}公开处刑了。`);
    await public_execution(cid, rand_n);
  } else if (result === 2) {
    if ((era.get('cflag:0:9349') || 0) === 0) {
      const prelude_res = await play_execution_persona_prelude(cid, '工作室展品加工');
      if (prelude_res.spared) {
        return { restart: false, method, executed: true };
      }
    }
    await era.printAndWait(`${name}被带到了工作室……`);
    await museum(cid, rand_n);
  } else if (result === 3) {
    era.print(`${chara_callname(0)}决定让${name}品尝真正的痛苦……`);
    await era.printAndWait('　　　　　　　　　　< ※ 注 意！ ※ >');
    await era.printAndWait('（之后将发生非常黄暴的事！）');
    await grotesque(cid, rand_n);
  } else if (result === 4) {
    await make_toilet(cid);
  } else if (result === 5) {
    await keep_as_soldier(cid);
  } else if (result === 6) {
    await keep_on_display(cid);
  } else if (result === 7) {
    await release_without_memory(cid);
  } else if (result === 8) {
    const mod_done = await run_living_modification_menu(cid, rand_n);
    if (mod_done === 0) {
      return { restart: true, method: -1, executed: false };
    }
    return { restart: false, method: 8, executed: true };
  }
  if (game.event.犬射精或处刑口上 === -2) {
    return { restart: false, method, executed: true };
  }
  if (result >= 0 && result <= 3 && game.event.犬射精或处刑口上 === -1) {
    return { restart: true, method: -1, executed: false };
  }
  return { restart: false, method: game.event.犬射精或处刑口上, executed: true };
}

/**
 * $处刑介面2：选择处分方式并批量执行带标签目标。
 * @param {Function} rand_n 随机源
 * @returns {Promise<symbol>} DONE 回列表 / RESTART 整界面重启
 */
async function method_screen(rand_n) {
  for (;;) {
    era.drawLine(); // 段的 DRAWLINE（默认线型）
    era.print([
      { content: '注意：以下0～4项的处刑' },
      { content: '会让人物永远从列表中消失', color: '#ffff33' },
      { content: '（但可获得勋章或经验）' },
    ]);
    era.print(`${NBSP.repeat(6)}开启水晶球的话，则可记录0～6项的处刑影像`);
    era.drawLine(); // 段的 DRAWLINE（默认线型）
    [
      '流放出地下城',
      '公开处刑（凌辱/绞刑/魂粉碎/穿刺枪决/石刑/车裂）',
      '博物馆展品',
      '施行猎奇向处刑（断肢/内脏/斩首/火烧/食肉/死灵/僵尸/赤铜牛/人格排泄/极品皮物）',
      '做成肉便器',
      '士兵化：让不可迎击的奴隶变成可迎击',
      '固定示众：将奴隶绑在示众台上，任怪物凌辱',
      '消除记忆后释放：此项可没收此奴隶身上所有的现金',
      '★ 活体改造与劳役刑（不除名：挤奶厂催乳 / 暗街赤裸游街 / 活体人彘拘束匣 / 淫纹苗床窟）',
    ].forEach((label, index) => {
      era.printButton(label, index);
    });
    era.println(); // PRINTL
    era.printButton('停止', 100);
    era.printButton(
      `水晶球记录：${(era_exflag.mod_switch_bits & 4) !== 0 ? '开' : '关'}`,
      101,
      {
        color: (era_exflag.mod_switch_bits & 4) !== 0 ? '#ffffff' : '#646464',
      },
    );

    const choice = await era.input(); // INPUT
    if (choice >= 0 && choice <= 8) {
      let method = choice;
      let any_executed = false;
      for (;;) {
        const cid = await next_tagged(method); // $待处刑
        if (cid < 0) break;
        const outcome = await execute_one(cid, method, rand_n);
        if (outcome.executed) any_executed = true;
        if (outcome.restart) return any_executed ? DONE : RESTART;
        method = outcome.method;
      }
      if (any_executed) era.set('cflag:0:9348', 1);
      return DONE;
    }
    if (choice === 100) return DONE; // CASE 100 → GOTO 处刑介面
    if (choice === 101) {
      era_exflag.mod_switch_bits ^= 4; // INVERTBIT EX_FLAG:9000,2
      continue; // GOTO 处刑介面2
    }
    return DONE; // CASEELSE → GOTO 处刑介面
  }
}

/**
 * @批量处刑：复选处刑对象的主菜单入口。
 * @param {Function} [rand_n] 随机源（透传给 0-3 号下游）
 * @returns {Promise<number>} 0（[1999] 結束处刑 = BEGIN SHOP 的等价物）
 */
async function batch_execution(rand_n = default_rand) {
  // 处刑会话的调教窗口（文件头「tflag 通道」节）
  const saved_target = era_flag.target;
  era.set('cflag:0:9348', 0);
  filter_mode = load_filter_mode();
  era.beginTrain(0);
  try {
    restart: for (;;) {
      // 可处刑：清零点在进入函数与 `JUMP 批量处刑`
      // （重执行）时都会跑到这里重置；`GOTO 处刑介面`（翻页、切换
      // 标签、[101] 重绘）不重跑，所以本次调用中一旦有非收藏目标带过标签，
      // [121] 就一直显示到整界面重启为止。与跨调用保留的 NO_PAGE（
      // 见模块顶部）不同，它每次进入函数都回到 0，故按函数局部量处理。
      let executable = false; // 可处刑 = 0
      screen: for (;;) {
        // $处刑介面
        await change_screen();
        const added = era.getAddedCharacters();

        // 收藏目标带标签 → 播报 + 剃除 + JUMP 批量处刑
        let tagged_count = 0;
        for (const cid of added) {
          if (cid <= 0 || chara(cid).invasion.状态 === 8) continue;
          if (chara(cid).patch.待处刑标签 && get(`cflag:${cid}:700`)) {
            await era.printAndWait(
              '有 [☆]收藏 的目标被选中，自动剃除处刑标签，若要处刑请先取消收藏',
            );
            chara(cid).patch.待处刑标签 = 0;
            continue restart;
          }
          if (chara(cid).patch.待处刑标签) {
            tagged_count += 1;
            executable = true;
          }
        }

        const numbers = roster_numbers();
        const candidates = collect_candidates(added, filter_mode, numbers);
        const by_num = number_to_cid_map(candidates, numbers);
        const total_pages = Math.max(1, Math.ceil(candidates.length / NUM_PAGE));
        if (no_page >= total_pages) no_page = total_pages - 1;
        if (no_page < 0) no_page = 0;
        const page_items = candidates.slice(
          no_page * NUM_PAGE,
          (no_page + 1) * NUM_PAGE,
        );

        const quick_actions = [];
        if (executable) {
          quick_actions.push({
            acc: 121,
            label: `选择处刑方式(${tagged_count})`,
          });
        }
        if (no_page > 0) quick_actions.push({ acc: 2000, label: '上一页' });
        if (no_page + 1 < total_pages) {
          quick_actions.push({ acc: 2001, label: '下一页' });
        }
        quick_actions.push({
          acc: 2002,
          label: filter_mode === 1 ? '切换视图' : '隐藏专属/收藏',
        });
        quick_actions.push({ acc: 1999, label: '结束处刑', isExit: true });

        const chips = [
          `第 ${no_page + 1}/${total_pages} 页（本页 ${page_items.length} / 共 ${candidates.length} 人）`,
          `视图：${EXEC_FILTER_LABELS[filter_mode]}`,
        ];
        if (tagged_count > 0) chips.push(`已勾选：${tagged_count} 人`);

        try {
          call_handler('ui:emit_generic_subpage', {
            subpage: 'execution',
            title: '处刑与活体改造',
            chips,
            quickActions: quick_actions,
          });
        } catch (_) {}

        if (
          game.event.装饰品数 < 20 && // FLAG:84
          era_flag.day_count < 60 && // DAY
          !get('talent:0:329') // TALENT:MASTER:329【造型王】
        ) {
          era.print(
            `<${60 - era_flag.day_count}天以内再展出${20 - game.event.装饰品数}名勇者到博物馆将解锁成就！>`,
          );
        }
        era.drawLine();
        era.print(
          `请选出处刑对象（可复选）｜ 第 ${no_page + 1} / ${total_pages} 页（共 ${candidates.length} 人${tagged_count > 0 ? `，已勾选 ${tagged_count} 人` : ''}）｜ 视图：${EXEC_FILTER_LABELS[filter_mode]}`,
        );
        era.print(
          '标签：[售]可卖出\u00A0\u00A0[☆]收藏中\u00A0\u00A0[兵]已士兵化\u00A0\u00A0[SP]特殊角色',
        );
        era.drawLine();
        print_roster(page_items, numbers);
        era.drawLine();

        const pillory_count = added.filter(
          (cid) => cid > 0 && chara(cid).invasion.状态 === 8,
        ).length;
        const action_row = [];
        if (executable) {
          action_row.push([
            121,
            `选择处刑/活体改造方式（已选 ${tagged_count} 人）`,
          ]);
        }
        if (pillory_count > 0) {
          action_row.push([
            102,
            `巡视示众台 / 解锁回收示众奴隶（当前 ${pillory_count} 人）`,
          ]);
        }
        if (action_row.length > 0) {
          print_button_grid(action_row, Math.min(2, action_row.length));
        }
        print_button_grid(
          [
            no_page > 0
              ? [2000, '上一页']
              : { content: '上一页（已首页）', config: { color: '#646464' } },
            no_page + 1 < total_pages
              ? [2001, '下一页']
              : { content: '下一页（已末页）', config: { color: '#646464' } },
            [2002, `筛选：${EXEC_FILTER_LABELS[filter_mode]}`],
            [1999, '结束处刑'],
          ],
          4,
        );

        const result = await era.input(); // INPUT
        if (result === 2000) {
          if (no_page > 0) no_page -= 1;
          continue screen;
        }
        if (result === 2001) {
          if (no_page + 1 < total_pages) no_page += 1;
          continue screen;
        }
        if (result === 2002) {
          filter_mode = (filter_mode + 1) % EXEC_FILTER_LABELS.length;
          save_filter_mode(filter_mode);
          no_page = 0;
          continue screen;
        }
        if (result === 1999) {
          era.set('cflag:0:9348', 0);
          return 0;
        }
        if (result === 102 && pillory_count > 0) {
          if ((await run_pillory_rescue_menu()) === 1) {
            era.set('cflag:0:9348', 1);
          }
          continue screen;
        }
        if (result === 121) {
          const outcome = await method_screen(rand_n);
          if (outcome === RESTART) continue restart;
          continue screen;
        }
        // CASEELSE：切换处刑标签
        const picked_cid = by_num.get(result);
        if (picked_cid !== undefined && picked_cid > 0 && added.includes(picked_cid)) {
          chara(picked_cid).patch.待处刑标签 = chara(picked_cid).patch.待处刑标签
            ? 0
            : 1;
        }
      }
    }
  } finally {
    era.endTrain();
    const valid_saved =
      saved_target > 0 &&
      era.getAddedCharacters().includes(saved_target) &&
      (era.get(`cflag:${saved_target}:1`) || 0) === 0 &&
      (era.get(`cflag:${saved_target}:9343`) || 0) !== 1 &&
      (era.get(`base:${saved_target}:0`) || 0) >= 1;
    era_flag.target = valid_saved ? saved_target : -1;
  }
}

/**
 * 自动处刑的处置菜单文案：与手动「批量处刑」的 `method_screen` / 单人处刑的
 * `print_methods` **同一套八项**（文案取改写版的措辞）。
 */
const AUTO_METHOD_LABELS = [
  '流放出地下城',
  '公开处刑',
  '博物馆展品',
  '施行猎奇向处刑',
  '做成肉便器',
  '士兵化：让不可迎击的奴隶变成可迎击',
  '固定示众：将奴隶绑在示众台上，任怪物凌辱',
  '消除记忆后释放：此项可没收此奴隶身上所有的现金',
];

/**
 * auto_execution：回合结算尾部对新人标签（CFLAG:506）的勇者执行处刑。
 *
 * == 2026-10-22 改版（操作者要求：「自动只是省掉进菜单那部分，其他的照给」）==
 *
 * 旧版走的是 `auto_execution_one`（简易处刑：威望 + 勋章 + 经验，然后删人）。
 * 它与手动处刑的**八种处置**相比少了一整套收益——
 *   - 博物馆展品（FLAG:84 装饰品数 +1、造型王实绩的条件、经验双倍）；
 *   - 做成肉便器（FLAG:83 肉便器数 +1）；
 *   - 公开处刑的「遗物去向」结局播报、流放的分支、猎奇向演出；
 * 于是「自动」变成纯粹少赚。现在改成：每遇到一个可处刑的新人，
 * **就地弹一次与手动完全相同的八项处置菜单**（外加 [100] 先放过），
 * 选定后直接走 `execute_one` —— 口上、威望、勋章、经验、展品数、肉便器数、
 * 实绩条件全部走与手动同一条代码，只有「列表 → 选择对象」这一步省掉了。
 *
 * 判定与旧版一致：`新人 === 1`、顺从（ABL:10）< 2、不在收藏列表；
 * 收藏目标照旧只播求饶。处理过的人记进 `handled`，士兵化/示众/释放
 * （不除名）也会清掉新人标记，避免本轮被反复选中。
 *
 * ⚠ **本函数跑在 EVENTTURNEND 的调教窗口内**（turnend-settle.js:94 的
 * beginTrain → :590 的 endTrain）。0-4 号处置会除名，而引擎的
 * `removeCharacter` 不清理调教列的 tequip/gotjuel——窗口内除名会让
 * `endTrain` 去读已删除角色的 `juel[cid][0]` 并抛
 * `Cannot read properties of undefined (reading '0')`（2026-10-22 实机崩栈；
 * 同一条约束见 train-end.js 的 0.1.5 修复）。故 turnend-settle 在调用本函数
 * 前后开/关「除名一律推迟」窗口（event-execution-common.js 的
 * begin_defer_window），真正的除名在 endTrain 之后由
 * `flush_pending_removals()` 补做；重扫与逐角色业务循环都用
 * `is_pending_removal` 跳过已经判死的目标。
 *
 * @param {(n: number) => number} [rand_n] 随机源（透传给各处置分支）
 * @returns {Promise<number>} 0
 */
async function auto_execution(rand_n = default_rand) {
  era.set('cflag:0:9349', 1);
  try {
    return await auto_execution_inner(rand_n);
  } finally {
    era.set('cflag:0:9349', 0);
  }
}

async function auto_execution_inner(rand_n = default_rand) {
  // 本次调用里已经问过的人（含收藏豁免与「先放过」）
  const handled = new Set();
  for (;;) {
    let cid = -1;
    for (const id of era.getAddedCharacters()) {
      if (handled.has(id) || is_pending_removal(id)) {
        continue; // 已问过 / 已判死等窗口关闭后除名
      }
      // 三个无下标变量（CFLAG:506/ABL:10/CFLAG:700）都按 TARGET 解读
      if (chara(id).invasion.新人 !== 1 || chara(id).system.顺从 >= 2) {
        continue;
      }
      if (get(`cflag:${id}:700`)) {
        // 收藏豁免：求饶播报（旧版同文案），本回合不再打扰
        const name = chara_callname(id);
        await era.printAndWait(`${name}拼命地求饶，向魔王宣誓效忠`);
        await era.printAndWait(`摇尾乞怜的${name}，暂且被免除处刑了`);
        handled.add(id);
        continue;
      }
      cid = id;
      break;
    }
    if (cid < 0) {
      return 0;
    }

    // —— 处置菜单（与手动同一套八项；[100] = 本轮先放过）——
    era.drawLine();
    const hero_color = get_hero_name_color(cid);
    era.print([
      { content: '【自动处刑】', color: '#ffffff' },
      {
        content: chara_callname(cid),
        ...(hero_color ? { color: hero_color } : {}),
      },
      { content: ` LV${get(`cflag:${cid}:9`)}`, color: '#ffffff' },
    ]);
    // 实绩提示与手动处刑列表同一条（造型王：60 天内展品满 20）
    if (
      game.event.装饰品数 < 20 &&
      era_flag.day_count < 60 &&
      !get('talent:0:329')
    ) {
      era.print(
        `<${60 - era_flag.day_count}天以内再展出${20 - game.event.装饰品数}名勇者到博物馆将解锁成就！>`,
      );
    }
    AUTO_METHOD_LABELS.forEach((label, index) => {
      era.printButton(label, index);
    });
    era.print([
      { content: '（0～4 项会让她永远从名单里消失' },
      { content: '，但可获得勋章、展品数或肉便器数）' },
    ]);
    era.println();
    era.printButton('这个先放过', 100);

    const method = await era.input();
    handled.add(cid);
    if (method === 100) {
      chara(cid).invasion.新人 = 0; // 本轮放过：清标记，下次从侵攻回来才算新人
      continue;
    }
    // 与手动处刑同款的两道前置检查（士兵化对特殊角色不可用）
    if (method === 5 && cid >= 17 && cid <= 40) {
      await era.printAndWait(
        `${chara_callname(cid)}拥有【不受洗脑】，无法进行士兵化洗脑。`,
      );
      handled.delete(cid); // 让她重新选一个处置
      continue;
    }
    // 走与手动「批量处刑」完全同一条分发：口上 → 0-7 各分支
    await execute_one(cid, method, rand_n);
    // 士兵化(5)/示众(6)/释放(7) 不除名：清新人标记，免得本轮再被选中
    chara(cid).invasion.新人 = 0;
  }
}

/**
 * auto_execution_one：旧版「简易处刑」单体 —— **自动处刑已不再调用它**
 * （2026-10-22 改版：自动处刑改为就地弹处置菜单、走 execute_one，见
 * auto_execution 的函数头）。保留实现与导出，供回退或未来做「快速处刑」项。
 *
 * 内容：封印烙印 + 继续处刑 + 威望 + 勋章 + 经验 + 除名。与 execution_mini
 * （event-execution.js）的差异：调用 NAME_RESET、经验播报文案不同、
 * 无首尾分隔线。威望结算在装备回收与除名之间，party_char_del 无输出。
 * @param {number} cid 目标（ARG 被覆写为 TARGET——调用点实参即它）
 * @returns {Promise<number>} 0
 */
async function auto_execution_one(cid) {
  era_flag.target = cid; // ARG = TARGET
  release_equipment(cid); // 武装/装饰回收
  era.print(`给${chara_callname(cid)}刻下了封印所有力量的烙印。`);
  await era.printAndWait('继续处刑');
  apply_prestige(cid); // 威望结算
  return dispose_character(cid, {
    equipment: false,
    experience_message: (experience) =>
      `《封印吸收了力量，使你获得了${experience}的经验值！》`,
    medal: true, // 勋章三行播报 + EXP:0:81
    reset_names: true, // CALL NAME_RESET
    // 窗口内不能真除名（见 auto_execution 的函数头），由 turnend-settle 在
    // endTrain 之后 flush。处刑本身的播报/经验/勋章/威望都在此照常结算，
    // 只有 removeCharacter + name_reset 被推迟。
    defer_remove: true,
  });
}

module.exports = { auto_execution, auto_execution_one, batch_execution };
