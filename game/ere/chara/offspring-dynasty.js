/**
 * @file 魔裔后代与血脉养成系统（v0.6.3）：
 *   1. 血脉谱系头衔计算（`get_offspring_lineage_title`）；
 *   2. 育儿室离巢 / 角色页 [23-5] 【魔裔成人洗礼与赐名大典】（支持手动输入赐名 + 魔界战姬 / 深渊魔导 / 寝宫侍姬 / 【铁石心肠】贬为阶下囚奴隶 四大路线）；
 *   3. 角色页 [23] 【孕育与魔裔血脉】交互大殿（温存探望孕室/育儿室、魔血胎教·先天洗礼、哺乳期催乳固本、母女同床·侍奉传承指导，均消耗 1 个半日）。
 */

'use strict';

const era = require('#/era-electron');
const { chara } = require('#/facade/chara');
const { SCENE, with_scene } = require('#/page/components/scene-background');
const era_flag = require('#/era-utils/era-flag');
const { maternal_profile, UNKNOWN_MOTHER } = require('#/chara/lineage-identity');
const {
  apply_child_education,
  get_maternal_trait_config,
  SLOT_CHILD_PATH,
  SLOT_CHILD_SLAVE_DEMOTED,
  SLOT_PRENATAL_BAPTISM,
} = require('#/chara/chara-make-inherit');
const { chara_name_random_define } = require('#/chara/chara-name');
const { input_text } = require('#/utils/input-text');
const { log_caught_error } = require('#/utils/safe-catch');
const { call_handler } = require('#/system/event-bus-lite');

/** CFLAG:9342 — 永久保留母乳体质（不随断奶消退） */
const SLOT_PERM_LACTATE = 9342;
/** CFLAG:9353 — 魔裔女儿已接受母女同床传承次数 */
const SLOT_DYNASTY_CO_TRAIN = 9353;
// 与当前路线分离，避免贬黜覆盖首封记录。0 为旧档或从未操作，2 为首封前先贬黜。
const SLOT_CHILD_AWARD = 9359;
const AWARDED = 1;
const NOT_YET_AWARDED = 2;

function default_rand(n) {
  return Math.floor(Math.random() * n);
}

function get0(key) {
  return era.get(key) || 0;
}

function name_of(cid) {
  return (
    era.get(`callname:${cid}:-2`) ||
    era.get(`callname:${cid}:-1`) ||
    `角色#${cid}`
  );
}

