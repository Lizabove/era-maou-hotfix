/**
 * @file 角色身高、体重、三围、年龄与种族年龄的生成（issue #332、#385）。
 *
 * 若干段落只作为本文件内部的计算步骤（三围生成 / 年龄取点），不扩大公开 API。
 * normal_point_pickup 由 #385 随 char_age_generate 实现——它是后者的取点
 * 步骤，不是独立入口；char_bust_regenerate_wapped 不在该工单范围，后来
 * 在本文件另行实现。
 *
 * config_age_setting 与 race_config 已随 #547 实现为 ere/page/page-config-age.js
 * （配置界面）；cup_size 已随 #390 实现。
 */

const era = require('#/era-electron');
const { char_age_expect, rf_all } = require('#/chara/chara-family');
const { game } = require('#/facade/game');
const { chara } = require('#/facade/chara');

const default_rand = (n) => Math.floor(Math.random() * n);
const int = Math.trunc;

const WOMAN = [
  [
    128200, 134200, 140200, 145000, 147900, 149500, 149800, 149900, 150000,
    150100,
  ],
  [
    140100, 146600, 152400, 156300, 158600, 159800, 160100, 160200, 160300,
    160400,
  ],
  [
    152700, 159200, 164500, 167600, 169300, 170100, 170300, 170400, 170500,
    170600,
  ],
  [
    21800, 24500, 28000, 32000, 35500, 37800, 39000, 39900, 40000, 40100, 40200,
    40200, 40200,
  ],
  [
    31100, 35400, 40000, 44000, 47100, 49000, 50100, 50700, 51100, 51400, 51700,
    51900, 52000,
  ],
  [
    46500, 54000, 60500, 64500, 66100, 67000, 67200, 67500, 68000, 68400, 68700,
    68900, 69000,
  ],
];
const MAN = [
  [
    127900, 132200, 137200, 144000, 151900, 158500, 158800, 160300, 160500,
    160900,
  ],
  [
    140200, 145300, 151900, 159500, 165900, 169800, 171600, 172300, 172700,
    173100,
  ],
  [
    152000, 158900, 166900, 175100, 180200, 182800, 184000, 184500, 184800,
    185000,
  ],
  [
    23600, 24800, 28400, 32000, 36500, 40600, 43500, 45300, 46300, 46500, 46700,
    46800, 47000,
  ],
  [
    33700, 37700, 42500, 48100, 53400, 57100, 59400, 60700, 61400, 61600, 61800,
    61900, 62000,
  ],
  [
    51400, 57600, 64700, 72600, 79100, 82500, 83900, 84500, 84700, 84900, 85100,
    85200, 85200,
  ],
];

function statistics(age, male) {
  const table = male ? MAN : WOMAN;
  const index = Math.max(0, Math.min(12, age - 10));
  const height_index = Math.min(index, 9);
  return [
    table[0][height_index],
    table[1][height_index],
    table[2][height_index],
    table[3][index],
    table[4][index],
    table[5][index],
  ];
}

function normal_range_pickup(low, middle, high, rand, scale = -1) {
  let point = scale;
  if (point < 0) {
    const roll = rand(34) + 1;
    if (roll <= 2) point = rand(20);
    else if (roll <= 8) point = rand(20) + 20;
    else if (roll <= 17) point = rand(10) + 40;
    else if (roll <= 26) point = rand(10) + 50;
    else if (roll <= 32) point = rand(20) + 60;
    else point = rand(20) + 80;
  } else {
    point = Math.min(point, 100);
  }
  const value =
    point <= 50
      ? low + int(((middle - low) * point) / 50)
      : middle + int(((high - middle) * (point - 50)) / 50);
  return [value, point];
}

