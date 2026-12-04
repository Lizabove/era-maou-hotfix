/**
 * @file 《魔王调教典》专属专有名词、素质与指令悬停解析器。
 * 将教程文本自动解析为带 HTML 悬停 title 提示框的 PrintedSpan 数组。
 */

'use strict';

const {
  TALENT_HELP,
  TALENT_ALIAS,
  ABILITY_HELP,
  MARK_HELP,
  STATUS_HELP,
  ITEM_HELP,
  COMMAND_DESC,
  UI_HELP,
} = require('#/data/hover-descriptions');

/** 教程核心术语百科词条表 */
const CONCEPT_HELP = {
  '顺从': '决定服从度、打工积极性上限与战场统帅加成。',
  '欲望': '决定发情烈度，也拉高战技与绝顶欲情产出。',
  '技巧': '决定调教手法与口手侍奉的快感产出效率。',
  '侍奉精神': '主动伺候人的意愿，影响奉仕实行值与护主减伤。',
  '百合气质': '同性亲昵接纳度，影响双人侍奉与助手同场表现。',
  '施虐属性': '支配折磨他人的倾向，影响进攻气场与SM表现。',
  '受虐属性': '在苦痛与羞耻中感受快感的倾向。',
  '反抗刻印': '对调教的抗拒心理，未消掉前无法达成爱慕或淫乱。',
  '屈服刻印': '身心认输的烙印，等级越高越容易听从指令。',
  '痛苦刻印': '受创留下的剧痛记忆，能压低抗拒心。',
  '快感刻印': '身体记住绝顶欢愉的烙印，助力推动陷落。',
  '实行值': '衡量对象当下有多愿意配合某条调教动作的分数。',
  '否定宝珠': '结算时由反感、不快与抑郁汇总，会抵消正面宝珠。',
  '口部宝珠': '接吻、口交等口舌玩法产出，用于升级口部感觉。',
  '局部宝珠': '在实验室自定义癖好部位后，专门调教该部位产出。',
  '好感度': '对你的亲近与信赖度，是推进个人纯爱线的关键。',
  '满月之夜': '每14天一轮的双周满月3天窗口，人狼/吸血鬼战力×1.50，兽耳/兽人·魔兽从者×1.25，法系淫乱留城可享安息日宝珠。',
  '初夜': '处女心软陷落且意愿足够时，深夜会主动献身。',
  '异常经验': '经历过激或非常规改造与玩法后留下的特殊印记。',
  '调教加速器': '实验室内的快捷通道，可花钱消反抗或派助手带训。',
  '职种适正': '每人擅长的打工工种倍率不同，干对口活赚得最多。',
  '魔王霸权天赋': '魔王页四的三大天赋分支，同阶两个流派二选一互斥锁定，如需重配需花5000G洗点。',
  '魔王霸权点数': '打通主线和远征首领拿到的天赋点，上限十二点。',
  '牢房审讯': '在内殿针对俘虏软肋攻心破防，不进调教房也能减反抗。',
  '敌情弱点密函': '用于审讯室免大额费攻心，或战前拆阅削弱对面主将。',
  '魔裔王女': '魔王与伴侣诞生的子代，哺育满五天可册封入城服役。',
  '转职': '等级与陷落达标后可就职八大恶堕阶职，五十级开放上位职。',
  '气力超载': '调教使对方绝顶时吸取精气，能突破上限把气力灌到超载。',
  '一人一岗': '同一名角色在同一时间只能守塔，打工或干一件城防杂务。',
  '淫魔精粹': '同场调教绝顶三次凝结的珍材，能在宝库兑换属性。',
  '月光魔草': '药草温室与人间界朝贡产出，用于炼制精力与催情药。',
  '催情花蜜': '药草温室与精灵界朝贡产出，用于高阶催淫调合。',
  '深渊魔晶': '魔晶矿脉产出，用于炼金大釜点金与高阶打造。',
  '秘银矿簇': '矿脉与龙山朝贡产出，用于锻造高阶兵器护甲。',
  '黄金树液': '蜜酒庄园产出，蕴含充沛生机的炼金高阶原料。',
  '星辉以太核': '以太灵泉与天界朝贡产出，驱动顶阶大釜炼金。',
  '迎击防线教条': '在地下城设置诱敌放行，先榨干勇者金币再关门抓人。',
  '圣灵骑士堡垒': '四座高难要塞，只能派遣调教成型的部下单挑突破。',
  '向着世界之外': '平定人间界后解锁的十阶梯异界远征，生擒首领常驻内政一阶光环，陷落后战斗二阶须本人出战或设为城内待机军师生效。',
  '魔界威权等级锁': '限制等级上限的阶段锁，攻破四界关隘与王都可解锁。',
  '等级锁': '限制等级上限的阶段锁，攻破四界关隘与王都可解锁。',
  '残余封印': '魔王苏醒后压制己方战力上限的枷锁，攻破四界关隘与王都即可层层解开。',
  '力量枷锁': '魔王苏醒后压制己方战力上限的枷锁，攻破四界关隘与王都即可层层解开。',
  '魔玉': '点亮成就与名鉴凝结的跨世结晶，开启下一轮回时可在功勋商店兑换特权。',
  '好感测定仪': '道具商店出售的情报器具，购入后可查看各角色好感度、压力与总进度表。',
  '灵材百炼': '在炼金工坊将多余灵材熔炼为淫魔精粹与永久属性丹药的功能。',
  '审讯室': '位于审讯/内殿中，可针对俘虏弱点攻心消减反抗刻印。',
  '破城全军升阶犒赏': '首破关隘时全军直接连升数级并立刻回满体气。',
  '全军升阶犒赏': '首破关隘时全军直接连升数级并立刻回满体气。',
  '双阶权能': '远征首领生擒即常驻生效内政一阶权能，陷落后解锁的战斗二阶权能须本人出战或设为城内待机军师方可生效。',
  '双阶机制权能': '远征首领生擒即常驻生效内政一阶权能，陷落后解锁的战斗二阶权能须本人出战或设为城内待机军师方可生效。',
  '攻城器械': '学会工程知识后造出的四种攻城装备，能破甲增伤省气力。',
  '工程知识': '在商店购买解锁攻城器械店，菲娅研究和克拉拉可打折。',
  '破城冲车': '大幅抬高每次出兵攻城进度，强破要塞还能减少战损。',
  '魔导投石机': '按比例增幅单次攻城成果，开战前还能轰碎守将防御。',
  '弑神破界弩': '专克后几界城防的弩炮，交战每回合白劈破甲真实伤害。',
  '次元远征飞艇': '显著省下远征推进耗气，并在每轮首层额外再送一道赐福。',
  '战利品软上限': '单次出兵掠夺超额金币时会折算衰减，克拉拉能抬高阈值。',
  '魔攻': '无视部分物理护甲的魔力攻击，专克高防重甲目标。',
  '坚固': '大幅削减所受物理与常规伤害，提升前排硬抗生存力。',
  '圣盾': '开战或触发时撑起防护屏障，直接抵挡一次高额伤害。',
  '2连击': '单次出手连续发动两次攻击，高频压低敌方体力与士气。',
  '先攻': '无视常规速度差抢先出手，率先压制敌方状态。',
  '荆棘': '受到近战或直接攻击时反弹部分伤害，令高攻敌人自损。',
  '蚀心': '攻击附带精神侵蚀，额外削减敌方气力与斗志。',
  '破甲': '攻击穿透并削弱敌方护甲防御，放大后续斩杀伤害。',
  '复仇': '受击或己方承压后反手爆发增伤，越挨打反击越狠。',
  '嗜血': '造成伤害的同时汲取生机回复自身体力，强化持久续航。',
  '背水': '自身体力越低攻击爆发越高，绝境翻盘的核心爆发特性。',
  '死志': '濒临倒下时迸发最后战意，强撑致命一击或打出搏命反杀。',
  '七日周结算': '每7天触发一次帝国周结算，汇总四界税贡与总督府稳态，并刷新地下城周刷橙品传奇勇者。',
  '战前整备': '出征强敌前的快捷备战页，支持快捷换装、指派1名城内待机远征二阶军师与购买一次性战备耗材。',
  '围城削甲': '关隘进度满溢后可反复围城消耗守军，逐步磨薄关底大将护甲与战意再行总攻。',
  '拳皇接力战': '界域关底霸主团队战机制，人间1v1、精灵2v2、龙山起3v3轮番接力，爱慕/淫乱主力可追平魔王等级。',
};

