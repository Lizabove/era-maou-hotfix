/**
 * @file 专属女主 & 远征首领个人剧情条件总览页（角色详情第 6 页 / [115] 专属剧情）。
 *
 * 覆盖对象（共 22 人）：
 *   - 12 位核心专属角色：17 玛奥、24 莉莉、35 菲娅、31 琼、32 普林希斯、33 嘉德、
 *     22 黑方片、23 白梅花、20 金红桃、21 银黑桃、34 葵希罗、37 露露姆
 *   - 10 位异界远征位面首领（白露 ～ 阿斯托莉亚）
 *
 * 展示规范：
 *   - 全明示图鉴模式（不隐藏后续标题与条件），实时显示当前达成度；
 *   - 绝不暴露任何内部变量名（如旗标号、表名、脚本钩子名等），也不用「段位」措辞；
 *   - 保留真正拥有独立机制的女主指标原名（差事 / 土气 / 归乡念 / 信仰 / 账期 / 手记 / 笔记），
 *     纯天数列角色只展示「相处天数」与好感度；
 *   - 避坑与卡点警示条仅在首次查看时弹出一次（点击「我知道了」后记录并收起）。
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { can_be_campaign_boss } = require('#/utils/hero-rarity');
const { chara } = require('#/facade/chara');
const { ptj_mastery } = require('#/system/bank-ptj');
const { get_boss_perk_status_lines } = require('#/system/expedition-boss-perks');
const {
  boss_stage_of,
  get_boss_route_state,
} = require('#/event/line-expedition-bosses');

const PFLAG_ALERT_ACK = '专属剧情·提示已读';

const CORE_ROUTE_IDS = new Set([17, 20, 21, 22, 23, 24, 31, 32, 33, 34, 35, 37]);

const g = (k) => era.get(k) || 0;
const pf = (cid, k) => era.get(`portcflag:${cid}:${k}`) || 0;
const in_party = (cid) => (era.getAddedCharacters ? era.getAddedCharacters().includes(cid) : false);
const cond = (label, cur, target, done) => ({
  label,
  valueText: target ? `${cur} / ${target}` : String(cur),
  done: Boolean(done),
});
const condBool = (label, ok, yesText = '已达成', noText = '未达成') => ({
  label,
  valueText: ok ? yesText : noText,
  done: Boolean(ok),
});

function has_personal_route(cid) {
  if (!cid || cid <= 0) return false;
  if (CORE_ROUTE_IDS.has(cid)) return true;
  return can_be_campaign_boss(cid) && boss_stage_of(cid) >= 1;
}

function ack_personal_route_alert(cid) {
  if (!has_personal_route(cid)) return;
  era.set(`portcflag:${cid}:${PFLAG_ALERT_ACK}`, 1);
}

function make_stage_card(code, title, status, conds, note = '') {
  return { code, title, status, conds, note };
}

/** 根据当前阶段值计算各幕卡片状态（done / curr / wait） */
function mark_ladder_states(items, curStage, routeMatch, minBase = 0) {
  let foundCurr = false;
  return items.map((it) => {
    let status = 'wait';
    if (routeMatch && curStage >= it.doneAt) {
      status = 'done';
    } else if (routeMatch && !foundCurr && curStage >= (it.minFrom ?? minBase)) {
      status = 'curr';
      foundCurr = true;
    }
    return make_stage_card(it.code, it.title, status, it.conds, it.note || '');
  });
}

function build_awaken_item(title, unlocked, reqText, rewardText) {
  return make_stage_card(
    unlocked ? '已觉醒' : '待觉醒',
    title,
    unlocked ? 'done' : 'curr',
    [condBool(reqText, unlocked, '已满足', '待达成')],
    rewardText,
  );
}