function char_hweight_generate(cid, age, rand) {
  const t = (index) => era.get(`talent:${cid}:${index}`) || 0;
  const stats = statistics(age, t(122) !== 0);
  let heights;
  let weights;
  if (t(100)) {
    heights = [
      stats[0] * 2 - int((stats[0] + stats[1]) / 2),
      stats[0],
      int((stats[0] + stats[1]) / 2),
    ];
    weights = [
      stats[3] * 2 - int((stats[3] + stats[4]) / 2),
      stats[3],
      int((stats[3] + stats[4]) / 2),
    ];
  } else if (t(99)) {
    heights = [
      int((stats[1] + stats[2]) / 2),
      stats[2],
      stats[2] * 2 - int((stats[1] + stats[2]) / 2),
    ];
    weights = [
      int((stats[4] + stats[5]) / 2),
      stats[5],
      stats[5] * 2 - int((stats[4] + stats[5]) / 2),
    ];
  } else {
    heights = [
      int((stats[0] + stats[1]) / 2),
      stats[1],
      int((stats[1] + stats[2]) / 2),
    ];
    weights = [
      int((stats[3] + stats[4]) / 2),
      stats[4],
      int((stats[4] + stats[5]) / 2),
    ];
  }
  let [height, scale] = normal_range_pickup(...heights, rand);
  let [weight] = normal_range_pickup(...weights, rand, scale);
  const race = t(314);
  if (race === 1 || race === 7) {
    height += int(((height - 109000) * 3) / 20);
    weight += int(((weight - 17000) * 3) / 20);
  } else if (race === 5) {
    height += int((height - 109000) / 4);
    weight += int(((weight - 17000) * 4) / 5);
  } else if (race === 10) {
    height -= int(((height - 109000) * 15) / 20);
    weight -= int(((weight - 17000) * 12) / 20);
  } else if (race === 11) {
    height -= int(((height - 109000) * 9) / 20);
    weight -= int(((weight - 17000) * 7) / 20);
  } else if (t(220) && t(319) === 6) {
    height = int(height / 3);
    weight = int(weight / 3);
  } else if (t(220) && t(319) === 7) {
    height *= 2;
    weight *= 2;
  }
  if (t(248)) weight = int((weight * 108) / 100);
  if (t(248) && t(122)) weight = int((weight * 108) / 100);
  if (t(256)) weight = int((weight * 92) / 100);
  if (t(256) && t(122)) weight = int((weight * 103) / 100);
  if (t(115)) weight = int((weight * 115) / 100);
  return [height, weight];
}

function under_bust(cid, height) {
  const t = (index) => era.get(`talent:${cid}:${index}`) || 0;
  let value = int((height * (43100 + t(308))) / 100000);
  if (t(248)) value = int((value * 105) / 100);
  if (t(256)) value = int((value * 98) / 100);
  return value;
}

/**
 *
 * @param {number} cid 角色 ID
 * @param {number} source_age 年龄（char_age_generate 或调用方直传）
 * @param {number} height 身高（×100 精度）
 * @param {(n: number) => number} rand 随机源
 * @returns {[number, number, number]} [胸围, 下胸围, 胸围差]（均 ×100 精度）
 */
