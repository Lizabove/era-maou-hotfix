/**
 * @file 调教目标/助手选择画面：select_target 与 select_assi +
 * show_list_trainable / show_list_assistable 富化列 + is_trainable /
 * is_assistable / get_job_name 判定与取名（issue #44 起步，#395 补全富化列
 * 与 select_assi）。
 *
 * 2026-10-28 专属角色与随机勇者双列表拆分升级：
 *   - 默认将【★魔界眷属（露露姆/后代）＆ ◆11位具名专属角色】置顶分栏展示，【⚔1~16号随机勇者】列于下栏；
 *   - 行首附带身份标识（★[侍女] / ★[魔裔] / ◆[专属] / [勇者]）；
 *   - 底部新增 [1003] 按钮支持一键切换「全部显示 / ★仅看专属与眷属 / ⚔仅看随机勇者」。
 */

const era = require('#/era-electron');
const { call_handler } = require('#/system/event-bus-lite');
const era_flag = require('#/era-utils/era-flag');
const monster_play_mod = require('#/dungeon/monster-play');
const { change_screen } = require('#/page/components/screen-change');
const { game } = require('#/facade/game');
const { chara_callname } = require('#/utils/callname-utils');
const { get_isekai_preset_of } = require('#/chara/look-info');
// 打工派遣中的人不在家（2026-10-23 第二步）
const { ptj_dispatch_state } = require('#/system/bank-ptj');
const {
  FILTER_MODE_LABELS,
  filter_chara_list,
  get_category_badge,
  is_random_hero,
  is_summoned_monster,
  is_unique_cast,
} = require('#/chara/chara-category');
const {
  roster_numbers,
  sort_by_number,
  number_to_cid_map,
} = require('#/chara/chara-portcflag');

/**
 * is_trainable：编号可调教返回 0，
 * 否则 1（范围外/魔王）/ 2（CFLAG:x:1 != 0，占用中）/ 5（打工派遣中）。
 * @param {number} cid 角色 ID
 * @returns {number} 0 = 可调教
 */
function is_trainable(cid) {
  if (cid < 1 || !era.getAddedCharacters().includes(cid) || cid === 0) {
    return 1;
  }
  if ((era.get(`cflag:${cid}:9392`) || 0) > 0) return 5;
  if (ptj_dispatch_state(cid).active) return 5;
  if ((era.get(`cflag:${cid}:1`) || 0) !== 0) {
    return 2;
  }
  return 0;
}

/**
 * is_assistable：可当助手返回 0，
 * 否则 1（范围外）/2（CFLAG:x:0 != 2，非助手役）/3（占用中）/4（当前目标）/
 * 5（打工派遣中）。
 * @param {number} cid 角色 ID
 * @returns {number} 0 = 可当助手
 */
function is_assistable(cid) {
  if (cid < 1 || !era.getAddedCharacters().includes(cid)) {
    return 1;
  }
  if ((era.get(`cflag:${cid}:9392`) || 0) > 0) return 5;
  if (ptj_dispatch_state(cid).active) return 5;
  if ((era.get(`cflag:${cid}:0`) || 0) !== 2) {
    return 2;
  }
  if ((era.get(`cflag:${cid}:1`) || 0) !== 0) {
    return 3;
  }
  if (era_flag.target === cid) {
    return 4;
  }
  const max_hp = era.get(`maxbase:${cid}:0`) || 0;
  const cur_hp = era.get(`base:${cid}:0`) || 0;
  if (max_hp > 0 && cur_hp < 500) {
    return 6;
  }
  return 0;
}

/**
 * get_job_name：按 TALENT:200-222 及恶堕阶职返回职业名。
 * @param {number} cid 角色 ID
 * @returns {string}
 */
