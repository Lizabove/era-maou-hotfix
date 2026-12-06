/**
 * @file 税収：tax_get。
 *
 * 结算结构（四段，全部累加进 TAX:0；TAX:N 是四格税额数组的下标——
 * 合计/土地税/肉便器税/魔王特别税，本文件用四个局部量承接）：威望档位的
 * 「魔界支援」→ 土地税 TAX:1 → 肉便器税 TAX:2 → 魔王特別税 TAX:3。末段按
 * 黑方片加成后一并入账 MONEY 与 EX_FLAG:4444。
 *
 * **整数除法**：算式一律整数截断，本文件逐处 Math.trunc（销售侧
 * multiply_percent 的同款，见 ere/system/stronghold/sale.js）；改成 `/` 的
 * 浮点结果会在「单价 × 天数 × 威望 / 100」一类算式上出偏差。
 *
 * **FLAG:9 的语义（2026-10-25 订正口径）**：这是**收入加成**，不是罚款。
 * 魔王特別税按 `(FLAG:9 + 100)%` 算出的**增量**加进 total、随 total 一并
 * 入账 MONEY（`:280`）——即休息得越多，发税日到手的钱越多。收完清零。
 * #395 的「休息」分支写同一个变量（`+5`，税率百分比的累加，不是税额；
 * 可叠加），两边语义一致：这里是消费点，那里是积累点。属主是 stronghold
 * （ownership/flag-ownership.yml），域内写走 game.stronghold.税金修正
 * ——#395 的调用点即此门面，本文件沿用。
 *
 * 有意不镜像的两处（引擎能力缺席，非漏移植）：
 *   - 分隔线：era.drawLine() 是虚线段，线条字符不逐字镜像 `-`（#175 先例）。
 *   - `WAIT` / `PRINTFORMW` 一律读键：era.print + era.waitAnyKey 两步
 *     展开（PRINTFORMW = PRINTFORM + WAIT），行数与等待次数一致。
 */

'use strict';

const era = require('#/era-electron');
const { game } = require('#/facade/game');
const era_exflag = require('#/era-utils/era-exflag');
const era_flag = require('#/era-utils/era-flag');
const { log_caught_error } = require('#/utils/safe-catch');
const {
  ensure_governance_init,
  get_decree,
  get_stability,
  get_tax_multiplier,
} = require('#/system/stronghold/realm-governance');

/** 七日帝国周结算周期（按累计天数 day_count % 7 === 0，100天共14次） */
const WEEKLY_TAX_INTERVAL = 7;

/**
 * 魔界からの支援：威望（EX_FLAG:99）档位表。
 *
 * `[上限, 单价, 封顶, 文案]`——五档条件依次是
 * `<=20 && >=0`、`<=40 && >20`、`<=60 && >40`、`<=80 && >60`、
 * `<=100 && >80`，即「`> 上一档上限`」；整数域上等价于 `> 上限`（首档的
 * `>= 0` 等价于 `> -1`），故统一写成 `prev_max < p <= max` 的扫描。
 * 首档单价 0、不封顶——合计此刻是刚清零的 0，加上 0 与赋 0 等价；写成
 * `cap: 0` 会把单价也盖成不可观测，故留无封顶。范围外（<0 或 >100）一支
 * 都不命中，连文案都不打。
 */
const PRESTIGE_BRACKETS = [
  { max: 20, rate: 0, cap: Infinity, label: '威望值是【岌岌可危】' },
  { max: 40, rate: 30, cap: 5000, label: '威望值是【动荡不安】' },
  { max: 60, rate: 50, cap: 10000, label: '威望值是【略受质疑】' },
  { max: 80, rate: 50, cap: 30000, label: '威望值是【相安无事】' },
  { max: Infinity, rate: 100, cap: 50000, label: '威望值是【广受爱戴】' },
];

/**
 * 五块领土。前四块同构——「已征服 → 定值 1200 / 否则侵攻度
 * 大于 10 时按 `侵攻度 / 10` 收殖民地税」；第五块只有已征服一支。
 *
 * `conquered` 是已征服的判断条件：第一块按「非零」判定（FLAG:82），
 * 二至四块按 `== 2` 判定，故前者用 `null` 表示「非零」，其余写死数值。
 * 侵攻度的阈值 10 与除数 10 在四块里各写一遍，不抽公共常量——它们是
 * 可以各自被改动的字面量。
 */