function char_bust_generate(cid, source_age, height, rand) {
  const t = (index) => era.get(`talent:${cid}:${index}`) || 0;
  let age = source_age;
  let difference;
  if (t(116) && age >= 14) {
    difference = age >= 16 ? 5000 + rand(25) * 100 : 2500 + rand(50) * 100;
  } else if (t(109) && age >= 14) {
    difference = age >= 16 ? 10000 + rand(25) * 100 : 7500 + rand(50) * 100;
  } else if (age <= 11 && t(135)) {
    difference = rand(25) * 100;
  } else if (age <= 14 && t(135)) {
    difference = rand(50) * 100;
  } else if (
    age >= 16 ||
    t(110) ||
    t(114) ||
    t(119) ||
    (age < 16 && !t(135) && !t(109) && !t(116))
  ) {
    // 取值和衰减都使用同一段计算年龄，避免长寿角色的衰减系数变成负数。
    age = Math.max(16, Math.min(24, age));
    const age_count = 16 - age;
    let low = 12500;
    let high = 20000;
    const middle =
      int(((age - 16) * (17500 + 20000 - 12500 - 15000)) / 2 / 8) +
      int((12500 + 15000) / 2);
    const center = int((low + high) / 2);
    if (middle < center) high = middle * 2 - low;
    else low = middle * 2 - high;
    [difference] = normal_range_pickup(low, middle, high, rand);
    if (t(119) && age >= 16) difference += 22500 + rand(5000);
    else if ((t(119) && age >= 12) || (t(114) && age >= 16))
      difference += 12500 + rand(7500);
    else if ((t(114) && age >= 12) || (t(110) && age >= 12))
      difference += 7500 + rand(7500);
    if (t(119) && (rand(2) === 0 || t(130))) {
      difference += 18000 + rand(2000) + rand(2000) + rand(3000);
    }
    if (age_count < 0) difference = int((difference * (20 + age_count)) / 20);
  } else if (t(122)) {
    difference = 2500 + rand(30) * 100;
    if (t(256)) difference -= rand(15) * 100;
    if (t(248)) difference += rand(65) * 200;
    if (t(115)) difference += rand(50) * 200;
  } else {
    age = Math.max(12, Math.min(16, age));
    let low = 2500;
    let high = 15000;
    const middle =
      int(((age - 12) * (12500 + 15000 - 2500 - 5000)) / 2 / 4) +
      int((5000 + 2500) / 2);
    const center = int((low + high) / 2);
    if (middle < center) high = middle * 2 - low;
    else low = middle * 2 - high;
    [difference] = normal_range_pickup(low, middle, high, rand);
  }
  const bust_under = under_bust(cid, int(height / 100)) * 100;
  return [bust_under + difference, bust_under, difference];
}

/**
 * 种族年龄表的取槽（FLAG:26/27 的 base-1000 打包整数；#105 决议四改为数组
 * 承载：槽 0-5 落 种族年龄设定_0、槽 6-7 落 种族年龄设定_1，低位在前）。
 *
 * 槽 8 及以后越出数组承载，一律返回 0（槽 8 只在种族编号 12 上出现，见
 * race_id_of）。
 *
 * @param {number} slot 槽号（race_id_of 的返回值）
 * @returns {number} 该槽的三位设定值（百位算法档 / 十位数量级 / 个位倍数）
 */
function race_config_value(slot) {
  if (slot >= 0 && slot <= 5) return game.chara.种族年龄设定_0[slot] ?? 0;
  if (slot === 6 || slot === 7) return game.chara.种族年龄设定_1[slot - 6] ?? 0;
  return 0;
}

/**
 * 种族编号（TALENT:314）→ 种族年龄表的槽号。
 *
 * **编号 7-9（暗精灵 / 堕天使 / 魔族）不经过本函数**：race_age_generate
 * 与 human_age_generate 在入口对这三个编号原样返回，不走槽号换算。
 *
 * 霍比特人（10）与矮人（11）的名称编号跳过了 7-9，故减 3 回到槽 6-7。
 *
 * @param {number} race_no TALENT:314（只可能是 0-6 与 10 以上）
 * @returns {number} 槽号（-1 = 未设定种族）
 */
function race_id_of(race_no) {
  const race_id = race_no - 1;
  return race_id > 8 ? race_id - 3 : race_id;
}

/**
 * 三位设定值的解包。
 * @param {number} raw 表值（百位算法档 / 十位数量级 / 个位倍数）
 * @returns {{cla: number, deg: number, num: number}} 档位、数量级、倍数
 */
function unpack_race_config(raw) {
  return {
    deg: int(raw / 10) % 10,
    num: raw % 10,
    cla: int(raw / 100),
  };
}

/**
 * 种族编号（TALENT:314）→ 解包后的档位三元组（先取槽，未设定种族（槽号
 * -1）时按档位 1 处理，再拆三位）。
 * @param {number} race_no TALENT:314
 * @returns {{cla: number, deg: number, num: number}} 档位、数量级、倍数
 */
function race_config_of(race_no) {
  const slot = race_id_of(race_no);
  return unpack_race_config(slot < 0 ? 1 : race_config_value(slot));
}

