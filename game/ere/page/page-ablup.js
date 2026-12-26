/**
 * @file 能力值提高画面的两个渲染函数（juel-check.js 的能力值提高循环内
 * 调用，issue #47）。
 *
 * show_ablup_select 的能力值列表一律用按钮（PR #53 通则）：正文不写
 * [编号] 前缀（引擎 showAcc 自动拼 `[快捷键] 正文` 并折叠连续空白），断言
 * 看夹具的 button.rendered。编号补位（[ 0]）与名字列宽这类字符终端排版
 * 交给引擎接管——比对差异登记在 #47，逐字比对归 #48。
 *
 * 可提升标记由 #467 接入：逐行调 system/train/ablup.js 的 decide_ablup
 * （decide_ablupN 分发），可提升时在按钮正文尾追一个空格加 `[升级OK！]`
 * （2026-10-25 操作者拍板：原来的 `*` 玩家看不懂）。
 * 同日补齐 20-23（气质）/30-33（中毒）的判定入口——此前这几个编号没有
 * decide 函数，条件满足也永远打不出标记；现在全部走主流程的干跑。
 */

const era = require('#/era-electron');
const {
  get_engraved_sites,
  yin_level,
  can_deepen_any_site,
} = require('#/system/train/wish-mark');
const juel_page_slots = require('#/data/juel-page-slots');
const { decide_ablup } = require('#/system/train/ablup');
const { pad_left } = require('#/utils/display-width'); // #577：对齐补位 NBSP 化
const { print_button_grid } = require('#/utils/button-grid');

// 感觉缺失（[―] 灰显）的判定：能力 0-3 → TALENT:101/107/103/105 的第 1
// 位（& 2）。名字：阴蒂/乳房/私处/肛门钝感（yml/Talent.yml）
const DULL_TALENT = { 0: 101, 1: 107, 2: 103, 3: 105 };

// 灰显色
const GRAY = '#808080';

// 可提升标记（2026-11-23：经典 4 列网格 width=6 下 [可升级！] 会向右溢列叠字，改用极短的 ↑；现代壳 AblupStage 仍显示独立「可升级」绿标）
const UPG_MARK = ' ↑';

/**
 * 保有珠一览——前 12 项基础宝珠（4 列 × 3 行）+ 第 4 行（16 尿道、17 口部，
 * 若已设置 cstr:7 局部癖好则一并显示 15 局部），首尾各一条点线。
 *
 * @param {number} cid 调教目标
 */
function show_juel(cid) {
  era.drawLine(); // 点线分割线
  let row = '';
  const juels = [];
  const fetish = era.get(`cstr:${cid}:7`);
  const male = era.get(`talent:${cid}:122`);
  const juel_ids = juel_page_slots(fetish);

  for (let count = 0; count < juel_ids.length; count += 1) {
    const idx = juel_ids[count];
    // 男人（TALENT:122）的第 0 项显示「阴茎」而非「阴核」；15 号局部结合 cstr:7 / palamname:15
    const name =
      idx === 0 && male
        ? '阴茎'
        : idx === 15
          ? fetish || era.get('palamname:15')
          : era.get(`palamname:${idx}`);
    const value = era.get(`juel:${cid}:${idx}`) || 0;
    juels.push({
      id: idx,
      label: String(name || ''),
      value,
      isDenial: idx === 100,
    });
    row += ` ${name}宝珠：${pad_left(String(value), 6)}`; // 数值右对齐宽 6
    if ((count + 1) % 4 === 0) {
      // 换行（每 4 项）
      era.print(row);
      row = '';
    }
  }
  if (row) {
    era.print(row);
  } else {
    era.println(); // 末组恰为 4 项时补一空行
  }
  era.drawLine(); // 点线分割线
  return juels;
}

/**
 * 能力值列表（按钮化，见文件头）+ 收尾的反抗刻印 / 癖好条目与 [999]
 * 结束键。
 *
 * 可提升标记（UPG_MARK，见文件头）要看 decide_ablup 的返回值，因此本函数是 async。
 *
 * @param {number} cid 调教目标
 */
