/**
 * @file 角色信息的能力一览与刻印行（show_info_abl / show_info_mark）。
 *
 * 两段的写法都由魔王能力画面的黄金样本钉住：`  技巧     - LV3   ` 与
 * ` 苦痛:LV0 [...]   快乐:LV0 [...]`——用例逐字复现这两行。
 *
 * **命令行前导空格规则**（本文件的排版依据，两行样本都验过）：
 * `PRINTFORM X` 里命令名后的**第一个空格是命令与表达式之间的分隔符**，不算
 * 正文。所以 `PRINTFORM  技巧` 对应 ` 技巧`（一个前导空格）、`PRINTFORM   快乐`
 * 对应 `   快乐`（三个）。写成字符串时必须把这一格减掉，否则整行右移一格——
 * 分类素质那七行（chara-talents.js）与标题行同此规则。
 *
 * 有意偏离（登记在案，不随这张工单）：
 *   - 可提升判定与其后的 `*` 标记都不随这张工单移植：判定本体
 *     属「能力提升」票的范围（page-ablup.js 同样按「判定结果为 0」处理）。
 *     本文件按「判定结果为 0」渲染，即
 *     ABL 行尾 2 个空格、MARK 行尾不缀 `*`，与黄金样本的魔王行一致；
 *   - 感觉封锁的灰显（能力提升画面 `[―]` 与灰字）是那个
 *     画面自己的写法，这里没有，不引入；
 *   - 字符条写法的等价物见 bar_text——只有刻印行还用它
 *     （体力/气力条已改 progress 格）。
 */

const era = require('#/era-electron');
const { NBSP, pad_display } = require('#/utils/display-width');
const { GUIDE } = require('#/utils/hover-help');
const { MARK_HELP } = require('#/data/hover-descriptions');
const {
  get_engraved_sites,
  get_yin_juel_bonuses,
  yin_level,
  yin_timer,
} = require('#/system/train/wish-mark');

/** 素质编号（yml/Talent.yml 的名字表；编号 + 注释寻址） */
const TALENT_FUTA = 121; // 扶她
const TALENT_MAN = 122; // 男人

/** 能力编号（yml/Abl.yml） */
const ABL_CLITORIS = 0; // 阴蒂感觉（男体显示为阴茎感觉）
const ABL_VAGINA = 2; // 私处感觉
const ABL_LESBIAN = 22; // 百合气质
const ABL_HOMO = 23; // 断背气质
const ABL_LESBIAN_ADDICT = 33; // 百合中毒
const ABL_HOMO_ADDICT = 34; // 断背中毒

/** 刻印编号（yml/Mark.yml）：苦痛/快乐/屈服/反抗，四枚一行 */
const MARKS = [0, 1, 2, 3];
const MARK_LABELS = ['苦痛', '快乐', '屈服', '反抗'];

/** 刻印条的满级（四条字符条调用的第二个实参） */
const MARK_BAR_MAX = 3;
/** 刻印条的格数（同上的第三个实参） */
const MARK_BAR_LEN = 3;

/**
 * 「当前值, 最大值, 长度」字符条的等价物。
 *
 * 写法：填充字符 `*`、空白字符 `.`（两条字符配置都取缺省）。
 * 方括号是字符条自己带的（黄金样本 train-upgrade-log:159 的
 * `[...]` 就是 0/3/3 的输出，bar 字符只有三个点、括号另计）。
 *
 * 填充格数取 `cur * len / max` 的整数商并夹到 [0, len]；`max <= 0` 或
 * `cur <= 0` 时全空。**只有全空写法有黄金样本**（三份样本的刻印都是 LV0），
 * 非零写法按上式实现，登记于此。
 *
 * @param {number} cur 当前值
 * @param {number} max 最大值
 * @param {number} len 格数
 * @returns {string}
 */
function bar_text(cur, max, len) {
  let filled = 0;
  if (cur > 0 && max > 0) {
    filled = Math.min(len, Math.max(0, Math.trunc((cur * len) / max)));
  }
  return `[${'*'.repeat(filled)}${'.'.repeat(len - filled)}]`;
}

/**
 * show_info_abl：非零能力的一览（4 列）。
 *
 * ere 侧一律显式传 cid（chara-bars.js 同款），TARGET 换出换入不移植。
 *
 * @param {number} cid 角色 ID
 */
