/**
 * @file 十阶远征位面首领（cflag:cid:9387 = 1..10）双线个人剧情推进与跨系统联动。
 *
 * 规则：
 *   - 遵循一周目【爱慕(85)】/【淫乱(76)】互斥单线原则；仅在未达终章且通过实验室互换后
 *     可切换路线，并保留已积淀的专属数值。
 *   - 好感阶梯适配百日 200 动节奏：1,000 → 2,000 → 3,000 → 4,000 → 5,000。
 *   - 每角色第 3 幕均绑定紧扣人设的独有玩法门，杜绝数值雷同。
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { call_handler } = require('#/system/event-bus-lite');
const { can_be_campaign_boss } = require('#/utils/hero-rarity');
const { ptj_mastery } = require('#/chara/chara-stats');
const { get_boss_scene } = require('#/data/ending-lines/expedition-bosses');
const { BOSS_ENDS } = require('#/data/achievement-catalog');
const { with_style } = require('#/utils/text-style');

const PFLAG_STAGE = '远征首领·个人线进度';
const PFLAG_METRIC = '远征首领·专属积淀';
const PFLAG_FLAGS = '远征首领·专属标志';

const FLAG_GIFT_GEM = 1 << 0;
const FLAG_BATTLE_OR_ADVISOR = 1 << 1;
const FLAG_BROTHEL_WORK = 1 << 2;
const FLAG_INTERROGATE = 1 << 3;
const FLAG_MILK_OR_FEED = 1 << 4;
const FLAG_ANY_PTJ = 1 << 5;

const SIEGE_ITEMS = [92, 93, 94, 95];

const g = (k) => era.get(k) || 0;
const has_flag = (cid, bit) => (g(`portcflag:${cid}:${PFLAG_FLAGS}`) & bit) !== 0;

function add_flag(cid, bit) {
  const cur = g(`portcflag:${cid}:${PFLAG_FLAGS}`);
  if ((cur & bit) === 0) {
    era.set(`portcflag:${cid}:${PFLAG_FLAGS}`, cur | bit);
  }
}

function add_metric(cid, delta) {
  if (!delta) return;
  const cur = g(`portcflag:${cid}:${PFLAG_METRIC}`);
  const next = Math.max(0, Math.min(100, cur + delta));
  if (next !== cur) {
    era.set(`portcflag:${cid}:${PFLAG_METRIC}`, next);
  }
}

function is_present(cid) {
  const st = g(`cflag:${cid}:1`);
  return st !== 2 && st !== 9 && st !== -1;
}

function any_siege_owned() {
  return SIEGE_ITEMS.some((id) => g(`item:${id}`) > 0);
}

function boss_stage_of(cid) {
  if (!cid || cid <= 0 || !can_be_campaign_boss(cid)) return 0;
  const st = Number(era.get(`cflag:${cid}:9387`) || 0);
  return st >= 1 && st <= 10 ? st : 0;
}

/** 10 位远征首领个人线权威配置表 */
const EXPEDITION_BOSS_ROUTES = Object.freeze({
  1: {
    stage: 1,
    name: '白露',
    metricName: '药香安定度',
    metricTip: '派「研究/女仆」打工 +15｜宝库喂圣水/补给 +15｜温和调教 +15｜日切陪伴 +5',
    loveTitle: BOSS_ENDS.boss_1_love,
    lustTitle: BOSS_ENDS.boss_1_lust,
    loveAct3: {
      name: '香囊定心',
      conds: (cid) => [
        { label: '好感度 ≥ 3,000', current: g(`cflag:${cid}:2`), target: 3000, done: g(`cflag:${cid}:2`) >= 3000 },
        { label: '「研究」打工熟练 ≥ 12', current: ptj_mastery(cid, 409), target: 12, done: ptj_mastery(cid, 409) >= 12 },
        { label: '药香安定度 ≥ 60', current: g(`portcflag:${cid}:${PFLAG_METRIC}`), target: 60, done: g(`portcflag:${cid}:${PFLAG_METRIC}`) >= 60 },
      ],
    },
    lustAct3: {
      name: '靡香失控',
      conds: (cid) => {
        const brothelOk = has_flag(cid, FLAG_BROTHEL_WORK) || ptj_mastery(cid, 400) > 0 || g(`abl:${cid}:17`) >= 3;
        const orgasmExp = g(`exp:${cid}:2`) + g(`exp:${cid}:34`) + g(`exp:${cid}:35`);
        return [
          { label: '好感度 ≥ 3,000', current: g(`cflag:${cid}:2`), target: 3000, done: g(`cflag:${cid}:2`) >= 3000 },
          { label: '曾去「风俗」打工 或 露出癖 ≥ 3', current: brothelOk ? '已达成' : `露出 Lv.${g(`abl:${cid}:17`)}`, target: '达标', done: brothelOk },
          { label: '累计绝顶经验 ≥ 25', current: orgasmExp, target: 25, done: orgasmExp >= 25 },
        ];
      },
    },
  },
  2: {
    stage: 2,
    name: '克拉拉',
    metricName: '私房筹码',
    metricTip: '派「宗教/教师」打工 +15｜银行存款充裕日切 +6｜审讯/调教 +12｜日切陪伴 +5',
    loveTitle: BOSS_ENDS.boss_2_love,
    lustTitle: BOSS_ENDS.boss_2_lust,
    loveAct3: {
      name: '连账带人一并过户',
      conds: (cid) => {
        const bank = g('exflag:9001');
        const skill = Math.max(ptj_mastery(cid, 408), ptj_mastery(cid, 404));
        return [
          { label: '好感度 ≥ 3,000', current: g(`cflag:${cid}:2`), target: 3000, done: g(`cflag:${cid}:2`) >= 3000 },
          { label: '魔界银行存款 ≥ 50,000 G', current: bank, target: 50000, done: bank >= 50000 },
          { label: '「宗教」或「教师」熟练 ≥ 12', current: skill, target: 12, done: skill >= 12 },
        ];
      },
    },
    lustAct3: {
      name: '利滚利肉偿契',
      conds: (cid) => {
        const worked = has_flag(cid, FLAG_ANY_PTJ) || ptj_mastery(cid, 400) + ptj_mastery(cid, 404) + ptj_mastery(cid, 408) > 0;
        return [
          { label: '好感度 ≥ 3,000', current: g(`cflag:${cid}:2`), target: 3000, done: g(`cflag:${cid}:2`) >= 3000 },
          { label: '调教回数 ≥ 6', current: g(`cflag:${cid}:10`), target: 6, done: g(`cflag:${cid}:10`) >= 6 },
          { label: '抖M气质 ≥ 3', current: g(`abl:${cid}:21`), target: 3, done: g(`abl:${cid}:21`) >= 3 },
          { label: '曾派去打工赚钱', current: worked ? '已打工' : '未打工', target: '1次', done: worked },
        ];
      },
    },
  },
  3: {
    stage: 3,
    name: '奈菲尔',
    metricName: '金铃舞艺',
    metricTip: '宝库赏赐「宝石箱」+30｜派「演艺/风俗」打工 +15｜调教 +12｜日切陪伴 +5',
    loveTitle: BOSS_ENDS.boss_3_love,
    lustTitle: BOSS_ENDS.boss_3_lust,
    loveAct3: {
      name: '黄金面纱之下',
      conds: (cid) => [
        { label: '好感度 ≥ 3,000', current: g(`cflag:${cid}:2`), target: 3000, done: g(`cflag:${cid}:2`) >= 3000 },
        { label: '宝库赏赐「宝石箱」≥ 1 次', current: has_flag(cid, FLAG_GIFT_GEM) ? '已赏赐' : '未赏赐', target: '1次', done: has_flag(cid, FLAG_GIFT_GEM) },
        { label: '「演艺」打工熟练 ≥ 12', current: ptj_mastery(cid, 402), target: 12, done: ptj_mastery(cid, 402) >= 12 },
      ],
    },
    lustAct3: {
      name: '蜃楼欢场铃音',
      conds: (cid) => [
        { label: '好感度 ≥ 3,000', current: g(`cflag:${cid}:2`), target: 3000, done: g(`cflag:${cid}:2`) >= 3000 },
        { label: '「风俗」打工熟练 ≥ 12', current: ptj_mastery(cid, 400), target: 12, done: ptj_mastery(cid, 400) >= 12 },
        { label: '露出癖 ≥ 4', current: g(`abl:${cid}:17`), target: 4, done: g(`abl:${cid}:17`) >= 4 },
      ],
    },
  },
  4: {
    stage: 4,
    name: '薇薇安',
    metricName: '魔导同调',
    metricTip: '购置攻城器械 +25｜派「研究/书库」打工 +15｜调教 +12｜日切陪伴 +5',
    loveTitle: BOSS_ENDS.boss_4_love,
    lustTitle: BOSS_ENDS.boss_4_lust,
    loveAct3: {
      name: '后颈铭文密钥',
      conds: (cid) => {
        const hasSiege = any_siege_owned();
        const skill = Math.max(ptj_mastery(cid, 409), ptj_mastery(cid, 407));
        return [
          { label: '好感度 ≥ 3,000', current: g(`cflag:${cid}:2`), target: 3000, done: g(`cflag:${cid}:2`) >= 3000 },
          { label: '已购置任意攻城器械', current: hasSiege ? '已购置' : '未购置', target: '1台', done: hasSiege },
          { label: '「研究」或「图书管理员」熟练 ≥ 12', current: skill, target: 12, done: skill >= 12 },
        ];
      },
    },
    lustAct3: {
      name: '三倍过载实测',
      conds: (cid) => {
        const orgasmExp = g(`exp:${cid}:2`) + g(`exp:${cid}:34`) + g(`exp:${cid}:35`);
        return [
          { label: '好感度 ≥ 3,000', current: g(`cflag:${cid}:2`), target: 3000, done: g(`cflag:${cid}:2`) >= 3000 },
          { label: 'C感觉 ≥ 5', current: g(`abl:${cid}:0`), target: 5, done: g(`abl:${cid}:0`) >= 5 },
          { label: '累计绝顶经验 ≥ 30', current: orgasmExp, target: 30, done: orgasmExp >= 30 },
        ];
      },
    },
  },
  5: {
    stage: 5,
    name: '椿',
    metricName: '树心养分',
    metricTip: '调教体液浇灌/内射 +20｜宝库喂种子/精粹施肥 +15｜「驯兽师」打工 +12｜每日光合 +4',
    loveTitle: BOSS_ENDS.boss_5_love,
    lustTitle: BOSS_ENDS.boss_5_lust,
    loveAct3: {
      name: '绯红共生花',
      conds: (cid) => [
        { label: '好感度 ≥ 3,000', current: g(`cflag:${cid}:2`), target: 3000, done: g(`cflag:${cid}:2`) >= 3000 },
        { label: '树心养分 ≥ 80', current: g(`portcflag:${cid}:${PFLAG_METRIC}`), target: 80, done: g(`portcflag:${cid}:${PFLAG_METRIC}`) >= 80 },
        { label: '顺从 ≥ 5', current: g(`abl:${cid}:10`), target: 5, done: g(`abl:${cid}:10`) >= 5 },
      ],
    },
    lustAct3: {
      name: '满枝泌乳春潮',
      conds: (cid) => {
        const hasMilk = g(`talent:${cid}:130`) > 0;
        const milkDone = has_flag(cid, FLAG_MILK_OR_FEED) || g(`exp:${cid}:54`) >= 5 || g(`exp:${cid}:35`) >= 15 || g(`portcflag:${cid}:自留母乳瓶数`) > 0;
        return [
          { label: '好感度 ≥ 3,000', current: g(`cflag:${cid}:2`), target: 3000, done: g(`cflag:${cid}:2`) >= 3000 },
          { label: '树心养分 ≥ 80', current: g(`portcflag:${cid}:${PFLAG_METRIC}`), target: 80, done: g(`portcflag:${cid}:${PFLAG_METRIC}`) >= 80 },
          { label: '持有【母乳体质】', current: hasMilk ? '已持有' : '未持有', target: '持有', done: hasMilk },
          { label: '喷乳/榨乳 或 B绝顶 ≥ 15', current: milkDone ? '已达标' : `B绝顶 ${g(`exp:${cid}:35`)}`, target: '达标', done: milkDone },
        ];
      },
    },
  },
  6: {
    stage: 6,
    name: '梅露辛',
    metricName: '舞台应援度',
    metricTip: '派「演艺」打工 +15｜调教接吻/口交练嗓 +15｜日切陪伴 +5',
    loveTitle: BOSS_ENDS.boss_6_love,
    lustTitle: BOSS_ENDS.boss_6_lust,
    loveAct3: {
      name: '榜一独占舞台',
      conds: (cid) => [
        { label: '好感度 ≥ 3,000', current: g(`cflag:${cid}:2`), target: 3000, done: g(`cflag:${cid}:2`) >= 3000 },
        { label: '「演艺」打工熟练 ≥ 12', current: ptj_mastery(cid, 402), target: 12, done: ptj_mastery(cid, 402) >= 12 },
        { label: '接吻经验 ≥ 15', current: g(`exp:${cid}:23`), target: 15, done: g(`exp:${cid}:23`) >= 15 },
      ],
    },
    lustAct3: {
      name: '麦克风失音之夜',
      conds: (cid) => [
        { label: '好感度 ≥ 3,000', current: g(`cflag:${cid}:2`), target: 3000, done: g(`cflag:${cid}:2`) >= 3000 },
        { label: '口交经验 ≥ 25', current: g(`exp:${cid}:22`), target: 25, done: g(`exp:${cid}:22`) >= 25 },
        { label: '侍奉精神 ≥ 5', current: g(`abl:${cid}:16`), target: 5, done: g(`abl:${cid}:16`) >= 5 },
      ],
    },
  },
  7: {
    stage: 7,
    name: '伊丽莎白',
    metricName: '魔力饱腹度',
    metricTip: '宝库喂魔乳/熏香/精粹 +20｜「图书管理员」打工 +12｜调教接吻/吞精 +20｜日切 +5',
    loveTitle: BOSS_ENDS.boss_7_love,
    lustTitle: BOSS_ENDS.boss_7_lust,
    loveAct3: {
      name: '戒断果汁之时',
      conds: (cid) => [
        { label: '好感度 ≥ 3,000', current: g(`cflag:${cid}:2`), target: 3000, done: g(`cflag:${cid}:2`) >= 3000 },
        { label: '魔力饱腹度 ≥ 80', current: g(`portcflag:${cid}:${PFLAG_METRIC}`), target: 80, done: g(`portcflag:${cid}:${PFLAG_METRIC}`) >= 80 },
        { label: '「图书管理员」熟练 ≥ 10', current: ptj_mastery(cid, 407), target: 10, done: ptj_mastery(cid, 407) >= 10 },
        { label: '接吻经验 ≥ 15', current: g(`exp:${cid}:23`), target: 15, done: g(`exp:${cid}:23`) >= 15 },
      ],
    },
    lustAct3: {
      name: '午夜白浊血宴',
      conds: (cid) => [
        { label: '好感度 ≥ 3,000', current: g(`cflag:${cid}:2`), target: 3000, done: g(`cflag:${cid}:2`) >= 3000 },
        { label: '魔力饱腹度 ≥ 80', current: g(`portcflag:${cid}:${PFLAG_METRIC}`), target: 80, done: g(`portcflag:${cid}:${PFLAG_METRIC}`) >= 80 },
        { label: '精液经验 ≥ 25', current: g(`exp:${cid}:20`), target: 25, done: g(`exp:${cid}:20`) >= 25 },
      ],
    },
  },
  8: {
    stage: 8,
    name: '赫尔薇尔',
    metricName: '龙尾信任度',
    metricTip: '带她出征/任随行军师 +25｜「斗姬/狱卒」打工 +12｜调教交互 +15｜日切 +5',
    loveTitle: BOSS_ENDS.boss_8_love,
    lustTitle: BOSS_ENDS.boss_8_lust,
    loveAct3: {
      name: '冰山卸甲交尾',
      conds: (cid) => {
        const battleOk = has_flag(cid, FLAG_BATTLE_OR_ADVISOR) || g('exflag:9032') === cid || g(`exp:${cid}:80`) >= 30;
        return [
          { label: '好感度 ≥ 3,000', current: g(`cflag:${cid}:2`), target: 3000, done: g(`cflag:${cid}:2`) >= 3000 },
          { label: '出战获胜/任随行军师 或 战斗经验 ≥ 30', current: battleOk ? '已满足' : `战经 ${g(`exp:${cid}:80`)}`, target: '达标', done: battleOk },
          { label: '顺从 ≥ 5', current: g(`abl:${cid}:10`), target: 5, done: g(`abl:${cid}:10`) >= 5 },
        ];
      },
    },
    lustAct3: {
      name: '逆鳞死穴陷落',
      conds: (cid) => [
        { label: '好感度 ≥ 3,000', current: g(`cflag:${cid}:2`), target: 3000, done: g(`cflag:${cid}:2`) >= 3000 },
        { label: '非处女', current: g(`talent:${cid}:0`) === 0 ? '已满足' : '仍为处女', target: '非处女', done: g(`talent:${cid}:0`) === 0 },
        { label: 'V感觉 ≥ 5', current: g(`abl:${cid}:2`), target: 5, done: g(`abl:${cid}:2`) >= 5 },
        { label: '欲望 ≥ 6', current: g(`abl:${cid}:11`), target: 6, done: g(`abl:${cid}:11`) >= 6 },
      ],
    },
  },
  9: {
    stage: 9,
    name: '乌列尔',
    metricName: '改宗虔诚度',
    metricTip: '审讯室审讯 +20｜派「宗教/狱卒」打工 +15｜苦痛/受虐调教 +20｜日切 +5',
    loveTitle: BOSS_ENDS.boss_9_love,
    lustTitle: BOSS_ENDS.boss_9_lust,
    loveAct3: {
      name: '折翼改宗之誓',
      conds: (cid) => {
        const skill = Math.max(ptj_mastery(cid, 408), ptj_mastery(cid, 406));
        return [
          { label: '好感度 ≥ 3,000', current: g(`cflag:${cid}:2`), target: 3000, done: g(`cflag:${cid}:2`) >= 3000 },
          { label: '「宗教」或「狱卒」熟练 ≥ 12', current: skill, target: 12, done: skill >= 12 },
          { label: '屈服刻印 ≥ 2', current: g(`mark:${cid}:2`), target: 2, done: g(`mark:${cid}:2`) >= 2 },
        ];
      },
    },
    lustAct3: {
      name: '苦修极乐反转',
      conds: (cid) => [
        { label: '好感度 ≥ 3,000', current: g(`cflag:${cid}:2`), target: 3000, done: g(`cflag:${cid}:2`) >= 3000 },
        { label: '抖M气质 ≥ 4', current: g(`abl:${cid}:21`), target: 4, done: g(`abl:${cid}:21`) >= 4 },
        { label: '被虐快乐经验 ≥ 30', current: g(`exp:${cid}:30`), target: 30, done: g(`exp:${cid}:30`) >= 30 },
      ],
    },
  },
  10: {
    stage: 10,
    name: '阿斯托莉亚',
    metricName: '神格共鸣',
    metricTip: '带她出征/任随行军师 +30｜「斗姬/教师」打工 +20｜调教 +18｜日切 +8',
    act4Metric: 60,
    act5Metric: 80,
    loveTitle: BOSS_ENDS.boss_10_love,
    lustTitle: BOSS_ENDS.boss_10_lust,
    loveAct3: {
      name: '并肩折枪之约',
      conds: (cid) => {
        const married = g(`cflag:${cid}:601`) === 901;
        const warOk = has_flag(cid, FLAG_BATTLE_OR_ADVISOR) || g('exflag:9032') === cid;
        const met = married || warOk;
        return [
          { label: '好感度 ≥ 3,000', current: g(`cflag:${cid}:2`), target: 3000, done: g(`cflag:${cid}:2`) >= 3000 },
          { label: '与魔王结婚 或 任随行军师/出战获胜', current: met ? '已满足' : '未满足', target: '任一项', done: met },
        ];
      },
    },
    lustAct3: {
      name: '半神血脉孕期',
      conds: (cid) => {
        const familyOk = g(`talent:${cid}:153`) > 0 || g(`exp:${cid}:60`) >= 1;
        const orgasmExp = g(`exp:${cid}:2`) + g(`exp:${cid}:34`) + g(`exp:${cid}:35`);
        const bodyOk = g(`abl:${cid}:11`) >= 7 && orgasmExp >= 25;
        const met = familyOk || bodyOk;
        return [
          { label: '好感度 ≥ 3,000', current: g(`cflag:${cid}:2`), target: 3000, done: g(`cflag:${cid}:2`) >= 3000 },
          { label: '怀孕/曾分娩 或 (欲望≥7 且 绝顶≥25)', current: met ? '已满足' : `欲望${g(`abl:${cid}:11`)}/绝顶${orgasmExp}`, target: '达标', done: met },
        ];
      },
    },
  },
});