const TERRITORIES = [
  {
    flag: 82,
    conquered: null,
    conquered_label: '├ 地上的魔界领土 1200',
    amount: 1200,
    invasion: 81,
    colony_label: '├ 人间界殖民地 ',
  },
  {
    flag: 87,
    conquered: 2,
    conquered_label: '├ 黑暗精灵的领土 1200',
    amount: 1200,
    invasion: 86,
    colony_label: '├ 精灵族领域殖民地 ',
  },
  {
    flag: 89,
    conquered: 2,
    conquered_label: '├ 混沌龙之山 1200',
    amount: 1200,
    invasion: 88,
    colony_label: '├ 龙之山脉殖民地 ',
  },
  {
    flag: 91,
    conquered: 2,
    conquered_label: '├ 堕天使的淫界 1200',
    amount: 1200,
    invasion: 90,
    colony_label: '├ 天界的殖民地 ',
  },
  {
    flag: 92,
    conquered: 15,
    conquered_label: '├ 圣灵骑士的卖春堡垒 1500',
    amount: 1500,
    invasion: null,
    colony_label: null,
  },
];

/**
 * 地下城税六档：`[等级上限（不含）, 等级单价, 基数]`。
 * 首档没有下界（`CFLAG:0:9 < 20`），负等级照落首档——不补钳制。
 * 末档承接其余全部等级（本文件用 Infinity 表示无上限）。
 */
const DUNGEON_TAX_BRACKETS = [
  [20, 50, 100],
  [40, 40, 300],
  [80, 30, 700],
  [150, 20, 1500],
  [300, 10, 3000],
  [Infinity, 5, 4500],
];

/**
 * tax_get：七日周结算税收。非周结算日（day_count <= 0 或 day_count % 7 !== 0）在
 * **任何输出之前** `RETURN 0`，一行不打。
 *
 * @returns {Promise<number>} 0（两条出口同值，调用方不读）
 */
