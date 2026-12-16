/**
 * @file 【万界回想屋】：结局回想 / 十阶远征首领觉醒 / 日常群像 / 魔裔家谱。
 *
 * 挂载入口（需完成一周目通关后开放）：
 *   1. 标题画面 (`page/page-title.js`) -> `[3] 万界回想屋`
 *   2. `[115] 审讯·内殿` (`page/page-halfday-hub.js`) -> `[7] 📖 万界回想屋`
 *   3. `[996] 魔王的功勋录` (`page/page-achievement.js`) -> `[902] 📖 万界回想屋`
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { heaven_final_done } = require('#/event/ending-state');
const { change_screen } = require('#/page/components/screen-change');
const { ENDS, BOSS_ENDS } = require('#/data/achievement-catalog');
const ach = require('#/system/achievement-bus');
const {
  EXPEDITION_BOSS_PERK_META,
  find_boss_cid_by_stage,
  has_expedition_perk,
} = require('#/system/expedition-boss-perks');
const { get_boss_awaken_theater } = require('#/event/unique-awakening-events');
const {
  CHRONICLE_BOND_CATALOG,
  is_group_ready,
} = require('#/event/daily-group-bonds');
const {
  BOSS_DYNASTY_LINES,
  get_offspring_lineage_title,
  SLOT_DYNASTY_CO_TRAIN,
} = require('#/chara/offspring-dynasty');
const { SLOT_CHILD_PATH } = require('#/chara/chara-make-inherit');
const { maternal_profile, UNKNOWN_MOTHER } = require('#/chara/lineage-identity');
const { chara_callname } = require('#/utils/callname-utils');
const { print_button_grid } = require('#/utils/button-grid');

function strip_chronicle_parens(text) {
  return String(text || '')
    .replace(/\s*[（(]\s*([^）)]*)\s*[）)]/g, (_, inner) => (inner ? ` / ${inner}` : ''))
    .replace(/\s+\/\s+([，。；：｜])/g, '$1');
}

const TAB_ENDINGS = 1;
const TAB_BOSS_AWAKEN = 2;
const TAB_BONDS = 3;
const TAB_DYNASTY = 4;
const RETURN_ACC = 999;

const PATH_NAMES = {
  1: '魔界战姬/储君',
  2: '深渊秘术/魔导师',
  3: '寝宫侍姬/禁断王女',
  4: '阶下囚/贬黜魔裔',
};

/** 28 项结局回放摘要剧场词表（无损回放，不改存档状态） */
const ENDING_REPLAY_TEXT = Object.freeze({
  realm_human: [
    '【领域纪事 / 人间界归顺】',
    '魔军攻破人类王都，菲娅作为和平质子被送入魔王城。',
    '人类诸国签下盟约转为附庸，往后每旬按期向魔城进献财宝与药草。',
  ],
  realm_elf: [
    '【领域纪事 / 精灵领域归顺】',
    '古树结界在久攻之下松动瓦解，精灵圣女琼为保住族人步入魔城。',
    '翠绿秘林自此熄灭战火，化作魔城重要的花蜜与树液产区。',
  ],
  realm_dragon: [
    '【领域纪事 / 龙之山脉归顺】',
    '火山群峰终于向强权低头，纯血古龙皇女普林希斯立约入城。',
    '龙族敞开山脉矿藏与锻造地火，为魔军源源不断地提供军备精金。',
  ],
  realm_heaven: [
    '【领域纪事 / 天界归顺】',
    '云端防线全面撤守，下任主神候补嘉德卸下神座职责成为阶下之臣。',
    '四方大陆就此平定，王座厅已备好通向最后庆典的席位。',
  ],
  normal: [
    '【主线结局 / 百日的魔王】',
    '整整一百个日夜的建城、征伐与调教，魔王城之名已传遍四方。',
    '昔日带着敌意闯入的勇者与强者们，如今各自留在城里开始了新的生活。',
  ],
  heaven_final: [
    '【主线结局 / 天界终章】',
    '面对天界诸审的质问，嘉德反手拔剑站在了你这一边，彻底撇清旧日束缚。',
    '四方旗帜汇上城头，归顺的伴侣与异界来客齐聚殿前，魔王城迎来安定新篇。',
  ],
  garde_love: [
    '【个人结局 / 嘉德/黄昏之约】',
    '约定那天的傍晚，嘉德换下严肃的神官服，穿着素白长裙端来热茶。',
    '她单膝跪在你身前轻碰指节：「从今以后，本宫不再当什么下任主神，只是你的嘉德。」',
  ],
  garde_lust: [
    '【个人结局 / 嘉德/坠落天羽】',
    '神座上的清规早就被抛在脑后，嘉德收起白羽留在了魔王寝殿里。',
    '只要是你开口要求的事，这位昔日高傲的天神候补都会含笑照单全收。',
  ],
  fia_a: [
    '【个人结局 / 菲娅/魔界小公主】',
    '来到魔王城后，菲娅换上了你为她挑的新裙子，很快适应了城堡安稳的日常。',
    '她拉着你的衣角笑得很甜：「我现在不是人类的公主啦，是专属于魔王大人的魔界小公主哦♪」',
  ],
  fia_b: [
    '【个人结局 / 菲娅/天穹魔女】',
    '地上世界渐趋安定后，偶有余波起落时，天边总会掠过一位小魔女自由翱翔的身影。',
    '她替心爱的人护住新立下的秩序，忙完事便第一时间飞回城里粘着你。',
  ],
  square: [
    '【个人结局 / 黑方片/金指暗网】',
    '恢复往日神气的黑方片执掌起商业与秘密情报网，把昔日部下整顿得服服帖帖。',
    '外头都在盛传「魔王的金手指」的名号，却没人晓得那是她赌赢你手法的小纪念。',
  ],
  square_b: [
    '【个人结局 / 黑方片/卸甲归心】',
    '从前最看重骑士名门荣耀的东砦守将，彻底卸下了沉重铠甲与心防。',
    '如今无论是白天巡城还是入夜独处，她的眼里心里都只装得下你一个人。',
  ],
  spade_a: [
    '【个人结局 / 银黑桃/无名之指】',
    '她替你拉起一支只效忠王座的暗部精锐，连夜拔除了曾暗中资助狂王的邦国。',
    '世人把「魔王的无名指」当作街头笑谈，却不知那是她无名指无法戴戒的一点小小遗憾。',
  ],
  spade_b: [
    '【个人结局 / 银黑桃/白银看板】',
    '寡言冷峻的前南砦统领卸去一身凌厉，成了魔城牧场远近闻名的专属看板。',
    '她再也不对亲昵有半分抵触，只在每日盼着你亲自前来照顾安抚。',
  ],
  mao_love: [
    '【个人结局 / 玛奥/心之所择】',
    '当初为了村子进城的小红发姑娘，如今紧紧握住你的手，脸上没了从前的嘴硬。',
    '「留在这里才不是打不过你呢……这一次，是我自己选的归宿。」',
  ],
  mao_lust: [
    '【个人结局 / 玛奥/契约归宿】',
    '从替村里抵债进牢开始，到如今寸步不离这间卧房，玛奥已习惯将全副身心交给你保管。',
    '对她而言，被你彻底留在这座城里，反倒是最踏实的依靠。',
  ],
  lily_love: [
    '【个人结局 / 莉莉/妹妹与家】',
    '原本孤身寻妹潜入地牢的农家姐姐，终于能安稳站在玛奥与你身旁替你整理披风。',
    '「只要能守着妹妹，也一直陪着魔王大人，这里就已经是莉莉的家啦。」',
  ],
  lily_lust: [
    '【个人结局 / 莉莉/百信传名】',
    '城外传遍了她曾收到两百多封爱慕信的轶事，而温顺爱笑的莉莉其实只愿留在这间屋里。',
    '外人的追捧她全不在乎，只一心等着你一个人的陪伴与温柔。',
  ],
  qiong_love: [
    '【个人结局 / 琼/祈向魔座】',
    '精灵圣女轻轻摘下旧日圣徽，指尖轻碰你的手背，眼底满是既惶恐又虔诚的亮光。',
    '「对着旧神以外的存在祈愿，大概就是所谓的不敬吧……但我一点也不后悔。」',
  ],
  qiong_lust: [
    '【个人结局 / 琼/弃誓圣女】',
    '修道戒律在无数个长夜里消磨殆尽，昔日端庄清冷的圣女亲手折断了誓言木杖。',
    '比起冰冷的旧神殿堂，她再也离不开你怀里那份让人失神的温度。',
  ],
  princeth_love: [
    '【个人结局 / 普林希斯/古龙伴侣】',
    '古龙向来傲慢少言，她却扬起下巴用龙尾勾住你的手腕，认真立下伴侣血誓。',
    '「听好了，古龙一辈子只认一个伴侣，往后几千年你可都不许松手。」',
  ],
  princeth_lust: [
    '【个人结局 / 普林希斯/驯龙契约】',
    '桀骜的纯血龙姬终于收拢利爪，乖顺地伏在榻前等候你的差遣与疼爱。',
    '能把古龙皇女驯得服服帖帖的传闻，从此成了魔界人人津津乐道的奇谈。',
  ],
  club_love: [
    '【个人结局 / 白梅花/北窗手记】',
    '北窗的书库成了魔城夜里最明亮的屋子，白梅花脖子上整天挂着那枚磨亮的铜钥匙。',
    '「不必再当别人手里的棋牌了。白梅花这个名字以后只给一个人叫，咱们一直记下去吧。」',
  ],
  club_lust: [
    '【个人结局 / 白梅花/梅花A】',
    '西之砦大厅的长桌上摊开了整副牌，旧主的水晶球早被冷落在一旁无人再瞧。',
    '「占卜和预言都不必啦。这副牌里，人家永远是只为你亮牌的梅花A。」',
  ],
  heart_love: [
    '【个人结局 / 金红桃/二度效忠】',
    '城头夜风吹散她的金色长发，她解下金甲，把那张代表统领的牌郑重按进你手心。',
    '「我这辈子只效忠过两个人，上一个把我卖了，第二个把我捡回来。您可得长命百岁啊。」',
  ],
  heart_lust: [
    '【个人结局 / 金红桃/只接一客】',
    '习惯把来客按价码排进账本的红桃统领，今晚干脆合上名册把门闩落了下来。',
    '「求见的人排到走廊外头了，可我今天谁也不见，只专心伺候您一个。」',
  ],
  lulum_love: [
    '【个人结局 / 露露姆/五百年之约】',
    '在空城等了将近五百年的小魅魔终于披上白纱，在长廊尽头一路小跑扑进你怀里。',
    '「等了这么久，露露姆总算从您的贴身女仆正式变成新娘啦♪」',
  ],
  lulum_lust: [
    '【个人结局 / 露露姆/魔典新章】',
    '她合上随身翻旧的《魔王调教典》，踮起脚尖拉住你的衣袖望向寝殿深处。',
    '「本子里写满的理论全都验完啦，往后那些没写进书页的事，您就亲自教给人家吧❤」',
  ],
});

