/**
 * @file 角色信息的其余数据行（show_data）。
 *
 * 一行两段：`[使役魔兽:…][凌辱隶属/畏惧:…][结婚对象:…]` 与 `[善恶值:n|档]`。
 * 前半段的颜色只有使役魔兽的名字着青绿色（0x63E390），其余
 * 默认色。
 *
 * 依赖的真身（都不重造）：
 *   - `monster_data`（E:300 落怪物番号）与 `monster_name`（dungeon/monster-data.js）；
 *   - `search_family`（chara-family.js，返回角色 ID 或 -1）；
 *   - `name_lover`（dungeon-lovers.js，print_flag = 1 时自行打一行）；
 *   - `get_look_info`（chara/look-info.js，#389 已交付全量真身——这里按「婚史」kind 取）。
 *
 * 调用方在调本函数前都会把 TARGET 设成要看的角色（查恋人那段读的是
 * TARGET），故 ere 侧统一用显式 cid。
 */

const era = require('#/era-electron');
const { search_family } = require('#/chara/chara-family');
const { get_look_info } = require('#/chara/look-info');
const { LOVER_NAMES } = require('#/dungeon/dungeon-lovers');
const { monster_data, monster_name } = require('#/dungeon/monster-data');
const { chara_callname } = require('#/utils/callname-utils');
const { attribute_help } = require('#/utils/hover-help');
const { log_caught_error } = require('#/utils/safe-catch');

const default_rand = (n) => Math.floor(Math.random() * n);

/** 使役魔兽名的青绿（0x63E390）→ 渲染层 CSS 色串 */
const HORSE_COLOR = '#63e390';

/** 善恶值的七档（按 CFLAG:151 的区间分档，2026-10-26 拍板补入 DND 九宫格阵营风味） */
const KARMA_BANDS = [
  { over: 150, text: '纯洁/守序善良' },
  { over: 100, text: '正义/中立善良' },
  { over: 50, text: '秩序/守序中立' },
  { over: -50, text: '中立/绝对中立' },
  { over: -100, text: '混沌/混乱中立' },
  { over: -150, text: '堕落/中立邪恶' },
  { over: -Infinity, text: '邪恶/混乱邪恶' },
];

/** 结婚对象的编码（六个分支） */
const MARRY_DOG = 900;
const MARRY_MASTER = 901;
const MARRY_LOVER = 902;

/** 凌辱隶属的门槛（`CFLAG:130 > 0 && CFLAG:131 > 5`） */
const SUBJUGATE_THRESHOLD = 5;

/**
 * show_data：使役魔兽／凌辱隶属／结婚对象／善恶值。
 *
 * @param {number} cid 角色 ID
 * @param {(n: number) => number} [rand] RAND:N 随机源（交给 MONSTER_DATA）
 */