async function show_ablup_select(cid) {
  const items = [];
  const abilities = [];
  for (let count = 0; count < 40; count += 1) {
    // 编号空间的空洞整组跳过
    if (count === 4 || (count >= 7 && count <= 9)) continue; // （4 局部感觉只在癖好行出现；5 尿道感觉、6 口部感觉常驻显示）
    if (count >= 18 && count <= 19) continue;
    if (count >= 24 && count <= 29) continue;
    if (count >= 34 && count <= 36) continue;
    if (count === 38) continue;
    // 性别过滤：男无 私处感觉/百合气质/百合中毒，女无 断背气质/
    // ＢＬ中毒（34 已被上行区间跳过，条件保留原样）
    const male = era.get(`talent:${cid}:122`);
    if (male && (count === 2 || count === 22 || count === 33)) continue;
    if (!male && (count === 23 || count === 34)) continue;
    // 感觉缺失 → 灰色按钮近似灰字 [―]（编号仍显示）
    const lost =
      count <= 3 &&
      ((era.get(`talent:${cid}:${DULL_TALENT[count]}`) || 0) & 2) !== 0;
    // 能力名（男人的第 0 项显示「阴茎感觉」）
    const name = count === 0 && male ? '阴茎感觉' : era.get(`ablname:${count}`);
    const level = era.get(`abl:${cid}:${count}`) || 0;
    // 可提升标记（#467）：decide_ablup 判定可提升时在按钮正文尾追标记
    const mark = (await decide_ablup(cid, count)) === 1 ? UPG_MARK : '';
    items.push([
      count,
      `${name} - LV ${level}${mark}`, // 按钮正文空白折叠，不补位
      lost ? { color: GRAY } : undefined,
    ]);
    abilities.push({
      acc: count,
      label: String(name || ''),
      level,
      canUpgrade: mark === UPG_MARK,
      lost,
    });
  }
  // 每行 4 格 = 原版「U % 4 == 0 时换行」的列数（#717 恢复）；网格行
  // 之间不夹空行，收行由引擎负责
  print_button_grid(items, 4);

  // [99] 反抗刻印 + 癖好两枚（[4] 癖好感觉与 [40] 癖好中毒，CSTR:7 定制
  // 了才有）：原版三枚同打一行，这里并入同一行网格（同样打可提升标记）
  const tail = [];
  const tailAbilities = [];
  const mark3 = era.get(`mark:${cid}:3`) || 0;
  const mark99 = (await decide_ablup(cid, 99)) === 1 ? UPG_MARK : '';
  const mark3Name = era.get('markname:3') || '反抗刻印';
  tail.push([99, `${mark3Name} - LV ${mark3}${mark99}`]);
  tailAbilities.push({ acc: 99, label: mark3Name, level: mark3, canUpgrade: mark99 === UPG_MARK, lost: false });
  const fetish = era.get(`cstr:${cid}:7`);
  if (fetish) {
    const lv4 = era.get(`abl:${cid}:4`) || 0;
    const mark_f = (await decide_ablup(cid, 4)) === 1 ? UPG_MARK : '';
    tail.push([4, `${fetish}感觉 - LV ${lv4}${mark_f}`]);
    tailAbilities.push({ acc: 4, label: `${fetish}感觉`, level: lv4, canUpgrade: mark_f === UPG_MARK, lost: false });
    const lv40 = era.get(`abl:${cid}:40`) || 0;
    const mark_p = (await decide_ablup(cid, 40)) === 1 ? UPG_MARK : '';
    tail.push([40, `${fetish}中毒 - LV ${lv40}${mark_p}`]);
    tailAbilities.push({ acc: 40, label: `${fetish}中毒`, level: lv40, canUpgrade: mark_p === UPG_MARK, lost: false });
  }
  if (cid >= 0 && get_engraved_sites(cid).length > 0) {
    const yinCanUp = can_deepen_any_site(cid);
    const yinMark = yinCanUp ? UPG_MARK : '';
    tail.push([91, `淫纹深化 - LV ${yin_level(cid)}${yinMark}`]);
    tailAbilities.push({
      acc: 91,
      label: '淫纹深化',
      level: yin_level(cid),
      canUpgrade: yinCanUp,
      lost: false,
    });
  }
  print_button_grid(tail, 4);
  if (cid > 0 && (era.get('talent:0:325') || 0) === 1) {
    era.printButton(
      '- 魔导洗脑手术 & 助手闭关代劳特训（金币消反抗 / 催化素质 / 委托四狂）',
      90,
    );
  }
  if (cid >= 0 && get_engraved_sites(cid).length > 0) {
    const yinCanUp = can_deepen_any_site(cid);
    era.printButton(
      cid === 0
        ? `- 淫纹深化（耗淫魔精粹与金币无冷却升阶${yinCanUp ? ' *' : ''}）`
        : `- 淫纹深化（耗宝珠无冷却升阶${yinCanUp ? ' *' : ''}）`,
      91,
    );
  }
  // [100] 异界综合征行是调试专用，不绘制
  // （[99] 行与尾部分割线逐行相邻，不补空行）
  era.drawLine(); // 点线分割线
  era.printButton(
    '- 一键自动加点（自动消反抗刻印并升满当前可提升能力）',
    888,
  );
  era.printButton('- 结束加点', 999); // （[999] 前缀由引擎拼）
  return {
    abilities,
    tailAbilities,
    hasAccelerator: cid > 0 && (era.get('talent:0:325') || 0) === 1,
  };
}

module.exports = { show_ablup_select, show_juel };