const UI_ACTION_HELP = {
  100: UI_HELP.training,
  101: '查看全员五页档案、更换装备与办理恶堕转职，浏览本身不占时段。',
  102: UI_HELP.dungeon,
  103: UI_HELP['character-management'],
  104: UI_HELP.battle,
  105: UI_HELP.growth,
  106: UI_HELP['character-management'],
  107: UI_HELP.shopping,
  108: UI_HELP.clothes,
  109: UI_HELP.invasion,
  110: UI_HELP.laboratory,
  111: UI_HELP.facilities,
  113: UI_HELP.bank,
  114: UI_HELP.work,
  115: UI_HELP['halfday-hub'],
  120: UI_HELP.monsters,
  199: UI_HELP['time-economy'],
  200: UI_HELP.saves,
  300: UI_HELP.saves,
  500: '管理道具、灵材、精粹、军械库、秘药与战俘行囊，不占时段。',
  501: '查看当前库存陷阱与全局强化等级，不占时段。',
  504: '速览魔王体气状态与九层地下城兵力分布，不占时段。',
  505: '查看城内日常剪影与地下城设施营业概况，不占时段。',
  777: UI_HELP.achievement,
  888: '管理炼金大釜自动炼制与采集园苦力排班。',
  900: UI_HELP.settings,
  996: UI_HELP.achievement,
  997: UI_HELP.quest,
  998: UI_HELP.interface,
};

