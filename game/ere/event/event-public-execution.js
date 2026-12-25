/**
 * @file 公开处刑（issue #348 + v0.6.3 扩充穿刺刑/石刑/车裂刑与三段式恋慕求救剧场）。
 */

'use strict';

const era = require('#/era-electron');
const { search_family } = require('#/chara/chara-family');
const { public_exucution_koujo } = require('#/kojo/kojo-system');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const era_flag = require('#/era-utils/era-flag');
const { chara_callname } = require('#/utils/callname-utils');
const {
  apply_prestige,
  archive_fate,
  dispose_character,
  get,
  she,
} = require('#/event/event-execution-common');
const {
  play_execution_persona_prelude,
} = require('#/event/execution-persona-theater');

function default_rand(n) {
  return Math.floor(Math.random() * n);
}

async function public_execution(cid, rand_n = default_rand) {
  if (cid === 0) return 0;
  const family_id = search_family(cid);
  // 六项公开处刑选项（0~2 原版 + 3~5 v0.6.3 新增玩家点名刑罚）
  era.printButton('凌辱刑', 0);
  era.printButton('绞刑（淫行悬挂）', 1);
  era.printButton('魂粉碎', 2);
  era.printButton('穿刺刑（枪决/魔枪贯体）', 3);
  era.printButton('石刑（乱石裁决）', 4);
  era.printButton('车裂刑（魔兽分尸）', 5);
  era.println(); // 空行

  let result;
  do {
    // 保留 useRule: false 以留住被注释掉的 `[100] 算了`。
    result = await era.input({ useRule: false });
  } while (result < 0 || (result >= 6 && result !== 100));
  if (result === 100) {
    game.event.犬射精或处刑口上 = -1;
    return 0;
  }

  // 【v0.6.3】三段式身份演出与恋慕奴隶【刀下留人 / 铁石心肠】临刑裁决（自动处刑回合窗口内不弹交互赦免以免中断回合结算）
  if ((era.get('cflag:0:9349') || 0) === 0) {
    const prelude_res = await play_execution_persona_prelude(cid, '公开处刑');
    if (prelude_res.spared) {
      game.event.犬射精或处刑口上 = -2;
      return 1;
    }
  }

  era_flag.target = cid;
  apply_prestige(cid);
  game.event.公开处刑口上 = result;
  // 公开处刑口上（public_exucution_koujo，#403 收到分发入口）
  await public_exucution_koujo(cid, result, rand_n);
  // 口上可改写 TFLAG:520；下面在调用后读取。
  result = game.event.公开处刑口上;

  const name = chara_callname(cid);
  let fate;
  if (result === 0) {
    const prelude = get(`talent:${cid}:85`)
      ? `${name}不知道自己为什么要被推上公开处刑台，不停地高叫着你的名字，请求饶恕。`
      : '';
    await era.printAndWait(
      `${prelude}但${chara_callname(0)}依然给${name}烙上了封锁所有力量的封印。`,
    );
    era.print('直到玩坏为止，让地下城里的怪物们随意地凌辱，');
    await era.printAndWait('为了一时的娱乐而被公开处刑了。');
    if (get(`talent:${cid}:85`)) {
      await era.printAndWait(`${name}的尸体，作为祭品被怪物郑重地奉献给你了。`);
    }
    era.println();
    fate = '凌辱致死';
  } else if (result === 1) {
    const prelude = get(`talent:${cid}:85`)
      ? `${name}不知道自己为什么要被套上绞刑索，流着泪不停呼唤着你的名字，祈求最后一眼怜悯。`
      : '';
    await era.printAndWait(
      `${prelude}但${chara_callname(0)}依然给${name}烙上了封锁所有力量的封印，`,
    );
    await era.printAndWait('在地下城的大街上，全裸地被高高吊起来了。');
    await era.printAndWait('脖子上挂着一块【违逆魔王的淫乱败犬！】的木牌，');
    await era.printAndWait(
      get(`talent:${cid}:122`)
        ? '嘴巴和肛门，都被涂满媚药的巨大假阳具残酷地贯穿了。'
        : '私处和肛门，都被涂满媚药的巨大假阳具残酷地贯穿了。',
    );
    await era.printAndWait(
      `随着脚下踏板撤去，窒息的痛苦与体内假阳具的剧烈震动同时爆发，${name}在漫长的痉挛与失禁中咽下了最后一口气。`,
    );
    if (get(`talent:${cid}:85`)) {
      await era.printAndWait(
        `${name}的尸体，被悬挂示众三天之后，${chara_callname(0)}亲自将${she(cid)}火化了。`,
      );
    }
    era.println();
    fate = '淫行悬挂';
  } else if (result === 3) {
    await era.printAndWait(
      `封印了${name}的力量之后，魔物卫兵将赤裸的${she(cid)}高高架起在魔王城正门的尖刺刑柱之上。`,
    );
    await era.printAndWait(
      `涂满催情麻痹脂的巨型黑铁魔枪对准${she(cid)}的下体缓缓刺入，顺着剧烈抽搐的内壁一路向上贯穿！`,
    );
    await era.printAndWait(
      `「啊啊啊啊——！」凄厉而又夹杂着诡异快感的悲鸣响彻城门，${name}被魔枪高高挑在半空，在漫长的失血与神经痉挛中迎向了终焉。`,
    );
    if (get(`talent:${cid}:85`)) {
      await era.printAndWait(
        `即便身体已被黑铁长枪彻底贯穿，${name}临死前凝固的视线依然痴痴地望着你王座的方向……`,
      );
    }
    era.println();
    fate = '穿刺枪花';
  } else if (result === 4) {
    await era.printAndWait(
      `被剥光衣物的${name}被半埋在魔界中央广场的石坑之中，只露出赤裸的上半身与绝望的面庞。`,
    );
    await era.printAndWait(
      `随着行刑令下，四周狂热的魔族暴徒与堕落俘虏纷纷捡起沉重的棱角魔石，伴着下流的哄笑声朝${she(cid)}狠狠砸去！`,
    );
    await era.printAndWait(
      `原本娇嫩雪白的肌肤与傲人的胸乳在密集的乱石击打下绽开道道血花，神圣与骄傲在轰鸣的石雨中被彻底砸入泥泞。`,
    );
    if (get(`talent:${cid}:85`)) {
      await era.printAndWait(
        `在被乱石彻底掩埋的最后一刻，${name}依然用尽最后的力气吐出对你的爱语……`,
      );
    }
    era.println();
    fate = '碎玉罪囚';
  } else if (result === 5) {
    await era.printAndWait(
      `五条烧红的魔界黑铁锁链分别死死扣住了${name}的四肢与纤细的脖颈，锁链的另一端拴在五头狂暴的地狱双角魔马身上。`,
    );
    await era.printAndWait(
      `随着驯兽师狠狠挥下长鞭，五头魔马咆哮着朝五个截然相反的方向狂奔而出！`,
    );
    await era.printAndWait(
      `骨骼寸寸脱臼的脆响与撕心裂肺的惨叫在广场上空炸裂，${name}引以为傲的躯体在恐怖的巨力拉扯下化作了漫天血雾与残花。`,
    );
    if (get(`talent:${cid}:85`)) {
      await era.printAndWait(
        `散落在刑场上的残破花瓣，被侍从小心翼翼地收集进琉璃瓮中献到了你的案头……`,
      );
    }
    era.println();
    fate = '血沫残花';
  } else {
    await era.printAndWait(
      `封印了${name}的力量之后，将${she(cid)}的四肢锁上。`,
    );
    await era.printAndWait(
      `在咒术师的咏唱下，有一只白色的球状灵魂从${she(cid)}不停挣扎的身体里被吸出来了。`,
    );
    await era.printAndWait(
      `${chara_callname(0)}随意地一伸手，把那灵魂捏碎啦！`,
    );
    await era.printAndWait(
      '这光景，以【违逆魔王的勇者】为题，在全地下城里直播。',
    );
    const fates = [
      ['被魔界的锻造工所回收，作为武具的材料，被加工利用了。', '武具的素材'],
      ['被魔界的魔法公会所回收，作为实验用的人偶。', '实验人形'],
      ['被某个军官所回收，作为人肉充气娃娃用了。', '人肉充气娃娃'],
      ['被喜欢百合的淫魔所回收，作为使魔用了。', '淫魔的使魔'],
      ['被隐居的老魔法师所回收，作为自己新的身体用了。', '魔法师的肉体'],
      ['被魔界的厨师所回收，作为特别菜色用了。', '食材'],
      ['被魔术学院所回收，作为人体实验的材料用了。', '人体实验的素材'],
      ['被奇妙的组织领走了，成为了他们可疑信仰的降神傀儡。', '降神的傀儡'],
      ['被下级怪物们分食了。', '怪兽口粮'],
      ['被下级怪物们分食了。', '怪兽口粮'],
    ];
    const [ending, selected_fate] = fates[rand_n(10)];
    await era.printAndWait(`失去灵魂的${name}的身体，${ending}`);
    fate = selected_fate;
  }

  chara(0).event.勋章经验 += 1;
  era.print('得到了用勇者力量形成的勋章');
  era.print('勋章经验+1');
  try {
    const res = require('#/system/stronghold/maou-cult').report_execution_preach(cid, 'public');
    if (res && res.eff_score > 0) {
      era.print(
        `【${res.cult_name} · 公开血祭布道${res.is_sacred ? '（破圣×2）' : ''}】传教度+${res.eff_score}，畏怖+${res.eff_dread}${res.god_name ? `，${res.god_name}动摇+${res.god_dmg}` : ''}${res.attenuated ? '（已触及当日处刑软上限，超出按 25% 折算）' : ''}`,
        { color: '#ffb8b8' },
      );
      for (const n of res.notes) era.print(n, { color: '#ffd27d' });
    }
  } catch (_) {}
  if (family_id >= 0) era.set(`cstr:${family_id}:5`, fate);
  archive_fate(cid, fate);
  return dispose_character(cid, {
    experience_message: (experience) =>
      `《封印把勇者的力量吸收了，你获得了${experience}的经验值！》`,
  });
}

module.exports = { public_execution };
