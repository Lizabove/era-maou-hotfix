/**
 * @file 角色专属初始化的分发注册表与 8 个实现（issue #21）。
 *
 * 分发语义（issue #21 定）：
 *     SIF NO:ARG >= 17 || NO:ARG == 0
 *     TRYCALLFORM CHARA_EX_{NO:ARG}
 * 条件为真（编号 ≥17 或 =0）才分发——编号 1-16 的角色从不分发，是设计
 * 而非遗漏。45 个角色只有 8 个实现，其余走「空间内缺失」路径（合法缺失，
 * 返回本调用点的 whenMissing 0，不报错）。ere 以角色 ID 直接寻址，
 * 「注册序换算为编号」的做法（读档钩子里的调用方式）不再需要。
 */

const era = require('#/era-electron');
const { DispatchFamily } = require('#/system/dispatch/dispatch-family');
const { chara } = require('#/facade/chara');

// 声明的编号空间（150/223/777 原版未实装废案已归档移除；211 仅作 PREVIEW_SLOT 预览槽保留），
// 离线生成（#7 决议「索引全部离线生成」——运行时不能扫描文件，dev-guides/18-tools.md）。
const DECLARED_CHARA_IDS = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21,
  22, 23, 24, 31, 32, 33, 34, 35, 36, 37,
  41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56,
  57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72,
  73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88,
  100, 201, 202, 203, 204, 205,
  206, 207, 208, 209, 210, 211 /* PREVIEW_SLOT */,
];

const chara_ex = new DispatchFamily('CHARA_EX', DECLARED_CHARA_IDS);

let get_ex_kojo_num_local = 0;
const ex_talent_names = [];

/**
 * get_ex_kojo_num：扫描 EX 素质 101..800，最后一格
 * 命中者映射到扩展口上编号。没命中返回 0。
 *
 * 【2026-10-23 修】原实现用不清零的静态局部（`get_ex_kojo_num_local`），
 * 无命中时残留上一次的结果 ⇒ 没有 EX 口上的角色会**继承上一个被解析角色
 * 的口上编号**（葵希罗 34 会说出嘉德/菲娅的台词）。操作者拍板 3A 修掉：
 * 每次进函数先清零。
 * @param {number} cid 角色 ID
 * @returns {number} 扩展口上编号（1001..1700），无命中 0
 */
function get_ex_kojo_num(cid) {
  get_ex_kojo_num_local = 0;
  for (let count = 101; count < 801; count += 1) {
    if (era.get(`ex_talent:${cid}:${count}`)) {
      get_ex_kojo_num_local = count + 900;
    }
  }
  return get_ex_kojo_num_local;
}

/**
 * ex_talentname_init：初始化非存档的 EX 素质名表。
 * @returns {boolean} 本次是否执行了初始化
 */
function ex_talentname_init() {
  if (
    String(ex_talent_names[0] ?? '').length > 1 ||
    String(ex_talent_names[1] ?? '').length > 1
  ) {
    return false;
  }
  Object.assign(ex_talent_names, {
    0: '灵魂错位',
    1: '近卫',
    2: '后代',
    3: '魔王替身',
    4: '狂王替身',
    101: '琼',
    102: '普林希斯',
    103: '嘉德',
    104: '菲娅',
    105: '露露姆',
    200: '魔王',
    // [ARCHIVED] 原版未实装废案：223 丽塔 / 777 卡拉已封存
    // 223: '丽塔',
    // 777: '卡拉',
    801: '无双',
    802: '魔攻',
    803: '坚固',
    804: '圣盾',
    805: '2连击',
    806: '先攻',
    807: '荆棘',
    808: '蚀心',
    809: '破甲',
    810: '复仇',
    811: '嗜血',
    812: '背水',
    813: '死志',
    901: '一人军团',
    902: '魔女',
    903: '魔界公主',
    904: '天神',
  });
  return true;
}

/** @param {number} id EX 素质序号 */
function ex_talentname(id) {
  return ex_talent_names[id] ?? '';
}

