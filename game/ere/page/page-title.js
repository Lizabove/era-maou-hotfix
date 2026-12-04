/**
 * @file 标题画面。
 *
 * 移植说明：
 *   - LOADGLOBAL 不镜像：引擎在每次脚本启动前自动读取公共存档
 *     （dev-guides/11-saves.md），显式加载由引擎承担。
 *   - 标题音乐沿用GLOBAL:0开关，由scene-music统一播放BGM_OPENING。
 *     旧TFM音源保留登记，但不再由标题直接播放。PLAYBGM默认循环，而
 *     playMusic 的缺省 config 是 {loop: false}（app.asar 实证），须显式
 *     {loop: true}。SETBGMVOLUME（标题音乐音量）无引擎等价物（playMusic
 *     只有 loop/fade；window.audio 是全局音量非逐曲），音量值不镜像，
 *     仅为存档保真由 era-global 的播种落 66。默认值 1/66 是随包
 *     global.sav 的实证值，ere 侧由 seed_title_music_defaults() 一次性
 *     播种（#18 移交的缺口，#69 实现）。
 *   - 调试残留（[IF_DEBUG] 分支与被注释的 CLEARLINE）不移植。
 *   - 标题图自 #69 起接通：printWholeImage('TITLE') 输出全图（随网格
 *     缩放）。资源未启用时（resource: false 或未注册）checkImage 为假、
 *     退回纯文本标题——组件必须知道自己能不能用图（ADR-0003）；其下
 *     两行空行保留纵向间距。
 *   - %GAMEBASE_TITLE% 的文本标题被注释（标题由图片承载）；图片
 *     缺席的回退路径仍是文本输出标题，满足「标题画面显示游戏标题」的
 *     验收（#19）。
 *   - 停曲自 #69 起镜像为 era.stopMusic()（新的猎物/旧的奴隶两分支各
 *     一处）。
 *   - RESTART 的语义是重跑本函数，ere 侧写成 for(;;) 循环，不用递归。
 *   - CLEARLINE 1（清除输入回显行）不镜像：ere 的输入不经回显成行。
 *   - 新游戏：RESETDATA 自 #22 起接通——ere 等价物 era.resetData()，
 *     会话内重开局的清档（上一局的日期/金钱/角色列表不带进新局）。
 *     加入初始角色 0 并执行其专属初始化自 T6 接通（issue #21，
 *     ere/chara/chara-ex.js）。BEGIN FIRST 的转场已接通（issue #20）——
 *     发出转场信号、结束本函数，信号由主循环接住
 *     （system/flow/main-loop.js），EVENTFIRST 链的真身
 *     （event/event-first.js，issue #22）完成初始化后转入 SHOP。
 *   - 读档自 #136 起接通（真身见 page/page-save-load.js 的 load_game）：
 *     读档成功返回后标题无条件重跑——load_game 返回后的 continue 即
 *     RESTART 的等价物，重绘的标题用读入的新数据。
 */

const era = require('#/era-electron');
const { begin, STATE } = require('#/system/flow/begin-signal');
const { add_chara_ex } = require('#/chara/chara-ex');
const { init_portcflag } = require('#/chara/chara-portcflag');
const era_global = require('#/era-utils/era-global');
const { initialize_music, stop_music } = require('#/page/components/scene-music');
const { music_menu } = require('#/page/page-bgm');
const { load_game } = require('#/page/page-save-load');
// 二周目入口（2026-10-20，天界终章 · 大纲 A / 丙：全带）
const { clear_save_exists, start_second_run } = require('#/page/page-newgame-plus');
const {
  SCENE,
  set_scene,
} = require('#/page/components/scene-background');
const { with_style } = require('#/utils/text-style');
const { emit_title_stage_ui } = require('#/utils/subpage-ui-payload');

/**
 * 通过引擎原生 `era.setTitle` 同步窗口标题后缀（默认 `@261121`，优先提取 `GameBase.info` 中的 `@日期` 标记）。
 * @param {object} [gamebase]
 */
function sync_window_title(gamebase = era.get('gamebase')) {
  if (typeof era.setTitle !== 'function' || !gamebase || !gamebase.title) return;
  const ver = gamebase.versionName || '';
  const build_tag = (String(gamebase.info || '').match(/@\S+/) || [])[0] || '@261121';
  era.setTitle(ver ? `${gamebase.title} v${ver} ${build_tag}` : `${gamebase.title} ${build_tag}`);
}