function build_core_route_data(cid) {
  const fav = g(`cflag:${cid}:2`);
  const favorPct = `${Math.trunc(fav / 10)}%`;
  const love = g(`talent:${cid}:85`) === 1;
  const lust = g(`talent:${cid}:76`) === 1;
  const submit = g(`abl:${cid}:10`);
  const desire = g(`abl:${cid}:11`);
  const tech = g(`abl:${cid}:12`);
  const show = g(`abl:${cid}:17`);
  const serve = g(`abl:${cid}:16`);
  const trainCnt = g(`cflag:${cid}:10`);
  const mJoy = g(`mark:${cid}:1`);
  const mYield = g(`mark:${cid}:2`);
  const mRebel = g(`mark:${cid}:3`);
  const nonVirgin = g(`talent:${cid}:0`) === 0;
  const count515 = g(`cflag:${cid}:515`);
  const marriedMaou = g(`cflag:${cid}:601`) === 901;

  if (cid === 17) {
    // 17 玛奥
    const s = era_exflag.route_17 || 0;
    const days = pf(17, '玛奥·相处天数');
    const chores = pf(17, '玛奥·差事');
    const lilyIn = in_party(24);
    const inLust = s >= 110 && s <= 209;
    const inLove = !inLust && s >= 10 && s <= 99;

    const loveStages = mark_ladder_states(
      [
        { code: '第 1 幕', title: '定线 · 心防初融', minFrom: 0, doneAt: 10, conds: [condBool('持有【爱慕】', love)] },
        { code: '第 2 幕', title: '名字的重量', doneAt: 20, conds: [cond('好感度', fav, 2000, fav >= 2000)] },
        { code: '第 3 幕', title: '走廊与守望', doneAt: 30, conds: [cond('好感度', fav, 5000, fav >= 5000)] },
        { code: '第 4 幕', title: '姐妹重逢', doneAt: 40, conds: [cond('顺从+侍奉精神', submit + serve, 12, submit + serve >= 12), condBool('24 莉莉已在队', lilyIn, '在队', '未入队')] },
        { code: '第 5 幕', title: '旧衣换新裳', doneAt: 50, conds: [cond('差事积累', chores, 3, s >= 50 || chores >= 3)] },
        { code: '第 6 幕', title: '签筒与归处', doneAt: 60, conds: [cond('差事积累', chores, 7, s >= 60 || chores >= 7), cond('顺从等级', submit, 6, submit >= 6)] },
        { code: '第 7 幕', title: '佩剑余温', doneAt: 70, conds: [cond('差事积累', chores, 12, s >= 70 || chores >= 12)] },
        { code: '第 8 幕', title: '多余的温柔', doneAt: 80, conds: [cond('差事积累', chores, 18, s >= 80 || chores >= 18)] },
        { code: '第 9 幕', title: '终章 · 《玛奥 / 心之所择》', doneAt: 90, conds: [cond('差事积累', chores, 25, s >= 90 || chores >= 25), condBool('持有【爱慕】', love)] },
      ],
      s,
      inLove || (!inLust && !lust),
    );

    const lustStages = mark_ladder_states(
      [
        { code: '第 1 幕', title: '定线 · 沉沦之夜', minFrom: 0, doneAt: 110, conds: [condBool('持有【淫乱】', lust)] },
        { code: '第 2 幕', title: '甜腻余温', doneAt: 120, conds: [cond('好感度', fav, 5000, fav >= 5000)] },
        { code: '第 3 幕', title: '初担差事', doneAt: 130, conds: [cond('差事积累', chores, 2, s >= 130 || chores >= 2)] },
        { code: '第 4 幕', title: '姐姐的目光', doneAt: 140, conds: [cond('好感度', fav, 10000, fav >= 10000), condBool('24 莉莉已在队', lilyIn, '在队', '未入队')] },
        { code: '第 5 幕', title: '羞耻崩塌', doneAt: 150, conds: [cond('欲望等级', desire, 8, desire >= 8), cond('露出癖等级', show, 3, show >= 3)] },
        { code: '第 6~10 幕', title: '夜班至终章 · 《玛奥 / 契约归宿》', doneAt: 200, conds: [cond('当前差事阶段', chores, '依次 5/10/15/20/25', s >= 200), condBool('持有【淫乱】', lust)], note: '跨越欲望与露出门后，逐幕累计差事 5 / 10 / 15 / 20 / 25 天即可推进至终章。' },
      ],
      s,
      inLust || (!inLove && lust),
    );

    return {
      roleSubtitle: '边境村落农家少女 · 重逢羁绊与差事沉淀',
      statusText: s >= 200 || (s >= 90 && s < 100) ? '已达成个人终章' : inLust ? '淫乱篇 · 进行中' : inLove ? '恋慕篇 · 进行中' : '未开启（待取得爱慕或淫乱）',
      statusTone: s >= 90 ? 'done' : inLust ? 'lust' : inLove ? 'love' : 'wait',
      activeRoute: inLust ? 'lust' : 'love',
      summary: '第 4 幕剧情涉及与姐姐莉莉重逢，必须等莉莉入队后才会继续推进；此后按每天的差事累积稳步走向终章。',
      metrics: [
        { label: '相处天数', value: `${days} 天`, hint: '在队陪伴天数' },
        { label: '差事进度', value: `${chores} 点`, hint: '每跨越一幕清零重计' },
        { label: '好感度', value: `${fav} (${favorPct})`, hint: '契合度实时换算' },
        { label: '莉莉状态', value: lilyIn ? '已在队 ✓' : '尚未入队', hint: '开局第 30 日后玛奥陷落且待机触发', tone: lilyIn ? 'ok' : 'warn' },
      ],
      alertText: '提示：玛奥第 4 幕需要「24 莉莉」在队；且注意不要将玛奥送离魔城，否则莉莉将不会主动前来寻找妹妹。',
      loveStages,
      lustStages,
      extraStages: [
        build_awaken_item('专属觉醒 · 【傲娇融化】', g('talent:17:355') > 0, '好感度 ≥ 2,000 且 C绝顶经验 ≥ 3', '卸下【虚张声势】与【刚强】，觉醒【娇喘体质】与【依存体质】。'),
      ],
    };
  }

  if (cid === 24) {
    // 24 莉莉
    const s = era_exflag.route_24 || 0;
    const days = pf(24, '莉莉·相处天数');
    const rustic = pf(24, '莉莉·土气');
    const homesick = pf(24, '莉莉·归乡念');
    const views = g('cflag:24:495');
    const fanmail = g('cflag:24:496');
    const publicPermit = g('cflag:24:497') > 0;
    const libMastery = ptj_mastery(24, 407);
    const sexWorkMastery = ptj_mastery(24, 400);
    const inLust = s >= 110;
    const inLove = !inLust && s >= 10 && s < 100;

    const loveStages = mark_ladder_states(
      [
        { code: '第 1 幕', title: '定线 · 长姐的妥协', minFrom: 0, doneAt: 10, conds: [condBool('持有【爱慕】', love)] },
        { code: '第 2 幕', title: '初夜与破冰', doneAt: 20, conds: [cond('好感度', fav, 2000, fav >= 2000), condBool('已完成初调教', g('cflag:24:201') >= 1)] },
        { code: '第 3 幕', title: '留在城中的理由', doneAt: 30, conds: [cond('好感度', fav, 5000, fav >= 5000)] },
        { code: '第 4 幕', title: '心意彻底偏向', doneAt: 40, conds: [cond('好感度', fav, 10000, fav >= 10000)] },
        { code: '第 5 幕', title: '褪去乡野拘谨', doneAt: 50, conds: [cond('土气（≤70）', rustic, '≤ 70', rustic <= 70), cond('屈服刻印', mYield, 1, mYield >= 1)] },
        { code: '第 6 幕', title: '侍奉之仪', doneAt: 60, conds: [cond('土气（≤55）', rustic, '≤ 55', rustic <= 55), cond('顺从+侍奉精神', submit + serve, 8, submit + serve >= 8)] },
        { code: '第 7 幕', title: '书香熏陶', doneAt: 70, conds: [cond('土气（≤40）', rustic, '≤ 40', rustic <= 40), condBool('图书熟练≥20 或 侍奉技能/话术≥4', libMastery >= 20 || g('abl:24:13') >= 4 || g('abl:24:15') >= 4)] },
        { code: '第 8 幕', title: '不再思乡', doneAt: 80, conds: [cond('土气（≤25）', rustic, '≤ 25', rustic <= 25), cond('归乡念（≤20）', homesick, '≤ 20', homesick <= 20)] },
        { code: '第 9 幕', title: '终章 · 《莉莉 / 妹妹与家》', doneAt: 90, conds: [cond('土气（降为 0）', rustic, '0', rustic === 0), condBool('顺从 ≥ 8 或 话术 ≥ 8', submit >= 8 || g('abl:24:15') >= 8)] },
      ],
      s,
      inLove || (!inLust && !lust),
    );

    const lustStages = mark_ladder_states(
      [
        { code: '第 1 幕', title: '定线 · 堕落试探', minFrom: 0, doneAt: 110, conds: [condBool('持有【淫乱】', lust), cond('好感度', fav, 2000, fav >= 2000)] },
        { code: '第 2 幕', title: '初次曝光', doneAt: 120, conds: [cond('视频/曝光浏览数', views, 1, views >= 1)] },
        { code: '第 3 幕', title: '狂热来信', doneAt: 130, conds: [cond('粉丝信数量', fanmail, 3, fanmail >= 3)] },
        { code: '第 4 幕', title: '名声鹊起', doneAt: 140, conds: [cond('土气（≤70）', rustic, '≤ 70', rustic <= 70), cond('粉丝信数量', fanmail, 6, fanmail >= 6)] },
        { code: '第 5 幕', title: '迎合肉欲', doneAt: 150, conds: [condBool('风俗熟练≥15 或 欲望≥5', sexWorkMastery >= 15 || desire >= 5)] },
        { code: '第 6 幕', title: '姐妹同城传闻', doneAt: 160, conds: [condBool('玛奥在队 或 粉丝信≥12', in_party(17) || fanmail >= 12)] },
        { code: '第 7 幕', title: '拥趸成群', doneAt: 170, conds: [cond('粉丝信数量', fanmail, 25, fanmail >= 25), cond('粉丝狂热度', g('cflag:24:494'), 25, g('cflag:24:494') >= 25)] },
        { code: '第 8 幕', title: '风俗招牌', doneAt: 180, conds: [cond('土气（≤30）', rustic, '≤ 30', rustic <= 30), condBool('风俗熟练≥30 或 欲望≥6', sexWorkMastery >= 30 || desire >= 6)] },
        { code: '第 9 幕', title: '彻夜承欢', doneAt: 190, conds: [cond('屈服刻印', mYield, 3, mYield >= 3), cond('粉丝信数量', fanmail, 40, fanmail >= 40)] },
        { code: '第 10 幕', title: '心归魔城花街', doneAt: 200, conds: [condBool('牝犬/卖淫3/自慰3/欲望8 任一', g('talent:24:136') > 0 || g('abl:24:37') >= 3 || g('abl:24:31') >= 3 || desire >= 8), cond('归乡念', homesick, 50, homesick >= 50)] },
        { code: '第 11 幕', title: '终章 · 《莉莉 / 百信传名》', doneAt: 220, conds: [cond('粉丝信数量', fanmail, 60, fanmail >= 60), cond('归乡念', homesick, 75, homesick >= 75)] },
      ],
      s,
      inLust || (!inLove && lust),
    );

    return {
      roleSubtitle: '村娘长姐 · 土气磨砺与归乡执念双轨制',
      statusText: s >= 220 || (s >= 90 && s < 100) ? '已达成个人终章' : inLust ? '淫乱篇 · 进行中' : inLove ? '恋慕篇 · 进行中' : '未开启（待取得爱慕或淫乱）',
      statusTone: s >= 220 || (s >= 90 && s < 100) ? 'done' : inLust ? 'lust' : inLove ? 'love' : 'wait',
      activeRoute: inLust ? 'lust' : 'love',
      summary: '陷落后每日「土气」自动 -4（书库熟练≥20 或 粉丝信≥20 时每日再额外 -2）；安排公开表演或玛奥不在队时会增加「归乡念」。',
      metrics: [
        { label: '土气（初始 100）', value: `${rustic} 点`, hint: '越低越好，恋慕终章需降至 0', tone: rustic === 0 ? 'ok' : 'warn' },
        { label: '归乡念', value: `${homesick} 点`, hint: '恋慕需≤20 / 淫乱终章需≥75', tone: homesick > 20 ? 'warn' : 'ok' },
        { label: '粉丝信 / 浏览', value: `${fanmail} 封 / ${views} 次`, hint: `相处 ${days} 天` },
        { label: '公开许可', value: publicPermit ? '已开启' : '未开启', hint: '开启后归乡念每日 +5', tone: publicPermit ? 'danger' : '' },
      ],
      alertText: '避坑提示：如果对莉莉开启「公开许可」导致归乡念超过 20，即使在实验室改判为爱慕也无法退回恋慕结局线！',
      loveStages,
      lustStages,
      extraStages: [
        build_awaken_item('专属觉醒 · 【温柔献身】', g('talent:24:356') > 0, '好感度 ≥ 2,000 或 侍奉快乐经验 ≥ 20', '觉醒【奉仕天性】、【雌性本能】与【依存体质】。'),
      ],
    };
  }

  if (cid === 35) {
    // 35 菲娅
    const s = era_exflag.route_35 || 0;
    const isCollapsed = s < 0;
    const inLust = s >= 130;
    const inLove = s >= 30 && s < 130;

    const loveStages = mark_ladder_states(
      [
        { code: '第 1 幕', title: '脱出初捕戒备', minFrom: 0, doneAt: 20, conds: [condBool('快乐3 / 屈服3 / 顺从3 / 爱慕 / 淫乱', mJoy >= 3 || mYield >= 3 || submit >= 3 || love || lust)], note: '避坑提示：处于最初阶段时，切勿堆高反抗刻印≥3 或在无爱无淫时苦痛≥3，否则触发崩坏坏结局！' },
        { code: '第 2~5 幕', title: '定线与心防融解', doneAt: 60, conds: [condBool('持有【爱慕】', love), cond('好感度', fav, '2k → 5k → 10k', fav >= 10000)] },
        { code: '第 6 幕', title: '魔王城婚礼', doneAt: 70, conds: [condBool('与魔王结婚（购买戒指并求婚）', marriedMaou, '已结婚', '未结婚')] },
        { code: '第 7~11 幕', title: '婚后日常至终章 · 《菲娅 / 魔界小公主》', doneAt: 120, conds: [cond('婚后相处天数', count515, '依次 3/7/12/18/25 天', s >= 120)] },
      ],
      s,
      !isCollapsed && (inLove || !lust),
    );

    const lustStages = mark_ladder_states(
      [
        { code: '第 1~4 幕', title: '魔王城魔女觉醒', minFrom: 0, doneAt: 160, conds: [condBool('持有【淫乱】', lust), cond('好感度', fav, '2k → 5k → 10k', fav >= 10000)] },
        { code: '第 5 幕', title: '夜调教印记', doneAt: 170, conds: [condBool('停在此幕时，以菲娅为目标完成 1 次调教', s >= 170)] },
        { code: '第 6~10 幕', title: '魔女成长至终章 · 《菲娅 / 天穹魔女》', doneAt: 220, conds: [cond('魔女篇相处天数', count515, '依次 3/7/12/18/25 天', s >= 220)] },
      ],
      s,
      !isCollapsed && (inLust || (lust && !love)),
    );

    return {
      roleSubtitle: '人类皇族年幼公主 · 婚礼契约与防崩坏',
      statusText: isCollapsed ? '已进入崩坏坏结局' : s >= 220 || (s >= 120 && s < 130) ? '已达成个人终章' : inLust ? '淫乱篇 · 进行中' : inLove ? '恋慕篇 · 进行中' : '入队适应期（第 1 幕）',
      statusTone: isCollapsed ? 'danger' : s >= 220 || (s >= 120 && s < 130) ? 'done' : inLust ? 'lust' : 'love',
      activeRoute: inLust ? 'lust' : 'love',
      summary: '入队即站在第 1 幕起点；恋慕篇需要与魔王结婚才能迈向后半段；淫乱篇中段需要亲自以菲娅为目标调教一次来触发推进。',
      metrics: [
        { label: '相处天数', value: `${count515} 天`, hint: '当前阶段累计天数' },
        { label: '婚约状态', value: marriedMaou ? '已与魔王完婚 ✓' : '未结婚', hint: '恋慕关键幕必需条件', tone: marriedMaou ? 'ok' : 'warn' },
        { label: '好感度', value: `${fav} (${favorPct})`, hint: '好感阶梯 2,000 / 5,000 / 10,000' },
        { label: '心境刻印', value: `反抗 ${mRebel} / 苦痛 ${g('mark:35:0')}`, hint: '初入阶段切忌堆高反抗', tone: mRebel >= 3 ? 'danger' : 'ok' },
      ],
      alertText: '提示：菲娅在初入队阶段若反抗刻印≥3（或无爱无淫且苦痛刻印≥3）会触发崩坏结局；此外恋慕后段必须对菲娅使用「结婚戒指」求婚。',
      loveStages,
      lustStages,
      extraStages: [
        build_awaken_item('专属觉醒 ① · 【幼主索吻】', g('talent:35:371') > 0, '接吻经验 ≥ 15 或 (好感度 ≥ 1,000 且 屈服刻印 ≥ 1)', '觉醒【接吻魔】。'),
        build_awaken_item('专属觉醒 ② · 【魔力共鸣】', g('talent:35:354') > 0, '好感度 ≥ 2,000 或 已陷落', '觉醒【易绝顶】与【娇喘体质】。'),
      ],
    };
  }

  if (cid === 31) {
    // 31 琼
    const s = era_exflag.route_31 || 0;
    const days = pf(31, '琼·相处天数');
    const faith = g('cflag:31:152');
    const soulbound = Boolean(chara(31).stronghold.魂缚);
    const effectiveFaithOk = (limit) => soulbound || faith <= limit;
    const inLust = s >= 110;
    const inLove = !inLust && s >= 10;

    const loveStages = mark_ladder_states(
      [
        { code: '第 1 幕', title: '定线 · 圣女动摇', minFrom: 0, doneAt: 10, conds: [condBool('持有【爱慕】', love)] },
        { code: '第 2~4 幕', title: '戒律渐松三连', doneAt: 40, conds: [cond('好感度', fav, '2k → 5k → 10k', fav >= 10000)] },
        { code: '第 5 幕', title: '圣冠蒙尘', doneAt: 50, conds: [cond('相处天数', days, 3, days >= 3), cond('信仰（≤88）', faith, '≤ 88', effectiveFaithOk(88))] },
        { code: '第 6 幕', title: '顺从微光', doneAt: 60, conds: [cond('相处天数', days, 7, days >= 7), cond('信仰（≤76）', faith, '≤ 76', effectiveFaithOk(76)), cond('顺从等级', submit, 1, submit >= 1)] },
        { code: '第 7 幕', title: '古树远音', doneAt: 70, conds: [cond('好感度', fav, 12000, fav >= 12000), cond('信仰（≤61）', faith, '≤ 61', effectiveFaithOk(61))] },
        { code: '第 8 幕', title: '弃圣就魔', doneAt: 80, conds: [cond('相处天数', days, 14, days >= 14), cond('信仰（≤46）', faith, '≤ 46', effectiveFaithOk(46))] },
        { code: '第 9 幕', title: '终章 · 《琼 / 祈向魔座》', doneAt: 90, conds: [cond('好感度', fav, 15000, fav >= 15000), cond('相处天数', days, 20, days >= 20), cond('信仰（≤20）', faith, '≤ 20', effectiveFaithOk(20))] },
      ],
      s,
      inLove || (!inLust && !lust),
    );

    const lustStages = mark_ladder_states(
      [
        { code: '第 1~3 幕', title: '欲望初醒', minFrom: 0, doneAt: 130, conds: [condBool('持有【淫乱】', lust), cond('好感度', fav, '2k → 5k', fav >= 5000)] },
        { code: '第 4~5 幕', title: '渎神快感', doneAt: 150, conds: [cond('信仰（≤85）', faith, '≤ 85', effectiveFaithOk(85)), cond('快乐刻印', mJoy, 2, mJoy >= 2)] },
        { code: '第 6~8 幕', title: '堕落沉溺', doneAt: 180, conds: [cond('信仰（依次 ≤70/55/40）', faith, '≤ 40', effectiveFaithOk(40)), cond('相处天数≥5 / 欲望≥3 / 屈服≥3', `${days}天 · 欲${desire} · 屈${mYield}`, '全部达标', days >= 5 && desire >= 3 && mYield >= 3)] },
        { code: '第 9~10 幕', title: '终章 · 《琼 / 弃誓圣女》', doneAt: 200, conds: [cond('相处天数', days, 20, days >= 20), cond('信仰（≤10）', faith, '≤ 10', effectiveFaithOk(10)), condBool('【崩坏】或 抖M气质 ≥ 4', g('talent:31:9') > 0 || g('abl:31:21') >= 4)] },
      ],
      s,
      inLust || (!inLove && lust),
    );

    return {
      roleSubtitle: '精灵族秘藏圣女 · 信仰动摇与魂缚机制',
      statusText: s >= 200 || (s >= 90 && s < 100) ? '已达成个人终章' : inLust ? '淫乱篇 · 进行中' : inLove ? '恋慕篇 · 进行中' : '未开启（待取得爱慕或淫乱）',
      statusTone: s >= 200 || (s >= 90 && s < 100) ? 'done' : inLust ? 'lust' : inLove ? 'love' : 'wait',
      activeRoute: inLust ? 'lust' : 'love',
      summary: '每当其余条件全数满足、唯独卡在「信仰」阈值时，每日日切会自动缓慢消减信仰；若角色持有「魂缚」，所有信仰限制直接豁免！',
      metrics: [
        { label: '圣女信仰', value: `${faith} 点`, hint: '越低越容易推进（卡门槛时每日自动缓慢消减）', tone: soulbound || faith <= 20 ? 'ok' : 'warn' },
        { label: '相处天数', value: `${days} 天`, hint: '终章最高需 20 天（恋慕与淫乱分别计）' },
        { label: '好感度', value: `${fav} (${favorPct})`, hint: '恋慕终章需 15,000' },
        { label: '信仰净差', value: `${pf(31, '琼·信仰净差')} 点`, hint: '较初始信仰已消融量' },
      ],
      alertText: soulbound ? '当前角色已受魂缚状态影响：自动跳过全部信仰检查，可直接顺畅推进所有阶段！' : '贴心机制：琼的信仰不需要硬刷，只要其他好感/天数/能力门达到要求，每天夜里信仰都会自动缓慢消减直到过门。',
      loveStages,
      lustStages,
      extraStages: [
        build_awaken_item('专属觉醒 ① · 【圣痕融化】', g('talent:31:354') > 0, '好感度 ≥ 1,500 或 屈服刻印 ≥ 2 或 C绝顶 ≥ 3', '觉醒【易绝顶】。'),
        build_awaken_item('专属觉醒 ② · 【圣女堕落】', g('talent:31:372') > 0, '已陷落 且 精液经验 ≥ 10', '觉醒【精爱味觉】。'),
      ],
    };
  }

  if (cid === 32) {
    // 32 普林希斯
    const s = era_exflag.route_32 || 0;
    const days = pf(32, '普林希斯·相处天数');
    const ledger = pf(32, '普林希斯·账期');
    const inLust = s >= 110;
    const inLove = !inLust && s >= 10;

    const loveStages = mark_ladder_states(
      [
        { code: '第 1~2 幕', title: '傲娇入账', minFrom: 0, doneAt: 20, conds: [condBool('持有【爱慕】', love), cond('好感度', fav, '2k → 5k', fav >= 5000)] },
        { code: '第 3 幕', title: '龙巢算盘', doneAt: 30, conds: [cond('账期累计', ledger, 5, ledger >= 5)] },
        { code: '第 4 幕', title: '龙女俯首', doneAt: 40, conds: [cond('顺从+侍奉精神', submit + serve, 14, submit + serve >= 14)] },
        { code: '第 5~6 幕', title: '金库心事', doneAt: 60, conds: [cond('账期累计', ledger, 12, ledger >= 12), cond('好感度', fav, 10000, fav >= 10000)] },
        { code: '第 7 幕', title: '古龙契约婚礼', doneAt: 70, conds: [condBool('与魔王结婚（购买戒指并求婚）', marriedMaou, '已结婚', '未结婚')] },
        { code: '第 8~9 幕', title: '终章 · 《普林希斯 / 古龙伴侣》', doneAt: 90, conds: [cond('账期累计', ledger, 22, ledger >= 22), cond('好感度', fav, 12000, fav >= 12000)] },
      ],
      s,
      inLove || (!inLust && !lust),
    );

    const lustStages = mark_ladder_states(
      [
        { code: '第 1~2 幕', title: '龙鳞发热', minFrom: 0, doneAt: 120, conds: [condBool('持有【淫乱】', lust), cond('好感度', fav, '2k → 5k', fav >= 5000)] },
        { code: '第 3~5 幕', title: '驯龙试炼', doneAt: 150, conds: [cond('调教回数', trainCnt, '5 → 10', trainCnt >= 10), cond('顺从等级', submit, 5, submit >= 5)] },
        { code: '第 6~7 幕', title: '技法磨合', doneAt: 170, conds: [cond('技巧等级', tech, 5, tech >= 5), cond('调教回数', trainCnt, 15, trainCnt >= 15)] },
        { code: '第 8~10 幕', title: '臣服玉榻', doneAt: 200, conds: [cond('账期累计', ledger, 16, ledger >= 16), cond('顺从 ≥ 8 且 侍奉精神 ≥ 8', `顺${submit} · 侍${serve}`, '均≥8', submit >= 8 && serve >= 8), cond('调教回数', trainCnt, 22, trainCnt >= 22)] },
        { code: '第 11 幕', title: '终章 · 《普林希斯 / 驯龙契约》', doneAt: 220, conds: [cond('好感度', fav, 12000, fav >= 12000)] },
      ],
      s,
      inLust || (!inLove && lust),
    );

    return {
      roleSubtitle: '古龙血脉皇女 · 账期结算与婚约路线',
      statusText: s >= 220 || (s >= 90 && s < 100) ? '已达成个人终章' : inLust ? '淫乱篇 · 进行中' : inLove ? '恋慕篇 · 进行中' : '未开启（待取得爱慕或淫乱）',
      statusTone: s >= 220 || (s >= 90 && s < 100) ? 'done' : inLust ? 'lust' : inLove ? 'love' : 'wait',
      activeRoute: inLust ? 'lust' : 'love',
      summary: '古龙皇女在恋慕后段需要「与魔王结婚」；淫乱篇则更看重调教回数、技巧以及顺从/侍奉双 8 级。',
      metrics: [
        { label: '账期累计', value: `${ledger} 期`, hint: `相处共 ${days} 天` },
        { label: '婚约状态', value: marriedMaou ? '已与魔王完婚 ✓' : '未结婚', hint: '恋慕第 7 幕必需条件', tone: marriedMaou ? 'ok' : 'warn' },
        { label: '调教回数', value: `${trainCnt} 次`, hint: '淫乱篇需逐步累至 22 次' },
        { label: '顺从 / 侍奉 / 技巧', value: `Lv.${submit} / Lv.${serve} / Lv.${tech}`, hint: '淫乱需双 8 与技巧 5' },
      ],
      alertText: '提示：普林希斯恋慕篇与菲娅一样，需要「与魔王结婚」后才会跨入最终两幕。',
      loveStages,
      lustStages,
      extraStages: [
        build_awaken_item('专属觉醒 · 【龙姬娇啼】', g('talent:32:355') > 0, '好感度 ≥ 1,500 或 快乐刻印 ≥ 2 或 C绝顶 ≥ 5', '觉醒【娇喘体质】。'),
      ],
    };
  }

  if (cid === 33) {
    // 33 嘉德
    const s = era_exflag.route_33 || 0;
    const shrineProg = era_exflag.shrine_progress ? era_exflag.shrine_progress() : 0;
    const inSkyTemple = s >= 500;
    const inLust = s >= 110 && s < 300;
    const inLove = s >= 10 && s < 110;

    const loveStages = mark_ladder_states(
      [
        { code: '第 1~3 幕', title: '卸冠倾心与破冰', minFrom: 0, doneAt: 30, conds: [condBool('持有【爱慕】', love), cond('好感度（或天数替代首阶）', fav, 8000, fav >= 8000)] },
        { code: '第 4 幕', title: '神座动摇', doneAt: 40, conds: [cond('顺从+侍奉精神', submit + serve, 14, submit + serve >= 14)] },
        { code: '第 5~10 幕', title: '黄昏倒计时 · 《嘉德·黄昏之约》', doneAt: 100, conds: [cond('相处天数', count515, '依次 6/10/14/18/22/25 天', inLove && s >= 100)] },
      ],
      s,
      inLove || (!inLust && !lust),
    );

    const lustStages = mark_ladder_states(
      [
        { code: '第 1~3 幕', title: '白羽蒙尘', minFrom: 0, doneAt: 130, conds: [condBool('持有【淫乱】', lust), cond('好感度', fav, '2k → 5k → 8k', fav >= 8000)] },
        { code: '第 4 幕', title: '圣洁崩裂', doneAt: 140, conds: [cond('顺从+侍奉精神', submit + serve, 14, submit + serve >= 14)] },
        { code: '第 5~9 幕', title: '堕落终章 · 《嘉德·坠落天羽》', doneAt: 190, conds: [cond('相处天数', count515, '依次 6/10/14/18/22 天', inLust && s >= 190)] },
      ],
      s,
      inLust || (!inLove && lust),
    );

    return {
      roleSubtitle: '天界下任主神候补 · 本线与天神宫救援支线',
      statusText: inSkyTemple ? '天神宫救援 / 主线交汇中' : s >= 190 || (s >= 100 && s < 110) ? '已达成个人终章' : inLust ? '淫乱篇 · 进行中' : inLove ? '恋慕篇 · 进行中' : '未开启（待取得爱慕或淫乱）',
      statusTone: s >= 190 || (s >= 100 && s < 110) ? 'done' : inLust ? 'lust' : 'love',
      activeRoute: inLust ? 'lust' : 'love',
      summary: '嘉德可在城内正常走完恋慕（第 10 幕）或淫乱（第 9 幕）结局；若天界征服后走放走/暴走支线，攻克天神宫（侵攻度 50,000）即可触发救援战令其归队并继续个人线。',
      metrics: [
        { label: '相处天数', value: `${count515} 天`, hint: '在队推进累计计数' },
        { label: '好感度', value: `${fav} (${favorPct})`, hint: '恋慕/淫乱前段需至 8,000' },
        { label: '顺从+侍奉精神', value: `${submit + serve} / 14`, hint: '中段共通突破口' },
        { label: '天神宫侵攻度', value: `${shrineProg} / 50000`, hint: '50,000 满值触发救援归队' },
      ],
      alertText: '',
      loveStages,
      lustStages,
      extraStages: [
        build_awaken_item('专属觉醒 · 【神翼折服】', g('talent:33:373') > 0, '反抗刻印 ≥ 2 或 被虐快乐 ≥ 15 或 快乐刻印 ≥ 3', '觉醒【受虐狂】与【极度受虐】。'),
        make_stage_card('天神宫支线', '天界暴走离队与救援战', inSkyTemple ? 'curr' : 'wait', [cond('天神宫侵攻度', shrineProg, 50000, shrineProg >= 50000)], '若走放走嘉德导致她离队暴走，把天神宫打满 50,000 后触发救援战归队，随后获爱慕或淫乱仍可续跑个人线。'),
      ],
    };
  }

  if (cid === 22) {
    // 22 黑方片
    const s = era_exflag.route_22 || 0;
    const inRelease = s >= 300;
    const inLust = s >= 110 && s < 300;
    const inLove = s >= 10 && s < 110;

    return {
      roleSubtitle: '圣灵骑士东门统领 · 暗网情报首脑',
      statusText: inRelease ? '放走余波推进中' : s >= 200 || (s >= 90 && s < 100) ? '已达成个人终章' : inLust ? '淫乱篇 · 进行中' : inLove ? '恋慕篇 · 进行中' : '未开启',
      statusTone: s >= 200 || (s >= 90 && s < 100) ? 'done' : inLust ? 'lust' : 'love',
      activeRoute: inLust ? 'lust' : 'love',
      summary: '恋慕篇前段看重好感度与顺从侍奉；淫乱篇中段需要同时满足「欲望≥6、露出癖≥3 且非处女」，跨过后累计天数直通终章。',
      metrics: [
        { label: '相处天数', value: `${count515} 天`, hint: '中后段累计计数' },
        { label: '好感度', value: `${fav} (${favorPct})`, hint: '需至 10,000' },
        { label: '顺从+侍奉精神', value: `${submit + serve} / 14`, hint: '恋慕篇中段要求' },
        { label: '欲望 / 露出 / 处女', value: `欲${desire} / 露${show} / ${nonVirgin ? '非处 ✓' : '处女'}`, hint: '淫乱篇中段硬门槛' },
      ],
      alertText: '',
      loveStages: mark_ladder_states(
        [
          { code: '第 1~3 幕', title: '冰释前嫌', minFrom: 0, doneAt: 30, conds: [condBool('持有【爱慕】', love), cond('好感度', fav, '2k → 5k → 10k', fav >= 10000)] },
          { code: '第 4 幕', title: '贴身副官', doneAt: 40, conds: [cond('顺从+侍奉精神', submit + serve, 14, submit + serve >= 14)] },
          { code: '第 5~9 幕', title: '卸甲直至终章 · 《黑方片 / 金指暗网》', doneAt: 90, conds: [cond('相处天数', count515, '依次 3/7/12/18/25 天', inLove && s >= 90)] },
        ],
        s,
        inLove || (!inLust && !lust),
      ),
      lustStages: mark_ladder_states(
        [
          { code: '第 1~4 幕', title: '欲望解锁', minFrom: 0, doneAt: 140, conds: [condBool('持有【淫乱】', lust), cond('好感度', fav, '2k → 5k → 10k', fav >= 10000)] },
          { code: '第 5 幕', title: '名门破戒', doneAt: 150, conds: [cond('欲望等级', desire, 6, desire >= 6), cond('露出癖等级', show, 3, show >= 3), condBool('非处女', nonVirgin)] },
          { code: '第 6~10 幕', title: '终章 · 《黑方片 / 卸甲归心》', doneAt: 200, conds: [cond('相处天数', count515, '依次 3/7/12/18/25 天', inLust && s >= 200)] },
        ],
        s,
        inLust || (!inLove && lust),
      ),
      extraStages: [
        build_awaken_item('专属觉醒 · 【坚甲融情】', g('talent:22:236') > 0, '好感度 ≥ 2,000 或 已陷落', '觉醒【C性向】与【雌性本能】。'),
        make_stage_card('特殊分支', '放走离队后续', s >= 310 ? 'done' : inRelease ? 'curr' : 'wait', [condBool('放走离队后每日自然推进（1/5 概率）', s >= 310)]),
      ],
    };
  }

  if (cid === 23) {
    // 23 白梅花
    const s = era_exflag.route_23 || 0;
    const days = pf(23, '白梅花·相处天数');
    const notes = pf(23, '白梅花·手记');
    const isFuta = g('talent:23:121') === 1;
    const nonDT = g('talent:23:1') === 0;
    const inLust = s >= 110;
    const inLove = !inLust && s >= 10;

    return {
      roleSubtitle: '圣灵骑士西门统领 · 学者型魔法师',
      statusText: !isFuta ? '[已冻结] 缺少【扶她】' : s >= 200 || (s >= 90 && s < 100) ? '已达成个人终章' : inLust ? '淫乱篇 · 进行中' : inLove ? '恋慕篇 · 进行中' : '未开启',
      statusTone: !isFuta ? 'danger' : s >= 200 || (s >= 90 && s < 100) ? 'done' : inLust ? 'lust' : 'love',
      activeRoute: inLust ? 'lust' : 'love',
      summary: '白梅花全线绑定【扶她】素质；如果通过实验室洗去了【扶她】，全线都会停滞不前直到重新恢复。',
      metrics: [
        { label: '硬前置 · 【扶她】', value: isFuta ? '保留中 ✓' : '已缺失 ×', hint: '去扶她化会冻结全线', tone: isFuta ? 'ok' : 'danger' },
        { label: '白梅花·手记', value: `${notes} 页`, hint: `相处共 ${days} 天` },
        { label: '好感度', value: `${fav} (${favorPct})`, hint: '需至 10,000' },
        { label: '顺从 / 侍奉 / 欲望', value: `顺${submit} · 侍${serve} · 欲${desire}`, hint: '中段关键门槛' },
      ],
      alertText: !isFuta
        ? '剧情冻结提醒：白梅花当前失去了【扶她】素质，请前往秘密实验室重新赋予【扶她】，即可立刻解冻剧情！'
        : '注意：千万不要在实验室把白梅花的【扶她】去除，否则整条个人剧情线会暂停推进。',
      loveStages: mark_ladder_states(
        [
          { code: '第 1~3 幕', title: '学者倾心', minFrom: 0, doneAt: 30, conds: [condBool('保留【扶她】', isFuta), condBool('持有【爱慕】', love), cond('好感度', fav, '5k → 10k', fav >= 10000)] },
          { code: '第 4 幕', title: '共同研究', doneAt: 40, conds: [cond('顺从等级', submit, 3, submit >= 3), cond('侍奉精神', serve, 3, serve >= 3)] },
          { code: '第 5~9 幕', title: '手记直至终章 · 《白梅花 / 北窗手记》', doneAt: 90, conds: [cond('白梅花·手记（依次 3/7/12/18/25）', notes, 25, inLove && s >= 90)], note: '第 7 幕会弹出专属抉择选项，选择后继续向终章推进。' },
        ],
        s,
        inLove || (!inLust && !lust),
      ),
      lustStages: mark_ladder_states(
        [
          { code: '第 1~4 幕', title: '禁忌实验', minFrom: 0, doneAt: 140, conds: [condBool('保留【扶她】', isFuta), condBool('持有【淫乱】', lust), cond('好感度', fav, '5k → 10k', fav >= 10000), cond('手记（第2→3幕）', notes, 2, notes >= 2)] },
          { code: '第 5 幕', title: '精液沉迷门', doneAt: 150, conds: [condBool('保留【扶她】', isFuta), condBool('喜欢精液 或 精液中毒≥3 或 欲望≥6', g('talent:23:47') > 0 || g('abl:23:32') >= 3 || desire >= 6), condBool('非童贞 或 调教回数 ≥ 20', nonDT || trainCnt >= 20)] },
          { code: '第 6~10 幕', title: '终章 · 《白梅花 / 梅花A》', doneAt: 200, conds: [cond('白梅花·手记（依次 3/7/12/18/25）', notes, 25, inLust && s >= 200)] },
        ],
        s,
        inLust || (!inLove && lust),
      ),
      extraStages: [
        build_awaken_item('专属觉醒 · 【知性沉沦】', g('talent:23:373') > 0, '好感度 ≥ 2,000 或 被虐快乐经验 ≥ 15', '觉醒【受虐狂】、【极度受虐】与【易绝顶】。'),
      ],
    };
  }

  if (cid === 20) {
    // 20 金红桃
    const s = era_exflag.route_20 || 0;
    const days = pf(20, '金红桃·相处天数');
    const forts = g('flag:92');
    const fortCount =
      ((forts & 1) ? 1 : 0) +
      ((forts & 2) ? 1 : 0) +
      ((forts & 4) ? 1 : 0) +
      ((forts & 8) ? 1 : 0);
    const castleOpen = era_flag.crazylord_castle === 1;
    const castleDone = (era_flag.route_34 || 0) >= 11 && (era_flag.route_34 || 0) < 30;
    const rebelled = (era_flag.route_34 || 0) >= 30;
    const inLust = s >= 110;
    const inLove = !inLust && s >= 10;

    return {
      roleSubtitle: '圣灵骑士北门统领 · 狂王城主线绑定角色',
      statusText: rebelled ? '[已冻结] 反叛结局线' : !castleOpen && s > 0 ? '正片暂缓中（待开狂王城）' : s >= 200 || (s >= 90 && s < 100) ? '已达成个人终章' : inLust ? '淫乱篇 · 进行中' : inLove ? '恋慕篇 · 进行中' : '未开启',
      statusTone: rebelled || (!castleOpen && s > 0) ? 'danger' : s >= 200 || (s >= 90 && s < 100) ? 'done' : inLust ? 'lust' : 'love',
      activeRoute: inLust ? 'lust' : 'love',
      summary: '金红桃第 1 幕序章可在取得爱慕/淫乱当天即演，但第 2 幕正片起需先攻破四圣灵堡垒并在金红桃待机时审问开启「狂王城」；第 7/8 幕后半还要求狂王城已分出胜负。',
      metrics: [
        { label: '相处天数', value: `${days} 天`, hint: '全线按天数梯度推进' },
        { label: '开启狂王城', value: castleOpen ? '已开启 ✓' : `未开启（已破 ${fortCount}/4 座）`, hint: '四圣灵堡垒全破后在城待机触发', tone: castleOpen ? 'ok' : 'danger' },
        { label: '狂王城胜负', value: castleDone ? '已出胜负 ✓' : '未决胜负', hint: '后半段硬前置条件', tone: castleDone ? 'ok' : 'warn' },
        { label: '好感度 / 屈服', value: `${fav} (${favorPct}) / Lv.${mYield}`, hint: '恋慕终章需 12,000 + 屈服 3' },
      ],
      alertText: '前置提醒：金红桃正片必须先攻破四方圣灵堡垒、审问开启狂王城才会继续，且第 7 幕需要你在狂王城与狂王分出胜负！',
      loveStages: mark_ladder_states(
        [
          { code: '第 1 幕', title: '序段 · 旧日情愫', minFrom: 0, doneAt: 10, conds: [condBool('持有【爱慕】', love)] },
          { code: '第 2~3 幕', title: '正片开启与审问背叛', doneAt: 30, conds: [condBool('已审问开启狂王城', castleOpen), cond('相处天数', days, 4, days >= 4), cond('好感度', fav, 3000, fav >= 3000)] },
          { code: '第 4~6 幕', title: '骑士低首与誓言动摇', doneAt: 60, conds: [cond('相处天数', days, 13, days >= 13), cond('顺从等级', submit, 4, submit >= 4), cond('好感度', fav, 8000, fav >= 8000), cond('屈服刻印', mYield, 2, mYield >= 2)] },
          { code: '第 7 幕', title: '狂王落幕之时', doneAt: 70, conds: [cond('相处天数', days, 16, days >= 16), cond('顺从等级', submit, 7, submit >= 7), condBool('狂王城已分胜负', castleDone)] },
          { code: '第 8~9 幕', title: '终章 · 《金红桃 / 二度效忠》', doneAt: 90, conds: [cond('相处天数', days, 25, days >= 25), cond('好感度', fav, 12000, fav >= 12000), cond('屈服刻印', mYield, 3, mYield >= 3)] },
        ],
        s,
        inLove || (!inLust && !lust),
      ),
      lustStages: mark_ladder_states(
        [
          { code: '第 1 幕', title: '序段 · 靡乱起心', minFrom: 0, doneAt: 110, conds: [condBool('持有【淫乱】', lust)] },
          { code: '第 2~3 幕', title: '正片开启与沉沦', doneAt: 130, conds: [condBool('已审问开启狂王城', castleOpen), cond('相处天数', days, 4, days >= 4), cond('好感度', fav, 2000, fav >= 2000)] },
          { code: '第 4~7 幕', title: '狂乱沉溺四连', doneAt: 170, conds: [cond('相处天数', days, 12, days >= 12), cond('欲望等级', desire, 8, desire >= 8), cond('好感度', fav, 6000, fav >= 6000), cond('快乐刻印', mJoy, 3, mJoy >= 3)] },
          { code: '第 8 幕', title: '旧主烟消云散', doneAt: 180, conds: [cond('相处天数', days, 16, days >= 16), condBool('狂王城已分胜负', castleDone)] },
          { code: '第 9~10 幕', title: '终章 · 《金红桃 / 只接一客》', doneAt: 200, conds: [cond('相处天数', days, 25, days >= 25), cond('调教回数', trainCnt, 20, trainCnt >= 20), cond('好感度 ≥ 8,000 且 顺从 ≥ 6', `${fav} / 顺${submit}`, '达标', fav >= 8000 && submit >= 6)] },
        ],
        s,
        inLust || (!inLove && lust),
      ),
      extraStages: [
        build_awaken_item('专属觉醒 · 【欢愉至境】', g('talent:20:354') > 0, '好感度 ≥ 2,500 或 已陷落', '觉醒【易绝顶】、【精爱味觉】与【接吻魔】。'),
      ],
    };
  }

  if (cid === 21) {
    // 21 银黑桃
    const s = era_exflag.route_21 || 0;
    const bSense = g('abl:21:1');
    const inyu = g('talent:21:78') === 1;
    const inRelease = s >= 300;
    const inLust = s >= 110 && s < 300;
    const inLove = s >= 10 && s < 110;

    return {
      roleSubtitle: '圣灵骑士南门统领 · 银发暗部女忍',
      statusText: inRelease ? '放走余波推进中' : s >= 200 || (s >= 90 && s < 100) ? '已达成个人终章' : inLust ? '淫乱篇 · 进行中' : inLove ? '恋慕篇 · 进行中' : '未开启',
      statusTone: s >= 200 || (s >= 90 && s < 100) ? 'done' : inLust ? 'lust' : 'love',
      activeRoute: inLust ? 'lust' : 'love',
      summary: '银黑桃淫乱篇中段是一道核心瓶颈，必须同时练成 B感觉≥8、露出癖≥5、素质【淫乳】且非处女；跨过该门槛后每天还会带来「银黑桃乳业」额外收入！',
      metrics: [
        { label: '相处天数', value: `${count515} 天`, hint: '中后段日切累计' },
        { label: '好感度', value: `${fav} (${favorPct})`, hint: '前段需至 10,000' },
        { label: 'B感觉 / 露出癖', value: `B Lv.${bSense} / 露 Lv.${show}`, hint: '淫乱篇核心要求 B≥8、露≥5', tone: bSense >= 8 && show >= 5 ? 'ok' : 'warn' },
        { label: '【淫乳】/ 非处女', value: `${inyu ? '淫乳 ✓' : '无淫乳'} · ${nonVirgin ? '非处 ✓' : '处女'}`, hint: '可通过调教或闭关加速习得', tone: inyu && nonVirgin ? 'ok' : 'warn' },
      ],
      alertText: '提示：走银黑桃淫乱篇强烈建议利用实验室闭关特训加速取得【淫乳】，并把 B 感觉练到 Lv.8、露出癖练到 Lv.5。',
      loveStages: mark_ladder_states(
        [
          { code: '第 1~3 幕', title: '影之归顺', minFrom: 0, doneAt: 30, conds: [condBool('持有【爱慕】', love), cond('好感度', fav, '2k → 5k → 10k', fav >= 10000)] },
          { code: '第 4 幕', title: '卸下忍刃', doneAt: 40, conds: [cond('顺从+侍奉精神', submit + serve, 14, submit + serve >= 14)] },
          { code: '第 5~9 幕', title: '终章 · 《银黑桃 / 无名之指》', doneAt: 90, conds: [cond('相处天数', count515, '依次 3/7/12/18/25 天', inLove && s >= 90)] },
        ],
        s,
        inLove || (!inLust && !lust),
      ),
      lustStages: mark_ladder_states(
        [
          { code: '第 1~4 幕', title: '敏化开端', minFrom: 0, doneAt: 140, conds: [condBool('持有【淫乱】', lust), cond('好感度', fav, '2k → 5k → 10k', fav >= 10000), cond('中间天数计数', count515, 2, s >= 130 || count515 >= 2)] },
          { code: '第 5 幕', title: '淫乳蜕变门（核心硬门槛）', doneAt: 150, conds: [cond('B感觉等级', bSense, 8, bSense >= 8), cond('露出癖等级', show, 5, show >= 5), condBool('持有【淫乳】', inyu), condBool('非处女', nonVirgin)] },
          { code: '第 6~10 幕', title: '乳业与终章 · 《银黑桃 / 白银看板》', doneAt: 200, conds: [cond('相处天数', count515, '依次 3/7/12/18/25 天', inLust && s >= 200)], note: '迈入第 6 幕后，每天早上都会自动上缴一笔银黑桃乳业创收。' },
        ],
        s,
        inLust || (!inLove && lust),
      ),
      extraStages: [
        build_awaken_item('专属觉醒 · 【暗影嗜虐】', g('talent:21:374') > 0, '好感度 ≥ 2,000 或 A快乐经验 ≥ 15', '觉醒【极度施虐】与【A性向】。'),
        make_stage_card('特殊分支', '放走余波', s >= 310 ? 'done' : inRelease ? 'curr' : 'wait', [condBool('放走离队且持【爱慕】+ 天数 ≥ 10', s >= 310)]),
      ],
    };
  }

  if (cid === 34) {
    // 34 葵希罗
    const s = era_flag.route_double || 0;
    const kingDefeated = era_flag.route_34 === 10 || era_flag.route_34 === 11;
    const inLust = s === 20 || s >= 40;
    const inLove = s === 10 || s === 30 || s === 31;

    return {
      roleSubtitle: '狂王蓝发影武者 · 击败狂王后解锁的真相之线',
      statusText: s >= 30 ? '已达成个人终章' : !kingDefeated ? '等待击败狂王本体' : inLust ? '淫乱篇 · 进行中' : inLove ? '恋慕篇 · 进行中' : '未开启',
      statusTone: s >= 30 ? 'done' : !kingDefeated ? 'warn' : inLust ? 'lust' : 'love',
      activeRoute: inLust ? 'lust' : 'love',
      summary: '葵希罗只在正面击败狂王本体后才会正式开启个人剧情线；开启后节奏紧凑，满 10 天且能力好感达标即可直接收尾，另有 4 幕孕育/影像余波小事件。',
      metrics: [
        { label: '狂王本体状态', value: kingDefeated ? '已击败 ✓' : '尚未击败', hint: '须在狂王城正面战胜狂王', tone: kingDefeated ? 'ok' : 'danger' },
        { label: '相处天数', value: `${count515} / 10 天`, hint: '在队累计 10 天即可直通终章' },
        { label: '好感度 / 调教', value: `${fav} (${favorPct}) · ${trainCnt}次`, hint: '需调教 ≥ 10 次、好感 8,000（恋慕）' },
        { label: '顺从 / 欲望', value: `顺 Lv.${submit} / 欲 Lv.${desire}`, hint: '恋慕需顺从≥7 / 淫乱需欲望≥8' },
      ],
      alertText: kingDefeated ? '' : '前置提醒：必须先在狂王城战胜狂王本体，葵希罗的「褪影新生 / 新王临座」个人线才会解锁推进。',
      loveStages: mark_ladder_states(
        [
          { code: '第 1 幕', title: '定线 · 不再是谁的影子', minFrom: 0, doneAt: 10, conds: [condBool('已击败狂王本体', kingDefeated), condBool('持有【爱慕】', love)] },
          { code: '第 2 幕', title: '终章 · 《葵希罗 / 褪影新生》', doneAt: 30, conds: [cond('相处天数', count515, 10, count515 >= 10), cond('好感度', fav, 8000, fav >= 8000), cond('顺从等级', submit, 7, submit >= 7), cond('调教回数', trainCnt, 10, trainCnt >= 10)] },
        ],
        s,
        inLove || (!inLust && !lust),
      ),
      lustStages: mark_ladder_states(
        [
          { code: '第 1 幕', title: '定线 · 拾起旧主权柄', minFrom: 0, doneAt: 20, conds: [condBool('已击败狂王本体', kingDefeated), condBool('持有【淫乱】', lust)] },
          { code: '第 2 幕', title: '终章 · 《葵希罗 / 新王临座》', doneAt: 40, conds: [cond('相处天数', count515, 10, count515 >= 10), cond('欲望等级', desire, 8, desire >= 8), cond('调教回数', trainCnt, 10, trainCnt >= 10)] },
        ],
        s,
        inLust || (!inLove && lust),
      ),
      extraStages: [
        build_awaken_item('专属觉醒 · 【影偶生心】', g('talent:34:356') > 0, '好感度 ≥ 2,000 或 已陷落 或 侍奉快乐 ≥ 20', '觉醒【奉仕天性】、【易绝顶】与【依存体质】。'),
        make_stage_card('余波剧场', '空王座 / 旧影像 / 妊娠与生产', pf(34, 'k34妊娠确认') > 0 || pf(34, 'k34旧影像') > 0 ? 'done' : 'wait', [condBool('空王座独白', pf(34, 'k34王座独白') > 0), condBool('旧影像回想', pf(34, 'k34旧影像') > 0), condBool('妊娠确认', pf(34, 'k34妊娠确认') > 0), condBool('生产确认', pf(34, 'k34生产确认') > 0)]),
      ],
    };
  }

  // 37 露露姆
  const s = era_exflag.route_37 || 0;
  const days = pf(37, '露露姆·相处天数');
  const notes = pf(37, '露露姆·笔记');
  const inLust = s >= 110;
  const inLove = !inLust && s >= 10;

  return {
    roleSubtitle: '四百九十八岁魅魔女仆长 · 自带双线完整笔记轨迹',
    statusText: s >= 200 || (s >= 90 && s < 100) ? '已达成个人终章' : inLust ? '淫乱篇 · 进行中' : inLove ? '恋慕篇 · 进行中' : '未开启',
    statusTone: s >= 200 || (s >= 90 && s < 100) ? 'done' : inLust ? 'lust' : 'love',
    activeRoute: inLust ? 'lust' : 'love',
    summary: '露露姆天性归属魔王，开局即可从容推进；恋慕或淫乱篇均可靠「笔记」和「好感度」双通道解锁，淫乱篇第 4 幕需要非处女。',
    metrics: [
      { label: '露露姆·笔记', value: `${notes} 篇`, hint: '定线清零，在队每日自动 +1' },
      { label: '相处天数', value: `${days} 天`, hint: '伴随魔王城日切积累' },
      { label: '好感度', value: `${fav} (${favorPct})`, hint: '终章需 12,000' },
      { label: '顺+侍 / 欲望 / 处女', value: `${submit + serve} / 欲${desire} / ${nonVirgin ? '非处 ✓' : '处女'}`, hint: '淫乱第 4 幕需非处女' },
    ],
    alertText: '',
    loveStages: mark_ladder_states(
      [
        { code: '第 1~2 幕', title: '守望五百年初章', minFrom: 0, doneAt: 20, conds: [condBool('持有【爱慕】', love), cond('好感度', fav, '1.5k → 3k', fav >= 3000)] },
        { code: '第 3~4 幕', title: '调教典之外的心意', doneAt: 40, conds: [condBool('笔记≥3 或 好感≥4,000', notes >= 3 || fav >= 4000), cond('好感度 ≥ 5,000 且 (顺+侍≥8 或 好感≥6,000)', fav, 5000, fav >= 5000 && (submit + serve >= 8 || fav >= 6000))] },
        { code: '第 5~7 幕', title: '晨昏相伴三连', doneAt: 70, conds: [condBool('笔记≥6/12 或 好感≥7k/9k', (notes >= 12 || fav >= 9000) && fav >= 8000)] },
        { code: '第 8~9 幕', title: '终章 · 《露露姆 / 五百年之约》', doneAt: 90, conds: [cond('好感度', fav, 12000, fav >= 12000), cond('笔记篇数', notes, 24, notes >= 24)] },
      ],
      s,
      inLove || (!inLust && !lust),
    ),
    lustStages: mark_ladder_states(
      [
        { code: '第 1~3 幕', title: '魅魔本性苏醒', minFrom: 0, doneAt: 130, conds: [condBool('持有【淫乱】', lust), cond('好感度', fav, 3000, fav >= 3000), cond('笔记 ≥ 3 且 (欲望≥4 或 好感≥4k)', notes, 3, notes >= 3 && (desire >= 4 || fav >= 4000))] },
        { code: '第 4 幕', title: '魔典实操初验', doneAt: 140, conds: [cond('好感度', fav, 5000, fav >= 5000), condBool('非处女', nonVirgin)] },
        { code: '第 5~8 幕', title: '夜夜深研新章', doneAt: 180, conds: [cond('好感度 ≥ 8,000', fav, 8000, fav >= 8000), cond('笔记篇数', notes, 18, notes >= 18), condBool('欲望 ≥ 6 或 好感 ≥ 9,500', desire >= 6 || fav >= 9500)] },
        { code: '第 9~10 幕', title: '终章 · 《露露姆 / 魔典新章》', doneAt: 200, conds: [cond('好感度', fav, 12000, fav >= 12000), cond('笔记篇数', notes, 26, notes >= 26)] },
      ],
      s,
      inLust || (!inLove && lust),
    ),
    extraStages: [
      build_awaken_item('专属觉醒 · 【旧约真髓】', g('talent:37:356') > 0, '好感度 ≥ 1,800 或 侍奉快乐 ≥ 20 或 C绝顶 ≥ 5', '觉醒【奉仕天性】、【接吻魔】与【依存体质】。'),
    ],
  };
}

