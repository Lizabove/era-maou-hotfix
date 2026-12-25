/**
 * @file 设施与设备查看页（issue #348）。
 *
 * 移植说明（有意偏离，注明依据）：
 *   - **四个菜单的编号选项升格为按钮**（#572）：主菜单、牧场设定、
 *     播种者的四选、录像架翻页都改 `era.printButton`
 *     （PR #53 通则，正文不写 [编号] 前缀）；消费点随之不再传
 *     `useRule: false`（白名单＝本轮的按钮集）。「越界/低编号继续或
 *     返回」的缺省分支实机不可达，结构保留作防御（page-ability-up.js 同款）。
 *   - **排版差异**（#572）：主菜单的展品行是 `[ 0]`–`[12]`
 *     右对齐（`String(index).padStart(2)` 复刻），按钮化后编号由引擎按
 *     showAcc 拼成 `[0] `——十三行不再对齐；录像架翻页的三条 `PRINTLC`
 *     同行居中，按钮化后各占一行。两者都按 CONTEXT.md
 *     的差异登记条款处理，不再复刻排版。
 */

'use strict';

const era = require('#/era-electron');
const { emit_generic_subpage_ui, emit_infrastructure_stage_ui } = require('#/utils/subpage-ui-payload');
const { change_screen } = require('#/page/components/screen-change');
const { log_caught_error } = require('#/utils/safe-catch');
const {
  archive_title,
  parse_video_entry,
  render_video_replay,
  video_check,
} = require('#/system/stronghold/sell-video');
const { game } = require('#/facade/game');
const {
  SCENE,
  set_scene,
} = require('#/page/components/scene-background');
const { with_style } = require('#/utils/text-style');

// FLAG:83/84 = 肉便器/展品总数；600–612 = 十三类展品计数；
// FLAG:613 = 人类牧场播种者；FLAG:614 bit 0/1 = 隐藏记录/出售孩子。
const NUM_PAGE = 29;
// #DIM NO_PAGE = 0 是函数静态槽，只在首次装载初始化；离开录像架后不重置。
let no_page = 0;