function show_info_abl(cid) {
  const t = (index) => era.get(`talent:${cid}:${index}`) || 0;
  const male = t(TALENT_MAN) !== 0;
  const penis = male || t(TALENT_FUTA) !== 0;
  let element_count = 0;

  let row = [];
  for (let abl = 0; abl < 41; abl += 1) {
    if (
      // 跳过空洞编号（五段区间）
      (abl >= 7 && abl <= 9) ||
      (abl >= 18 && abl <= 19) ||
      (abl >= 24 && abl <= 29) ||
      (abl >= 34 && abl <= 36) ||
      abl === 38
    ) {
      continue;
    }
    // 性别过滤：男无 私处感觉/百合气质/百合中毒，女无 断背气质/断背中毒
    if (
      male &&
      (abl === ABL_VAGINA || abl === ABL_LESBIAN || abl === ABL_LESBIAN_ADDICT)
    ) {
      continue;
    }
    if (!male && (abl === ABL_HOMO || abl === ABL_HOMO_ADDICT)) {
      continue;
    }
    const level = era.get(`abl:${cid}:${abl}`) || 0;
    if (level === 0) {
      continue; // 零值不显示
    }
    const name =
      // 男体的阴蒂感觉改名（字面量「阴茎感觉」）
      penis && abl === ABL_CLITORIS
        ? '阴茎感觉'
        : (era.get(`ablname:${abl}`) ?? '');
    // 两个前导空格（命令名后的第一个空格是分隔符，见文件头）
    row.push({
      content: `${NBSP.repeat(2)}${pad_display(name, 8)} - Lv${pad_display(String(level), 2)}${NBSP.repeat(2)}`,
      title: `${name}：当前能力 Lv${level}。这是调教能力，不是战斗等级，也不是单条指令的最终实行值；判定还会考虑经验、状态和其他条件。\n${GUIDE}`,
    });
    // 可提升标记未移植（见文件头），按判定 0 补 2 空格

    element_count += 1;
    if (element_count % 4 === 0) {
      era.print(row);
      row = [];
    }
  }
  if (element_count % 4 !== 0) {
    era.print(row); // （不足 4 项也收行）
  }
}

/**
 * show_info_mark：苦痛/快乐/屈服/反抗四枚刻印一行。
 * @param {number} cid 角色 ID
 */
function show_info_mark(cid) {
  const fragments = [];
  for (const [index, mark_id] of MARKS.entries()) {
    const level = era.get(`mark:${cid}:${mark_id}`) || 0;
    const name = `${MARK_LABELS[index]}刻印`;
    const what = MARK_HELP[name] || '刻印与能力、好感度分别记录，会参与相关指令或成长的条件判断。';
    // 间距：首项 1 个前导空格、
    // 其余各项 3 个（命令后的第一个空格是分隔符，见文件头）。
    // 首项那 1 格同样计入四枚刻印的列对齐，故一并用 NBSP（#577）
    fragments.push({
      content: `${NBSP.repeat(index === 0 ? 1 : 3)}${MARK_LABELS[index]}:Lv${level} `,
      title: `${name}（当前 Lv${level}）：${what}`,
    });
    // 刻印字符条（满级 3、3 格）
    fragments.push({
      content: bar_text(level, MARK_BAR_MAX, MARK_BAR_LEN),
      title: `${name}：现在 Lv${level}，这根条从 0 到 ${MARK_BAR_MAX}。`,
    });
  }
  // 可提升的 `*` 未移植（见文件头）
  era.print(fragments);
  show_info_yin_mark(cid);
}

/**
 * show_info_yin_mark：eraGVT 风格多部位淫纹展示（无已刻绘部位时零输出）。
 * @param {number} cid 角色 ID
 */
function show_info_yin_mark(cid) {
  const entries = get_engraved_sites(cid);
  if (entries.length === 0) return;
  const lv = yin_level(cid);
  const timer = yin_timer(cid);
  const b = get_yin_juel_bonuses(cid);
  const total_hint = `阴核+${b.totalC}%/私处+${b.totalV}%/肛门+${b.totalA}%/乳房+${b.totalB}%`;
  const state_hint =
    timer > 0
      ? `定型倒计时剩余 ${timer} 天`
      : '已定型，可在商店打底新部位或在能力提升页耗宝珠深化';
  entries.forEach((entry, index) => {
    const row = [];
    if (index === 0) {
      row.push({
        content: `${NBSP}◆淫纹${NBSP.repeat(2)}`,
        color: '#ff77bb',
        title: `总淫纹等级 Lv${lv}（已刻 ${entries.length}/13 处，${state_hint}｜总宝珠增幅：${total_hint}）`,
      });
    } else {
      row.push({ content: NBSP.repeat(9) });
    }
    row.push({
      content: `位置：${pad_display(entry.label, 8)}${NBSP.repeat(2)}状态：${NBSP}`,
      title: `${entry.label}淫纹：${entry.stageLabel}（阶段 ${entry.stage}/4，${entry.bonusText || '无倍率'}）`,
    });
    row.push({
      content: entry.pattern,
      color: entry.color,
      title: `${entry.label} · 阶段 ${entry.stage}/4（${entry.stageLabel}）`,
    });
    if (entry.bonusText) {
      row.push({
        content: `${NBSP}(${entry.bonusText})`,
        color: '#f7b2d9',
      });
    }
    if (index === 0) {
      row.push({
        content: `${NBSP.repeat(2)}[Lv${lv}·${timer > 0 ? `定型余${timer}天` : '已定型'}·${total_hint}]`,
        color: '#d89ab8',
      });
    }
    era.print(row);
  });
}

module.exports = { bar_text, show_info_abl, show_info_mark, show_info_yin_mark };