// 标题画面的整屏渲染（每轮重绘都从头跑一遍）
function draw_title_screen() {
  set_scene(SCENE.TITLE);
  // gamebase 由静态表 yml/GameBase.yml 提供，属性名是英文变量名
  // （dev-guides/09-static.md）；只读，不硬编码
  const gamebase = era.get('gamebase');
  sync_window_title(gamebase);
  // 自算式 {V/1000}.{V%1000}（整数除法）。有意偏离（#135 / ADR-0006）：
  // 移植版版本轴重设为 0.0.0 后，自算式对【版本】0 会算出 "0.0"，位数语义
  // 已失；改为直读【版本代号】versionName（String，纯显示，
  // dev-guides/09-static.md）。引擎对 versionName 缺省的回退恰是「版本号
  // 除以 1000」，与旧自算式同族，但我们显式设值、不走回退。
  const version_text = gamebase.versionName;

  era.setAlign('center'); // 本屏全部居中
  era.drawLine(); // 首条分隔线

  // 标题图：资源在场才显示（resource: false 时 checkImage 恒假，退回
  // 纯文本标题）；printWholeImage 输出全图（整图随网格缩放，宽高由引擎
  // 注册时自动读取）。
  if (era.checkImage('TITLE')) {
    era.printWholeImage('TITLE');
  }
  era.println(); // 图片下两个空行（图片缺席，保留纵向间距）
  era.println();

  // ere 无全局字体开关（SETFONT/FONTBOLD 无等价物），用片段的 fontWeight /
  // 行的 fontSize 近似
  era.print(gamebase.title, { fontSize: '1.25rem' });
  // 版本行只留 Ver【版本代号】（#642 返工：删掉「伪」「立绘版」两段装饰——
  // 立绘在本仓库未实现，装饰失去所指）
  era.print([{ content: `Ver${version_text}`, fontWeight: 'bold' }], {
    fontSize: '1.25rem',
  });
  era.print([{ content: gamebase.author, fontWeight: 'bold' }]);
  // 年份非空才输出（带半角括号）
  if (gamebase.year) {
    era.print([{ content: `(${gamebase.year})`, fontWeight: 'bold' }]);
  }
  era.println(); // 作者行与年份行之后的一个空行

  // 追加信息与年份同款：留空时不占行（本仓库【追加信息】为空）
  if (gamebase.info) {
    era.print(gamebase.info);
  }

  // 二周目标记（2026-10-20）：98 号槽有通关档时一行提示。只是提示——
  // 真正的结转在「新的猎物」按下时做（page-newgame-plus.js）。
  if (clear_save_exists()) {
    era.print([{ content: '【二周目】已有一周目通关档', fontWeight: 'bold' }]);
  }

  // 分割线紧跟年份行后的空行，两者之间不补空行；按钮一律独占一行
  era.drawLine(); // 按钮区上方的分隔线
  // [0]/[1] 原为纯文本配数字输入；ere 侧改为可点按钮（可点可键入），
  // accelerator 沿用既有编号。
  //
  // 按钮文本一律不写 [编号] 前缀：引擎的 showAcc 默认为 true，渲染时自动拼成
  // `[快捷键] 按钮文本`（且把文本里的连续空白折叠成一个空格），手写前缀会得到
  // 「[0] [0] 旧的奴隶」。方括号编号归引擎，本文件只给正文。
  const chronicle = require('#/page/page-chronicle');
  era.printButton('旧的奴隶', 0);
  era.printButton('新的猎物', 1);
  era.printButton('音乐设置 / 试听', 2);
  if (chronicle.is_chronicle_unlocked()) {
    era.printButton('万界回想屋', 3, {
      title: '未读档直接检阅已解锁的结局回放、角色图鉴、日常羁绊与魔裔家谱。',
    });
  }
  era.print('音楽：魔王魂（森田交一） / maou.audio');
  try {
    const hasClear = clear_save_exists();
    const chronicleUnlocked = chronicle.is_chronicle_unlocked();
    const actions = [
      {
        acc: 0,
        label: '旧的奴隶',
        sub: '读取存档继续',
        primary: true,
        tooltip: '打开存档界面，继续已有的魔王城霸业。',
      },
      {
        acc: 1,
        label: '新的猎物',
        sub: hasClear ? '开启二周目或新档' : '开启新周目',
        tooltip: hasClear
          ? '开启全新周目，或基于 98 号通关档进入功勋商店开启二周目继承。'
          : '开启全新的魔王城征服周目。',
      },
      {
        acc: 2,
        label: '音乐设置 / 试听',
        sub: 'BGM 开关与曲目',
        tooltip: '调整背景音乐开关、音量或试听魔王城收录曲目。',
      },
    ];
    if (chronicleUnlocked) {
      actions.push({
        acc: 3,
        label: '万界回想屋',
        sub: '结局与图鉴回放',
        accent: true,
        tooltip: '未读档直接检阅已解锁的结局回放、角色图鉴、日常羁绊与魔裔家谱。',
      });
    }
    emit_title_stage_ui({
      title: gamebase.title || 'era_maou / Redux',
      versionText: version_text || '',
      author: gamebase.author || '',
      year: gamebase.year || '',
      info: gamebase.info || '',
      hasClearSave: hasClear,
      actions,
      credits: '音楽：魔王魂（森田交一） / maou.audio',
    });
  } catch (_) {
    // 非现代壳层静默退回经典标题
  }
}