function build_boss_route_data(cid) {
  const stData = get_boss_route_state(cid);
  if (!stData) return null;
  const { cfg, rawStage, metric, activeRoute, loveFinished, lustFinished, loveStages, lustStages } = stData;
  const fav = g(`cflag:${cid}:2`);
  const favorPct = `${Math.trunc(fav / 10)}%`;
  const perks = get_boss_perk_status_lines(cfg.stage);
  const dailyMask = pf(cid, '远征首领·城务日常进度');
  const dailyCount = ((dailyMask & 1) ? 1 : 0) + ((dailyMask & 2) ? 1 : 0);
  const t2Awakened = g(`cflag:${cid}:9389`) > 0;

  const mapStages = (stages, isLove) => {
    const match = activeRoute === (isLove ? 'love' : 'lust');
    let foundCurr = false;
    return stages.map((st) => {
      const done = match && rawStage >= st.stageValue;
      let status = 'wait';
      if (done) status = 'done';
      else if (match && !foundCurr) {
        status = 'curr';
        foundCurr = true;
      }
      return make_stage_card(
        `第 ${st.act} 幕`,
        st.name,
        status,
        st.conds.map((c) => ({
          label: c.label,
          valueText: typeof c.target === 'number' && typeof c.current === 'number' ? `${c.current} / ${c.target}` : String(c.current),
          done: Boolean(c.done),
        })),
      );
    });
  };

  return {
    roleSubtitle: `第 ${cfg.stage} 阶异界远征位面首领 · 5 幕双线个人剧情`,
    statusText: loveFinished || lustFinished ? '已达成个人终章' : rawStage > 0 ? `${activeRoute === 'lust' ? '淫乱篇' : '恋慕篇'} · 第 ${Math.trunc((activeRoute === 'lust' ? rawStage - 100 : rawStage) / 10)} / 5 幕` : '未开启（待取得爱慕/淫乱与好感 1,000）',
    statusTone: loveFinished || lustFinished ? 'done' : rawStage > 0 ? (activeRoute === 'lust' ? 'lust' : 'love') : 'wait',
    activeRoute,
    summary: `${cfg.metricName}获取途径：${cfg.metricTip}。`,
    metrics: [
      { label: cfg.metricName, value: `${metric} / 100`, hint: '终章需积淀至较高水平', tone: metric >= 80 ? 'ok' : 'warn' },
      { label: '好感度', value: `${fav} (${favorPct})`, hint: '好感阶梯 1k / 2k / 3k / 4k / 5k' },
      { label: '位面权能觉醒', value: t2Awakened ? '二阶已觉醒 ★' : '一阶激活中', hint: '陷落（爱慕/淫乱）即自动觉醒二阶', tone: t2Awakened ? 'ok' : '' },
      { label: '城堡专属日常', value: `${dailyCount} / 2 幕`, hint: '晨间在城待机随机触发' },
    ],
    alertText: cfg.stage === 5
      ? '提示：椿的「树心养分」可通过调教浇灌、宝库喂食属性种子/精粹以及日常光合作用快速累积。'
      : cfg.stage === 10
        ? '提示：阿斯托莉亚入队较晚，已专门加速好感与神格共鸣增长速率；带她出战或设为随行军师即可大幅提速！'
        : '',
    loveStages: mapStages(loveStages, true),
    lustStages: mapStages(lustStages, false),
    extraStages: [
      make_stage_card('权能 · 一阶/二阶', `位面权能解放`, t2Awakened ? 'done' : 'curr', [
        condBool('生擒激活一阶权能', true, '已激活'),
        condBool('调教至【爱慕】或【淫乱】觉醒二阶', t2Awakened, '已觉醒 ★', '未觉醒'),
      ], `${perks.tier1_line}\n${perks.tier2_line}`),
      make_stage_card('日常剧场', '城堡专属日常（2 幕）', dailyCount >= 2 ? 'done' : 'curr', [
        cond('已触发幕数', dailyCount, 2, dailyCount >= 2),
      ], '在城内待机期间的晨间随机日常事件，可提供可观宝珠与好感积累。'),
    ],
  };
}