const EXHIBITS = new Map([
  [
    0,
    [
      600,
      '石像',
      [
        '被石化了的是原勇者的美丽肢体，一个个都有独一无二的姿势和装饰。',
        '苦闷、惊愕、恍惚、悲壮，石像上浮现着各种各样的表情，好像在对欣赏的人诉说着什么。',
        '那些话语和传说，已经不会被传达到了吧……',
      ],
    ],
  ],
  [
    1,
    [
      601,
      '标本',
      [
        '被制成标本的是原勇者的美丽肢体，空洞的眼神注视着对面墙壁上的装饰。',
        '苦闷、恍惚、悲壮、达观，标本上浮现着各种各样的表情，好像在对欣赏的人诉说着什么。',
        '不过她们被冻结的心，已经不会再产生任何感情了吧……',
      ],
    ],
  ],
  [
    2,
    [
      602,
      '石膏蜡像',
      [
        '被制成蜡像的是原勇者的美丽肢体，一个个都有独一无二的姿势和装饰。',
        '苦闷、惊愕、恍惚、悲壮，蜡像上浮现着各种各样的表情，看上去好像马上就能活动。',
        '不过她们现在的身体，已经不会再做出什么动作了吧……',
      ],
    ],
  ],
  [
    3,
    [
      603,
      '人体模型人偶',
      [
        '被制成人体模型人偶的是原勇者的美丽肢体，一个个都有独一无二的姿势和装饰。',
        '她们的四肢和头部、上下半身，都可以自由地拆卸，完全没有保留作为人的部分了。',
        '拆下来的零件，乱七八糟地散落一地，经常找不到哪个对应哪个，最后只有使用暴力硬装上去。',
        '在她们身上穿戴着不同仪式用的新服装作为展览，随着信仰堕落神的信徒越来越多，这种展览也变得热闹了。',
        '穿着不知廉耻的暴露乳房及其它身体局部的服装，在大众面前展示身段的她们，神色不动，静静伫立……',
      ],
    ],
  ],
  [
    4,
    [
      604,
      '球型关节人偶',
      [
        '被制成球型关节人偶的是原勇者的美丽肢体，一个个都有独一无二的姿势和装饰。',
        '她们的四肢和头部、半身都可以自由活动，能做出许多活人做不出的匪夷所思的动作。',
        '虽然不能和她们做爱，但为了看她们诱惑的姿势慕名而来的游客，也是大有人在。',
        '无论是弄成什么样的猥琐动作，她们都不为所动，被随意摆布着……',
      ],
    ],
  ],
  [
    5,
    [
      605,
      '金属雕像',
      [
        '被制成金属雕像的是原勇者的美丽肢体，一个个都有独一无二的姿势和装饰。',
        '每天，全部的金属雕像都在规定的时间里进行全身打磨，确保她们能发出美丽的光泽展示于人前。',
        '过分的美丽使得经常都忍不住要玩弄她们的全身，一不小心被玩坏了的，也有这么一部分。',
        '曾经美丽的残缺肢体，无论再怎么过分地玩弄，也不会引起反感，她们只是这么静静伫立着……',
      ],
    ],
  ],
  [
    6,
    [
      606,
      '冰雕',
      [
        '被制成冰雕的是原勇者的美丽肢体，一个个都有独一无二的姿势和装饰。',
        '为了保持她们作为冰雕的身形，这里比其它区域的气温低了不少。',
        '冷得大家尿意都出来了，忍不住把尿撒到冰雕上的人相当不少，不过隔日，这些就会成为冰雕上的新的冰柱，迎宾一样地对着客人。',
        '无论对她们做出多么过分的事，都不会破坏她们的表情，继续把曾经美丽的肢体暴露在大众的眼前……',
      ],
    ],
  ],
  [
    7,
    [
      607,
      '宝石像',
      [
        '被制成宝石像的是原勇者的美丽肢体，一个个都有独一无二的姿势和装饰。',
        '每天，全部的金属雕像都在规定的时间里进行全身打磨，确保她们能发出耀眼的光辉展示于人前。',
        '经常有大量的精液沾在宝石像的身上，不过从来没有肇事者特意会回来擦掉。',
        '宝石像带着如泣如诉的生动表情，大概是被这份美丽所感动了吧……',
      ],
    ],
  ],
  [
    8,
    [
      608,
      '家具',
      [
        '原本是活生生的勇者们，现在被再造成无机的家具展出。',
        '烛台里点亮着蓝色火焰的蜡烛，花瓶中插着魔界特有的花朵。',
        '各式各样的工具和杂物都被放在柜子里，还有一些有用的小玩意。',
        '在这种场合，在桌子和椅子上休息的人也络绎不绝。',
        '以打倒魔王为己任的勇者们，现在作为家具在侍奉着魔界的魔物，可喜可贺，可喜可贺……',
      ],
    ],
  ],
  [
    9,
    [
      609,
      '画像',
      [
        '原本是活生生的勇者们，现在被弄成一幅画在展出着。',
        '通过画布前设置的水晶球，游客们能看到画里面的活动。',
        '在画的世界里，人们能欣赏到她们永远被持续凌辱着的样子。',
        '她们不断地求助着，不过这是无法传达到给看客的。于是凌辱天天持续着……',
      ],
    ],
  ],
  [
    11,
    [
      611,
      '石制喷水像',
      [
        '被石化了的是原勇者的美丽肢体，一个个都有独一无二的羞耻姿势和装饰。',
        '乳房、性器、尿道等地方被换成喷水装置的她们，正从各自的位置喷出有气势的漂亮涌泉。',
        '她们已经没有人类的基本羞耻了，今后也会保持着下流的动作，毫不扭捏地持续喷水吧……',
      ],
    ],
  ],
  [
    12,
    [
      612,
      '金属喷水像',
      [
        '被金属化了的是原勇者的美丽肢体，一个个都有独一无二的羞耻姿势和装饰。',
        '乳房、性器、尿道等地方被换成喷水装置的她们，正从各自的位置喷出有气势的漂亮涌泉。',
        '喷出来的水，把金属像的局部锈蚀了。',
        '但她们毫不在意，保持着下流的动作，持续地喷着水……',
      ],
    ],
  ],
]);

