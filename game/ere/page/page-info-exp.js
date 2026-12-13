/**
 * @file 经验一览的渲染（juel-check.js 交互循环的首屏调用，issue #47）。
 *
 * 切换角色的调用（临时换目标）归别的调用方（角色信息画面）；
 * juel-check.js 侧不带实参调用（= 当前目标），本文件以显式 cid 形参
 * 承载，切换角色随角色信息票。
 *
 * 初吻/初体验括号行的检查值语义：CFLAG:16（初吻对象）在角色生成路径
 * 置 -1；角色生成的 -1 置位实现前，未声明读值 undefined 经 `|| 0`
 * 当 0 处理（显示「[初吻对象：不明]」，黄金样本差异登记 #47）。
 */

const era = require('#/era-electron');
const { STATUS_HELP } = require('#/data/hover-descriptions');
const { chara_callname } = require('#/utils/callname-utils');
const {
  pad_display,
  pad_left,
  slice_display,
} = require('#/utils/display-width');

/**
 * 初吻括号：CFLAG:16 的值域分支。返回空串 = 无此行。
 * @param {number} cid
 * @returns {string}
 */
/**
 * 旧档的初吻部位修正（2026-10-25）：3P 的「嘴（脸）」位以前不分性别
 * 一律写 201（阴茎），女助手会给目标留下「XX的阴茎」。
 * 这里只在**显示层**纠正：若 cstr:4 能对上已加入的某个角色、且该角色没有
 * 真阴茎（TALENT 121/122），把 201 视为 301（私处）。不改存档。
 * @param {string} partner 初吻对象名
 * @returns {number|null} 修正后的编码；不需要修正返回 null
 */
function corrected_kiss_code(partner) {
  if (!partner) return null;
  for (const cid of era.getAddedCharacters()) {
    if (cid <= 0) continue;
    if (chara_callname(cid) !== partner) continue;
    const penis =
      (era.get(`talent:${cid}:121`) || 0) !== 0 ||
      (era.get(`talent:${cid}:122`) || 0) !== 0;
    return penis ? null : 301;
  }
  return null;
}

function kiss_bracket(cid) {
  const flag = era.get(`cflag:${cid}:16`) || 0; // 未声明 → 按 0
  if (flag <= -1) {
    return ''; // IF CFLAG:16 > -1
  }
  const partner = era.get(`cstr:${cid}:4`) ?? '';
  if (flag === 0) {
    // 专属角色与魔王后代（cid >= 17）若 CFLAG:16 因旧档未初始化为 0 且无初吻对象名，按未初吻处理，不显示「不明」
    if (cid >= 17 && !partner && (era.get(`cflag:${cid}:307`) || 0) === 0) {
      return '';
    }
    return '[初吻对象：不明]'; // LOCAL == -1
  }
  if (flag === 992) {
    return `[初吻对象：${partner}]`;
  }
  if (flag === 993) {
    return '[初吻对象：狂王]';
  }
  if (flag === 994) {
    return '[初吻对象：怪物]';
  }
  if (flag === 995) {
    return '[初吻对象：怪物的阴茎]';
  }
  if (flag === 996) {
    return '[初吻对象：野狗的肛门]';
  }
  if (flag === 997) {
    return '[初吻对象：野狗的阴茎]';
  }
  if (flag === 998) {
    return '[初吻对象：野狗的嘴]';
  }
  if (flag === 999) {
    return '[初吻对象：触手]';
  }
  // %CSTR:4%的 + 部位（按值域）；无命中部位则不带闭括号
  // 旧档修正：201 但对象是女角色（无真阴茎）⇒ 按 301 私处显示
  const fixed = flag >= 100 && flag < 300 ? corrected_kiss_code(partner) : null;
  const code = fixed || flag;
  const part =
    code < 100
      ? '唇]'
      : code < 300
        ? '阴茎]'
        : code < 400
          ? '私处]'
          : code < 500
            ? '肛门]'
            : '';
  return `[初吻对象：${partner}的${part}`;
}