function get_job_name(cid) {
  const dark_code = era.get(`cflag:${cid}:9320`) || 0;
  if (dark_code > 0) {
    const DARK_SHORT = {
      1: '背德圣女',
      2: '暗黑姬骑',
      3: '魅魔导师',
      4: '影侍寝者',
      5: '魔宫倾城',
      6: '深渊猎姬',
      7: '淫靡兽使',
      8: '堕天战姬',
      9: '魔宫内政',
    };
    if (DARK_SHORT[dark_code]) return DARK_SHORT[dark_code];
  }
  const has = (id) => (era.get(`talent:${cid}:${id}`) || 0) !== 0;
  const isekai_preset = get_isekai_preset_of(cid);
  if (isekai_preset && isekai_preset.job_label && has(isekai_preset.job)) {
    return isekai_preset.job_label;
  }
  if (has(200)) return '战士';
  if (has(201)) return '魔法师';
  if (has(202)) return '神官';
  if (has(203)) return '盗贼';
  if (has(204)) return '肉便器';
  if (has(205)) return '骑士';
  if (has(206)) return has(122) ? '巫者' : '巫女';
  if (has(207)) return '忍者';
  if (has(208)) return '弓手';
  if (has(209)) return '苗床';
  if (has(210)) return '魔界将军';
  if (has(211)) return '魔导神官';
  if (has(212)) return '魔物使';
  if (has(213)) return '魔界女仆长';
  if (has(214)) return '圣骑士';
  if (has(215)) return '吟游诗人';
  if (has(216)) return '炼金术士';
  if (has(217)) return '舞娘';
  if (has(218)) return '武斗家';
  if (has(219)) return '魔剑士';
  if (has(221)) return '游侠';
  if (has(222)) return '邪术师';
  if (has(223)) return '女仆长';
  if (has(220)) return '精英魔物';
  if (cid === 35) return '王族幼公主';
  return ' ';
}

/**
 * 沦陷标签：TALENT:85（爱慕）/TALENT:76（淫乱）/未沦陷，两份列表共用。
 * @param {number} cid
 * @returns {string}
 */
function love_status_tag(cid) {
  if ((era.get(`talent:${cid}:85`) || 0) !== 0) {
    return '<爱慕>';
  }
  if ((era.get(`talent:${cid}:76`) || 0) !== 0) {
    return '<淫乱>';
  }
  return '<未沦陷>';
}

/**
 * trainable_row_text：身份徽标 + 姓名 + 职业/等级/HP/调教回数 + 沦陷标签。
 * @param {number} cid
 * @returns {string}
 */
function trainable_row_text(cid) {
  const badge = get_category_badge(cid).content;
  const level = era.get(`cflag:${cid}:9`) || 0;
  const cur = era.get(`base:${cid}:0`) || 0;
  const max = era.get(`maxbase:${cid}:0`) || 0;
  const train_count = era.get(`cflag:${cid}:10`) || 0;
  let tags = love_status_tag(cid);
  if ((era.get(`cflag:${cid}:700`) || 0) !== 0) {
    tags += '[☆]';
  }
  if ((era.get(`talent:${cid}:73`) || 0) !== 0) {
    tags += '[易陷落]';
  }
  if ((era.get(`talent:${cid}:72`) || 0) !== 0) {
    tags += '[瘾]';
  }
  if ((era.get(`talent:${cid}:135`) || 0) !== 0) {
    tags += '[未]';
  }
  return `${badge} ${chara_callname(cid)} ${get_job_name(cid)} LV${level} HP(${cur}/${max}) 调教回数：${train_count} ${tags}`;
}

/**
 * assistable_row_text：身份徽标 + 姓名 + 职业/等级/HP + 助手特性标签。
 * @param {number} cid
 * @returns {string}
 */
