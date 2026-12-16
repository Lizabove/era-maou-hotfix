/**
 * @file 魔王的功勋录 · 实绩定义表（2026-10-24 P2，方案 v2 拍板版）。
 *
 * 四层：1 铜（流程纪念，+1 魔玉）/ 2 银（努力，+2）/ 3 金（挑战，+3）/
 * 4 虹（多周目 apex，+5）。奖励自动发放：魔玉入 global:medal，
 * 钱/威望/勋章只给铜层当仪式感。
 *
 * 条件全部是**可从当前状态+global 图鉴算出的谓词**（achievement-bus 的
 * CHECKS 表按 key 实现），每日结算批量判定 + 实绩页打开时重算（eraAV
 * 双保险同款）。事件不可回溯的部分用累计计数器（Flag.yml 550-555，
 * 由卖出/实验室/税金/NG+ 四个钩子维护）。
 *
 * 图鉴存储（global，跨存档跨周目）：
 *   global:codex:{cid} 名鉴（预设可获名册 ROSTER 共 30 人）
 *   global:cmd:{id}    指令图鉴（分母 DECLARED_TRAIN_IDS，143）
 *   global:end:{key}   结局图鉴（ENDS 表，25 键：8 个领域/主线终点 + 17 个角色线终点，
 *                      2026-10-24 C 区六族各两条补入）
 *   global:mon:{id}    魔物图鉴（100-199 实际种数）
 *   global:medal       魔玉余额（功勋商店货币，P3）
 *
 * 与方案 v2 的两处口径修正（结构所迫，见交接 §2.38）：
 *   - 「100 天内通关」不可实现（本作通关点固定在第 500 天）→ 虹层换为
 *     「极乐十重奏」（刻印 5 ×10 人）与「调教两千回」；
 *   - 「全素质授予过」需要不可回溯的授予记忆 → 暂不设，P3 若立授予
 *     记忆位再补。
 */
'use strict';

/** 名鉴名册：预设可获角色（0 号魔王与 100+ 特殊/测试预设不计） */
// 【审计⑤】18/19 精锐部队已剔除：它们是侵略战场上的敌方单位（50/50
//   只出一），抓不抓得进名册全看处置路径——名鉴全点亮不该押在这种
//   灰带上。名册 28 人。
const ROSTER = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 20, 21,
  22, 23, 24, 31, 32, 33, 34, 35, 36, 37,
];

/** 素质图鉴目标（Talent.yml 共 291 种；阈值 280 给不可兼得/极稀素质留余量） */
const TALS_TARGET = 270; // 【审计②】互斥素质多周目才能凑，280→270 留足余量

/** 结局图鉴键表（28 键实名，见各键尾注） */
const ENDS = {
  realm_human: '人间界归顺',
  realm_elf: '精灵领域归顺',
  realm_dragon: '龙之山脉归顺',
  realm_heaven: '天界归顺',
  normal: '百日的魔王',
  heaven_final: '天界终章',
  garde_love: '嘉德·黄昏之约',
  garde_lust: '嘉德·坠落天羽',
  fia_a: '菲娅/魔界小公主',
  fia_b: '菲娅/天穹魔女',
  square: '黑方片/金指暗网',
  square_b: '黑方片/卸甲归心',
  spade_a: '银黑桃/无名之指',
  spade_b: '银黑桃/白银看板',
  mao_love: '玛奥/心之所择',
  mao_lust: '玛奥/契约归宿',
  lily_love: '莉莉/妹妹与家',
  lily_lust: '莉莉/百信传名',
  qiong_love: '琼/祈向魔座',
  qiong_lust: '琼/弃誓圣女',
  princeth_love: '普林希斯/古龙伴侣',
  princeth_lust: '普林希斯/驯龙契约',
  club_love: '白梅花/北窗手记',
  club_lust: '白梅花/梅花A',
  heart_love: '金红桃/二度效忠',
  heart_lust: '金红桃/只接一客',
  lulum_love: '露露姆/五百年之约',
  lulum_lust: '露露姆/魔典新章',
};

/**
 * 实绩表（id 即槽位，global:ach:{id} 存达成位）。
 * cond.key 对应 system/achievement-bus.js 的 CHECKS 表。
 */