/** 十阶异界远征位面首领（cflag:cid:9387 = 1..10）在孕室探望、魔血胎教与母女同床传承中的专属母性台词（v0.9.5） */
const BOSS_DYNASTY_LINES = {
  1: {
    visit_preg: '白露羞红着小脸护住隆起的小腹，身上散发着温润甜美的安胎百花香：「呜……肚子里怀着魔王大人的宝宝，连流出来的香汗都变成甜甜的奶花香了呢❤」',
    visit_nurse: '白露笨拙而温柔地抱着襁褓中的幼女，B罩杯的胸口溢着清甜乳汁：「这孩子闻着白露身上的花香就不哭了呢……长大了也一定会像白露一样乖乖听您的话❤」',
    baptism: '「呜哇❤……好烫好舒服的魔力……宝宝在白露肚子里开心地踢腿了呢♡」',
    co_train: '「那个……虽然妈妈也很害羞，但只要像这样散发花香贴在父亲大人身上，父亲大人就会很开心哦❤」白露红着耳根手把手教导着女儿。',
  },
  2: {
    visit_preg: '克拉拉笑眯眯地摸着圆滚滚的孕肚，金色狐狸眼满是母性的狡黠：「这可是人家跟老板合资的『终身头号大项目』哦，将来生下来肯定也是个精明能干的小财神❤」',
    visit_nurse: '克拉拉一边哼着小曲哄怀里的女儿，一边还不忘看一眼账本：「从小就要培养财商和讨好父亲大人的本事，将来才能继承人家的总务大权嘛♪」',
    baptism: '「唔嗯♡！这笔先天魔血投资的收益太惊人了，人家的肚子里简直像塞了一座魔晶金矿一样滚烫♡！」',
    co_train: '「听好咯女儿，侍奉父亲大人可是回报率最高的核心业务，舌头和手指要像妈妈这样灵活才行哦♪」克拉拉笑吟吟地握着女儿的手示范。',
  },
  3: {
    visit_preg: '奈菲尔慵懒地抚摸着小麦色隆起的孕肚，翠绿桃花眼漾着柔情：「以前总怕怀孕毁了舞姿，可怀上大金主的骨肉后，妾身反而觉得这是世上最美的勋章呢❤」',
    visit_nurse: '奈菲尔用丰满的D杯胸乳哺育着怀中的幼女，脚踝金铃轻响：「看这孩子的眉眼和腰身，将来跳起沙海艳舞来，怕是要比妾身还要迷人呢♪」',
    baptism: '「哈啊♡……霸道的真祖魔血灌进来了……这孩子还没出生就这么有精神，将来定能替您倾倒众生♡！」',
    co_train: '「来，跟着妈妈的节奏轻轻摆腰……我们母女俩一起把父亲大人伺候得神魂颠倒吧♥」奈菲尔贴着女儿的身子妩媚导引。',
  },
  4: {
    visit_preg: '149cm的薇薇安挺着对比鲜明的孕肚坐在软垫上，小脸微红地咕哝：「霍、霍姆克鲁斯的妊娠模块居然真的运转成功了……这可是融合了本塔主与主人基因的最高杰作哦❤」',
    visit_nurse: '薇薇安像抱布偶猫一样小心翼翼地抱着小女儿，紫眸里满是新奇的温柔：「虽、虽然多个人说话还是有点累，但如果是跟主人生的宝宝，本塔主可以24小时开机带娃……」',
    baptism: '「呜咿♡！高浓度真祖魔血直接写入胎儿核心了……本塔主的小腹回路都要过载沸腾了啦♡！」',
    co_train: '「按、按照本塔主计算的最佳侍奉角度，母女双人并联输出的话，主人的愉悦度会提升200%哦……」薇薇安红着耳根带着女儿一同贴上前。',
  },
  5: {
    visit_preg: '树精大德鲁伊椿双手温柔地捧着高高隆起的孕肚，头顶开出了一圈娇艳的小花：「呼啊……肚子里的小幼苗每天都在吸收您的魔力茁壮成长呢，椿觉得好幸福呀❤」',
    visit_nurse: '椿用丰沛甘甜的G罩杯母乳喂饱了怀中的幼女，又微笑着看向你：「宝宝已经喝饱睡着啦，剩下的树汁甜奶全都是留给夫君大人的哦♪」',
    baptism: '「唔嗯♡……何等温暖磅礴的生命魔血……古树与真祖交融的果实，一定会开出最灿烂的花朵♡！」',
    co_train: '「来，不用紧张，像妈妈这样用温暖的胸口和舌尖包裹住父亲大人吧♪」椿用丰腴温软的身躯带着女儿一同将你环抱。',
  },
  6: {
    visit_preg: '梅露辛轻轻拍着自己隆起的小腹，水蓝双马尾欢快地晃动：「锵锵～人家正在给肚子里的宝宝做『塞壬胎教音乐会』哦！将来咱们母女俩就能组个魔界超人气母女偶像组合啦♪」',
    visit_nurse: '梅露辛用空灵轻柔的摇篮曲哄着怀里的幼女，眼神温柔得不可思议：「这孩子的嗓音天生就这么清亮，长大后一定会成为父亲大人的二号专属小歌姬呢❤」',
    baptism: '「啊嗯♡！魔王大人的真祖魔血好烫……宝宝在肚子里跟着人家的心跳一起打拍子了呢♡！」',
    co_train: '「今晚是妈妈和女儿的限定双人合唱舞台哦♪ 来，跟妈妈一起亲吻父亲大人吧❤」梅露辛拉着女儿的手羞怯而热情地献吻。',
  },
  7: {
    visit_preg: '伊丽莎白靠在铺满丝绒软垫的床头，小手搭在隆起的肚皮上，傲娇地扬起小虎牙：「哼，能怀上纯血女伯爵与魔王的混血真祖，你这笨蛋夫君可要每天端最好的补品来伺候本伯爵❤」',
    visit_nurse: '伊丽莎白看着怀里长着小巧虎牙的幼女，猩红眼眸里满是笨拙的宠溺：「看什么看！本伯爵自己的小蝙蝠当然由本伯爵亲自疼爱……你也快过来一起抱她啦❤」',
    baptism: '「唔咕♡……这就是你的真祖魔血吗……浓郁得连本伯爵和肚子里的孩子都要一起醉倒了♡！」',
    co_train: '「哼，身为暗夜贵族的女儿，吸取父亲大人魔力精气的礼仪当然要由本伯爵亲自传授……」伊丽莎白红着小脸与女儿并肩跪伏在你膝前。',
  },
  8: {
    visit_preg: '半龙督军赫尔薇尔用覆着白鳞的修长龙尾小心翼翼地圈护着隆起的孕肚，冷艳的眉眼柔和下来：「……这孩子继承了白龙脊的龙血与你的魔威，在肚子里踢人可比新兵还有力气。」',
    visit_nurse: '赫尔薇尔抱着长有小小龙角与幼尾的女儿，龙尾尖轻轻晃动着逗弄孩子：「……我以前只会握剑，如今却最喜欢抱着你和我的孩子。谢谢你给了我真正的家。」',
    baptism: '「唔……好霸道的真祖龙魔之血！腹中的龙胎正在与你的魔力剧烈共鸣……♡！」',
    co_train: '「……看好了，在父亲大人面前不必绷着军姿，像母亲这样把身体和尾巴都交给他吧。」赫尔薇尔耳根通红地引导着女儿。',
  },
  9: {
    visit_preg: '乌列尔虔诚地双手合十覆在隆起的孕肚上，金发下的蓝眸闪烁着圣洁而狂热的母性光辉：「赞美吾主魔王❤ 昔日的炽天使审问官，如今竟在腹中孕育着您的神圣魔裔，这是何等至高的恩赐……」',
    visit_nurse: '乌列尔用洁白的羽翼将怀中吃奶的幼女温柔拢住，满面潮红地仰望你：「请看，吾主……这孩子背后也生出了继承您与乌列尔血脉的羽翼，将来定会与我一同虔诚侍奉您❤」',
    baptism: '「啊啊♡！真祖的圣血浸润了乌列尔的子宫……腹中的圣婴正在为您的降临而欢呼震颤♡！」',
    co_train: '「来吧吾女，与母亲一同向赐予我们生命的至高父神献上最虔诚的肉体侍奉吧❤」乌列尔带着女儿恭顺地伏低身躯。',
  },
  10: {
    visit_preg: '星界半神阿斯托莉亚修长丰满的身姿因孕育而更添一分神圣的母性丰韵，她牵起你的手按在腹上：「守望空殿千年，我从没想过自己的神躯中会孕育出新的生命……这是你赐予本座最伟大的奇迹❤」',
    visit_nurse: '阿斯托莉亚用F罩杯的丰硕胸怀温柔地哺育着怀中的幼女，金瞳中满溢着慈爱与骄傲：「流淌着半神与魔王之血的孩子……吾爱，我们的王朝将与天地同寿。」',
    baptism: '「唔嗯♡……半神神格与真祖魔血在腹中彻底交融了……这孩子天生的威压简直令人惊叹♡！」',
    co_train: '「身为半神与魔王的血裔，在寝宫中取悦父亲大人亦是必修的王女仪轨……跟紧本座的动作吧❤」阿斯托莉亚挽着女儿一同贴近你。',
  },
};