async function tax_get() {
  const day = era_flag.day_count || 0;
  if (day <= 0 || day % WEEKLY_TAX_INTERVAL !== 0) {
    return 0;
  }
  ensure_governance_init();

  era.print('今天宜收税，宜鬼畜，宜调教，宜激烈做爱；忌纯爱，忌良心发现……'); // PRINTW
  await era.waitAnyKey();
  era.drawLine(); // DRAWLINE / PRINTL×3 / WAIT
  era.print('');
  era.print('- - - 七日周结算 · 收税 - - -');
  era.print('');
  await era.waitAnyKey();

  // TAX:0 = 0（合计，四段累加）
  let total = 0;

  // 魔界からの支援
  const prestige = era_exflag.prestige; // EX_FLAG:99 = 威望
  const day_count = era_flag.day_count; // DAY:0 = 天数
  let prev_max = -1; // 首档的 `>= 0`
  for (const { max, rate, cap, label } of PRESTIGE_BRACKETS) {
    if (prestige <= max && prestige > prev_max) {
      era.print(label);
      total += Math.trunc((day_count * rate * prestige) / 100); // 等
      if (total > cap) {
        total = cap; // 等（TAX:0 此刻即本档贡献）
      }
      break;
    }
    prev_max = max;
  }

  era.print(''); // PRINTL + PRINTFORMW 合计
  era.print(`来自魔界的支援 ${total}`);
  await era.waitAnyKey();

  // 土地税（TAX:1）
  let land_tax = 0; // TAX:1 = 0
  era.print('*土地税*'); // PRINTL

  for (const {
    flag,
    conquered,
    conquered_label,
    amount,
    invasion,
    colony_label,
  } of TERRITORIES) {
    const flag_value = era.get(`flag:${flag}`) || 0;
    const is_conquered =
      conquered === null ? flag_value !== 0 : flag_value === conquered;
    if (is_conquered) {
      const realm_map = { 82: 1, 87: 2, 89: 3, 91: 4 };
      const realm_id = realm_map[flag] || 0;
      if (realm_id > 0) {
        const decree = get_decree(realm_id);
        const mult = get_tax_multiplier(realm_id);
        if (decree === 1) {
          era.print(`${conquered_label} → 0（高压征发免税）`);
        } else if (mult < 1) {
          const eff = Math.trunc(amount * mult);
          era.print(
            `${conquered_label} → ${eff}（稳定度 ${get_stability(realm_id)}，税率 ${Math.round(mult * 100)}%）`,
          );
          land_tax += eff;
        } else {
          era.print(conquered_label);
          land_tax += amount;
        }
      } else {
        era.print(conquered_label);
        land_tax += amount;
      }
      continue;
    }
    if (invasion === null) {
      continue; // 第五块没有殖民地一支
    }
    const invasion_value = era.get(`flag:${invasion}`) || 0;
    if (invasion_value > 10) {
      const colonies = Math.trunc(invasion_value / 10);
      era.print(`${colony_label}${colonies}`);
      land_tax += colonies;
    }
  }

  // 地下城（PRINTFORM 不换行 + PRINTFORML 取值 → 同一行）
  const maze_level = era.get('cflag:0:9') || 0; // CFLAG:0:9 = 迷宫 Lv
  const [, rate, base] = DUNGEON_TAX_BRACKETS.find(
    ([limit]) => maze_level < limit,
  );
  const dungeon_tax = maze_level * rate + base;
  era.print(`└ 地下城 ${dungeon_tax}`);
  land_tax += dungeon_tax;

  era.print(''); // PRINTL + PRINTFORMW 合计
  era.print(`合计 ${land_tax}`);
  await era.waitAnyKey();
  total += land_tax; // TAX:0 += TAX:1

  // 肉便器税（TAX:2）
  let toilet_tax = 0; // TAX:2 = 0
  era.print(''); // PRINTL + PRINTL
  era.print('*肉便器税*');

  // 展品观赏税（FLAG:84 = 展品数，> 0 才收，每件 10）
  const exhibits = era.get('flag:84') || 0;
  if (exhibits > 0) {
    era.print(`├ 展品观赏税 ${exhibits * 10}`);
    toilet_tax += exhibits * 10;
  }

  // 肉便器使用税（FLAG:83 = 肉便器数，> 0 才收，每件 10）
  const toilets = era.get('flag:83') || 0;
  if (toilets > 0) {
    era.print(`├ 肉便器使用税 ${toilets * 10}`);
    toilet_tax += toilets * 10;
  }

  // 淫魔卖春税（无门槛）：ITEM:143 女巫 / 152 魅魔 / 182 莉莉丝
  // 各 ×2，另加固定 20
  const whores =
    (era.get('item:143') || 0) * 2 +
    (era.get('item:152') || 0) * 2 +
    (era.get('item:182') || 0) * 2 +
    20;
  era.print(`└ 淫魔卖春税 ${whores}`);
  toilet_tax += whores;

  // `FOR LOCAL,1,10` + `SIF FLAG:(LOCAL + 349) == 507`：
  // 娼馆街（FLAG:350-358，九个下标、步长 1）每有一处就整体乘 1.1。
  // TIMES 是「整数 × 小数后截断」的指令，命中多次即逐个复合。
  for (let index = 1; index < 10; index += 1) {
    if ((era.get(`flag:${index + 349}`) || 0) === 507) {
      toilet_tax = Math.trunc(toilet_tax * 1.1);
    }
  }

  era.print(''); // PRINTL + PRINTFORMW 合计
  era.print(`合计 ${toilet_tax}`);
  await era.waitAnyKey();
  total += toilet_tax; // TAX:0 += TAX:2

  // 魔王特別税（TAX:3）：按 FLAG:9 的百分比加成，收完清零。
  // 三行是「乘 (FLAG:9 + 100) → 整除 100 → 减回原额」，故这是「加到
  // total 上的增量」而不是「total 乘以税率」——FLAG:9 为负时修正为负。
  era.print(''); // PRINTL + PRINTL
  era.print('*魔王特别税*');
  let surcharge_tax = Math.trunc(
    (total * (game.stronghold.税金修正 + 100)) / 100,
  );
  surcharge_tax -= total;
  era.print(`合计 ${surcharge_tax}`); // PRINTFORMW
  await era.waitAnyKey();
  total += surcharge_tax; // TAX:0 += TAX:3
  game.stronghold.税金修正 = 0; // FLAG:9 = 0

  // 合计税収
  era.drawLine(); // 段的 DRAWLINE + PRINTL
  era.print('');

  // 黑方片的商业运营：EX_FLAG:2811 ∈ [51, 100) 时收入乘
  // (10 + 2811/10)/10——倍数的小数位就是 2811 的十位数字
  const route_22 = era_exflag.route_22;
  if (route_22 >= 51 && route_22 < 100) {
    const level = Math.trunc(route_22 / 10);
    era.print(`黑方片的商业运营有方，收入乘以1.${level}`);
    total = Math.trunc((total * (10 + level)) / 10);
  }

  if (
    total > 0 &&
    require('#/chara/maou-sovereign-talent').has_maou_talent('4A')
  ) {
    const sov_tax = Math.trunc(total * 0.4);
    const added_c = (era.getAddedCharacters && era.getAddedCharacters()) || [];
    const castle_cnt = added_c.filter(
      (id) => id > 0 && (era.get(`cflag:${id}:1`) || 0) !== 2,
    ).length;
    const master_lv_t = Math.max(1, era.get('cflag:0:9') || 1);
    const head_tax = castle_cnt * Math.max(150, master_lv_t * 8);
    if (sov_tax + head_tax > 0) {
      era.print(
        `【魔王霸权/魔界税制】税收加成 +${sov_tax} G（+40%）+ 城内眷属人头岁税 +${head_tax} G（${castle_cnt}人）`,
      );
      total += sov_tax + head_tax;
    }
  }
  if (require('#/chara/maou-sovereign-talent').has_maou_talent('6A')) {
    const prestige_val = Math.max(0, era_exflag.prestige || 0);
    const blackgold_div = prestige_val * 15;
    if (blackgold_div > 0) {
      total += blackgold_div;
    }
    era_exflag.prestige = (era_exflag.prestige || 0) + 3;
    era.print(
      `【魔王霸权/黑金霸权】威望黑金分红 +${blackgold_div} G，魔界威望 +3！`,
    );
  }
  // 【v0.7.2 四界战败国每周臣服朝贡】（仅在实机运行或已开启工坊时发放炼金触媒与朝贡金）
  if (era.print && era.print._s) {
    try {
      const { add_atelier_material } = require('#/system/atelier-homestead');
      const tributes = [];
      if ((era.get('flag:82') || 0) !== 0) {
        add_atelier_material(0, 3);
        add_atelier_material(1, 2);
        const g1 = Math.trunc(1200 * get_tax_multiplier(1));
        total += g1;
        tributes.push(
          get_decree(1) === 1
            ? '人间界王室实行【高压征发】（本周免缴朝贡金），献上【月光魔草×3、催情花蜜×2】'
            : `人间界王室献上贡金 ${g1} G 与【月光魔草×3、催情花蜜×2】`,
        );
      }
      if ((era.get('flag:87') || 0) === 2) {
        add_atelier_material(1, 3);
        add_atelier_material(4, 2);
        const g2 = Math.trunc(1800 * get_tax_multiplier(2));
        total += g2;
        tributes.push(
          get_decree(2) === 1
            ? '精灵族长老实行【高压征发】（本周免缴朝贡金），献上【催情花蜜×3、黄金树液×2】'
            : `精灵族长老献上秘林贡金 ${g2} G 与【催情花蜜×3、黄金树液×2】`,
        );
      }
      if ((era.get('flag:89') || 0) === 2) {
        add_atelier_material(2, 3);
        add_atelier_material(3, 3);
        const g3 = Math.trunc(2500 * get_tax_multiplier(3));
        total += g3;
        tributes.push(
          get_decree(3) === 1
            ? '龙之山脉实行【高压征发】（本周免缴朝贡金），献上【深渊魔晶×3、秘银矿簇×3】'
            : `龙之山脉献上龙穴贡金 ${g3} G 与【深渊魔晶×3、秘银矿簇×3】`,
        );
      }
      if ((era.get('flag:91') || 0) === 2) {
        add_atelier_material(4, 3);
        add_atelier_material(5, 2);
        const g4 = Math.trunc(3500 * get_tax_multiplier(4));
        total += g4;
        tributes.push(
          get_decree(4) === 1
            ? '天界神殿实行【高压征发】（本周免缴朝贡金），献上【黄金树液×3、星辉以太核×2】'
            : `天界神殿献上天界贡金 ${g4} G 与【黄金树液×3、星辉以太核×2】`,
        );
      }
      if ((era.get('exflag:102') || 0) >= 2) {
        add_atelier_material(5, 3);
        era.add('cflag:0:9430', 1);
        total += 5000;
        tributes.push('天神宫残余神官献上神座贡金 5,000 G 与【星辉以太核×3、淫魔精粹×1】');
      }
      if (tributes.length > 0) {
        for (const tb of tributes) {
          era.print(`【战败国臣服朝贡】：${tb}`);
        }
      }
    } catch (_) {
      log_caught_error('system/stronghold/tax:tax_get', _);
    }
  }
  era.print(`合计税收 ${total}`); // PRINTFORMW
  await era.waitAnyKey();
  require('#/system/ledger').with_ledger_scope(
    'tax',
    '魔城治政税收与朝贡',
    () => {
      era_flag.money += total; // MONEY += TAX:0
    },
  );
  era_exflag.legit_money += total; // EX_FLAG:4444 += TAX:0

  return 0; // RETURN 0（两条出口同值）
}

module.exports = { tax_get };