function show_data(cid, rand = default_rand) {
  const cflag = (index) => era.get(`cflag:${cid}:${index}`) || 0;
  const stone = [];

  // 使役魔兽（CFLAG:570 是配下怪物的识别号）
  if (cflag(570) > 0) {
    monster_data(cflag(570), 3, cid, -1, -1, rand);
    stone.push({
      content: '[使役魔兽：',
      title: '她手下使役的魔兽。这里只显示关系，战斗数值看战斗页。',
    });
    stone.push({
      content: monster_name(era.get('e:300') || 0),
      color: HORSE_COLOR,
      title: '此角色当前使役的魔兽。这里显示关系，不追加未公开的战斗属性；怪物与战斗规则见主菜单 [998] 教程与帮助。',
    });
    stone.push({ content: ']' });
  }

  // 凌辱隶属（CFLAG:131 高 = 隶属，低 = 畏惧）
  if (cflag(130) > 0) {
    stone.push({
      content: cflag(131) > SUBJUGATE_THRESHOLD ? '[凌辱隶属:' : '[凌辱畏惧：',
      title:
        cflag(131) > SUBJUGATE_THRESHOLD
          ? '凌辱隶属：被凌辱到已经认命、属于你的程度。'
          : '凌辱畏惧：被凌辱过，但还只是怕你，没有认命。',
    });
    stone.push({ content: monster_name(cflag(130)) });
    stone.push({ content: ']' });
  }

  // 结婚对象
  stone.push({
    content: '[结婚对象：',
    title: '已经和谁定下婚约或结了婚。',
  });
  stone.push(...marriage_fragments(cid, cflag));
  stone.push({ content: ']' });

  // 善恶值
  const karma = cflag(151);
  const karma_text =
    cid === 0 && karma === 0
      ? '霸道/深渊魔王'
      : KARMA_BANDS.find((band) => karma > band.over).text;
  stone.push({
    content: '[善恶值：',
    title: '善恶值：正数偏好人，负数偏魔物。一些事件会看这个数。',
  });
  stone.push({ content: String(karma), title: attribute_help('karma') });
  stone.push({
    content: `|${karma_text}`,
  });
  stone.push({ content: ']　' }); // 全角空格收尾

  // 【2026-10-27 合入云端补丁】外观页/贡品页也给出等级与实战攻防
  //（只读 CFLAG 9/11-14；**不**在此调 weapon_restore——它会因【铁壁】回写体力，
  //  挂在显示路径上等于「反复开角色页回血」，见开发交接 10.44 驳回第 2 条）
  const lv = cflag(9);
  const atk_base = cflag(13);
  const def_base = cflag(14);
  const atk_eff = cflag(11) || atk_base;
  const def_eff = cflag(12) || def_base;
  let combat_tip = `等级 ${lv}|实战攻击 ${atk_eff}（基础 ${atk_base}）|实战防御 ${def_eff}（基础 ${def_base}）`;
  try {
    const {
      get_atk_def_breakdown,
      get_combat_resonance_breakdown,
    } = require('#/chara/combat-aura-summary');
    combat_tip = `${get_atk_def_breakdown(cid).tooltip}\n\n${get_combat_resonance_breakdown(cid).tooltip}`;
  } catch (_) {
    log_caught_error('page/components/chara-data:show_data', _);
  }
  stone.push({
    content: `[LV:${lv} | 攻：${atk_eff}(${atk_base}) 防：${def_eff}(${def_base})]`,
    title: combat_tip,
  });
  era.print(stone);
}

/**
 * 结婚对象段的片段（六个分支）。
 * @param {number} cid 角色 ID
 * @param {(index: number) => number} cflag CFLAG 读取
 * @returns {Array<{content: string}>}
 */
function marriage_fragments(cid, cflag) {
  const marry = cflag(601);
  if (marry === MARRY_DOG) {
    return [{ content: '野狗' }];
  }
  if (marry === MARRY_MASTER) {
    return [{ content: chara_callname(0) }]; // %SAVESTR:MASTER%
  }
  if (marry === MARRY_LOVER) {
    if (cflag(606) === 200) {
      // 家族关系为恋人的角色
      const found = search_family(cid, 'LOVE');
      return [{ content: found > 0 ? chara_callname(found) : '恋人' }];
    }
    // name_lover（print_flag = 1）是整行出口，本段要与前后拼成同一行，
    // 故取同一张表（LOVER_NAMES 已由 page-chara-info.js 消费）
    // 自己拼 14 格片段——表是唯一真相源，两处不各持一份名单。
    const name = LOVER_NAMES.get(cflag(606));
    return name === undefined ? [] : [{ content: name.padEnd(14, '　') }];
  }
  if (marry === 0) {
    if (cid === 0) {
      const added = (era.getAddedCharacters && era.getAddedCharacters()) || [];
      const wives = added.filter(
        (id) =>
          id > 0 &&
          (era.get(`cflag:${id}:601`) || 0) === MARRY_MASTER,
      );
      if (wives.length === 1) {
        return [{ content: chara_callname(wives[0]) }];
      }
      if (wives.length > 1) {
        return [{ content: `${chara_callname(wives[0])}等${wives.length}位魔妃` }];
      }
    }
    // 未婚：有后代标记（EX_TALENT:2）时直接「无」
    if ((era.get(`ex_talent:${cid}:2`) || 0) !== 0) {
      return [{ content: '无' }];
    }
    return [{ content: get_look_info(cid, '婚史') }];
  }
  // 其余编码：末位 9 = 家族婚姻，否则查物品名
  const local = marry % 10;
  if (local === 9) {
    const found = search_family(cid, 'MARRIAGE');
    return [{ content: found > 0 ? chara_callname(found) : '无' }];
  }
  return [{ content: era.get(`itemname:${marry}`) ?? '' }];
}

module.exports = { KARMA_BANDS, show_data };