/**
 * 初体验括号：CFLAG:15 的值域分支。返回空串 = 无此行。
 * @param {number} cid
 * @returns {string}
 */
function first_experience_bracket(cid) {
  const flag = era.get(`cflag:${cid}:15`) || 0;
  if (flag <= 0) {
    return ''; // IF CFLAG:15 > 0
  }
  if (flag === 101) {
    return '[初体验对象：蠕虫]';
  }
  if (flag === 102) {
    return '[初体验对象：触手生物]';
  }
  if (flag === 103) {
    return '[初体验对象：野狗]';
  }
  if (flag === 104) {
    return '[初体验对象：怪物]';
  }
  if (flag === 105) {
    return '[初体验对象：狂王]';
  }
  const local = flag - 1;
  if (local === 0) {
    // SAVESTR:0 = 魔王的存档名（#5 决议：callname 承载）
    return `[初体验对象：${chara_callname(0)}]`;
  }
  return `[初体验对象：${era.get(`cstr:${cid}:3`) ?? ''}]`;
}

/**
 * show_info_exp：非零经验一览（4 列）+ 异常经验来源 + 等级行 + 初吻/初体验括号行。
 *
 * @param {number} cid 调教目标
 */
function show_info_exp(cid) {
  let row = '';
  let shown = 0;
  // 序号 0-81 逐项过（82 项固定上界——名字表的断档处
  // EXP 恒 0，被零值检查跳过；ere 侧名字表缺的序号直接跳，等价）
  const keys = era.get('expkeys') || [];
  for (let id = 0; id < 82; id += 1) {
    if (id === 50 && cid > 0) continue; // 单列来源，零点也可见
    if (!keys.includes(id)) {
      continue;
    }
    const value = era.get(`exp:${cid}:${id}`) || 0;
    if (value === 0) {
      continue; // SIF EXP:COUNT == 0 → CONTINUE
    }
    // 全角引导空格 + %SUBSTRING(EXPNAME,0,8),8,LEFT% + 半角冒号 +
    // {EXP,6,RIGHT}（\u3000 = 全角空格；模板字面量里的全角空白会触发
    // no-irregular-whitespace，以转义书写）
    const name = era.get(`expname:${id}`) ?? '';
    row += `\u3000${pad_display(slice_display(name, 8), 8)}:${pad_left(String(value), 6)}`;
    shown += 1; // U += 1
    if (shown % 4 === 0) {
      // 每 4 项换行
      era.print(row);
      row = '';
    }
  }
  if (row) {
    era.print(row); // SIF !LINEISEMPTY → PRINTL（收残行）
  }
  if (cid > 0) {
    const points = era.get(`exp:${cid}:50`) || 0;
    era.print(`　[异常经验：${points}] ${STATUS_HELP.异常经验}`);
  }
  era.print(require('#/event/event-pregnancy').pregnancy_status(cid));

  // 等级行的本级需求/总经验公式（三分支）
  const lv = era.get(`cflag:${cid}:9`) || 0; // CFLAG:9 = 等级
  const battle_exp = era.get(`exp:${cid}:80`) || 0; // EXP:80 战斗经验
  let need;
  let total;
  if (cid === 0) {
    // 魔王
    need = lv * 100 + 10;
    total = lv * lv * 50 - lv * 40 + battle_exp;
  } else {
    // 其余
    need = lv * 10 + 10;
    total = lv * lv * 5 + lv * 5 - 10 + battle_exp;
  }
  // （SAVESTR:TARGET = 角色存档名，callname 承载；行首全角空格以
  // \u3000 转义书写，见上方说明）
  era.print(
    `\u3000${chara_callname(cid)}当前是Lv${lv}，战斗经验值总计${total}点，本级经验：${battle_exp}/${need}`,
  );

  // 初吻/初体验括号行。两者皆无时的空行会被整行收回，等价于不输出
  // ——此处直接判空跳过
  const kiss = kiss_bracket(cid);
  const first = first_experience_bracket(cid);
  if (kiss || first) {
    era.print(`\u3000${kiss}${first}`);
  }
}

module.exports = { kiss_bracket, show_info_exp };