/** 万界回想屋开放条件：完成一周目通关或已进入二周目后开放 */
function is_chronicle_unlocked() {
  const clear_comment = String(era.get('global:saves:98') || '');
  if (clear_comment.startsWith('一周目通关')) return true;
  if ((era.get('flag:551') || 0) >= 1) return true;
  if ((era.get('exflag:2817') || 0) >= 2) return true;
  if ((era.get('global:end:normal') || 0) === 1) return true;
  if ((era.get('global:end:heaven_final') || 0) === 1) return true;
  return false;
}

function is_ending_unlocked(key) {
  if (era.get(`global:end:${key}`)) return true;
  if (key === 'realm_human' && (era_flag.human_realm_fallen || 0) > 0) return true;
  if (key === 'realm_elf' && (era_flag.elf_realm_conquered || 0) > 0) return true;
  if (key === 'realm_dragon' && (era_flag.dragon_realm_conquered || 0) > 0) return true;
  if (key === 'realm_heaven' && (era_flag.heaven_conquered || 0) > 0) return true;
  if (key === 'heaven_final' && heaven_final_done()) return true;
  return false;
}

function is_boss_awaken_unlocked(stage) {
  if (ach.is_boss_awaken_lit(stage)) return true;
  if (has_expedition_perk(stage, true)) return true;
  const cid = find_boss_cid_by_stage(stage);
  if (cid > 0 && (era.get(`cflag:${cid}:9389`) || 0) === 1) return true;
  return false;
}