/**
 * 标题画面主循环：渲染 → 等输入 → 分发。循环即「RESTART 重跑本函数」
 * 的等价物。
 */
async function run_title_page() {
  // 默认值在重绘循环之前初始化；播放由draw_title_screen/set_scene去重控制。
  // 播种先于播放：全新 global.sav 的开关是 0，先补上随包默认值 1/66
  // （#18 移交、#69 实现），否则首局进标题没 BGM。
  await era_global.seed_title_music_defaults();
  await initialize_music();

  for (;;) {
    // 主界面整屏重绘（RESTART 语义）：清屏后从头输出标题画面
    await era.clear();
    draw_title_screen();

    // 等输入
    const result = await era.input();

    if (result === 2) { await music_menu(); continue; }
    if (result === 3) {
      const chronicle = require('#/page/page-chronicle');
      if (chronicle.is_chronicle_unlocked()) {
        era.setAlign('left');
        await chronicle.run_chronicle_menu();
      }
      continue;
    }

    if (result === 1) {
      // 离开标题（新游戏路径）停曲——之后的主菜单是否换曲由
      // page-main-menu.js 的开关决定（#69）
      stop_music();
      era.setAlign('left'); // 二周目正文与送行段都左对齐
      // 二周目（2026-10-20）：先试 98 号通关档。成功则本局进度已重置、
      // 角色/金钱/道具全部继承，直接进据点主菜单（不重跑角色创建与
      // 开局叙事——那些是 FIRST 链的内容，见 page-newgame-plus.js 文件头）。
      const ng_status = await start_second_run();
      if (ng_status === true) {
        begin(STATE.SHOP);
      }
      if (ng_status === 0) {
        continue;
      }
      // 新游戏：送行句与分割线；CLEARLINE 1（输入不回显）不镜像。
      // 送行句是叙述（地文），包进 narrative 上下文
      await with_style('narrative', () =>
        era.print('即使前路已经破碎，也请魔王大人当上这世界的王……'),
      );
      era.drawLine();
      era.setAlign('left'); // 送行段左对齐
      // 新游戏四件套。RESETDATA 自 #22 接通：清掉上一局的会话数据
      // （日期/金钱/角色列表），会话内重开新局不携带旧值；加入初始角色 0、
      // 经分发注册表执行其专属初始化自 T6 接通（issue #21）——ere 以角色号 0
      // 直接寻址。之后 BEGIN FIRST——发出转场信号并当场结束本函数（begin
      // 只 throw 不返回，下方语句与循环的下一轮都不再执行），信号由主循环的
      // enter_state 接住转入 FIRST 状态。
      era.resetData();
      era.addCharacter(0);
      await add_chara_ex(0);
      // 移植版自建（issue #67）：给刚加入的角色盖移植数据版本戳
      // （portcflag 扩展表，每个加入点 addCharacter 之后都调它）
      init_portcflag(0);
      begin(STATE.FIRST);
    }

    if (result === 0) {
      // 离开标题（读档路径）同样停曲
      stop_music();
      // 读档：分割线后进 load_game（page/page-save-load.js，#136），返回后
      // 重跑标题循环——读档成功与否都一样（无条件重绘）
      era.drawLine();
      era.setAlign('left'); // 读档段左对齐
      await load_game();
      continue;
    }
    // 无法识别的输入重绘标题画面，不报错。（本移植的转场经 begin() 以信号
    // 退出函数——循环仅在信号抛出时离开，其余输入都回到循环头重绘，
    // 等价于标题画面不退出。）
  }
}

module.exports = run_title_page;
module.exports.sync_window_title = sync_window_title;