function build_route_stages(cid, cfg, route) {
  const favor = g(`cflag:${cid}:2`);
  const metric = g(`portcflag:${cid}:${PFLAG_METRIC}`);
  const m4 = cfg.act4Metric || 70;
  const m5 = cfg.act5Metric || 90;
  const isLove = route === 'love';
  const fallenTal = isLove ? g(`talent:${cid}:85`) > 0 : g(`talent:${cid}:76`) > 0;
  const fallenLabel = isLove ? '持有【爱慕】' : '持有【淫乱】';
  const act3Cfg = isLove ? cfg.loveAct3 : cfg.lustAct3;
  const endTitle = isLove ? cfg.loveTitle : cfg.lustTitle;

  const act2Conds = isLove
    ? [
        { label: '好感度 ≥ 2,000', current: favor, target: 2000, done: favor >= 2000 },
        { label: `${cfg.metricName} ≥ 25`, current: metric, target: 25, done: metric >= 25 },
      ]
    : [
        { label: '好感度 ≥ 2,000', current: favor, target: 2000, done: favor >= 2000 },
        { label: '调教回数 ≥ 4', current: g(`cflag:${cid}:10`), target: 4, done: g(`cflag:${cid}:10`) >= 4 },
      ];

  const act1Sec = isLove ? 1 : 11;
  const act2Sec = isLove ? 2 : 12;
  const act4Sec = isLove ? 4 : 14;
  const act1Title = get_boss_scene(cfg.stage, act1Sec).title || (isLove ? '定线 · 敞开心防' : '定线 · 初尝沉沦');
  const act2Title = get_boss_scene(cfg.stage, act2Sec).title || (isLove ? '靠近 · 专属默契' : '开发 · 身体记住');
  const act4Title = get_boss_scene(cfg.stage, act4Sec).title || (isLove ? '交心 · 余生相托' : '沉溺 · 无法自拔');

  return [
    {
      act: 1,
      stageValue: isLove ? 10 : 110,
      section: act1Sec,
      name: act1Title,
      conds: [
        { label: fallenLabel, current: fallenTal ? '已持有' : '未持有', target: '持有', done: fallenTal },
        { label: '好感度 ≥ 1,000', current: favor, target: 1000, done: favor >= 1000 },
      ],
    },
    {
      act: 2,
      stageValue: isLove ? 20 : 120,
      section: act2Sec,
      name: act2Title,
      conds: act2Conds,
    },
    {
      act: 3,
      stageValue: isLove ? 30 : 130,
      section: isLove ? 3 : 13,
      name: act3Cfg.name,
      conds: act3Cfg.conds(cid),
    },
    {
      act: 4,
      stageValue: isLove ? 40 : 140,
      section: act4Sec,
      name: act4Title,
      conds: [
        { label: '好感度 ≥ 4,000', current: favor, target: 4000, done: favor >= 4000 },
        { label: `${cfg.metricName} ≥ ${m4}`, current: metric, target: m4, done: metric >= m4 },
        ...(isLove ? [] : [{ label: '欲望 ≥ 6', current: g(`abl:${cid}:11`), target: 6, done: g(`abl:${cid}:11`) >= 6 }]),
      ],
    },
    {
      act: 5,
      stageValue: isLove ? 50 : 150,
      section: isLove ? 5 : 15,
      name: `终章 · 《${endTitle}》`,
      endKey: isLove ? `boss_${cfg.stage}_love` : `boss_${cfg.stage}_lust`,
      conds: [
        { label: fallenLabel, current: fallenTal ? '已持有' : '未持有', target: '持有', done: fallenTal },
        { label: '好感度 ≥ 5,000', current: favor, target: 5000, done: favor >= 5000 },
        { label: `${cfg.metricName} ≥ ${m5}`, current: metric, target: m5, done: metric >= m5 },
      ],
    },
  ];
}