// 8 个实现：函数体即全部内容（各 1-3 行 EX_TALENT 赋值，
// #11 已判定「数据不是代码」）。EX_TALENT 序号语义 = ex_talentname_init 的名称表，注释逐个标注。
chara_ex.register(0, (cid) => {
  // EX_TALENT:200 = 魔王
  era.set(`ex_talent:${cid}:200`, 1);
});
chara_ex.register(31, (cid) => {
  // EX_TALENT:101 = 琼
  era.set(`ex_talent:${cid}:101`, 1);
  if ((era.get(`cflag:${cid}:16`) || 0) === 0) chara(cid).train.初吻对象 = -1;
});
chara_ex.register(32, (cid) => {
  // EX_TALENT:102 = 普林希斯
  era.set(`ex_talent:${cid}:102`, 1);
  if ((era.get(`cflag:${cid}:16`) || 0) === 0) chara(cid).train.初吻对象 = -1;
});
chara_ex.register(33, (cid) => {
  // EX_TALENT:103 = 嘉德
  era.set(`ex_talent:${cid}:103`, 1);
  if ((era.get(`cflag:${cid}:16`) || 0) === 0) chara(cid).train.初吻对象 = -1;
});
chara_ex.register(34, (cid) => {
  // EX_TALENT:4 = 狂王替身、801 = 无双、901 = 一人军团
  era.set(`ex_talent:${cid}:4`, 1);
  era.set(`ex_talent:${cid}:801`, 1);
  era.set(`ex_talent:${cid}:901`, 1);
  chara(cid).system.反抗刻印履历 = 3;
  if ((era.get(`cflag:${cid}:16`) || 0) === 0) chara(cid).train.初吻对象 = -1;
  // 同步开局「狂王性别」（flag:558：1=女性 / 0·2=扶她），覆盖 Chara34.yml 默认扶她(121)与阴茎状态(318)，
  // 使来袭、狂王城收编、研究所复活三条入队路径行为一致
  const king_gender = era.get('flag:558') || 0;
  if (king_gender === 1) {
    chara(cid).chara.扶她 = 0;
    chara(cid).chara.男人 = 0;
    chara(cid).chara.阴茎的状态 = 0;
  } else if (king_gender === 0 || king_gender === 2) {
    chara(cid).chara.扶她 = 1;
    chara(cid).chara.男人 = 0;
  }
});
chara_ex.register(35, (cid) => {
  // EX_TALENT:104 = 菲娅
  era.set(`ex_talent:${cid}:104`, 1);
  if ((era.get(`cflag:${cid}:16`) || 0) === 0) chara(cid).train.初吻对象 = -1;
});
chara_ex.register(37, (cid) => {
  // EX_TALENT:105 = 露露姆（引导魅魔，2026-10-25 新增）
  era.set(`ex_talent:${cid}:105`, 1);
  // CFlag.yml 与 CStr.yml 为空表，预设里的 フラグ / CSTR 在 addCharacter 时不自动落 data，
  // 统一在专属初始化钩子里补偿（开局加入与研究所复活都会经过 add_chara_ex）：
  const view = chara(cid);
  view.stronghold.出售与助手资格 = 2; // CFLAG:0 = 2（可当助手）
  view.invasion.状态 = 0; // CFLAG:1 = 0（据点待机）
  view.chara.好感度 = 300; // CFLAG:2 = 300（对标 AM 弗理希艾尔初始好感）
  view.chara.等级 = 15; // CFLAG:9 = 15
  view.dungeon.攻击力 = 60; // CFLAG:11 = 60
  view.dungeon.防御力 = 60; // CFLAG:12 = 60
  view.chara.基础攻击 = 60; // CFLAG:13 = 60
  view.chara.基础防御 = 60; // CFLAG:14 = 60
  view.train.初吻对象 = -1; // CFLAG:16 = -1（未初吻）
  view.train.着衣状态 = 15; // CFLAG:40 = 15（穿戴整齐：内裤+胸罩+上衣+裙装）
  view.train.上衣类型 = 209; // CFLAG:41 = 209（女仆装）
  view.chara.善恶值 = -80; // CFLAG:151 = -80（混沌）
  era.set(`cflag:${cid}:152`, 80); // 信仰值 80（信仰魔王大人）
  view.chara.命名检查 = 1; // CFLAG:420 = 1
  if (era.get(`cflag:${cid}:700`) === undefined) {
    view.chara.收藏 = 1; // 默认收藏保护
  }
  // 锁死恶魔年龄 498 岁（451 === 452 时不显示「换算人类」字样）与 157.6cm 巨乳萝莉三围
  view.chara.年龄 = 498; // CFLAG:451 = 498
  view.chara.种族年龄 = 498; // CFLAG:452 = 498
  view.chara.身高 = 1576; // CFLAG:453 = 157.6 cm
  view.chara.体重 = 452; // CFLAG:454 = 45.2 kg
  view.chara.胸围 = 930; // CFLAG:455 = 93.0 cm (G)
  view.chara.腰围 = 545; // CFLAG:456 = 54.5 cm
  view.chara.臀围 = 865; // CFLAG:457 = 86.5 cm
  era.set(`cflag:${cid}:458`, 251); // 胸围差 25.1 cm
  era.set(`cflag:${cid}:459`, 679); // 下胸围 67.9 cm
  view.chara.武装 = -1; // CFLAG:550 = -1
  view.event.装饰 = -1; // CFLAG:551 = -1
  view.event.装饰2 = -1; // CFLAG:552 = -1
  era.set(`cstr:${cid}:60`, '露露姆'); // 一人称
});
// [ARCHIVED] 原版未实装废案：223 丽塔 / 777 卡拉已封存
// chara_ex.register(223, (cid) => {
//   era.set(`ex_talent:${cid}:223`, 1);
// });
// chara_ex.register(777, (cid) => {
//   era.set(`ex_talent:${cid}:777`, 1);
// });