function get(name) {
  return era.get(name) || 0;
}

function print_menu() {
  era.print('去哪个设施呢？');
  era.drawLine();
  era.print('[==魔=城=领=地=/=炼=金=工=坊==]');
  era.printButton(
    '进入【魔城领地/炼金工坊与魔导采集园】（每日自动产出金币/秘药/魔导装/不占时段）',
    888,
    {
      title: '进入魔王城领地炼金工坊与魔导采集园（不消耗半日时段；每日结算自动产出金币、秘药与魔导装备）。',
    },
  );
  era.printButton(
    '进入【魔城综合宝库（炼金素材/淫魔精粹花费/能力种子服用/军械库）】',
    500,
    {
      title: '打开魔城综合宝库（使用/分配炼金素材、淫魔精粹、能力种子与查看军械库存）。',
    },
  );
  era.println();
  era.print('[==人=类=牧=场==]');
  era.println();
  // 选项自 #572 起升格为按钮（PR #53 通则，正文不写 [编号] 前缀，引擎按
  // showAcc 自动拼）。本屏的菜单只打印一次、消费一次（各分支 RETURN 0），
  // 按钮不会被后续回传禁用；白名单＝本轮的按钮集（0-12/50/51/99/100）。
  era.printButton('看看肉便器的样子', 51, {
    title: '巡视地下城人类牧场并调整播种者，记录显示开关与产出处理设置（需至少 1 名待机部下护卫）。',
  });
  era.print('＿＿＿＿＿＿');
  era.print('\ 博 物 馆 /');
  era.print('\u00A0\u00A0￣￣￣￣￣');
  era.printButton('看看全部展品的样子', 50, {
    title: '查看地下城博物馆所有已陈列展品的总览情况（需至少 1 名待机部下护卫）。',
  });
  era.println();
  for (const [index, [, name]] of EXHIBITS) {
    era.printButton(`看看${name}的状态`, index, {
      title: `查看博物馆内【${name}】当前馆藏数量与展示状态（需至少 1 名待机部下护卫）。`,
    });
  }
  era.println();
  era.printButton('看看已拍的影像水晶球', 99, {
    title: '浏览已用影像水晶球记录下的调教影像目录与回放棚（需至少 1 名待机部下护卫）。',
  });
  try {
    const cult = require('#/system/stronghold/maou-cult');
    if (cult.is_cult_unlocked()) {
      era.printButton(
        `进入【${cult.is_cult_founded() ? cult.get_cult_name() : '魔王布道圣殿'}】（不占时段｜${cult.is_cult_founded() ? `Lv.${cult.get_cult_level()}` : '可立教'}）`,
        98,
        {
          title: '自定义教团名号、投放布道水晶与颠覆四界旧神神权（不消耗半日时段）。',
        },
      );
    }
  } catch (_) {}
  era.drawLine();
  era.printButton('返回', 100, {
    title: '离开设施/设备巡视菜单并返回魔王城主菜单。',
  });
}