function get_boss_route_state(cid) {
  const stage = boss_stage_of(cid);
  if (!stage) return null;
  const cfg = EXPEDITION_BOSS_ROUTES[stage];
  if (!cfg) return null;
  const raw = g(`portcflag:${cid}:${PFLAG_STAGE}`);
  const loveStages = build_route_stages(cid, cfg, 'love');
  const lustStages = build_route_stages(cid, cfg, 'lust');
  const activeRoute = raw >= 100 ? 'lust' : raw > 0 ? 'love' : g(`talent:${cid}:85`) ? 'love' : g(`talent:${cid}:76`) ? 'lust' : 'love';
  return {
    cfg,
    rawStage: raw,
    metric: g(`portcflag:${cid}:${PFLAG_METRIC}`),
    activeRoute,
    loveFinished: raw >= 51 && raw < 100,
    lustFinished: raw >= 151,
    loveStages,
    lustStages,
  };
}

// ── 跨系统联动钩子 ────────────────────────────────────────────────────

function on_boss_ptj_shift(cid, job) {
  const st = boss_stage_of(cid);
  if (!st) return;
  add_flag(cid, FLAG_ANY_PTJ);
  if (job === 400) add_flag(cid, FLAG_BROTHEL_WORK);
  if (st === 1 && (job === 409 || job === 403)) add_metric(cid, 15);
  else if (st === 2 && (job === 408 || job === 404)) add_metric(cid, 15);
  else if (st === 3 && (job === 402 || job === 400)) add_metric(cid, 15);
  else if (st === 4 && (job === 409 || job === 407)) add_metric(cid, 15);
  else if (st === 5 && job === 405) add_metric(cid, 12);
  else if (st === 6 && job === 402) add_metric(cid, 15);
  else if (st === 7 && job === 407) add_metric(cid, 12);
  else if (st === 8 && (job === 401 || job === 406)) add_metric(cid, 12);
  else if (st === 9 && (job === 408 || job === 406)) add_metric(cid, 15);
  else if (st === 10 && (job === 401 || job === 404)) add_metric(cid, 20);
  else add_metric(cid, 6);
}