/**
 * 角色专属初始化的分发入口（issue #21）。新游戏加入角色后逐个调用
 * （ere 侧直接传角色号）。
 *
 * @param {number} chara_id 角色 ID
 * @returns {Promise<any>} 实现的返回值；分发条件不满足或空间内缺失时返回 0
 */
async function add_chara_ex(chara_id) {
  if (!(chara_id >= 17 || chara_id === 0) || (chara_id >= 41 && chara_id <= 88)) {
    return 0;
  }
  return chara_ex.call(chara_id, { whenMissing: 0, args: [chara_id] });
}


/**
 * 12 个通用战斗关键词查询表（EX_TALENT 802..813）。
 * chara-talents.js 的「战斗：」分组会自动渲染 ex_talent:801..899。
 */
const COMBAT_KEYWORDS = {
  802: { id: 802, name: '魔攻', shortDesc: '伤害计算无视目标防御' },
  803: { id: 803, name: '坚固', shortDesc: '单次所受HP伤害封顶为最大HP的20%' },
  804: { id: 804, name: '圣盾', shortDesc: '每场战斗抵挡首次大于0的HP伤害并消耗圣盾' },
  805: { id: 805, name: '2连击', shortDesc: '单次出手连续结算2次打击' },
  806: { id: 806, name: '先攻', shortDesc: '先攻判定大幅占优（双方皆有时回退常规速度）' },
  807: { id: 807, name: '荆棘', shortDesc: '受直接攻击时反弹自身当前防御45%（至少15点）真实伤害' },
  808: { id: 808, name: '蚀心', shortDesc: '攻击附带气力伤害提升至1.5倍' },
  809: { id: 809, name: '破甲', shortDesc: '命中后额外削减目标当前防御25%（下限10%）' },
  810: { id: 810, name: '复仇', shortDesc: '团队战触发复仇标记时，首回合攻击1.5倍且必先手' },
  811: { id: 811, name: '嗜血', shortDesc: '造成HP伤害的25%转化为自身体力' },
  812: { id: 812, name: '背水', shortDesc: 'HP低于40%时伤害1.4倍，且每战免疫1次气力归零' },
  813: { id: 813, name: '死志', shortDesc: '战败退场时对敌手造成自身最大HP15%真实伤害并剥除圣盾' },
};

module.exports = {
  add_chara_ex,
  chara_ex,
  DECLARED_CHARA_IDS,
  COMBAT_KEYWORDS,
  get_ex_kojo_num,
  ex_talentname_init,
  ex_talentname,
};