function assistable_row_text(cid) {
  const badge = get_category_badge(cid).content;
  const level = era.get(`cflag:${cid}:9`) || 0;
  const cur = era.get(`base:${cid}:0`) || 0;
  const max = era.get(`maxbase:${cid}:0`) || 0;
  let tags = love_status_tag(cid);
  if ((era.get(`talent:${cid}:64`) || 0) !== 0) {
    tags += '[脏]';
  }
  if ((era.get(`talent:${cid}:83`) || 0) !== 0) {
    tags += '[虐]';
  }
  if ((era.get(`talent:${cid}:87`) || 0) !== 0) {
    tags += '[恶]';
  }
  if ((era.get(`talent:${cid}:91`) || 0) !== 0) {
    tags += '[魅]';
  }
  if ((era.get(`talent:${cid}:92`) || 0) !== 0) {
    tags += '[迷]';
  }
  if ((era.get(`talent:${cid}:93`) || 0) !== 0) {
    tags += '[威]';
  }
  return `${badge} ${chara_callname(cid)} ${get_job_name(cid)} LV${level} HP(${cur}/${max}) ${tags}`;
}

/**
 * 渲染带「★专属与眷属 / ⚔随机勇者」分栏标题的角色按钮列表。
 * @param {number[]} list 已排序并过滤的角色 ID 列表
 * @param {number} no_page 页码
 * @param {number} num_page 每页人数
 * @param {(cid: number) => string} row_fn 行文本生成函数
 */
function render_categorized_buttons(list, no_page, num_page, row_fn, numbers) {
  const num_map = numbers || roster_numbers();
  const window_ids = list.slice(no_page * num_page, (no_page + 1) * num_page);
  let printed_unique_header = false;
  let printed_monster_header = false;
  let printed_random_header = false;

  for (const cid of window_ids) {
    if (is_unique_cast(cid)) {
      if (!printed_unique_header) {
        era.print([
          {
            content: ' ❖ 【魔王城直属眷属 & 专属剧情角色】 ❖',
            color: '#ffd787',
          },
        ]);
        printed_unique_header = true;
      }
    } else if (is_summoned_monster(cid)) {
      if (!printed_monster_header) {
        if (printed_unique_header) {
          era.drawLine();
        }
        era.print([
          {
            content: ' ◈ 【魔界召唤从者 & 精英魔物娘编队】 ◈',
            color: '#c788ff',
          },
        ]);
        printed_monster_header = true;
      }
    } else if (is_random_hero(cid) && !printed_random_header) {
      if (printed_unique_header || printed_monster_header) {
        era.drawLine();
      }
      era.print([
        {
          content: ' 【地下监牢 & 随机勇者编队 (1~16号)】',
          color: '#88ccff',
        },
      ]);
      printed_random_header = true;
    }
    const color = require('#/utils/hero-rarity').get_hero_name_color(cid);
    const num = num_map.get(cid) ?? cid;
    era.printButton(row_fn(cid), num, color ? { color } : undefined);
  }
}

/**
 * show_list_trainable：分页列出可选奴隶（支持按阵营分栏与筛选）。
 *
 * @param {number} no_page 页码（0 起）
 * @param {number} num_page 每页人数（select_target 传 26）
 * @param {number} [filter_mode=0] 0=全部（专属置顶），1=仅专属与眷属，2=仅随机勇者
 * @returns {number} 当前筛选下的可调教总人数
 */
function show_list_trainable(no_page, num_page, filter_mode = 0) {
  const added = era.getAddedCharacters();
  const numbers = roster_numbers();
  const raw_trainable = sort_by_number(
    added.filter((cid) => is_trainable(cid) === 0),
    numbers,
  );
  const trainable = filter_chara_list(raw_trainable, filter_mode);
  render_categorized_buttons(trainable, no_page, num_page, trainable_row_text, numbers);
  return trainable.length;
}

/**
 * show_list_assistable：分页列出可选助手（支持按阵营分栏与筛选）。
 *
 * @param {number} no_page 页码（0 起）
 * @param {number} num_page 每页人数（select_assi 传 13）
 * @param {number} [filter_mode=0] 0=全部（专属置顶），1=仅专属与眷属，2=仅随机勇者
 * @returns {number} 当前筛选下的可当助手总人数
 */