function on_boss_treasury_gift(cid, item_id, count = 1) {
  const st = boss_stage_of(cid);
  if (!st) return;
  const times = Math.max(1, Number(count) || 1);
  if (item_id === 411) add_flag(cid, FLAG_GIFT_GEM);
  if (item_id === 'milk' || item_id === 'essence' || (item_id >= 404 && item_id <= 408)) {
    add_flag(cid, FLAG_MILK_OR_FEED);
  }
  if (st === 1 && (item_id === 410 || item_id === 414 || item_id === 420)) add_metric(cid, 15 * times);
  else if (st === 3 && item_id === 411) add_metric(cid, 30 * times);
  else if (st === 5 && ((item_id >= 400 && item_id <= 408) || item_id === 'essence' || item_id === 420)) {
    add_metric(cid, 15 * times);
  } else if (st === 7 && (item_id === 'milk' || item_id === 'essence' || item_id === 420 || item_id === 414)) {
    add_metric(cid, 20 * times);
  } else {
    add_metric(cid, 8 * times);
  }
}

function on_boss_aftertrain(cid) {
  const st = boss_stage_of(cid);
  if (!st) return;
  if (st === 1 && g(`mark:${cid}:0`) === 0) add_metric(cid, 15);
  else if (st === 5) {
    add_metric(cid, 20);
    if (g(`exp:${cid}:54`) > 0 || g(`nowex:${cid}:4`) > 0) add_flag(cid, FLAG_MILK_OR_FEED);
  } else if (st === 7) add_metric(cid, 20);
  else if (st === 9) add_metric(cid, 20);
  else if (st === 10) add_metric(cid, 18);
  else add_metric(cid, 12);
}