const ACHIEVEMENTS = [
  // ── 铜 · 流程纪念（+1 魔玉）──
  { id: 0, tier: 1, title: '开张大吉', desc: '完成第一次调教。', cond: 'first_train', reward: { money: 2000 } },
  { id: 1, tier: 1, title: '心防第一课', desc: '有人带上了爱慕。', cond: 'first_love', reward: { money: 2000 } },
  { id: 2, tier: 1, title: '身体第一课', desc: '有人带上了淫乱。', cond: 'first_lust', reward: { money: 2000 } },
  { id: 3, tier: 1, title: '白手起家', desc: '建起第一座设施。', cond: 'first_facility', reward: { money: 2000 } },
  { id: 4, tier: 1, title: '第一桶金', desc: '卖出第一个角色。', cond: 'first_sale', reward: { money: 2000 } },
  { id: 5, tier: 1, title: '杀一儆百', desc: '处刑一名勇者。', cond: 'first_execute', reward: { prestige: 5 } },
  { id: 6, tier: 1, title: '四界臣服', desc: '四个领域全部征服。', cond: 'all_realms', reward: { prestige: 10 } },
  { id: 7, tier: 1, title: '天已被踩在脚下', desc: '走完天界终章。', cond: 'heaven_final_done', reward: {} },
  { id: 8, tier: 1, title: '嘉德·黄昏之约', desc: '见证嘉德的黄昏之约结局。', cond: 'end_garde_love', reward: {} },
  { id: 9, tier: 1, title: '嘉德·坠落天羽', desc: '见证嘉德的坠落天羽结局。', cond: 'end_garde_lust', reward: {} },
  { id: 10, tier: 1, title: '王座轮回', desc: '启动二周目。', cond: 'loop_2', reward: {} },
  { id: 11, tier: 1, title: '议会的老主顾', desc: '完成第一单悬赏。', cond: 'first_quest', reward: {} },

  // ── 银 · 努力（+2 魔玉）──
  { id: 12, tier: 2, title: '千锤百炼', desc: '全队累计调教 100 回。', cond: 'train_500' },
  { id: 13, tier: 2, title: '门前无双', desc: '累计打倒 100 名勇者，迎击和地下城都算。', cond: 'win_100' },
  { id: 14, tier: 2, title: '屠戮成名', desc: '累计处刑 50 名。', cond: 'execute_50' },
  { id: 15, tier: 2, title: '人口生意', desc: '累计卖出所得 100 万。', cond: 'sale_million' },
  { id: 16, tier: 2, title: '悬赏毕业生', desc: '完成 50 单悬赏毕业。', cond: 'quest_graduate' },
  { id: 17, tier: 2, title: '恶名昭彰', desc: '威望达到 150。', cond: 'prestige_150' },
  { id: 18, tier: 2, title: '九层之主', desc: '九层全部建满设施。', cond: 'facility_all' },
  { id: 19, tier: 2, title: '疯狂科学家', desc: '在实验室办成 10 单。', cond: 'labo_10' },
  { id: 20, tier: 2, title: '造型王', desc: '开局 60 天内向博物馆展出满 20 名勇者，获得【造型王】专属称号与展品经验双倍加成。', cond: 'museum_20' },
  { id: 21, tier: 2, title: '三度轮回', desc: '进入第三周目。', cond: 'loop_3' },

  // ── 金 · 挑战（+3 魔玉）──
  // 【2026-10-24 可达性修正】快乐刻印上限 Lv3（source-check 的刻印判据
  //   mark<=2 才能置 3，永无 4/5）——原「刻印 5」为不可达，改满级 Lv3
  { id: 22, tier: 3, title: '极乐五重奏', desc: '同时有 5 人把快乐刻印练到满级 Lv3。', cond: 'joy3_x5' },
  { id: 23, tier: 3, title: '全能', desc: '一人把顺从、欲望、技巧、侍奉精神都练到 8。', cond: 'abl_all_8' },
  { id: 24, tier: 3, title: '兵海', desc: '魔物库存合计 999。', cond: 'monster_999' },
  { id: 25, tier: 3, title: '名门', desc: '名鉴点亮七成。', cond: 'codex_70' },
  { id: 26, tier: 3, title: '一掷千金', desc: '单次卖出价达到 5 万。', cond: 'sale_50k' },
  { id: 27, tier: 3, title: '富可敌国', desc: '同时持有 50 万金。', cond: 'money_500k' },
  { id: 28, tier: 3, title: '百炼成钢', desc: '一人累计被调教 30 回。', cond: 'train_one_100' },
  { id: 29, tier: 3, title: '万人之上', desc: '威望达到 200。', cond: 'prestige_200' },
  { id: 30, tier: 3, title: '日进斗金', desc: '商店街单日税金达到 2000。', cond: 'tax_2000' },

  // ── 虹 · 传说（+5 魔玉）──
  { id: 31, tier: 4, title: '万象终局', desc: '集齐结局图鉴的全部条目。', cond: 'ends_all' },
  { id: 32, tier: 4, title: '指令大全', desc: '147 条调教指令每一条都上过手。', cond: 'cmds_all' },
  { id: 33, tier: 4, title: '名鉴大全', desc: '二十八人的名册一个不缺。', cond: 'codex_all' },
  { id: 34, tier: 4, title: '极乐十重奏', desc: '同时有 10 人把快乐刻印练到满级 Lv3。', cond: 'joy3_x10' },
  { id: 35, tier: 4, title: '百夜千回', desc: '全队累计调教 300 回。', cond: 'train_2000' },
  // 【二期 2026-10-24】素质图鉴落地后的第六条虹
  { id: 36, tier: 4, title: '素质大全', desc: '素质图鉴点亮 270 种，拥有过的角色身上出现过的素质都算。', cond: 'tals_280' },
  // 【2026-10-24 真机反馈·二次校订】专属角色的爱慕/淫乱收集实绩。
  //   名单口径：**可达且有头有脸**——最初取 EX 注册表时误收了丽塔(223)/
  //   卡拉(777)：预设虽在，但全库无入队调用、无口上文件，是不可达的空壳
  //   （废案），实绩永远拿不到，已剔除；补入口上量最大的四骑士
  //   （20 金红桃/21 银黑桃/22 黑方片/23 白梅花，各 60-79 万字节口上层）。
  //   现名单 9 人：四骑士 + 琼 + 普林希斯 + 嘉德 + 葵希罗 + 菲娅。
  { id: 37, tier: 1, title: '金红桃/二度效忠', desc: '令金红桃倾心相许，开启「二度效忠」结局线。', cond: 'love_20' },
  { id: 38, tier: 1, title: '金红桃/只接一客', desc: '令金红桃沉溺欲海，开启「只接一客」结局线。', cond: 'lust_20' },
  { id: 39, tier: 1, title: '银黑桃/无名之指', desc: '令银黑桃倾心相许，开启「无名之指」结局线。', cond: 'love_21' },
  { id: 40, tier: 1, title: '银黑桃/白银看板', desc: '令银黑桃沉溺欲海，开启「白银看板」结局线。', cond: 'lust_21' },
  { id: 41, tier: 1, title: '黑方片/金指暗网', desc: '令黑方片倾心相许，开启「金指暗网」结局线。', cond: 'love_22' },
  { id: 42, tier: 1, title: '黑方片/卸甲归心', desc: '令黑方片沉溺欲海，开启「卸甲归心」结局线。', cond: 'lust_22' },
  { id: 43, tier: 1, title: '白梅花/北窗手记', desc: '令白梅花倾心相许，开启「北窗手记」结局线。', cond: 'love_23' },
  { id: 44, tier: 1, title: '白梅花/梅花A', desc: '令白梅花沉溺欲海，开启「梅花A」结局线。', cond: 'lust_23' },
  { id: 45, tier: 1, title: '琼/祈向魔座', desc: '令琼倾心相许，开启「祈向魔座」结局线。', cond: 'love_31' },
  { id: 46, tier: 1, title: '琼/弃誓圣女', desc: '令琼沉溺欲海，开启「弃誓圣女」结局线。', cond: 'lust_31' },
  { id: 47, tier: 1, title: '普林希斯/古龙伴侣', desc: '令普林希斯倾心相许，开启「古龙伴侣」结局线。', cond: 'love_32' },
  { id: 48, tier: 1, title: '普林希斯/驯龙契约', desc: '令普林希斯沉溺欲海，开启「驯龙契约」结局线。', cond: 'lust_32' },
  { id: 49, tier: 1, title: '嘉德·卸冠倾心', desc: '令嘉德卸下神座戒律并倾心相许，步入「黄昏之约」结局线。', cond: 'love_33' },
  { id: 50, tier: 1, title: '嘉德·白羽蒙尘', desc: '令嘉德抛却天界清规并沉溺欲海，步入「坠落天羽」结局线。', cond: 'lust_33' },
  { id: 51, tier: 1, title: '葵希罗/褪影新生', desc: '令葵希罗卸下替身执念并倾心相许，开启「褪影新生」结局线。', cond: 'love_34' },
  { id: 52, tier: 1, title: '葵希罗/新王临座', desc: '令葵希罗沉溺欲海并甘为新狂王，开启「新王临座」结局线。', cond: 'lust_34' },
  { id: 53, tier: 1, title: '菲娅/魔界小公主', desc: '令菲娅倾心相许，开启「魔界小公主」结局线。', cond: 'love_35' },
  { id: 54, tier: 1, title: '菲娅/天穹魔女', desc: '令菲娅沉溺欲海，开启「天穹魔女」结局线。', cond: 'lust_35' },
  // 【C 区 2026-10-24】玛奥（17）与莉莉（24）补入上面同一批（名单从 9 人扩到
  //   11 人）。判定不新增代码：achievement-bus 按 `love_<cid>` / `lust_<cid>`
  //   的键名正则自动接上 CHECKS（achievement-bus.js:257-263）。
  { id: 55, tier: 1, title: '玛奥/心之所择', desc: '令玛奥倾心相许，开启「心之所择」结局线。', cond: 'love_17' },
  { id: 56, tier: 1, title: '玛奥/契约归宿', desc: '令玛奥沉溺欲海，开启「契约归宿」结局线。', cond: 'lust_17' },
  { id: 57, tier: 1, title: '莉莉/妹妹与家', desc: '令莉莉倾心相许，开启「妹妹与家」结局线。', cond: 'love_24' },
  { id: 58, tier: 1, title: '莉莉/百信传名', desc: '令莉莉沉溺欲海，开启「百信传名」结局线。', cond: 'lust_24' },
  { id: 59, tier: 1, title: '露露姆/五百年之约', desc: '令露露姆倾心相许，开启「五百年之约」结局线。', cond: 'love_37' },
  { id: 60, tier: 1, title: '露露姆/魔典新章', desc: '令露露姆沉溺欲海，开启「魔典新章」结局线。', cond: 'lust_37' },
  { id: 61, tier: 3, title: '古龙传世四宝', desc: '集齐龙之山脉王道教化献礼四件套（始祖龙煌枪、苍穹龙皇铠、龙血霸王戒、龙魂逆鳞戒）。', cond: 'dragon_regalia_set' },
];