const PATH_NAMES = {
  1: '魔界战姬/储君',
  2: '深渊秘术/魔导师',
  3: '寝宫侍姬/禁断王女',
  4: '阶下囚/贬黜魔裔',
};

/**
 * 获取魔裔角色的血脉头衔
 * @param {number} cid
 * @returns {string}
 */
function get_offspring_lineage_title(cid) {
  const is_maou_child = get0(`ex_talent:${cid}:2`) > 0;
  const mother = maternal_profile(cid);
  const path = get0(`cflag:${cid}:${SLOT_CHILD_PATH}`);
  const demoted = get0(`cflag:${cid}:${SLOT_CHILD_SLAVE_DEMOTED}`) === 1;

  if (!is_maou_child && !mother && path <= 0) {
    return '';
  }

  let base_title = '魔界皇女';
  if (mother?.pending || (!mother && is_maou_child)) {
    base_title += `（${UNKNOWN_MOTHER}）`;
  } else if (mother?.cid > 0) {
    const m_cfg = get_maternal_trait_config(mother.cid, mother.boss || 0);
    base_title = m_cfg?.title || `${mother.nickname || mother.name || UNKNOWN_MOTHER}之女 / 魔族血裔`;
  }

  if (demoted || path === 4) {
    return `${base_title}（铁石心肠/已贬为奴隶）`;
  }
  if (PATH_NAMES[path]) {
    return `${base_title} · 【${PATH_NAMES[path]}】`;
  }
  return base_title;
}

/**
 * 查找某位母亲在城内的魔王之女列表
 * @param {number} mom_cid
 * @returns {number[]}
 */
function find_daughters_of_mother(mom_cid) {
  const list = [];
  if (mom_cid <= 0) return list;
  for (const i of era.getAddedCharacters()) {
    if (i <= 0 || i === mom_cid) continue;
    const is_maou_child = get0(`ex_talent:${i}:2`) > 0;
    if (is_maou_child && maternal_profile(i)?.live === mom_cid) {
      list.push(i);
    }
  }
  return list;
}

/**
 * 幂等同步已册封且未贬奴魔裔王女的顺从度与屈服刻印（新册封与旧档 EVENTLOAD 共用）。
 * - 贬奴路线（cflag:9355 !== 0）或当前反抗刻印 >= 2 时不介入；
 * - 战姬(1)/魔导(2)：清除反抗心(11)/抵抗(34)，顺从(abl:10)与屈服刻印(mark:2)至少 Lv2；
 * - 寝宫侍姬(3)：另清除精神洁癖(378)/虚张声势(380)，顺从与屈服刻印至少 Lv3。
 * @param {number} cid
 * @returns {boolean} 是否命中并执行同步
 */
function sync_crowned_offspring_obedience(cid) {
  if (!cid || cid <= 0) return false;
  if (get0(`ex_talent:${cid}:2`) === 0) return false;
  if (get0(`cflag:${cid}:${SLOT_CHILD_SLAVE_DEMOTED}`) !== 0) return false;
  if (get0(`mark:${cid}:3`) >= 2) return false;
  const path = get0(`cflag:${cid}:${SLOT_CHILD_PATH}`);
  if (path !== 1 && path !== 2 && path !== 3) return false;
  era.set(`talent:${cid}:11`, 0); // 清除反抗心
  era.set(`talent:${cid}:34`, 0); // 清除抵抗
  if (path === 3) {
    era.set(`talent:${cid}:378`, 0); // 清除精神洁癖
    era.set(`talent:${cid}:380`, 0); // 清除虚张声势
    if (get0(`abl:${cid}:10`) < 3) era.set(`abl:${cid}:10`, 3);
    if (get0(`mark:${cid}:2`) < 3) era.set(`mark:${cid}:2`, 3);
  } else {
    if (get0(`abl:${cid}:10`) < 2) era.set(`abl:${cid}:10`, 2);
    if (get0(`mark:${cid}:2`) < 2) era.set(`mark:${cid}:2`, 2);
  }
  return true;
}

/**
 * 魔裔成人离巢洗礼与四路线册封（含亲自赐名与【铁石心肠】贬为奴隶）
 * @param {number} mother
 * @param {number} child
 * @param {(n: number) => number} [rand]
 */