function on_boss_interrogate(cid) {
  const st = boss_stage_of(cid);
  if (!st) return;
  add_flag(cid, FLAG_INTERROGATE);
  add_metric(cid, st === 9 ? 20 : 12);
}

function on_boss_battle_or_advisor(cid) {
  const st = boss_stage_of(cid);
  if (!st) return;
  add_flag(cid, FLAG_BATTLE_OR_ADVISOR);
  add_metric(cid, st === 10 ? 30 : st === 8 ? 25 : 10);
}

function daily_metric_tick(cid, st) {
  if (st === 2 && g('exflag:9001') >= 30000) add_metric(cid, 6);
  if (st === 4 && any_siege_owned()) add_metric(cid, 8);
  if (st === 5) add_metric(cid, 4);
  if (st === 8 && g('exflag:9032') === cid) add_flag(cid, FLAG_BATTLE_OR_ADVISOR);
  if (st === 10 && g('exflag:9032') === cid) add_flag(cid, FLAG_BATTLE_OR_ADVISOR);
  add_metric(cid, st === 10 ? 8 : 5);
}

async function play_boss_section(cid, st, section) {
  const master = era.get('callname:0:-1') || era.get('callname:0:-2') || era.get('callname:0:0') || '你';
  const scene = get_boss_scene(st, section, master);
  await with_style('ending', async () => {
    era.drawLine({ isSolid: true });
    era.print([{ content: `【专属剧情 · ${scene.title}】`, color: '#ffd787', fontWeight: 'bold' }]);
    for (const line of scene.lines) {
      era.print(line);
      await era.waitAnyKey();
    }
    era.drawLine({ isSolid: true });
  });
  if (scene.endKey) {
    try {
      await call_handler('ach:codex_end', scene.endKey);
    } catch (_) {}
  }
}