/**
 * 将教程的一行字符串解析为带悬停提示的 PrintedSpan 数组
 * @param {string} line
 * @returns {Array<string|object>}
 */
function annotate_tutorial_line(line) {
  if (typeof line !== 'string' || !line) return [line];

  const concept_keys = Object.keys(CONCEPT_HELP).sort((a, b) => b.length - a.length).join('|');
  const token_regex = new RegExp(
    `(\\【[^\\】]+\\】|\\[\\d+\\] ?[\\u4e00-\\u9fa5A-Za-z0-9·Ｇ]+|${concept_keys})`,
    'g',
  );

  const parts = [];
  let last_index = 0;
  let match;

  while ((match = token_regex.exec(line)) !== null) {
    if (match.index > last_index) {
      parts.push(line.slice(last_index, match.index));
    }

    const token = match[0];
    let tooltip = '';
    let highlight_color = '#a0d8ef';

    if (token.startsWith('【') && token.endsWith('】')) {
      const inner = token.slice(1, -1);
      const alias = TALENT_ALIAS[inner] || inner;
      tooltip =
        CONCEPT_HELP[inner] ||
        TALENT_HELP[alias] ||
        TALENT_HELP[inner] ||
        ITEM_HELP[inner] ||
        MARK_HELP[inner] ||
        STATUS_HELP[inner] ||
        ABILITY_HELP[inner];
      highlight_color = '#ffb3ba';
    } else if (token.startsWith('[') && token.includes(']')) {
      const end_b = token.indexOf(']');
      const num = Number(token.slice(1, end_b));
      const suffix = token.slice(end_b + 1);
      if (num === 996 && (suffix.includes('攻城') || line.includes('攻城器械'))) {
        tooltip = '进入[107]购物底下的攻城器械工坊，买下工程知识即可造四大重器。';
        highlight_color = '#baffc9';
      } else if (num === 998 && (suffix.includes('陷阱') || (line.includes('购物') && line.includes('陷阱')))) {
        tooltip = '进入[107]购物底下的迷宫陷阱与戒指商店。';
        highlight_color = '#baffc9';
      } else if (
        UI_ACTION_HELP[num] &&
        (!COMMAND_DESC[num] ||
          /调教$|调教[^召]|能力|地下城|处刑|迎击|奴隶|购物|换装|侵略|实验室|宝物|宝库|设施|工坊|银行|打工|审讯|内殿|魔物|休息|保存|读取|成就|实绩|功勋|设置|设定|悬赏|调教典/.test(
            suffix,
          ))
      ) {
        tooltip = `系统[${num}]：${UI_ACTION_HELP[num]}`;
        highlight_color = '#baffc9';
      } else if (COMMAND_DESC[num]) {
        tooltip = `指令[${num}]：${COMMAND_DESC[num]}`;
        highlight_color = '#ffd1dc';
      }
    } else if (CONCEPT_HELP[token]) {
      tooltip = CONCEPT_HELP[token];
      highlight_color = '#ffffba';
    }

    if (tooltip) {
      parts.push({
        content: token,
        title: tooltip,
        color: highlight_color,
        fontWeight: 'bold',
      });
    } else {
      parts.push(token);
    }

    last_index = token_regex.lastIndex;
  }

  if (last_index < line.length) {
    parts.push(line.slice(last_index));
  }

  return parts;
}

module.exports = { CONCEPT_HELP, annotate_tutorial_line };