function show_list_assistable(no_page, num_page, filter_mode = 0) {
  const added = era.getAddedCharacters();
  const numbers = roster_numbers();
  const raw_assistable = sort_by_number(
    added.filter((cid) => is_assistable(cid) === 0),
    numbers,
  );
  const assistable = filter_chara_list(raw_assistable, filter_mode);
  render_categorized_buttons(
    assistable,
    no_page,
    num_page,
    assistable_row_text,
    numbers,
  );
  return assistable.length;
}

/**
 * select_target：调教目标选择画面。
 *
 * @returns {Promise<number>} 0 / 1；[1002] 其它入口进入怪物玩弄
 */
async function select_target() {
  const num_page = 26;
  const all_trainable = era
    .getAddedCharacters()
    .filter((cid) => is_trainable(cid) === 0);
  if (all_trainable.length < 1) {
    return 0;
  }

  let no_page = 0;
  let filter_mode = 0;

  for (;;) {
    await change_screen();
    try {
      call_handler('ui:emit_generic_subpage', {
        subpage: 'select-target',
        title: '选择调教对象',
        includeGold: false,
        quickActions: [{ acc: 999, label: '返回据点', isExit: true }],
      });
    } catch (_) {}
    const filtered = filter_chara_list(
      era.getAddedCharacters().filter((cid) => is_trainable(cid) === 0),
      filter_mode,
    );
    const max_page = Math.max(0, Math.ceil(filtered.length / num_page) - 1);
    if (no_page > max_page) no_page = max_page;

    era.drawLine({ isSolid: true });
    era.print(
      `请魔王大人选择将要调教的奴隶人选　（当前视图：${FILTER_MODE_LABELS[filter_mode]}）`,
    );
    era.drawLine();
    if (show_list_trainable(no_page, num_page, filter_mode) < 1) {
      era.print(
        '　（当前筛选分类下暂无可调教角色，请点击下方 [1003] 切换列表分类）',
      );
    }
    era.drawLine();
    era.printButton('- 上一页', 1000);
    era.printButton('返回', 999);
    era.printButton('其它', 1002);
    era.printButton('- 下一页', 1001);
    era.printButton(
      `切换分类视图：${FILTER_MODE_LABELS[filter_mode]}`,
      1003,
      {
        title:
          '在「全部显示」、「★仅看专属角色与魔界眷属」、「◈仅看召唤魔物从者」、「仅看随机勇者(1~16号)」四种列表视图间循环切换。',
      },
    );

    const raw_result = await era.input();
    if (raw_result === 999) {
      return 0;
    }
    if (raw_result === 1003) {
      filter_mode = (filter_mode + 1) % 4;
      no_page = 0;
      continue;
    }
    if (raw_result === 1002) {
      return monster_play_mod.monster_play();
    }
    if (raw_result === 1000) {
      if (no_page > 0) {
        no_page -= 1;
      }
      continue;
    }
    if (raw_result === 1001) {
      if (no_page < max_page) {
        no_page += 1;
      }
      continue;
    }
    const numbers = roster_numbers();
    const by_num = number_to_cid_map(era.getAddedCharacters(), numbers);
    const result = by_num.has(raw_result) ? by_num.get(raw_result) : raw_result;
    if (is_trainable(result) === 0) {
      if ((era.get('cflag:0:9367') || 0) === result) {
        era.set('cflag:0:9367', 0);
      }
      if ((era.get(`cflag:${result}:9395`) || 0) === 1) {
        era.set(`cflag:${result}:9395`, 0);
      }
      era_flag.target = result;
      era.set('flag:1', result);
      return 1;
    }
    if (is_assistable(result) === 0) {
      if ((era.get('cflag:0:9367') || 0) === result) {
        era.set('cflag:0:9367', 0);
      }
      if ((era.get(`cflag:${result}:9395`) || 0) === 1) {
        era.set(`cflag:${result}:9395`, 0);
      }
      era_flag.assi = result;
      era.set('flag:2', result);
      era.set('cflag:0:9396', 0);
      return 1;
    }
  }
}