/** 数值的十进制位数 */
function digit_count(value) {
  return String(value).length;
}

/**
 * normal_point_pickup：从中值附近的 5 个点按 1,3,9,3,1 的权重取点（模拟
 * 正态分布）。
 *
 * roll = rand(17) + 1 落在 [1,17]，五条分支已穷尽，故不造一个永远不会走
 * 的 else。
 *
 * @param {number} middle 中值
 * @param {(n: number) => number} rand 随机源
 * @returns {number} 中值 ±0..2
 */
function normal_point_pickup(middle, rand) {
  const roll = rand(17) + 1;
  if (roll === 1) return middle - 2;
  if (roll <= 4) return middle - 1;
  if (roll <= 13) return middle;
  if (roll <= 16) return middle + 1;
  return middle + 2;
}

/**
 * race_age_generate：由人类换算年龄与种族编号算种族年龄。
 *
 * 表值三位 ABC 的语义（各档的算式见下方分支）：
 *   A 算法档：0 整数倍 / 1 小数倍 / 2 0～上限 / 3 上限/2～上限 / 4 年龄～上限；
 *   B 数量级：上限 = C × 10^B；C 倍数。
 * 档位 5 起没有分支，落到末尾原样返回 0——不要顺手补一支。
 * @param {number} human_age 人类换算年龄
 * @param {number} race_no TALENT:314
 * @param {(n: number) => number} [rand] 随机源
 * @returns {number} 种族年龄
 */
function race_age_generate(human_age, race_no, rand = default_rand) {
  // 堕落种族（暗精灵 7 / 堕天使 8 / 魔族 9）：三个编号都在入口原样
  // 返回人类年龄（见 race_id_of 头注）
  if ((race_no >= 7 && race_no < 10) || race_no >= 12) return human_age;

  // コンフィグで設定された种族ごとの設定値を取得
  const { cla, deg, num } = race_config_of(race_no);
  // 档位上限 = 倍数 × 10^数量级（cla 0/2/3/4 四支都从它派生，见下方各支）
  const cap = num * 10 ** deg;

  if (cla === 0) {
    // 年齢の整数倍
    return human_age * cap + rand(cap);
  }
  if (cla === 1) {
    // 年齢の小数倍（整数除算で切り捨て）
    return int((human_age * (deg * 10 + num)) / 10);
  }
  if (cla === 2) {
    // 0～上限：桁の出方を偏らせてみる
    const ceiling = 10 ** rand(digit_count(cap) + 1) * 10;
    return rand(Math.min(cap, ceiling));
  }
  if (cla === 3) {
    // 上限/2 ～ 上限
    const half = int(cap / 2);
    return rand(half) + half;
  }
  if (cla === 4) {
    // 年齢～上限：桁の出方を偏らせてみる
    const limit = cap;
    let age = 10;
    for (let i = 0; i <= digit_count(limit); i += 1) {
      if (rand(5) < 2) break;
      age *= 10;
    }
    if (age > limit) age = limit;
    if (human_age >= age) age = human_age + 1;
    return rand(age - human_age) + human_age;
  }
  return 0;
}

/**
 * human_age_generate：种族年龄 → 人类换算年龄（种族年龄表的反向换算，
 * 月替时随种族年龄 +1 重算 CFLAG:451）。
 *
 * 小数倍档用 `(race_age * 10 + 5) / …` 的整型式做四舍五入；档位 2 起的三个
 * 随机档没有唯一反解，回落直接取种族年龄（CFLAG:452，调用点手头的是
 * CFLAG:451 的人类年龄）。
 *
 * @param {number} race_age 种族年龄（调用点传 CFLAG:452）
 * @param {number} cid 角色 ID
 * @returns {number} 人类换算年龄
 */