function is_bond_unlocked(item) {
  if (ach.is_bond_seen(item.id)) return true;
  if (item.scene && is_group_ready(item.scene.req)) return true;
  return false;
}

/**
 * 收集当前在籍 + 跨周目归档的全部魔裔王女记录
 */
function collect_all_dynasty_entries() {
  const global_list = ach.get_dynasty_records();
  const by_identity = new Map();
  for (const g of global_list) {
    by_identity.set(ach.dynasty_key(g), g);
  }
  const cur_loop = (era.get('flag:551') || 0) + 1;
  const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
  for (const cid of added) {
    if (cid > 0 && (era.get(`ex_talent:${cid}:2`) || 0) > 0) {
      const cname = chara_callname(cid);
      const mother = maternal_profile(cid);
      const pCode = era.get(`cflag:${cid}:${SLOT_CHILD_PATH}`) || 0;
      const entry = {
        cid,
        name: cname,
        identity: mother?.owner || '',
        mother_identity: mother?.token || '',
        mother_id: mother?.cid || 0,
        mother_name: mother?.name || UNKNOWN_MOTHER,
        pending: !mother?.name || Boolean(mother.pending),
        lineage_title: get_offspring_lineage_title(cid) || '魔界皇女',
        path_name: PATH_NAMES[pCode] || '皇室储秀/自然成长',
        loop: cur_loop,
        co_train: era.get(`cflag:${cid}:${SLOT_DYNASTY_CO_TRAIN}`) || 0,
        in_castle: true,
      };
      // 无法确认时仅显示在册状态，不把占位文字写回历史档。
      by_identity.set(ach.dynasty_key(entry), entry);
      if (!entry.pending) ach.codex_report_dynasty(entry);
    }
  }
  return [...by_identity.values()];
}

