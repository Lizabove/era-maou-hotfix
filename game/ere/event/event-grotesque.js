/**
 * @file 猎奇处刑（issue #348 + v0.6.3 扩充赤铜牛/人格排泄/剥皮皮物与斩首刑精修及恋慕求救剧场）。
 */

'use strict';

const era = require('#/era-electron');
const { grotesque_koujo } = require('#/kojo/kojo-system');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const era_flag = require('#/era-utils/era-flag');
const { chara_callname } = require('#/utils/callname-utils');
const {
  apply_prestige,
  archive_fate,
  dispose_character,
  get,
} = require('#/event/event-execution-common');
const {
  play_execution_persona_prelude,
} = require('#/event/execution-persona-theater');
const { video_maturo } = require('#/system/stronghold/sell-video');

function default_rand(n) {
  return Math.floor(Math.random() * n);
}

const ENDINGS = [
  {
    fate: '人棍',
    lines: [
      '四肢被固定住的{name}被怪物们狠狠地凌虐之后',
      '四肢被一根一根地切下，喂给了下级怪物们了',
      '{name}就这样被放置直到失血死为止了。',
      '{name}之后被漂亮地剥制后，摆在了魔王的大宫殿里当装饰了……',
    ],
    beloved: '你十分疼爱地抚摸着被剥制后的{name}的脸颊……',
  },
  {
    fate: '活体饲料',
    lines: [
      '四肢被固定住的{name}被怪物们活生生地剖开了腹部',
      '肝脏还有肾脏都被怪物们互相争夺吃掉了，只留下维持生命的脏器而已',
      '{name}虽然暂时还活着……不过在短暂地挣扎中力竭了……',
    ],
    beloved: '你将{name}的尸体漂亮地剥制后，挂在了你的房间里当装饰了……',
  },
  {
    fate: '身首异处',
    lines: [
      '被固定在断头台木枷上的{name}，下半身正被饥渴的怪物们粗暴地轮番侵犯着……',
      '随着行刑官松开绞盘，沉重的寒铁铡刀带着刺耳的呼啸声轰然落下！',
      '在身体因为断颈神经反射而剧烈夹紧，达到最后一次绝顶高潮的瞬间，{name}美丽的头颅滚落进了刑台下的藤篮之中……',
    ],
    beloved:
      '{name}被干净利落切下来的脑袋还残留着潮红与泪痕，被泡在了充满福尔马林液体的水晶罐子里永久珍藏起来了……',
  },
  {
    fate: '红烧肉',
    lines: [
      '被实行火烧刑的{name}被火焰抱住了……',
      '变成黑炭的{name}的尸体被挂在了地下城入口处了',
    ],
    beloved: '在火焰中的听到了{name}不停地哭着求救的叫声……',
  },
  {
    fate: '肉类',
    seal: '在{name}的身上刻下封印所有力量的烙印后、被执行了食肉刑……',
    lines: [
      '用魔法将其身体的痛感变成快感后，怪物们将{name}的身体大卸八块了……',
      '最后{name}的脑袋被怪物们分食之后，{name}才咽下了最后一口气……',
    ],
    beloved: [
      '「明明……明明……胸部被怪物们吃着……但是好舒服啊……啊呜……呃……嗯哼呜呜」',
      '{name}好像已经坏掉了的样子……',
    ],
  },
  {
    fate: '低级幽灵',
    lines: [
      '{name}被施加了死灵化的诅咒……',
      '因为诅咒而变成低级死灵的{name}发出了怪异的叫声……',
      '{name}再也不能转生了，成为了地下城里的又一只游魂野鬼……',
    ],
    beloved: [
      '「啊啊啊……这样就能……一直跟你、一直一直在一起了～……好、好、好高高高高兴兴兴兴兴兴……」',
      '{name}好像对你的身体十分地眷恋而四处徘徊着……',
    ],
  },
  {
    fate: '丧尸奴隶',
    lines: [
      '{name}被施加了僵尸化的诅咒……',
      '变成僵尸后的{name}进行着扩张地下城的工作……',
      '变成永远的奴隶的{name}将会成为你的力量的基石吧。',
    ],
    beloved: [
      '「啊呜……呜……胸部……腐烂掉了……要被……要被那位大人讨厌了……嫌要被讨厌了……」',
      '{name}的嘴边不停地掉落着扭动着的蠕虫的同时喃喃自语着……',
    ],
  },
  {
    fate: '铜牛哀歌',
    seal: '在{name}的身上刻下封印所有力量的烙印后，将赤裸的她锁进了镌刻共鸣魔纹的【赤铜公牛】腹腔之中……',
    lines: [
      '随着铜牛腹下点燃幽绿的魔界慢火，密闭的黄铜内壁迅速变得滚烫，{name}在狭小的黑暗中疯狂拍打扭动着身躯……',
      '铜牛胸腔内特制的扩音簧管，将{name}凄厉绝望的哭喊与因热力催情药而发出的淫靡喘息，尽数转化为低沉恢弘的号角声回荡在整个魔王城上空……',
      '当号角声终于化作最后一声细不可闻的呜咽时，打开的铜牛腹中只余下一具散发着奇异肉香的焦红躯壳。',
    ],
    beloved: [
      '「好烫……魔王大人……听得见我的声音吗……就算变成号角里的灰烬，我也一直在为您歌唱呀……」',
      '从铜牛鼻孔喷出的最后一缕白烟，仿佛还在依恋地缠绕着你的指尖……',
    ],
  },
  {
    fate: '排泄空壳',
    seal: '在{name}身上刻下封印烙印后，魔医将连通洗脑水银槽的粗大软管同时插进了她的颅顶法阵与后庭深处……',
    lines: [
      '伴随高压魔界灌肠液的狂暴冲刷与电击催情，{name}引以为傲的剑技、神圣信仰、矜持记忆乃至自己姓甚名谁，都在一次次失禁般的剧烈高潮与排泄中被强行冲刷出体外……',
      '「啊……哈啊……名字……想不起来了……脑子、连同尊严一起被排泄干净了……❤」',
      '历经整整十二个时辰的人格排泄，彻底失去一切心智与生命体征的{name}，最终变成了一具嘴角流涎，只会本能抽搐的空壳标本。',
    ],
    beloved: [
      '即便所有的记忆与人格都被冲刷殆尽，{name}空洞的瞳孔深处，却依然残留着望向你时的最后一抹痴迷……',
    ],
  },
  {
    fate: '极品皮物',
    seal: '在{name}身上刻下锁魂定颜烙印后，魔界剥皮师持薄如蝉翼的魔力手术刀走上了刑台……',
    lines: [
      '在保鲜秘术的维持下，{name}那一身雪白细腻、还带着处子温热与弹性的完整肌肤，被毫发无损地从颤抖的肉体上整张剥离了下来……',
      '经过魔界炼金鞣制与淫纹刺绣，{name}的肌肤被精工细作成了一件触感宛若活人般温润的【魔王王座软垫与等身皮囊礼服】（博物馆展品+1）！',
    ],
    beloved: [
      '「能变成包裹着魔王大人的皮衣……每时每刻贴着您的肌肤……这是我最幸福的归宿了……」',
      '每当你坐上那张温润柔软的王座软垫时，似乎还能感受到{name}温柔环抱你的体温……',
    ],
  },
];