function human_age_generate(race_age, cid) {
  const race_no = era.get(`talent:${cid}:314`) || 0; // TALENT:314
  // 堕落种族（暗精灵 7 / 堕天使 8 / 魔族 9）：同 race_age_generate，
  // 三个编号都原样返回
  if ((race_no >= 7 && race_no < 10) || race_no >= 12) return race_age;

  const { cla, deg, num } = race_config_of(race_no);

  if (cla === 0) {
    // 年齢の整数倍（割り戻し）
    return int(race_age / (num * 10 ** deg));
  }
  if (cla === 1) {
    // 年齢の小数倍
    return int((race_age * 10 + 5) / (deg * 10 + num));
  }
  // 0～上限 / 上限/2～上限 / 年齢～上限 三档：CFLAG:452（种族年龄）
  return era.get(`cflag:${cid}:452`) || 0;
}

/**
 * char_age_generate：按经历推算并生成人类年龄与种族年龄。
 *
 * 顺序是三条互相覆盖的约束：经历推算值（char_age_expect + 17，夹到
 * [12,35]）→ 近正态取点（±2）→ 家族成员的年龄（见下方分支）→ 后代固定
 * 10 岁。人类年龄 ≤ 14 时补盖未熟（TALENT:135，train 域，经门面写）。
 *
 * **家族分支按 rf_all 返回的关系码分档**（1 兄 / 2 姊 → 取小；3 弟 / 4 妹 →
 * 取大；5 父 / 6 母 → 压到成员年龄 −6 以上；7 儿 / 8 娘 → 抬到成员年龄 + 6），
 * 对全体家族成员生效。
 * @param {number} cid 角色 ID
 * @param {(n: number) => number} [rand] 随机源
 * @returns {number[]} [人类换算年龄, 种族年龄]
 */
function char_age_generate(cid, rand = default_rand) {
  const t = (index) => era.get(`talent:${cid}:${index}`) || 0;

  // 根据经历推测年龄
  let age = 17 + char_age_expect(cid); // char_age_expect
  age = Math.max(12, Math.min(35, age)); // 夹到 [12,35]
  age = normal_point_pickup(age, rand);

  // 家族成员的年龄约束。rf_all 的第三实参（return_type）为真时
  // 成对返回 [成员角色号, 关系码]，分支按关系码分档。
  for (const [member, relation] of rf_all(cid, -1, true)) {
    const member_age = era.get(`cflag:${member}:451`) || 0; // CFLAG:451 年齢
    if (relation === 1 || relation === 2) age = Math.min(age, member_age);
    else if (relation === 3 || relation === 4) age = Math.max(age, member_age);
    else if (relation === 5 || relation === 6)
      age = Math.max(10, Math.min(age, member_age - 6));
    else if (relation === 7 || relation === 8)
      age = Math.max(age, member_age + 6);
  }

  // 后代年龄按相当于人类 10 岁设定
  if (era.get(`ex_talent:${cid}:2`)) age = 10;

  const race_age = race_age_generate(age, t(314), rand);

  // 人类年龄低于 14 即为未熟（TALENT:135，train 域属性，走门面）
  // 【2026-10-17 修】补对称分支：年龄**超过** 14 时要把 **本函数自己盖的**
  //   未熟标记清掉。原先只写不擦 —— 角色早年按 ≤14 生过一次（或反复重掷
  //   年龄生成）后，年龄抬到成年，`talent:135` 却永久留着，于是
  //   `draw_status_screen` 的射精槽段把它当成「未熟」整段跳过：
  //   **玩家（魔王）21 岁、`talent:122` 男人、`talent:135` 却是 1** ⇒ 射精条消失。
  //   （操作者报的「射精条理应显示，现在没了」就是这个。）
  if (age <= 14) {
    chara(cid).train.未熟 = 1;
  } else if (era.get(`talent:${cid}:135`)) {
    chara(cid).train.未熟 = 0;
  }
  return [age, race_age];
}

/**
 * char_body_generate_wapped：生成角色身体数据并写进 CFLAG:451-457。
 *
 * 年龄和三围都隐藏时，若启用了妊娠判定仍须初始化缺失数据。
 * 仅隐藏显示不重掷已有年龄，也不跳过年龄或未熟判定。
 *
 * 默认年龄由 char_size_generate → char_age_generate 生成；村娘 A（165）与
 * 村娘 B（171）另有固定年龄区间。
 *
 * @param {number} cid 角色 ID
 * @param {(n: number) => number} [rand] 随机源
 */