async function run_offspring_baptism_ceremony(
  mother,
  child,
  rand = default_rand,
) {
  const birth = maternal_profile(child);
  const mom_name = birth?.nickname || birth?.name || UNKNOWN_MOTHER;
  let child_name = name_of(child);

  era.drawLine();
  await era.printAndWait(
    `【魔裔成人洗礼与赐名大典 …… ${mom_name}之女「${child_name}」】`,
    { color: '#ffd700' },
  );
  await era.printAndWait(
    `流淌着魔王与${mom_name}血脉的少女在魔宫深处长大成人，今日正式踏入魔界大殿，单膝跪在黑曜石王座前等待${(era.get('talent:0:122') || 0) !== 0 ? '父王' : '母后'}（魔王）的赐名与册封。`,
  );

  // 第一步：赐名仪式（正文不手写 [0]/[1]/[2] 前缀，由引擎自动拼接）
  let naming_done = false;
  while (!naming_done) {
    child_name = name_of(child);
    era.print(
      `当前魔裔姓名：【${child_name}】（血脉：${get_offspring_lineage_title(child) || '魔族王女'}）`,
      { color: '#ffd700' },
    );
    era.printButton(`沿用现在的名字（「${child_name}」）`, 0);
    era.printButton('从魔界皇室名录中重新随机赐名', 1);
    era.printButton('由魔王亲自提笔赐名（手动输入）', 2);
    const n_choice = await era.input();
    if (n_choice === 0) {
      naming_done = true;
    } else if (n_choice === 1) {
      chara_name_random_define(child, -1, rand);
      child_name = name_of(child);
      era.print(`已为她重新拟定名讳：「${child_name}」。确定使用这个名字吗？`);
      era.printButton('确定使用', 0);
      era.printButton('继续重选', 1);
      if ((await era.input()) === 0) {
        naming_done = true;
      }
    } else if (n_choice === 2) {
      era.print('请输入赐予这位魔裔王女的名字（输入 0 取消）：');
      const custom = input_text(await era.input({ useRule: false })).trim();
      if (custom.length > 0) {
        era.set(`callname:${child}:-1`, custom);
        era.set(`callname:${child}:-2`, custom);
        child_name = custom;
        naming_done = true;
      }
    }
  }

  // 第二步：四大培养路线与【铁石心肠】选择
  const money = era_flag.money;
  const already_path = get0(`cflag:${child}:${SLOT_CHILD_PATH}`);
  const path_locked = already_path >= 1 && already_path <= 3;
  const award_key = `cflag:${child}:${SLOT_CHILD_AWARD}`;
  const award = get0(award_key);
  // 旧档路线 4 无法确认是否领过；不补发，也不回扣任何已有奖励。
  const restore_only = path_locked || award === AWARDED ||
    (already_path === 4 && award !== NOT_YET_AWARDED);
  era.drawLine();
  era.print(
    `请决定魔裔王女「${child_name}」的未来命运与培养路线（当前金币：${money} G）：`,
    { color: '#ffd700' },
  );
  if (path_locked) {
    era.print([
      {
        content: ` 　※ ${child_name} 已完成王女路线册封（${get_offspring_lineage_title(child)}），专项属性与赐予装备仅在初次册封时生效。`,
        color: '#88ddff',
      },
    ]);
  } else if (restore_only) {
    era.print('重封仅恢复身份、保护和所选职业，照常收费，不再发放首封属性、技能与装备。');
  }
  era.printButton(
    `魔界战姬/储君教育${path_locked ? '（已完成路线册封）' : restore_only ? '（重封 5,000 G / 圣骑士）' : '（花费 5,000 G ➔ 习得【圣骑士/铁壁/鼓舞】，攻防+12，赐予精良剑甲，前排统帅）'}`,
    1,
    { disabled: path_locked || money < 5000 },
  );
  era.printButton(
    `深渊秘术/魔导教育${path_locked ? '（已完成路线册封）' : restore_only ? '（重封 5,000 G / 魔法师）' : '（花费 5,000 G ➔ 习得【魔法师/魔术/快速学习】，气力上限+500，赐予法杖法袍，高阶法核）'}`,
    2,
    { disabled: path_locked || money < 5000 },
  );
  era.printButton(
    `寝宫侍姬/禁断宠爱${path_locked ? '（已完成路线册封）' : restore_only ? '（重封 3,000 G / 舞娘）' : '（花费 3,000 G ➔ 习得【舞娘/献身的/容易陷落/恋父情结】，初始顺从Lv3、屈服刻印Lv3、好感+200）'}`,
    3,
    { disabled: path_locked || money < 3000 },
  );
  era.printButton(
    '【铁石心肠】贬为阶下囚奴隶（花费 0 G ➔ 剥夺皇女豁免权，打入死牢，彻底解锁处刑/审讯/贩卖！）',
    4,
  );
  era.printButton('暂不册封专项路线（保持自然成长状态）', 0);

  const p_choice = await era.input();
  if ([1, 2, 3].includes(p_choice)) {
    const cost = p_choice === 3 ? 3000 : 5000;
    if (path_locked || era_flag.money < cost) return;
    era_flag.money -= cost;
    apply_child_education(child, p_choice, !restore_only);
    era.set(award_key, AWARDED);
    if (restore_only) {
      await era.printAndWait(`${child_name} 已恢复王女身份与保护，职业已变更，未重复发放首封奖励。`);
      return;
    }
  }
  if (p_choice === 1) {
    era.set(`talent:${child}:118`, 1); // 鼓舞
    sync_crowned_offspring_obedience(child);
    era.add(`cflag:${child}:11`, 12);
    era.add(`cflag:${child}:12`, 12);
    era.add(`cflag:${child}:13`, 12);
    era.add(`cflag:${child}:14`, 12);
    if (get0(`cflag:${child}:550`) <= 0) {
      era.set(`cflag:${child}:550`, 53);
    }
    if (get0(`cflag:${child}:553`) <= 0) {
      era.set(`cflag:${child}:553`, 63);
    }
    await era.printAndWait(
      `「不负${(era.get('talent:0:122') || 0) !== 0 ? '父王' : '母后'}与${mom_name}母亲之名！儿臣定当执掌魔剑，为您踏平人类诸国！」`,
      { color: '#ffd700' },
    );
    await era.printAndWait(
      `${child_name} 被正式册封为【魔界战姬/储君】！获得【圣骑士】【铁壁】【鼓舞】，基础攻防各 +12，顺从与屈服刻印升至至少 Lv2，并披挂魔界剑甲！`,
      { color: '#ffd700' },
    );
  } else if (p_choice === 2) {
    era.set(`talent:${child}:50`, 1); // 快速学习
    sync_crowned_offspring_obedience(child);
    era.add(`maxbase:${child}:1`, 500);
    era.add(`base:${child}:1`, 500);
    if (get0(`cflag:${child}:550`) <= 0) {
      era.set(`cflag:${child}:550`, 55);
    }
    if (get0(`cflag:${child}:553`) <= 0) {
      era.set(`cflag:${child}:553`, 64);
    }
    await era.printAndWait(
      `「深渊的秘典已在儿臣掌中苏醒……${(era.get('talent:0:122') || 0) !== 0 ? '父王' : '母后'}，请尽情驱使我的魔力吧。」`,
      { color: '#ffd700' },
    );
    await era.printAndWait(
      `${child_name} 被正式册封为【深渊秘术/魔导师】！获得【魔法师】【魔术】【快速学习】，气力上限 +500，顺从与屈服刻印升至至少 Lv2，并获赐魔导法杖与法袍！`,
      { color: '#ffd700' },
    );
  } else if (p_choice === 3) {
    era.set(`talent:${child}:73`, 1); // 容易陷落
    era.set(`talent:${child}:141`, 1); // 恋父情结
    sync_crowned_offspring_obedience(child);
    era.add(`cflag:${child}:2`, 200);
    await era.printAndWait(
      `${child_name} 羞红着脸颊，顺从地伏在王座阶前亲吻你的靴尖：「只要能永远留在父亲大人的寝宫里侍奉您……让我做什么都可以……」`,
      { color: '#ff87d7' },
    );
    await era.printAndWait(
      `${child_name} 被册封为【寝宫侍姬/禁断王女】！获得【舞娘】【献身的】【容易陷落】【恋父情结】，顺从升至 Lv3，屈服刻印升至 Lv3，好感度 +200！`,
      { color: '#ffd700' },
    );
  } else if (p_choice === 4) {
    era.set(award_key, restore_only ? AWARDED : NOT_YET_AWARDED);
    era.set(`cflag:${child}:${SLOT_CHILD_PATH}`, 4);
    era.set(`cflag:${child}:${SLOT_CHILD_SLAVE_DEMOTED}`, 1);
    era.set(`ex_talent:${child}:1`, 0);
    era.set(`talent:${child}:134`, 1); // 软弱
    await era.printAndWait(
      `你冷酷地挥了挥手，宣告剥夺 ${child_name} 的魔界王女身份，命卫兵用滚烫的奴隶铁链锁住她娇嫩的脖颈！`,
      { color: '#ff4444' },
    );
    if (mother > 0 && birth?.live === mother) {
      await era.printAndWait(
        `闻讯赶来的母亲 ${mom_name} 哭喊着扑倒在台阶下：「求求您！她也是您的亲生骨肉啊！为什么要把她当成牲畜一样打入死牢……」`,
        { color: '#ff87d7' },
      );
    }
    await era.printAndWait(
      `「${(era.get('talent:0:122') || 0) !== 0 ? '父、父王' : '母、母后'}……为什么……？」${child_name} 绝望地颤抖着被拖入幽暗的地牢。`,
    );
    await era.printAndWait(
      `【铁石心肠】已生效！${child_name} 的皇女保护豁免已被彻底剥夺，现在可以对她执行【地牢审讯】【公开/猎奇处刑】【肉体改造】与【奴隶贩卖】！`,
      { color: '#ff4444' },
    );
  }
}