function build_infrastructure_stage_payload(selectable_count) {
  const farmCount = get('flag:83');
  const exhibitTotal = get('flag:84');
  const videoCount = video_check();
  const exhibits = [];
  for (const [index, [slot, name]] of EXHIBITS) {
    exhibits.push({
      acc: index,
      name,
      count: get(`flag:${slot}`),
      unit: index === 9 ? '幅' : '个',
      tooltip: `查看博物馆内【${name}】当前馆藏数量与展示状态（需至少 1 名待机部下护卫）。`,
    });
  }
  return {
    guardCount: Number(selectable_count || 0),
    exhibitTotal,
    farmCount,
    videoCount,
    quickLinks: [
      {
        acc: 888,
        title: '魔城领地与炼金工坊',
        badge: '不占时段',
        summary: '每日自动产出金币、秘药与魔导装备',
        tooltip: '进入魔王城领地炼金工坊与魔导采集园（不消耗半日时段；每日结算自动产出金币、秘药与魔导装备）。',
      },
      {
        acc: 500,
        title: '魔城综合宝库',
        badge: '不占时段',
        summary: '炼金素材、淫魔精粹、能力种子与军械库',
        tooltip: '打开魔城综合宝库（使用/分配炼金素材、淫魔精粹、能力种子与查看军械库存）。',
      },
      ...(() => {
        try {
          const cult = require('#/system/stronghold/maou-cult');
          if (!cult.is_cult_unlocked()) return [];
          return [
            {
              acc: 98,
              title: cult.is_cult_founded() ? cult.get_cult_name() : '魔王布道圣殿',
              badge: cult.is_cult_founded() ? `Lv.${cult.get_cult_level()}` : '可立教',
              summary: '自定义教团名号、投放布道水晶与颠覆四界旧神神权',
              tooltip: '进入魔王布道圣殿：自定义教团名、查看六尊旧神状态、投放布道水晶球与设定供奉策略。',
            },
          ];
        } catch (_) {
          return [];
        }
      })(),
    ],
    facilities: [
      {
        acc: 51,
        title: '人类牧场',
        count: farmCount,
        badge: `${farmCount} 台`,
        summary: '巡视肉便器并调整播种者、记录显示与产出处理',
        meta: `当前播种者：${seed_name()}`,
        tone: 'crimson',
        tooltip: '巡视地下城人类牧场并调整播种者，记录显示开关与产出处理设置（需至少 1 名待机部下护卫）。',
      },
      {
        acc: 99,
        title: '影像水晶球棚',
        count: videoCount,
        badge: `${videoCount} 部`,
        summary: '浏览已用影像水晶球记录下的调教影像目录与回放棚',
        tone: 'arcane',
        tooltip: '浏览已用影像水晶球记录下的调教影像目录与回放棚（需至少 1 名待机部下护卫）。',
      },
    ],
    exhibits,
  };
}

async function show_exhibit(result) {
  await change_screen();
  const [slot, name, descriptions] = EXHIBITS.get(result);
  try {
    emit_generic_subpage_ui({ subpage: 'infrastructure', title: `地下城博物馆 / ${name}`, includeGold: false });
  } catch (err) {
    log_caught_error('page/page-infrastructure:show_exhibit:ui', err);
  }
  const count = get(`flag:${slot}`);
  if (count === 0) {
    await era.printAndWait(`还没制作过${name}。`);
    return;
  }
  const unit = result === 9 ? '幅' : result === 3 || result === 4 ? '个' : '个';
  era.print(`博物馆内现在有 ${count}${unit}${name}。`);
  // 展品描写是地文叙述（EXHIBITS 的整段中文），包进 narrative 上下文
  await with_style('narrative', async () => {
    for (const description of descriptions) {
      await era.printAndWait(description);
    }
  });
}

function seed_name() {
  return (
    ['怪物', '被俘的中年男子', '被俘的少年', '扶她淫魔'][get('flag:613')] ?? '怪物'
  );
}