function char_body_generate_wapped(cid, rand = default_rand) {
  const settings = era.get('flag:5') || 0; // FLAG:5 开局设置位图
  const visible = (settings & ((1 << 12) | (1 << 15))) !== 0;
  if (!visible && (!(settings & 4) || chara(cid).chara.年龄)) return;

  const t = (index) => era.get(`talent:${cid}:${index}`) || 0;
  let age = 0;
  if (t(165))
    age = rand(2) + 12; // 村女A
  else if (t(171)) age = rand(2) + 17; // 村女B
  const body = char_size_generate(cid, age, 0, rand); // 缺省年龄交回年龄生成

  // 依次写入 CFLAG:451-457
  for (let offset = 0; offset < 7; offset += 1) {
    era.set(`cflag:${cid}:${451 + offset}`, body[offset]);
  }
}

/**
 *
 * 角色定制里切换胸围类素质（绝壁/贫乳/巨乳/爆乳/超乳）后重掷三围。
 * FLAG:5 位 15（显示三围开关）关闭时整体不动；CFLAG:451（年龄）或
 * CFLAG:453（身高）任一缺失时退化为全身重生成；否则只重算胸围、
 * 只写 CFLAG:455，不碰 458/459——**不要**改用 `char_size_generate`
 * 的 mode=1 分支代替：那条分支额外做了四项素质加成（t(100)&&t(110)、
 * t(99)、exp:60、t(130)&&t(119)），本函数没有这些，两者不等价。
 *
 * @param {number} cid 角色 ID
 * @param {(n: number) => number} [rand] 随机源
 */
function char_bust_regenerate_wapped(cid, rand = default_rand) {
  const settings = era.get('flag:5') || 0;
  if (((settings >> 15) & 1) === 0) return;

  const age = era.get(`cflag:${cid}:451`) || 0;
  const height = era.get(`cflag:${cid}:453`) || 0;
  if (!age || !height) {
    char_body_generate_wapped(cid, rand);
    return;
  }

  const [bust] = char_bust_generate(cid, age, height * 100, rand);
  era.set(`cflag:${cid}:455`, int(bust / 100));
}

/**
 * 12 位专属女主 + 36 狂王固定体型表（[人类年龄, 种族年龄, 身高×10, 体重×10, 胸围×10, 腰围×10, 臀围×10]）。
 * 2026-11-21 拍板锁死：莉莉(24 姐姐 166.0cm/G) > 玛奥(17 妹妹 163.0cm/A) > 露露姆(37 157.6cm/G)；
 * 狂王(36)与替身葵希罗(34)设定身体数据完全一致（166.0cm/51.0kg/B89.0-W57.0-H88.0）。
 */
const FIXED_HEROINE_BODY = {
  17: [12, 12, 1630, 485, 815, 565, 845],
  20: [22, 22, 1680, 540, 950, 585, 900],
  21: [21, 21, 1630, 485, 860, 560, 855],
  22: [19, 19, 1610, 470, 845, 555, 840],
  23: [19, 19, 1510, 415, 760, 525, 780],
  24: [16, 16, 1660, 540, 970, 580, 895],
  31: [20, 197, 1690, 500, 835, 565, 875],
  32: [22, 321, 1700, 565, 965, 590, 915],
  33: [20, 523, 1550, 440, 850, 535, 820],
  34: [27, 27, 1660, 510, 890, 570, 880],
  35: [10, 10, 1270, 280, 590, 550, 650],
  36: [27, 27, 1660, 510, 890, 570, 880],
  37: [498, 498, 1576, 452, 930, 545, 865],
};

/**
 * 判断角色是否属于固定体型角色（12 位专属女主 + 36 狂王 + 10 位远征位面首领）。
 * @param {number} cid
 * @returns {boolean}
 */