/** 十阶远征位面首领个人双线结局键表（20 键；单独汇总于图鉴与回想屋，不影响既有 28 结局【万象终局】） */
const BOSS_ENDS = Object.freeze({
  boss_1_love: '白露/偏殿安神香',
  boss_1_lust: '白露/靡靡百花炉',
  boss_2_love: '克拉拉/终身合伙契',
  boss_2_lust: '克拉拉/肉偿高利贷',
  boss_3_love: '奈菲尔/摘纱独舞夜',
  boss_3_lust: '奈菲尔/蜃楼欢场后',
  boss_4_love: '薇薇安/核心零距离',
  boss_4_lust: '薇薇安/过载快感炉',
  boss_5_love: '椿/永春共生树',
  boss_5_lust: '椿/丰饶授粉床',
  boss_6_love: '梅露辛/退圈告白曲',
  boss_6_lust: '梅露辛/深喉打赏夜',
  boss_7_love: '伊丽莎白/永夜同棺誓',
  boss_7_lust: '伊丽莎白/贪精夜宵宴',
  boss_8_love: '赫尔薇尔/缠尾伴侣礼',
  boss_8_lust: '赫尔薇尔/握尾熔冰夜',
  boss_9_love: '乌列尔/改宗新神颂',
  boss_9_lust: '乌列尔/极乐异端刑',
  boss_10_love: '阿斯托莉亚/星殿终寂之时',
  boss_10_lust: '阿斯托莉亚/神格熔融之夜',
});

module.exports = { ACHIEVEMENTS, ROSTER, ENDS, BOSS_ENDS, TALS_TARGET };