async function show_farm() {
  await change_screen();
  try {
    emit_generic_subpage_ui({ subpage: 'infrastructure', title: '人类牧场', includeGold: false, quickActions: [{ acc: 999, label: '返回', isExit: true }] });
  } catch (err) {
    log_caught_error('page/page-infrastructure:show_farm:ui', err);
  }
  const count = get('flag:83');
  if (count === 0) {
    await era.printAndWait('还没放置过肉便器。');
    return;
  }
  era.print(`地下城内现在有 ${count}台肉便器。`);
  // 牧场状态的整段描写是地文，包进 narrative 上下文（计数行留白）
  await with_style('narrative', async () => {
    era.print('肉便器们，不分昼夜地被');
    await era.printAndWait(`${seed_name()}们使用着。`);
    era.print('无论是疯了，晕了还是怀孕了，都不能阻止这种狂暴的侵犯。');
    if (get('flag:613') === 1) {
      await era.printAndWait(
        '中年俘虏那黏稠腥臭的精液让肉便器的改造子宫一瞬受孕、产生了魔物的孩子……',
      );
    } else if (get('flag:613') === 2) {
      await era.printAndWait(
        '年轻少年的浓稠精液让肉便器的改造子宫一瞬受孕、产生了魔物的孩子……',
      );
    } else if (get('flag:613') === 3) {
      await era.printAndWait(
        '扶她淫魔的媚药精液让肉便器的改造子宫一瞬怀孕、产生了魔物的孩子……',
      );
    }
  });

  let farm_notice = '';
  for (;;) {
    await with_style('narrative', () =>
      era.printAndWait(
        '地下城的便所里，散发着酸臭。充斥着崩坏的呻吟和悲鸣……',
      ),
    );
    if (farm_notice) {
      era.print([{ content: `▶ ${farm_notice}`, color: '#80ff00' }]);
      farm_notice = '';
    }
    era.print('各种设定');
    // 的四项（播种者/人类牧场记录/卖掉产出的孩子）与 [999]
    // 返回 → 按钮（PR #53 通则，#572）
    era.printButton(`播种者  当前：${seed_name()}`, 0, {
      title: '选择负责人类牧场播种的存在（改变后续牧场产出与风味描写）。',
    });
    era.printButton(
      `人类牧场记录  当前：${get('flag:614') & 1 ? '不显示' : '显示'}`,
      1,
      {
        title: '切换每日回合结束时是否显示人类牧场运作记录。',
      },
    );
    era.printButton(
      `卖掉产出的孩子  当前：${get('flag:614') & 2 ? '出售' : '不出售'}`,
      2,
      {
        title: '切换人类牧场产出的孩子是自动出售换金还是留在牧场内。',
      },
    );
    era.printButton('返回', 999, {
      title: '保存当前人类牧场设定并退出查看界面。',
    });
    const result = await era.input();
    if (result === 999) return;
    if (result === 0) {
      era.print('请选择播种者');
      // 的四项 → 按钮（同上）
      era.printButton('怪物', 0, { title: '指派地下城魔物担任牧场播种者。' });
      era.printButton('被俘的中年男子', 1, { title: '指派俘虏的中年人类担任牧场播种者。' });
      era.printButton('被俘的少年', 2, { title: '指派俘虏的少年担任牧场播种者。' });
      era.printButton('扶她淫魔', 3, { title: '指派扶她淫魔担任牧场播种者。' });
      let selected = await era.input();
      if (selected < 1 || selected > 3) selected = 0;
      const breeder = ['怪物', '被俘的中年男子', '被俘的少年', '扶她淫魔'][selected];
      await era.printAndWait(`播种者设为${breeder}了`);
      game.event.人间牧场竿役 = selected;
      farm_notice = `播种者已修改为「${breeder}」。`;
    } else if (result >= 1 && result <= 2) {
      const next_flags = get('flag:614') ^ (1 << (result - 1));
      era.set('flag:614', next_flags);
      farm_notice =
        result === 1
          ? `人类牧场记录显示已切换为「${next_flags & 1 ? '不显示' : '显示'}」。`
          : `牧场产出孩子处理已切换为「${next_flags & 2 ? '出售' : '不出售'}」。`;
    }
  }
}