function is_fixed_body_chara(cid) {
  return (
    Object.prototype.hasOwnProperty.call(FIXED_HEROINE_BODY, cid) ||
    (era.get(`cflag:${cid}:9387`) || 0) > 0
  );
}

/**
 * char_size_generate：生成身高、体重、胸围、腰围与臀围。
 * @param {number} cid 角色 ID
 * @param {number} [source_age=0] 人类换算年龄；0 表示委托年龄生成
 * @param {number} [mode=0] 0=全部生成，1=只重算胸围及其体重差
 * @param {(n: number) => number} [rand] 随机源
 * @param {-1|0|1} [bust_direction=0] 仅实验室升降档传入 1 或 -1，其余重算不限制方向
 * @returns {number[]} [年龄, 种族年龄, 身高, 体重, 胸围, 腰围, 臀围]
 */
function char_size_generate(
  cid,
  source_age = 0,
  mode = 0,
  rand = default_rand,
  bust_direction = 0,
) {
  // 【2026-11-21 专属女主全量固定体型】12 位专属女主 + 36 狂王不走随机重掷，直接返回锁死体型并写 458/459。
  if (mode === 0 && Object.prototype.hasOwnProperty.call(FIXED_HEROINE_BODY, cid)) {
    const fixed = FIXED_HEROINE_BODY[cid];
    if (cid === 37) {
      era.set('cflag:37:458', 251);
      era.set('cflag:37:459', 679);
    } else {
      const under = under_bust(cid, fixed[2]);
      era.set(`cflag:${cid}:459`, under);
      era.set(`cflag:${cid}:458`, Math.max(0, fixed[4] - under));
    }
    return [...fixed];
  }
  const t = (index) => era.get(`talent:${cid}:${index}`) || 0;
  let age = source_age;
  let race_age = 0;
  let height;
  let weight;
  let waist = 0;
  let hip = 0;
  let previous_under = 0;
  let previous_difference = 0;
  if (age <= 0) [age, race_age] = char_age_generate(cid, rand);

  if (mode === 1) {
    height = (era.get(`cflag:${cid}:453`) || 0) * 100; // CFLAG:453 身高
    weight = (era.get(`cflag:${cid}:454`) || 0) * 100; // CFLAG:454 体重
    previous_difference = (era.get(`cflag:${cid}:458`) || 0) * 100; // 胸围差
    previous_under = (era.get(`cflag:${cid}:459`) || 0) * 100; // 下胸围
  } else {
    [height, weight] = char_hweight_generate(cid, age, rand);
    waist = int((height * (3700 + t(308))) / 10000);
    if (t(122)) waist += 8000 - rand(4000);
    if (waist > 60000) waist = int((waist * 983) / 1000);
    if (t(91)) waist = int((waist * 96) / 100);
    if (t(248)) waist = int((waist * 102) / 100);
    if (t(248) && t(122)) waist = int((waist * 105) / 100);
    if (t(115)) waist = int((waist * 115) / 100);
    if (t(256)) waist = int((waist * 98) / 100);
    if (t(314) === 11) waist = int((waist * 104) / 100);
  }

  let [bust, bust_under, bust_difference] = char_bust_generate(
    cid,
    age,
    height,
    rand,
  );
  if (t(100) && t(110)) bust_difference += 1500 + rand(1000);
  if (t(99)) bust_difference -= 2000 + rand(1000);
  if (era.get(`exp:${cid}:60`)) bust_difference += 200 + rand(800); // EXP:60 出产经验
  if (t(130) && t(119)) bust_difference += 8500 + rand(4000);
  // 固定体型和相邻档位的随机区间可能交叠。按存档精度（0.1 cm）保证方向，
  // 先校正再算胸围差和体重，不能只改最终显示值。负数旧值不作为升降基准。
  const lab_resize = mode === 1 && bust_direction !== 0;
  if (lab_resize) {
    const previous_bust = era.get(`cflag:${cid}:455`) || 0;
    let next = int((bust_under + bust_difference) / 100);
    if (previous_bust > 0 && bust_direction > 0) next = Math.max(next, previous_bust + 1);
    if (previous_bust > 1 && bust_direction < 0) next = Math.min(next, previous_bust - 1);
    // 固定体型的旧值可能低于按身高重算的下胸围，差值不能为负。
    bust_under = Math.min(bust_under, next * 100);
    bust_difference = next * 100 - bust_under;
  }
  bust = bust_under + bust_difference;
  era.set(`cflag:${cid}:458`, int(bust_difference / 100));
  era.set(`cflag:${cid}:459`, int(bust_under / 100));

  if (mode !== 1) {
    hip = int((height * (5300 + t(308))) / 10000);
    if (t(91)) hip += 1500;
    if (t(248)) hip = int((hip * 102) / 100);
    if (t(256)) hip = int((hip * 98) / 100);
    if (t(100)) hip = int(hip * 0.96);
    if (t(122)) hip = int(hip * 0.9);
    if (t(115)) hip = int((hip * 115) / 100);
    if (age < 16)
      hip = Math.max(Math.min(hip, bust + Math.max(age - 12, 0) * 1000), waist);
  }

  const bust_weight = bust_weight_units(bust_under, bust_difference);
  let previous = 0;
  if (mode === 1) {
    previous = bust_weight_units(previous_under, previous_difference);
    era.set('e:1', bust_weight - previous); // E:1 仅胸围变化造成的重量差
  }
  // 每单位 250 克，存档精度 100 克。实验室先分别折算再相减，避免一升一降各舍去 50 克。
  weight += lab_resize
    ? (int(bust_weight * 2.5) - int(previous * 2.5)) * 100
    : (bust_weight - previous) * 250;
  if (t(314) === 0) race_age = age;
  return [
    age,
    race_age,
    int(height / 100),
    int(weight / 100),
    int(bust / 100),
    int(waist / 100),
    int(hip / 100),
  ];
}