function build_personal_route_payload(cid) {
  if (!has_personal_route(cid)) return null;
  const data = CORE_ROUTE_IDS.has(cid) ? build_core_route_data(cid) : build_boss_route_data(cid);
  if (!data) return null;

  const acked = pf(cid, PFLAG_ALERT_ACK) === 1;
  const routeList = data.activeRoute === 'lust' ? data.lustStages : data.loveStages;
  const nextStage = routeList.find((x) => x.status === 'curr') || null;
  const loveDone = data.loveStages.filter((x) => x.status === 'done').length;
  const lustDone = data.lustStages.filter((x) => x.status === 'done').length;
  const extraDone = data.extraStages.filter((x) => x.status === 'done').length;

  return {
    cid,
    roleSubtitle: data.roleSubtitle,
    statusText: data.statusText,
    statusTone: data.statusTone,
    activeRoute: data.activeRoute,
    summary: data.summary,
    metrics: data.metrics,
    oneTimeAlert: !acked && data.alertText ? { text: data.alertText, ackAcc: 29 } : null,
    nextStage,
    loveCount: { done: loveDone, total: data.loveStages.length },
    lustCount: { done: lustDone, total: data.lustStages.length },
    extraCount: { done: extraDone, total: data.extraStages.length },
    loveStages: data.loveStages,
    lustStages: data.lustStages,
    extraStages: data.extraStages,
  };
}