async function run_chronicle_menu() {
  await ach.check_achievements();
  let cur_tab = TAB_ENDINGS;

  for (;;) {
    await change_screen();
    const base_end_keys = Object.keys(ENDS);
    const boss_end_keys = Object.keys(BOSS_ENDS);
    const all_end_keys = [...base_end_keys, ...boss_end_keys];
    const end_lit_cnt = base_end_keys.filter(is_ending_unlocked).length;
    const boss_end_lit_cnt = boss_end_keys.filter(is_ending_unlocked).length;
    let boss_awk_cnt = 0;
    for (let s = 1; s <= 10; s += 1) {
      if (is_boss_awaken_unlocked(s)) boss_awk_cnt += 1;
    }
    const bond_lit_cnt = CHRONICLE_BOND_CATALOG.filter(is_bond_unlocked).length;
    const dynasty_list = collect_all_dynasty_entries();

    era.drawLine({ isSolid: true });
    era.print([
      {
        content: ' ▌【万界回想屋】',
        color: '#ffd700',
        fontWeight: 'bold',
      },
    ]);
    era.print(
      ` 　※ 第 ${(era.get('flag:551') || 0) + 1} 周目　|　结局回想 ${end_lit_cnt}/${base_end_keys.length}（远征首领 +${boss_end_lit_cnt}/${boss_end_keys.length}）　|　远征首领觉醒 ${boss_awk_cnt}/10　|　日常群像 ${bond_lit_cnt}/12　|　魔裔家谱 ${dynasty_list.length}人`,
    );
    era.drawLine();

    print_button_grid(
      [
        [
          TAB_ENDINGS,
          `${cur_tab === TAB_ENDINGS ? '▶ ' : ''}卷一/结局 ${end_lit_cnt + boss_end_lit_cnt}/${all_end_keys.length}`,
          { title: '查看领域、主线与角色个人结局解锁进度，点击已解锁条目可重温纪事。' },
        ],
        [
          TAB_BOSS_AWAKEN,
          `${cur_tab === TAB_BOSS_AWAKEN ? '▶ ' : ''}卷二/首领 ${boss_awk_cnt}/10`,
          { title: '查看十阶远征首领的一阶与二阶权能，并可重温二阶觉醒剧场。' },
        ],
        [
          TAB_BONDS,
          `${cur_tab === TAB_BONDS ? '▶ ' : ''}卷三/群像 ${bond_lit_cnt}/12`,
          { title: '查看并回放十二幕跨阵营角色日常群像剧场。' },
        ],
        [
          TAB_DYNASTY,
          `${cur_tab === TAB_DYNASTY ? '▶ ' : ''}卷四/家谱 ${dynasty_list.length}人`,
          { title: '查看本局与历代周目诞生的魔裔女儿家谱、血脉与册封去向。' },
        ],
      ],
      4,
    );
    era.drawLine();

    if (cur_tab === TAB_ENDINGS) {
      era.print('【卷一：结局回想 / 点击已解锁条目可重温结局纪事】');
      print_button_grid(
        all_end_keys.map((k, idx) => {
          const unlocked = is_ending_unlocked(k);
          const label = ENDS[k] || BOSS_ENDS[k] || k;
          const btn_id = 100 + idx;
          return [
            btn_id,
            `${unlocked ? '★' : '◇'} ${label}`,
            {
              disabled: !unlocked,
              title: unlocked
                ? `已解锁 / 重温结局【${label}】纪事，不影响当前存档。`
                : `未达成 / 达成对应结局线后自动点亮【${label}】。`,
            },
          ];
        }),
        2,
      );
    } else if (cur_tab === TAB_BOSS_AWAKEN) {
      era.print('【卷二：十阶远征首领 / 悬停查看双阶权能 / 点击回放觉醒剧场】');
      const inherited_mask = era.get('cflag:0:9388') || 0;
      if (inherited_mask > 0) {
        era.print('　当前周目已通过功勋商店【位面真名】继承了部分二阶权能！');
      }
      for (let s = 1; s <= 10; s += 1) {
        const meta = EXPEDITION_BOSS_PERK_META[s];
        const t1_on = has_expedition_perk(s, false);
        const t2_on = is_boss_awaken_unlocked(s);
        const btn_id = 200 + s;
        era.printButton(
          `${t2_on ? '★ 二阶觉醒' : t1_on ? '✦ 一阶激活' : '◇ 未征服'} 图${s} ${meta.name} / 一阶 ${meta.tier1_name} / 二阶 ${meta.tier2_name}`,
          btn_id,
          {
            disabled: !t2_on,
            title: strip_chronicle_parens(
              `一阶生擒激活 / ${meta.tier1_name}：${meta.tier1_desc}\n二阶陷落觉醒 / ${meta.tier2_name}：${meta.tier2_desc}`,
            ),
          },
        );
      }
    } else if (cur_tab === TAB_BONDS) {
      era.print('【卷三：日常群像 / 触发过或参演成员皆在城即可回放】');
      print_button_grid(
        CHRONICLE_BOND_CATALOG.map((item) => {
          const unlocked = is_bond_unlocked(item);
          const btn_id = 300 + item.id;
          return [
            btn_id,
            `${unlocked ? '★' : '◇'} 第${item.id}幕《${item.title}》 / ${item.members}`,
            {
              disabled: !unlocked,
              title: unlocked
                ? `可回放剧场《${item.title}》，参演：${item.members}。`
                : `待集齐在城参演成员 ${item.members} 或触发过后方可回放。`,
            },
          ];
        }),
        2,
      );
    } else if (cur_tab === TAB_DYNASTY) {
      era.print('【卷四：历代魔裔家谱 / 点击条目查看血脉与生母寄语】');
      if (dynasty_list.length === 0) {
        era.print('　暂无已记载的魔裔女儿，当眷属或远征首领分娩后会自动收入家谱。');
      } else {
        dynasty_list.forEach((d, idx) => {
          const btn_id = 400 + idx;
          era.printButton(
            `第${d.loop || 1}周目 / ${d.name} / 〖${d.lineage_title}〗 | 生母：${d.mother_name} | 册封：${d.path_name}`,
            btn_id,
            {
              title: `查看魔裔女儿 ${d.name} 的家谱详情与生母寄语。`,
            },
          );
        });
      }
    }

    era.drawLine();
    era.printButton('返回上一级', RETURN_ACC, {
      title: '关闭万界回想屋并返回上一界面，不消耗时段。',
    });

    const inp = await era.input();
    if (inp === RETURN_ACC) return 0;
    if (inp >= TAB_ENDINGS && inp <= TAB_DYNASTY) {
      cur_tab = inp;
      continue;
    }

    // 处理卷一：结局剧场回放
    if (cur_tab === TAB_ENDINGS && inp >= 100 && inp < 100 + all_end_keys.length) {
      const key = all_end_keys[inp - 100];
      if (is_ending_unlocked(key)) {
        era.drawLine({ isSolid: true });
        let lines = ENDING_REPLAY_TEXT[key];
        if (!lines && BOSS_ENDS[key]) {
          const match = /^boss_(\d+)_(love|lust)$/.exec(key);
          if (match) {
            const { get_boss_scene } = require('#/data/ending-lines/expedition-bosses');
            const master = era.get('callname:0:-1') || era.get('callname:0:-2') || era.get('callname:0:0') || '你';
            const scene = get_boss_scene(Number(match[1]), match[2] === 'lust' ? 15 : 5, master);
            lines = [`【个人结局 / ${BOSS_ENDS[key]}】`, ...scene.lines];
          }
        }
        lines = lines || [`【结局回想 / ${ENDS[key] || BOSS_ENDS[key] || key}】`];
        for (const l of lines) {
          era.print(l);
        }
        era.drawLine();
        await era.waitAnyKey();
      }
      continue;
    }

    // 处理卷二：远征首领二阶真名觉醒回放
    if (cur_tab === TAB_BOSS_AWAKEN && inp >= 201 && inp <= 210) {
      const stage = inp - 200;
      if (is_boss_awaken_unlocked(stage)) {
        const cid = find_boss_cid_by_stage(stage);
        const cname = cid > 0 ? chara_callname(cid) : EXPEDITION_BOSS_PERK_META[stage].name;
        const theater = get_boss_awaken_theater(stage, cname);
        if (theater) {
          era.drawLine({ isSolid: true });
          era.print(theater.title);
          for (const l of theater.lines) {
            era.print(l);
          }
          era.drawLine();
          await era.waitAnyKey();
        }
      }
      continue;
    }

    // 处理卷三：12幕跨界域羁绊剧场回放
    if (cur_tab === TAB_BONDS && inp >= 301 && inp <= 312) {
      const item = CHRONICLE_BOND_CATALOG.find((x) => x.id === inp - 300);
      if (item && is_bond_unlocked(item) && typeof item.scene === 'function') {
        await item.scene();
        ach.codex_report_bond(item.id);
        era.drawLine();
        await era.waitAnyKey();
      }
      continue;
    }

    // 处理卷四：魔裔王女宗卷与生母传承寄语回放
    if (cur_tab === TAB_DYNASTY && inp >= 400 && inp < 400 + dynasty_list.length) {
      const d = dynasty_list[inp - 400];
      if (d) {
        era.drawLine({ isSolid: true });
        era.print(`【魔裔家谱 / ${d.name} / 〖${d.lineage_title}〗】`);
        era.print(`　- 第 ${d.loop || 1} 周目　|　生母：${d.mother_name}　|　册封路线：${d.path_name}`);
        const boss_Lines = Object.values(BOSS_DYNASTY_LINES).find((_, idx) => {
          const meta = EXPEDITION_BOSS_PERK_META[idx + 1];
          return meta && d.mother_name.includes(meta.name);
        });
        if (boss_Lines) {
          era.print(`　- 生母孕室记忆：${boss_Lines.visit_preg}`);
          era.print(`　- 生母育儿寄语：${boss_Lines.visit_nurse}`);
          era.print(`　- 母女同床传承：${boss_Lines.co_train}`);
        } else {
          era.print(`　- 家族铭文：流淌着魔王与「${d.mother_name}」血脉的女儿，已载入魔王城历代家谱。`);
        }
        era.drawLine();
        await era.waitAnyKey();
      }
      continue;
    }
  }
}

module.exports = {
  is_chronicle_unlocked,
  run_chronicle_menu,
  ENDING_REPLAY_TEXT,
  is_ending_unlocked,
  is_boss_awaken_unlocked,
  is_bond_unlocked,
  collect_all_dynasty_entries,
};