/**
 * select_assi：助手选择画面。
 *
 * @returns {Promise<number>} 0 = 无助手（已置 ASSI=-1）/ 1 = 选中 / 2 = 取消
 */
async function select_assi() {
  const num_page = 13;
  const all_assistable = era
    .getAddedCharacters()
    .filter((cid) => is_assistable(cid) === 0);
  if (all_assistable.length < 1) {
    return 0;
  }

  let no_page = 0;
  let filter_mode = 0;

  for (;;) {
    await change_screen();
    try {
      call_handler('ui:emit_generic_subpage', {
        subpage: 'select-assi',
        title: '选择调教助手',
        includeGold: false,
        quickActions: [{ acc: 999, label: '返回', isExit: true }],
      });
    } catch (_) {}
    const filtered = filter_chara_list(
      era.getAddedCharacters().filter((cid) => is_assistable(cid) === 0),
      filter_mode,
    );
    const max_page = Math.max(0, Math.ceil(filtered.length / num_page) - 1);
    if (no_page > max_page) no_page = max_page;

    era.drawLine({ isSolid: true });
    era.print(
      `请魔王大人选择在调教过程当中的助手人选　（当前视图：${FILTER_MODE_LABELS[filter_mode]}）`,
    );
    era.drawLine();
    if (show_list_assistable(no_page, num_page, filter_mode) < 1) {
      era.print(
        '　（当前筛选分类下暂无可选助手，请点击下方 [1003] 切换列表分类）',
      );
    }
    era.drawLine();
    era.printButton('- 上一页', 1000);
    era.printButton('我先想想……', 999);
    era.printButton('哇嘎嘎！我可是魔王！这次就由我自己亲自上阵！', 1002);
    era.printButton('- 下一页', 1001);
    era.printButton(
      `切换分类视图：${FILTER_MODE_LABELS[filter_mode]}`,
      1003,
      {
        title:
          '在「全部显示」、「★仅看专属角色与魔界眷属」、「◈仅看召唤魔物从者」、「仅看随机勇者(1~16号)」四种列表视图间循环切换。',
      },
    );

    const raw_result = await era.input();
    if (raw_result === 1003) {
      filter_mode = (filter_mode + 1) % 4;
      no_page = 0;
      continue;
    }
    if (raw_result === 1002) {
      era_flag.assi = -1;
      game.event.上次助手 = -1;
      era.set('cflag:0:9396', 1);
      return 0;
    }
    if (raw_result === 999) {
      return 2;
    }
    if (raw_result === 1000) {
      if (no_page > 0) {
        no_page -= 1;
      }
      continue;
    }
    if (raw_result === 1001) {
      if (no_page < max_page) {
        no_page += 1;
      }
      continue;
    }
    const numbers = roster_numbers();
    const by_num = number_to_cid_map(era.getAddedCharacters(), numbers);
    const result = by_num.has(raw_result) ? by_num.get(raw_result) : raw_result;
    if (is_assistable(result) === 0) {
      if ((era.get('cflag:0:9367') || 0) === result) {
        era.set('cflag:0:9367', 0);
      }
      if ((era.get(`cflag:${result}:9395`) || 0) === 1) {
        era.set(`cflag:${result}:9395`, 0);
      }
      era_flag.assi = result;
      game.event.上次助手 = result;
      era.set('cflag:0:9396', 0);
      return 1;
    }
  }
}

module.exports = {
  get_job_name,
  is_assistable,
  is_trainable,
  select_target,
  select_assi,
  show_list_trainable,
  show_list_assistable,
};