function format_line(line, name) {
  return line.replaceAll('{name}', name);
}

async function grotesque(cid, rand_n = default_rand) {
  if (cid === 0) return 0;
  // 十项猎奇处刑按钮（0~6 原版 + 7~9 v0.6.3 新增玩家点名刑罚）
  [
    '四肢切断刑',
    '内脏凌辱刑',
    '斩首刑（断头台）',
    '火烧刑',
    '食肉刑',
    '死灵化',
    '僵尸化',
    '赤铜牛炙刑（法拉里斯铜牛）',
    '人格排泄刑（洗脑灌肠崩坏死）',
    '剥皮制革刑（极品皮物加工）',
  ].forEach((label, index) => era.printButton(label, index));
  era.println(); // 空行：选项块结束，与输入提示隔开
  let result;
  do {
    result = await era.input({ useRule: false });
  } while (result < 0 || (result >= 10 && result !== 100));
  if (result === 100) {
    game.event.犬射精或处刑口上 = -1;
    return 0;
  }

  // 【v0.6.3】三段式身份演出与恋慕奴隶【刀下留人 / 铁石心肠】临刑裁决
  if ((era.get('cflag:0:9349') || 0) === 0) {
    const prelude_res = await play_execution_persona_prelude(cid, '猎奇处刑');
    if (prelude_res.spared) {
      game.event.犬射精或处刑口上 = -2;
      return 1;
    }
  }

  era_flag.target = cid;
  apply_prestige(cid);
  game.event.猎奇处刑口上 = result;
  // 猎奇处刑口上（grotesque_koujo，#403 收到分发入口）
  await grotesque_koujo(cid, result, rand_n);
  // 口上可改写 TFLAG:530；下面在调用后读取。
  result = game.event.猎奇处刑口上;

  const name = chara_callname(cid);
  const ending = ENDINGS[result] || ENDINGS[0];
  const prelude = get(`talent:${cid}:85`)
    ? `${name}就这样不知道为什么会被处刑的情况下，怜爱地叫着你的名字请求着原谅。然而${chara_callname(0)}却`
    : '';
  await era.printAndWait(
    `${prelude}${format_line(ending.seal || '在{name}的身上刻下了封印所有力量的烙印', name)}`,
  );
  for (const line of ending.lines) {
    await era.printAndWait(format_line(line, name));
  }
  const beloved = ending.beloved;
  if (get(`talent:${cid}:85`) && beloved) {
    for (const line of Array.isArray(beloved) ? beloved : [beloved]) {
      await era.printAndWait(format_line(line, name));
    }
  }
  if (result === 9) {
    game.event.装饰品数 += 1;
  }
  era.println(); // 空行：处刑叙述结束，与后续结算隔开
  era.print('到手的勇者之力以勋章的形式保留下来了');
  era.print('勋章经验+1');
  chara(0).event.勋章经验 += 1;

  era.set('tstr:30', `【猎奇处刑】${name}的${ending.fate}`);
  video_maturo(cid);

  try {
    const res = require('#/system/stronghold/maou-cult').report_execution_preach(cid, 'grotesque');
    if (res && res.eff_score > 0) {
      era.print(
        `【${res.cult_name} · 猎奇神罚布道${res.is_sacred ? '（破圣×2）' : ''}】传教度+${res.eff_score}，畏怖+${res.eff_dread}${res.god_name ? `，${res.god_name}动摇+${res.god_dmg}` : ''}${res.attenuated ? '（已触及当日处刑软上限，超出按 25% 折算）' : ''}`,
        { color: '#ffb8b8' },
      );
      for (const n of res.notes) era.print(n, { color: '#ffd27d' });
    }
  } catch (_) {}

  archive_fate(cid, ending.fate);
  return dispose_character(cid, {
    experience_message: (experience) =>
      `《吸收了被封印的勇者之力后你获得了${experience}的经验值！》`,
  });
}

module.exports = { grotesque };