async function show_video_shelf() {
  await change_screen();
  try {
    emit_generic_subpage_ui({ subpage: 'infrastructure', title: '影像水晶球棚', includeGold: false, quickActions: [{ acc: 999, label: '离开', isExit: true }] });
  } catch (err) {
    log_caught_error('page/page-infrastructure:show_video_shelf:ui', err);
  }
  const entries = [];
  for (let i = 0; i < 20000; i += 1) {
    const raw = archive_title(i);
    if (raw !== '') entries.push(raw);
  }
  if (entries.length === 0) {
    await era.printAndWait('还没拍摄过任何影像。');
    return;
  }
  const per_page = 12;
  const max_page = Math.max(0, Math.ceil(entries.length / per_page) - 1);
  if (no_page > max_page) no_page = 0;
  let shelf_notice = '';
  for (;;) {
    await change_screen();
    era.print(
      `总共收藏与拍摄了 ${entries.length} 颗影像水晶球。（第 ${no_page + 1}/${max_page + 1} 页｜点击任意水晶球可重温影像）`,
    );
    era.drawLine();
    const start = no_page * per_page;
    const slice = entries.slice(start, start + per_page);
    slice.forEach((raw, idx) => {
      const info = parse_video_entry(raw);
      era.printButton(`《${info.title}》`, idx + 1, {
        title: info.is_private
          ? '魔王私人珍藏水晶球，点击重温影像片段。'
          : '点击注入魔力重温该影像水晶球。',
      });
    });
    era.drawLine();
    if (shelf_notice) {
      era.print([{ content: `▶ ${shelf_notice}`, color: '#ffcc66' }]);
      shelf_notice = '';
    }
    era.printButton('- 上一页', 1000, {
      title: '翻看上一页影像水晶球目录。',
    });
    era.printButton('- 离  开', 999, {
      title: '合上影像棚目录并返回设施菜单。',
    });
    era.printButton('- 下一页', 1001, {
      title: '翻看下一页影像水晶球目录。',
    });
    const result = Number(await era.input());
    if (result === 999) return;
    if (result >= 1 && result <= slice.length) {
      await change_screen();
      render_video_replay(slice[result - 1]);
      await era.waitAnyKey();
    } else if (result === 1000 && no_page > 0) {
      no_page -= 1;
    } else if (result === 1001 && no_page < max_page) {
      no_page += 1;
    } else if (result === 1000 || result === 1001) {
      shelf_notice = result === 1000 ? '已经是第一页了。' : '已经是最后一页了。';
    }
  }
}

async function infrastructure(selectable_count) {
  set_scene(SCENE.CASTLE);
  await change_screen();
  print_menu();
  for (;;) {
    try {
      emit_infrastructure_stage_ui(build_infrastructure_stage_payload(selectable_count));
    } catch (err) {
      log_caught_error('page/page-infrastructure:ui', err);
    }
    const result = await era.input();
    if (result < 0) continue;
    if (result === 888) {
      const { page_atelier } = require('#/page/page-atelier');
      await page_atelier();
      return 0;
    }
    if (result === 500) {
      await require('#/page/page-main-menu').show_panel_page(0);
      return 0;
    }
    if (result === 98) {
      const cult = require('#/system/stronghold/maou-cult');
      if (cult.is_cult_unlocked()) {
        await cult.open_cult_sanctum();
        return 0;
      }
    }
    if (selectable_count === 0 && result !== 100) {
      await era.printAndWait(
        '没有待机中的奴隶，没有人能保护你巡视展览区，请先留一名待机部下。',
      );
      return 0;
    }
    if (EXHIBITS.has(result)) await show_exhibit(result);
    else if (result === 50) {
      const count = get('flag:84');
      if (count === 0) await era.printAndWait('还没制作过展品。');
      else {
        era.print(`博物馆内现在有 ${count}个展品。`);
        await with_style('narrative', async () => {
          era.print(
            '原勇者的美丽肢体，现在被残忍地做成各种各样的标本及雕像。',
          );
          era.print(
            '苦闷的表情、震惊的表情、绝望的表情……各种神情一览无遗。',
          );
          await era.printAndWait(
            '现在，任何人都没有办法改变她们这种冻结的神态了。',
          );
        });
      }
    } else if (result === 51) await show_farm();
    else if (result === 99) await show_video_shelf();
    else if (result === 100) return 0;
    else if (result >= selectable_count) continue;
    return 0;
  }
}

module.exports = { infrastructure };