function show_personal_route_classic(cid) {
  const payload = build_personal_route_payload(cid);
  if (!payload) {
    era.print('（当前角色无专属个人剧情线）');
    return;
  }
  era.print([{ content: `▌专属剧情总览 — ${payload.statusText}`, color: '#ffe299', fontWeight: 'bold' }]);
  era.print(`　${payload.summary}`);
  era.drawLine();
  for (const m of payload.metrics) {
    era.print(`　・${m.label}：${m.value}${m.hint ? `（${m.hint}）` : ''}`);
  }
  if (payload.oneTimeAlert) {
    era.drawLine();
    era.print([{ content: `　[提示] ${payload.oneTimeAlert.text}`, color: '#ffb3bd' }]);
  }
  const printSection = (title, list) => {
    era.drawLine();
    era.print([{ content: `【${title}】`, color: '#ffd787', fontWeight: 'bold' }]);
    for (const st of list) {
      const icon = st.status === 'done' ? '✓' : st.status === 'curr' ? '▶' : '○';
      const condText = st.conds.map((c) => `${c.done ? '✓' : '○'} ${c.label}(${c.valueText})`).join(' ｜ ');
      era.print(`　${icon} [${st.code}] ${st.title} ：${condText}`);
      if (st.note) era.print(`　　　↳ ${st.note}`);
    }
  };
  printSection('恋慕篇', payload.loveStages);
  printSection('淫乱篇', payload.lustStages);
  printSection('专属觉醒与分支', payload.extraStages);
}

module.exports = {
  CORE_ROUTE_IDS,
  has_personal_route,
  ack_personal_route_alert,
  build_personal_route_payload,
  show_personal_route_classic,
};