function bust_weight_units(under, difference) {
  const area = int((under * under) / 100000000);
  const scaled = int((area * difference) / 100000);
  return int((scaled * difference) / 100000);
}

/**
 * 罩杯字母表（28 档）：cal_var == N 时取 `CUP_LETTERS[N - 2]`。下标 0 是
 * AAA（cal_var 2），末位 Z（cal_var 29）。
 */
const CUP_LETTERS = [
  'AAA',
  'AA',
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
  'G',
  'H',
  'I',
  'J',
  'K',
  'L',
  'M',
  'N',
  'O',
  'P',
  'Q',
  'R',
  'S',
  'T',
  'U',
  'V',
  'W',
  'X',
  'Y',
  'Z',
];

/**
 * cup_size：罩杯字母。CFLAG:455（上胸围 ×10）减 under_bust（下胸围）再
 * 整除 25 得 cal_var；cal_var ≤ 1 一律「-」，2..29 查 28 档字母表。
 *
 * cal_var ≥ 30 越出字母表时取空串——正常数据下该档不可达（生成上限正好
 * 落在 Z = 29，见 char_bust_generate 的各档加成上沿）。
 *
 * @param {number} cid 角色 ID
 * @returns {string} 罩杯字母；cal_var ≤ 1 时 `'-'`
 */
function cup_size(cid) {
  // 身高 ×10 直接传给 under_bust
  const height10 = era.get(`cflag:${cid}:453`) || 0; // CFLAG:453 身高(×10)
  const bust10 = era.get(`cflag:${cid}:455`) || 0; // CFLAG:455 上胸围(×10)
  const cal_var = int((bust10 - under_bust(cid, height10)) / 25);
  if (cal_var <= 1) return '-';
  return CUP_LETTERS[cal_var - 2] ?? '';
}

module.exports = {
  FIXED_HEROINE_BODY,
  char_age_generate,
  char_body_generate_wapped,
  char_bust_generate,
  char_bust_regenerate_wapped,
  char_size_generate,
  cup_size,
  human_age_generate,
  is_fixed_body_chara,
  race_age_generate,
  race_config_value,
  under_bust,
  unpack_race_config,
};