/**
 * 是否在角色情报界面显示 `[23] 孕育与魔裔血脉` 按钮
 * @param {number} cid
 * @returns {boolean}
 */
function can_open_maternity_and_dynasty_menu(cid) {
  if (cid <= 0 || !era.getAddedCharacters().includes(cid)) return false;
  if ((era.get(`cflag:${cid}:1`) || 0) === 9) return false;
  if (get0(`talent:${cid}:153`) > 0) return true; // 妊娠
  if (get0(`talent:${cid}:154`) > 0) return true; // 育儿中
  if (get0(`ex_talent:${cid}:2`) > 0) return true; // 后代
  if (find_daughters_of_mother(cid).length > 0) return true;
  return false;
}

/**
 * 孕室探望、魔血胎教、哺乳固本、母女同床传承与魔裔路线册封交互主菜单
 * @param {number} cid
 * @returns {Promise<number>} 消耗半日时返回 1，否则返回 0
 */
async function run_maternity_and_dynasty_menu(cid) {
  const name = name_of(cid);
  const is_pregnant = get0(`talent:${cid}:153`) > 0;
  const is_nursing = get0(`talent:${cid}:154`) > 0;
  const is_maou_child = get0(`ex_talent:${cid}:2`) > 0;
  const daughters = find_daughters_of_mother(cid);
  const mom_id = maternal_profile(cid)?.live ?? -1;
  const has_mom_in_castle = mom_id > 0;

  const money = era_flag.money;
  const master_hp = get0('base:0:0');
  const master_mp = chara(0).dungeon.气力;

  era.drawLine();
  era.print(`【魔裔血脉与孕育殿堂 …… ${name}】`, { color: '#ffd700' });
  const lineage = get_offspring_lineage_title(cid);
  if (lineage) {
    era.print(`   血脉谱系：${lineage}`, { color: '#ff87d7' });
  }
  if (daughters.length > 0) {
    era.print(
      `   膝下魔裔王女：${daughters.map((d) => name_of(d)).join('、')}`,
      { color: '#ffd700' },
    );
  }
  era.print(
    `   当前金币：${money} G | 魔王体力/气力：${master_hp}/${master_mp}`,
  );
  era.drawLine();

  if (is_pregnant || is_nursing) {
    era.printButton(
      `温存探望${is_pregnant ? '孕室' : '育儿室'}（耗半日 / 花费 1,000 G ➔ 恭顺/欲情宝珠上升、缓解产期压力）`,
      1,
      { disabled: money < 1000 },
    );
  }
  if (is_pregnant) {
    const baptized = get0(`cflag:${cid}:${SLOT_PRENATAL_BAPTISM}`) === 1;
    era.printButton(
      `魔血胎教/先天洗礼（耗半日 / 花费 10,000 G + 魔王500体力气力 ➔ 胎儿出生直享 Lv+8、攻防+10、上位素质80%遗传）${baptized ? ' [已完成]' : ''}`,
      2,
      {
        disabled:
          baptized || money < 10000 || master_hp <= 500 || master_mp < 500,
      },
    );
  }
  if (is_nursing) {
    const perm_lac = get0(`cflag:${cid}:${SLOT_PERM_LACTATE}`) === 1;
    era.printButton(
      `哺乳期催乳固本（耗半日 / 花费 5,000 G ➔ 亲自品尝母乳温存，断奶后永久保留【母乳体质】与丰满胸围）${perm_lac ? ' [已固本]' : ''}`,
      3,
      { disabled: perm_lac || money < 5000 },
    );
  }

  // 母女同床传承指导：支持从母亲页或女儿页发起
  const can_co_train =
    (is_maou_child && has_mom_in_castle) || daughters.length > 0;
  if (can_co_train) {
    era.printButton(
      '母女同床/侍奉传承指导（耗半日 / 母女各耗400体力 ➔ 女儿技巧+1、侍奉精神+1，母女双获宝珠）',
      4,
    );
  }

  // 魔裔成人册封/重设路线（含【铁石心肠】贬为奴隶）
  if (is_maou_child || daughters.length > 0) {
    era.printButton(
      '魔裔王女赐名与路线册封（战姬 / 魔导 / 寝宫侍姬 / 【铁石心肠】贬为奴隶）',
      5,
    );
  }

  era.printButton('返回角色情报', 0);
  const action = await era.input();
  if (action === 0) {
    return 0;
  }

  // [1] 温存探望孕室/育儿室（耗半日）
  if (action === 1 && (is_pregnant || is_nursing) && money >= 1000) {
    era_flag.money -= 1000;
    era.drawLine();
    const is_love = get0(`talent:${cid}:85`) > 0;
    if (is_pregnant) {
      await era.printAndWait(
        `你带着魔界上等的安神补品来到孕室探望 ${name}，手掌轻轻覆在她隆起的腹肌与胎动之上。`,
      );
      const boss_stg = get0(`cflag:${cid}:9387`);
      if (is_love && BOSS_DYNASTY_LINES[boss_stg]) {
        await era.printAndWait(BOSS_DYNASTY_LINES[boss_stg].visit_preg, { color: '#ff87d7' });
      } else if (is_love) {
        await era.printAndWait(
          `${name} 幸福地依偎在你怀里：「感受到了吗，主人？这孩子在肚子里也那么渴望靠近您呢……」`,
          { color: '#ff87d7' },
        );
      } else {
        await era.printAndWait(
          `${name} 复杂地低头看着隆起的腹部，在你温和的抚慰下渐渐放松了紧绷的神经。`,
        );
      }
    } else {
      await era.printAndWait(
        `你来到育儿室探望正在哺乳的 ${name}，看着她怀中尚在襁褓里的幼女。`,
      );
      const boss_stg = get0(`cflag:${cid}:9387`);
      if (is_love && BOSS_DYNASTY_LINES[boss_stg]) {
        await era.printAndWait(BOSS_DYNASTY_LINES[boss_stg].visit_nurse, { color: '#ff87d7' });
      } else if (is_love) {
        await era.printAndWait(
          `${name} 温柔地擦拭着乳尖溢出的乳汁，眼神满是母性的眷恋：「等这孩子长大，一定会成为您最骄傲的血脉……」`,
          { color: '#ff87d7' },
        );
      }
    }
    era.add(`juel:${cid}:4`, is_love ? 900 : 450); // 恭顺
    era.add(`juel:${cid}:5`, is_love ? 600 : 300); // 欲情
    era.add(`cflag:${cid}:2`, is_love ? 60 : 30);
    era.set('cflag:0:9506', 1);
    try { await require('#/system/quest-bus').quest_state_daily(); } catch (_) {
      log_caught_error('chara/offspring-dynasty:run_maternity_and_dynasty_menu', _);
    }
    await era.printAndWait(
      `探望孕育室完成（消耗半日与 1,000 G）：${name} 的恭顺宝珠、欲情宝珠与好感度显著提升！`,
      { color: '#ffd700' },
    );
    return 1;
  }

  // [2] 魔血胎教·先天洗礼（耗半日）
  if (
    action === 2 &&
    is_pregnant &&
    get0(`cflag:${cid}:${SLOT_PRENATAL_BAPTISM}`) !== 1 &&
    money >= 10000 &&
    master_hp > 500 &&
    master_mp >= 500
  ) {
    era_flag.money -= 10000;
    era.add('base:0:0', -500);
    chara(0).dungeon.气力 = master_mp - 500;
    era.set(`cflag:${cid}:${SLOT_PRENATAL_BAPTISM}`, 1);
    era.drawLine();
    await era.printAndWait(
      `你将 ${name} 安置在黑曜石祭坛中央，划破指尖将精纯的真祖魔血绘满她高高隆起的孕肚，注入澎湃的深渊魔力！`,
      { color: '#ffd700' },
    );
    const boss_stg_2 = get0(`cflag:${cid}:9387`);
    await era.printAndWait(
      BOSS_DYNASTY_LINES[boss_stg_2]
        ? BOSS_DYNASTY_LINES[boss_stg_2].baptism
        : `「唔啊啊啊……肚子里……好烫……孩子正在贪婪地吞噬您的魔血……♡」${name} 浑身泛起潮红，腹中的胎儿发出强劲有力的脉动！`,
      { color: '#ff87d7' },
    );
    era.add(`juel:${cid}:4`, 1200);
    era.add(`juel:${cid}:5`, 1200);
    era.add(`cflag:${cid}:2`, 100);
    era.set('cflag:0:9506', 1);
    try { await require('#/system/quest-bus').quest_state_daily(); } catch (_) {
      log_caught_error('chara/offspring-dynasty:run_maternity_and_dynasty_menu', _);
    }
    await era.printAndWait(
      `【魔血胎教/先天洗礼】大成（消耗半日、10,000 G 与魔王 500 体力/气力）！该胎儿降生时将直接获得：初始等级 +8、基础攻防 +10、体力气力上限 +400，且父母上位素质遗传率提升至 80%！`,
      { color: '#ffd700' },
    );
    return 1;
  }

  // [3] 哺乳期催乳固本（耗半日）
  if (
    action === 3 &&
    is_nursing &&
    get0(`cflag:${cid}:${SLOT_PERM_LACTATE}`) !== 1 &&
    money >= 5000
  ) {
    era_flag.money -= 5000;
    era.set(`cflag:${cid}:${SLOT_PERM_LACTATE}`, 1);
    era.set(`talent:${cid}:130`, 1); // 母乳体质
    era.drawLine();
    await era.printAndWait(
      `你用 5,000 G 魔界催乳灵药为处于哺乳期的 ${name} 温养乳腺，并亲自将她丰满滚烫的乳房拥入怀中吸吮品尝。`,
    );
    await era.printAndWait(
      `「嗯唔……要是连主人都这么吸的话……乳汁要止不住了呀……♡」${name} 羞喘着捧起胀满甘甜乳汁的双乳任你享用。`,
      { color: '#ff87d7' },
    );
    era.add(`exp:${cid}:54`, 15); // 喷乳经验
    era.add(`juel:${cid}:14`, 1500); // 快Ｂ
    era.add(`juel:${cid}:4`, 1000); // 恭顺
    era.add(`cflag:${cid}:2`, 80);
    era.set('cflag:0:9506', 1);
    try { await require('#/system/quest-bus').quest_state_daily(); } catch (_) {
      log_caught_error('chara/offspring-dynasty:run_maternity_and_dynasty_menu', _);
    }
    await era.printAndWait(
      `【哺乳期催乳固本】完成（消耗半日与 5,000 G）！${name} 即使未来育儿期结束断奶，也将永久保留【母乳体质】与丰满胸围，不再缩水消退！`,
      { color: '#ffd700' },
    );
    return 1;
  }

  // [4] 母女同床·侍奉传承指导（耗半日）
  if (action === 4 && can_co_train) {
    let target_mom = cid;
    let target_child = -1;
    if (is_maou_child && has_mom_in_castle) {
      target_mom = mom_id;
      target_child = cid;
    } else if (daughters.length === 1) {
      target_child = daughters[0];
    } else if (daughters.length > 1) {
      era.print('请选择要一同召唤侍奉的魔裔王女：');
      daughters.forEach((d, idx) => {
        era.printButton(name_of(d), idx + 1);
      });
      era.printButton('取消', 0);
      const sel = await era.input();
      if (sel <= 0 || sel > daughters.length) return 0;
      target_child = daughters[sel - 1];
    }

    if (target_child <= 0) return 0;
    const mom_hp = get0(`base:${target_mom}:0`);
    const child_hp = get0(`base:${target_child}:0`);
    if (mom_hp <= 450 || child_hp <= 450) {
      await era.printAndWait(
        `母女双方体力均需高于 450 方可进行同床侍奉传承（当前 ${name_of(target_mom)}:${mom_hp} / ${name_of(target_child)}:${child_hp}）。`,
      );
      return 0;
    }

    era.add(`base:${target_mom}:0`, -400);
    era.add(`base:${target_child}:0`, -400);
    era.add(`cflag:${target_child}:${SLOT_DYNASTY_CO_TRAIN}`, 1);

    const m_name = name_of(target_mom);
    const c_name = name_of(target_child);
    era.drawLine();
    await era.printAndWait(
      `【母女同床/侍奉传承 …… ${m_name} & ${c_name}】`,
      { color: '#ff87d7' },
    );
    await era.printAndWait(
      `你在魔王寝宫的软榻上同时召见了 ${m_name} 与她的亲生女儿 ${c_name}。相貌既有七分神似又带着少女青涩的母女二人，并肩跪伏在你的双膝之间。`,
    );
    const mom_boss_stg = get0(`cflag:${target_mom}:9387`);
    await era.printAndWait(
      BOSS_DYNASTY_LINES[mom_boss_stg]
        ? BOSS_DYNASTY_LINES[mom_boss_stg].co_train
        : `「看好了，${c_name}……想要让父亲大人（主人）感到愉悦，嘴唇和舌尖要这样温柔地含住……」${m_name} 耳根通红却无比认真地握着女儿的手，亲自示范着侍奉的技巧。`,
      { color: '#ff87d7' },
    );
    await era.printAndWait(
      `「唔……像母亲大人这样吗……？」${c_name} 羞涩地模仿着母亲的动作，母女二人温热交错的吐息与柔软的肌肤紧紧贴合在一起，令寝宫内溢满了背德而靡丽的馨香。`,
      { color: '#ff87d7' },
    );

    if (get0(`abl:${target_child}:12`) < 5) {
      era.add(`abl:${target_child}:12`, 1); // 技巧
    }
    if (get0(`abl:${target_child}:16`) < 5) {
      era.add(`abl:${target_child}:16`, 1); // 侍奉精神
    }
    era.add(`exp:${target_mom}:21`, 10); // 侍奉快乐经验
    era.add(`exp:${target_child}:21`, 15);
    era.add(`juel:${target_mom}:4`, 900); // 恭顺
    era.add(`juel:${target_mom}:5`, 900); // 欲情
    era.add(`juel:${target_child}:4`, 1000); // 恭顺
    era.add(`juel:${target_child}:7`, 1200); // 习得
    era.add(`cflag:${target_mom}:2`, 60);
    era.add(`cflag:${target_child}:2`, 80);

    era.set('cflag:0:9506', 1);
    try { await require('#/system/quest-bus').quest_state_daily(); } catch (_) {
      log_caught_error('chara/offspring-dynasty:run_maternity_and_dynasty_menu', _);
    }
    await era.printAndWait(
      `母女同床传承完成（消耗半日，母女各耗 400 体力）：${c_name} 的【技巧】与【侍奉精神】提升了！母女双双获得大量恭顺、欲情与习得宝珠！`,
      { color: '#ffd700' },
    );
    return 1;
  }

  // [5] 魔裔王女赐名与路线册封
  if (action === 5 && (is_maou_child || daughters.length > 0)) {
    let target_child = cid;
    let target_mom = mom_id;
    if (!is_maou_child && daughters.length > 0) {
      if (daughters.length === 1) {
        target_child = daughters[0];
        target_mom = cid;
      } else {
        era.print('请选择要举行册封或更改路线的魔裔王女：');
        daughters.forEach((d, idx) => {
          era.printButton(
            `${name_of(d)}（${get_offspring_lineage_title(d)}）`,
            idx + 1,
          );
        });
        era.printButton('取消', 0);
        const sel = await era.input();
        if (sel <= 0 || sel > daughters.length) return 0;
        target_child = daughters[sel - 1];
        target_mom = cid;
      }
    }
    await run_offspring_baptism_ceremony(target_mom, target_child);
    era.set('cflag:0:9506', 1);
    try { await require('#/system/quest-bus').quest_state_daily(); } catch (_) {
      log_caught_error('chara/offspring-dynasty:run_maternity_and_dynasty_menu', _);
    }
    return 0;
  }

  return 0;
}

module.exports = {
  BOSS_DYNASTY_LINES,
  SLOT_DYNASTY_CO_TRAIN,
  SLOT_PERM_LACTATE,
  can_open_maternity_and_dynasty_menu,
  find_daughters_of_mother,
  get_offspring_lineage_title,
  run_maternity_and_dynasty_menu: (...args) => with_scene(SCENE.HAREM, () => run_maternity_and_dynasty_menu(...args)),
  run_offspring_baptism_ceremony,
  sync_crowned_offspring_obedience,
};