/**
 * 每日日切推进所有在队远征首领个人线（由 event-endcheck.js 调用）。
 */
async function run_expedition_boss_routes_daily() {
  const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
  for (const cid of added) {
    const st = boss_stage_of(cid);
    if (!st || !is_present(cid)) continue;
    const cfg = EXPEDITION_BOSS_ROUTES[st];
    if (!cfg) continue;

    daily_metric_tick(cid, st);

    let raw = g(`portcflag:${cid}:${PFLAG_STAGE}`);
    const love = g(`talent:${cid}:85`) > 0;
    const lust = g(`talent:${cid}:76`) > 0;
    const favor = g(`cflag:${cid}:2`);

    // 实验室改判互换（未完结前切回当前所属单线起点）
    if (raw >= 10 && raw < 51 && lust && !love) {
      raw = 0;
    } else if (raw >= 110 && raw < 151 && love) {
      raw = 0;
    }

    let next_raw = raw;
    if (raw === 0) {
      if (love && favor >= 1000) next_raw = 10;
      else if (lust && favor >= 1000) next_raw = 110;
    } else if (raw % 10 === 1 && raw !== 51 && raw !== 151) {
      const route = raw >= 100 ? 'lust' : 'love';
      const stages = build_route_stages(cid, cfg, route);
      const cur_act = Math.trunc((raw >= 100 ? raw - 100 : raw) / 10);
      const next_stage = stages.find((s) => s.act === cur_act + 1);
      if (next_stage && next_stage.conds.every((c) => c.done)) {
        next_raw = next_stage.stageValue;
      }
    }

    if (next_raw !== raw) {
      era.set(`portcflag:${cid}:${PFLAG_STAGE}`, next_raw);
      raw = next_raw;
    }

    if (raw >= 10 && raw % 10 === 0) {
      const section = raw >= 100 ? 10 + Math.trunc((raw - 100) / 10) : Math.trunc(raw / 10);
      era.set(`portcflag:${cid}:${PFLAG_STAGE}`, raw + 1);
      await play_boss_section(cid, st, section);
    }
  }
}

module.exports = {
  PFLAG_STAGE,
  PFLAG_METRIC,
  PFLAG_FLAGS,
  EXPEDITION_BOSS_ROUTES,
  boss_stage_of,
  get_boss_route_state,
  on_boss_ptj_shift,
  on_boss_treasury_gift,
  on_boss_aftertrain,
  on_boss_interrogate,
  on_boss_battle_or_advisor,
  run_expedition_boss_routes_daily,
};
