/**
 * @file 结婚日事件（issue #342，阶段 5a L11）。
 *
 * 全局单字母 y 在主分发中掷出后由分支共用，ere 侧改为显式参数；
 * 所有随机分支均接受注入的随机源，确保测试与回放可复现。
 */

'use strict';

const era = require('#/era-electron');
const { begin, STATE } = require('#/system/flow/begin-signal');
const { search_family } = require('#/chara/chara-family');
const {
  LOVER_NAMES,
  dungeon_town_lover,
  dungeon_town_lover_chara_enter,
} = require('#/dungeon/dungeon-lovers');
const { she } = require('#/dungeon/dungeon-battle');
const { clitoris_word } = require('#/dungeon/dungeon-battle2');
const { e_get, item_name, monster_data } = require('#/dungeon/monster-data');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const { chara_callname } = require('#/utils/callname-utils');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
// A6 婚后纪念（新增引用）：纪念段统一走 narrative 上下文。
const { with_style } = require('#/utils/text-style');
const { get_exclusive_profile, is_inner_circle, is_summoned_monster, is_unique_cast } = require('#/chara/chara-category');

const default_rand = (n) => Math.floor(Math.random() * n);
const name_of = (cid) => chara_callname(cid);
const marriage_name = (cid) => item_name(chara(cid).chara.结婚对象 || 0);
const talent_name = (index) => era.get(`talentname:${index}`) ?? '';
// ITEM[怪物编号] = 当前持有的对应怪物数量（婚后事件的配偶存在判断条件）。
const monster_stock = (monster_id) => era.get(`item:${monster_id}`) || 0;
const power = (base, exponent) => base ** exponent;
const pick = (items, rand) => items[rand(items.length)];
const lover_display_name = (lover_type) => {
  const name = LOVER_NAMES.get(lover_type) ?? '';
  return name ? name.padEnd(14, '　') : '';
};

// CFLAG[603] = 结婚对象状态（0 普通、1 出轨、2 私通、3 私通妊娠）；
const marriage_partner_status = (cid) => era.get(`cflag:${cid}:603`) || 0;
// CFLAG[609] = 结婚对象采用角色数据的标志；同名“结婚对象名字”槽。
const marriage_partner_character = (cid) => era.get(`cflag:${cid}:609`) || 0;
// JUEL[4]/[5]/[6] = 欲情／恭顺／屈服点数。
const desire_points = (cid) => era.get(`juel:${cid}:4`) || 0;
const obedience_points = (cid) => era.get(`juel:${cid}:5`) || 0;
const submission_points = (cid) => era.get(`juel:${cid}:6`) || 0;
// TALENT[183]/[184] = 有常客／求爱；Talent.yml 的静态表定义。
const has_regular_customer = (cid) => era.get(`talent:${cid}:183`) || 0;
const is_courting = (cid) => era.get(`talent:${cid}:184`) || 0;

// marriage_day
async function marriage_day(cid, rand = default_rand, restart_turnend = true) {
  const view = chara(cid);
  const marriage_type = view.chara.结婚对象; // CFLAG[601] = 结婚对象
  const unavailable = view.invasion.状态 !== 0 || marriage_type === 0;

  if (unavailable) {
    if (view.dungeon.恋人 === 0) {
      await dungeon_town_lover_chara_enter(cid, rand);
    }
    if (view.dungeon.恋人 === 200) {
      await dungeon_town_lover(cid, rand);
    }
    return 0;
  }

  view.chara.结婚爱情 += 1; // CFLAG[602]

  // A6 婚后纪念（2026-10-24 日常加厚）：首次走到婚姻日时落「成婚日」。
  // 键为 PortCFlag.yml 登记的「日常成婚日」；旧档没有这个键，第一次经过
  // 会补一个近似成婚日（自当日起算），只落这一次，之后每月同日照此推算。
  if ((era.get(`portcflag:${cid}:日常成婚日`) || 0) === 0) {
    era.set(`portcflag:${cid}:日常成婚日`, era_flag.day_count || 0);
  }

  const monster_id = marriage_type;
  if (marriage_type < 900 && (marriage_partner_character(cid) || 0) === 0) {
    if (monster_stock(monster_id) <= 0) return 0;
  }

  era.println();
  era.drawLine();

  let marriage_chara = 0;
  let lover_type = 0;
  let monster_kind = 0;
  let spouse_name;
  if (marriage_type === 902) {
    lover_type = view.dungeon.恋人;
    spouse_name = lover_display_name(lover_type);
  } else if (marriage_type === 900) {
    spouse_name = '野狗';
  } else if (marriage_type === 901) {
    spouse_name = '你';
  } else if ((marriage_partner_character(cid) || 0) > 0) {
    marriage_chara = search_family(cid, 'MARRIAGE');
    spouse_name = marriage_chara < 0 ? '奴隶' : name_of(marriage_chara);
  } else if (marriage_type < 900) {
    monster_data(marriage_type, 5, -1, -1, -1, rand);
    monster_kind = e_get(507);
    spouse_name = item_name(monster_id);
  } else {
    marriage_chara = search_family(cid, 'MARRIAGE');
    spouse_name = marriage_chara < 0 ? '奴隶' : name_of(marriage_chara);
  }
  await era.printAndWait(`*${name_of(cid)}和${spouse_name}的结婚生活*`);

  if (chara(cid).chara.妊娠) {
    await era.printAndWait('夫妇俩人期待着孩子的出生。');
    return 0;
  }
  if (chara(cid).chara.育儿中) {
    await era.printAndWait('夫妇俩人期待着孩子的长大。');
    return 0;
  }

  // A6 婚后纪念：成婚日之后每逢满 15 天的同一天（差值是 15 的整数倍，百日周期校准），
  // 本时段不播常规配偶场景，改演对应配偶类型的纪念段，演完直接收束，
  // 下个时段恢复正常。判定放在妊娠/育儿两个早退之后：怀着或养着孩子的
  // 时候不演纪念，沿用上面的原句。
  const anniversary_span =
    (era_flag.day_count || 0) - (era.get(`portcflag:${cid}:日常成婚日`) || 0);
  if (anniversary_span >= 15 && anniversary_span % 15 === 0) {
    await marriage_day_anniversary(cid, marriage_type, lover_type);
    return 0;
  }

  const y = rand(5) + 1;
  let final_y = y;
  view.chara.结婚对象 = marriage_type;
  view.dungeon.怪物膣内射精 = 0; // CFLAG[107]
  era.set(`cflag:${cid}:112`, 0); // CFLAG[112] = 异种妊娠对象

  if (marriage_type === 900) {
    final_y = await marriage_day_dog(cid, y, rand);
  } else if (marriage_type === 901) {
    final_y = await marriage_day_you(cid, y, rand);
  } else if (marriage_type === 902) {
    await marriage_day_lovers(lover_type, cid, rand);
  } else if ((marriage_partner_character(cid) || 0) > 0 && marriage_chara > 0) {
    await marriage_day_slave(cid, marriage_chara);
  } else {
    const branches = [
      null,
      orc_marriage_day,
      slime_marriage_day,
      insect_marriage_day,
      ivy_marriage_day,
      syokusyu_marriage_day,
      faily_marriage_day,
      giant_marriage_day,
      man_marriage_day,
      girl_marriage_day,
      beast_marriage_day,
      brain_marriage_day,
      horse_marriage_day,
    ];
    const branch = branches[monster_kind];
    if (branch) final_y = await branch(cid, y, rand);
    else await marriage_day_slave(cid, marriage_chara);
  }

  if (
    (chara(cid).chara.处女 || 0) === 1 &&
    (chara(cid).dungeon.私处经验 || 0) > 0 &&
    (chara(cid).chara.私处封印 || 0) === 0 &&
    (chara(cid).chara.特别服装类型 || 0) !== 79 &&
    ![2, 3, 4].includes(monster_kind)
  ) {
    await era.printAndWait('【处女丧失】');
    view.chara.处女 = 0; // TALENT[0]（跨域写，属主 chara）
  }

  if (
    view.dungeon.怪物膣内射精 !== 0 &&
    ![900, 901, 902].includes(marriage_type)
  ) {
    era.set(`cflag:${cid}:112`, monster_id);
  }

  if ((chara(cid).chara.母乳体质 || 0) === 1) {
    await era.printAndWait(
      `${name_of(cid)}多余的奶水被卖出了获得${final_y * 100} G`,
    );
    era_flag.money += final_y * 100;
    era_exflag.legit_money += final_y * 100;
  }
  // 子程序内 BEGIN TURNEND 会结束本次婚后事件。事件注册表以异常表达
  // BEGIN；若已在 TURNEND 处理器内仍抛出，会中断余下结算并无限重进本状态。
  // 正常调用保留转场；TURNEND 接入显式关闭同状态重入后，等价地顺接后文。
  if (restart_turnend) begin(STATE.TURNEND);
  return 1;
}

// marriage_day_dog
async function marriage_day_dog(cid, y = 1, rand = default_rand) {
  await era.printAndWait(`${name_of(cid)}和野狗在狗屋生活着。`);

  if (
    cid === 0 &&
    chara(cid).event.牝犬 == 0 &&
    (chara(cid).train.兽奸中毒 <= 1 || chara(cid).chara.结婚爱情 < 50)
  ) {
    if (
      chara(cid).chara.私处封印 == 1 ||
      (chara(cid).chara.特别服装类型 == 79 &&
        chara(cid).train.着衣状态 & 64 &&
        game.system.着衣系统) ||
      chara(cid).chara.男人 == 1
    ) {
      await era.printAndWait(
        `${name_of(cid)}抱着野狗，肛门完全接收了野狗的阴茎。`,
      );
      era.print(`肛门经验+${y}`);
      // EXP[1] + = y（变量语义：EXP 族，(cid)[1] +）
      era.add(`exp:${cid}:1`, y);
      await era.printAndWait(`兽奸经验+${y}`);
      // EXP[56] + = y（变量语义：EXP 族，(cid)[56] +）
      era.add(`exp:${cid}:56`, y);
    } else {
      await era.printAndWait(`${name_of(cid)}抱着野狗，完全接收了野狗的阴茎。`);
      era.print(`私处经验+${y}`);
      // EXP[0] + = y（变量语义：EXP 族，(cid)[0] +）
      era.add(`exp:${cid}:0`, y);
      await era.printAndWait(`兽奸经验+${y}`);
      // EXP[56] + = y（变量语义：EXP 族，(cid)[56] +）
      era.add(`exp:${cid}:56`, y);
      // CFLAG[106] + = y（变量语义：CFLAG 族，(cid)[106] +）
      era.add(`cflag:${cid}:106`, y);
    }
  } else if (chara(cid).event.牝犬 == 1) {
    let description = name_of(cid);

    if (chara(cid).chara.结婚爱情 > 40) {
      description += '满心欢喜地';
    }

    if (chara(cid).chara.种族 == 2) {
      description += '摇着尾巴';
    } else {
      description += '摇着屁股';
    }

    if (chara(cid).system.露出癖 >= 3) {
      description += '在公众场所';
    }

    if (
      chara(cid).chara.私处封印 == 1 ||
      (chara(cid).chara.特别服装类型 == 79 &&
        chara(cid).train.着衣状态 & 64 &&
        game.system.着衣系统) ||
      chara(cid).chara.男人 == 1
    ) {
      description += '用肛门';
    }

    description += '和野狗';

    if (rand(3) == 0) {
      await era.printAndWait(`${description}发情交尾着。`);
    } else if (rand(2) == 0) {
      await era.printAndWait(`${description}交配着。`);
    } else {
      await era.printAndWait(`${description}爱爱着。`);
    }

    if (
      chara(cid).chara.私处封印 == 1 ||
      (chara(cid).chara.特别服装类型 == 79 &&
        chara(cid).train.着衣状态 & 64 &&
        game.system.着衣系统) ||
      chara(cid).chara.男人 == 1
    ) {
      era.print(`肛门经验+${y}`);
      // EXP[1] + = y（变量语义：EXP 族，(cid)[1] +）
      era.add(`exp:${cid}:1`, y);
      await era.printAndWait(`兽奸经验+${y}`);
      // EXP[56] + = y（变量语义：EXP 族，(cid)[56] +）
      era.add(`exp:${cid}:56`, y);

      era.print(`肛门宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`);
      // JUEL:cid[2] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[2] +）
      era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      await era.printAndWait(`绝顶经验+${y}`);
      // EXP:cid[2] + = y（变量语义：EXP 族，cid[2] +）
      era.add(`exp:${cid}:2`, y);
    } else {
      era.print(`私处经验+${y}`);
      // EXP[0] + = y（变量语义：EXP 族，(cid)[0] +）
      era.add(`exp:${cid}:0`, y);
      await era.printAndWait(`兽奸经验+${y}`);
      // EXP[56] + = y（变量语义：EXP 族，(cid)[56] +）
      era.add(`exp:${cid}:56`, y);

      era.print(`私处宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`);
      // JUEL:cid[1] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[1] +）
      era.add(`juel:${cid}:1`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      await era.printAndWait(`绝顶经验+${y}`);
      // EXP:cid[2] + = y（变量语义：EXP 族，cid[2] +）
      era.add(`exp:${cid}:2`, y);

      // CFLAG[106] + = y（变量语义：CFLAG 族，(cid)[106] +）
      era.add(`cflag:${cid}:106`, y);
    }
  } else if (chara(cid).train.兽奸中毒 >= 1 || chara(cid).chara.结婚爱情 > 40) {
    if (
      chara(cid).chara.私处封印 == 1 ||
      (chara(cid).chara.特别服装类型 == 79 &&
        chara(cid).train.着衣状态 & 64 &&
        game.system.着衣系统) ||
      chara(cid).chara.男人 == 1
    ) {
      await era.printAndWait(
        `${name_of(cid)}在用肛门与狗交配的时候，感觉到了爱意。`,
      );
      era.print(`肛门经验+${y}`);
      // EXP[1] + = y（变量语义：EXP 族，(cid)[1] +）
      era.add(`exp:${cid}:1`, y);
      await era.printAndWait(`兽奸经验+${y}`);
      // EXP[56] + = y（变量语义：EXP 族，(cid)[56] +）
      era.add(`exp:${cid}:56`, y);

      era.print(`肛门宝珠+${chara(cid).chara.结婚爱情 * 8 * y + 8}`);
      // JUEL:cid[2] + = (CFLAG:cid[602] * 8 * y + 8)（变量语义：JUEL 族，cid[2] +）
      era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * 8 * y + 8);
      await era.printAndWait(`绝顶经验+${y}`);
      // EXP:cid[2] + = y（变量语义：EXP 族，cid[2] +）
      era.add(`exp:${cid}:2`, y);
    } else {
      await era.printAndWait(`${name_of(cid)}在与狗交配的时候，感觉到了爱意。`);
      era.print(`私处经验+${y}`);
      // EXP[0] + = y（变量语义：EXP 族，(cid)[0] +）
      era.add(`exp:${cid}:0`, y);
      await era.printAndWait(`兽奸经验+${y}`);
      // EXP[56] + = y（变量语义：EXP 族，(cid)[56] +）
      era.add(`exp:${cid}:56`, y);

      era.print(`私处宝珠+${chara(cid).chara.结婚爱情 * 8 * y + 8}`);
      // JUEL:cid[1] + = (CFLAG:cid[602] * 8 * y + 8)（变量语义：JUEL 族，cid[1] +）
      era.add(`juel:${cid}:1`, chara(cid).chara.结婚爱情 * 8 * y + 8);
      await era.printAndWait(`绝顶经验+${y}`);
      // EXP:cid[2] + = y（变量语义：EXP 族，cid[2] +）
      era.add(`exp:${cid}:2`, y);

      // CFLAG[106] + = y（变量语义：CFLAG 族，(cid)[106] +）
      era.add(`cflag:${cid}:106`, y);
    }
  } else if (chara(cid).chara.结婚爱情 > 20) {
    if (chara(cid).event.反抗心 == 1) {
      await era.printAndWait(`${name_of(cid)}终于理解自己的状况了……`);

      await era.printAndWait(`屈服宝珠+${chara(cid).chara.结婚爱情 * y + 10}`);
      // JUEL:cid[6] + = (CFLAG:cid[602] * y + 10)（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * y + 10);
    } else if (chara(cid).chara.刚强 == 1) {
      await era.printAndWait(`${name_of(cid)}和野狗一起玩耍，关系加深了……`);

      await era.printAndWait(`屈服宝珠+${chara(cid).chara.结婚爱情 * y + 10}`);
      // JUEL:cid[6] + = (CFLAG:cid[602] * y + 10)（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * y + 10);
    } else if (
      chara(cid).chara.坦率 == 1 ||
      chara(cid).chara.喜欢的东西 == 12
    ) {
      await era.printAndWait(`${name_of(cid)}与野狗接吻的样子被目击了。`);

      era.print(`屈服宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`);
      // JUEL:cid[6] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      await era.printAndWait(
        `欲情宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`,
      );
      // JUEL:cid[5] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    } else {
      await era.printAndWait(`${name_of(cid)}用刷子为野狗刷毛……`);

      await era.printAndWait(
        `恭顺宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
      );
      // JUEL:cid[4] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[4] +）
      era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 5 * y + 5);
    }
  } else {
    if (chara(cid).event.反抗心 == 1) {
      await era.printAndWait(`${name_of(cid)}用手推开靠过来的野狗。`);

      await era.printAndWait(
        `屈服宝珠+${chara(cid).chara.结婚爱情 * 2 * y + 2}`,
      );
      // JUEL:cid[6] + = (CFLAG:cid[602] * 2 * y + 2)（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 2 * y + 2);
    } else if (chara(cid).chara.刚强 == 1) {
      await era.printAndWait(`${name_of(cid)}有空就去照看野狗。`);

      await era.printAndWait(
        `恭顺宝珠+${chara(cid).chara.结婚爱情 * 2 * y + 2}`,
      );
      // JUEL:cid[4] + = (CFLAG:cid[602] * 2 * y + 2)（变量语义：JUEL 族，cid[4] +）
      era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 2 * y + 2);
    } else if (
      chara(cid).chara.坦率 == 1 ||
      chara(cid).chara.喜欢的东西 == 12
    ) {
      await era.printAndWait(`${name_of(cid)}有空就去和野狗玩耍。`);

      await era.printAndWait(
        `欲情宝珠+${chara(cid).chara.结婚爱情 * 2 * y + 2}`,
      );
      // JUEL:cid[5] + = (CFLAG:cid[602] * 2 * y + 2)（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 2 * y + 2);
    } else {
      await era.printAndWait(
        `从不正眼看野狗，${name_of(cid)}陷入了深深的绝望中……`,
      );

      await era.printAndWait(
        `恐怖宝珠+${chara(cid).chara.结婚爱情 * 2 * y + 2}`,
      );
      // JUEL:cid[10] + = (CFLAG:cid[602] * 2 * y + 2)（变量语义：JUEL 族，cid[10] +）
      era.add(`juel:${cid}:10`, chara(cid).chara.结婚爱情 * 2 * y + 2);
    }
  }

  return y;
}


/** 专属角色与自己人在与魔王结婚后（marriage_day_you）的专属夜晚生活地文 */
const UNIQUE_MARRIAGE_YOU_TEXT = {
  17: {
    love: [
      '玛奥系着你送给她的围裙，每天都会把寝宫收拾得一尘不染，夜晚便羞答答地钻进你的被窝里暖床。',
      '「嘿嘿……从乡下村女变成魔王大人的正牌妃子，玛奥现在每天都很幸福哦❤ 今晚也请尽情疼爱玛奥吧！」',
    ],
    lust: [
      '玛奥一到夜里就会换上大胆暴露的睡裙，红着脸主动跨坐在你腿上摩挲着你的身体。',
      '「明明以前那么害羞，现在只要一闻到魔王大人的气味，玛奥的身体就自己热起来了呢❤」',
    ],
    obey: [
      '玛奥穿着不太合身的华丽魔妃礼服，虽然还有几分拘谨，却依旧温顺乖巧地侍奉在你身旁。',
      '「既然已经和魔王大人拜过堂成亲了，玛奥会努力学着做好妻子的本分的……」',
    ],
    resist: [
      '玛奥缩在婚床一角紧紧攥着被角，看着你的眼神里还带着几分怯意与迷茫。',
      '但在日夜同床共枕的气息侵染下，少女的呼吸已渐渐不再抗拒你的靠近……',
    ],
  },
  20: {
    love: [
      '金红桃卸下了昔日亲卫队长的沉重铠甲，总是带着成熟妩媚的微笑为你斟满睡前的红酒。',
      '「狂王从未给过我的归宿，是您赐予了我……今夜，金红桃的身心皆为您一人绽放❤」',
    ],
    lust: [
      '金红桃斜倚在寝宫软榻上，丰满傲人的胸乳贴着你的手臂不停厮磨，眼波流转间尽是勾魂的媚意。',
      '「呵呵……长夜漫漫，我的夫君大人，今晚想让妾身用哪张嘴来服侍您呢❤」',
    ],
    obey: [
      '作为昔日北方要塞的统帅，金红桃换上了魔妃的华服，带着几分认命的端庄陪侍在你身边。',
      '「既已披上您的嫁衣，我便不会再怀念旧主……请下令吧，我的新夫君。」',
    ],
    resist: [
      '金红桃虽被封为魔妃安置在寝宫内，高傲的蓝眸中仍残留着旧日圣灵骑士的不甘。',
      '然而每当夜深人静被你揽入怀中，她成熟的躯体还是会不由自主地泛起潮红……',
    ],
  },
  21: {
    love: [
      '银黑桃总是安静如影地守在你身侧，只会在四下无人时轻轻握住你的手贴在自己温热的脸颊上。',
      '「暗部不需要华丽的誓言……但我这条命，还有这具身体，永远属于你。」',
    ],
    lust: [
      '向来清冷寡言的银黑桃在入夜后便会主动解开贴身忍装，微烫的吐息喷洒在你颈侧。',
      '「……别光看着。既然是你把我变成这样贪恋体温的身体，今晚就负责到底吧。」',
    ],
    obey: [
      '昔日的南方要塞暗部首领银黑桃收敛了全部杀气，以魔王侧室的身份静静侍立在你身旁。',
      '「既然成了你的妻子，寝宫的护卫与侍寝我都会按规矩履行。」',
    ],
    resist: [
      '银黑桃沉默地坐在婚床边缘，冰冷的目光紧盯着寝宫的阴影，似乎仍在戒备着你。',
      '但被调教过的敏锐躯体，却在触碰到你指尖的瞬间轻轻颤栗起来……',
    ],
  },
  22: {
    love: [
      '黑方片虽然嘴上还偶尔逞强，却每天都会笨拙地替你擦拭佩剑，在床头摆好热腾腾的夜宵。',
      '「哼、哼！既然本大爷都嫁给你当魔妃了，那你以后就只准宠我一个人，听到没有❤」',
    ],
    lust: [
      '黑方片涨红着脸跨坐在你腰间，滚烫的身体胡乱磨蹭着你，连平日里帅气的腔调都染上了甜腻的鼻音。',
      '「喂、魔王……本大爷的身体又擅自发烫了啦！还不快点抱紧我……❤」',
    ],
    obey: [
      '作为昔日东方要塞的重剑大将，黑方片红着耳根穿上魔妃礼服，别别扭扭地陪侍在你身边。',
      '「啧……愿赌服输！既然都跟你拜堂成亲了，偶、偶尔让你亲一下也不是不行啦……」',
    ],
    resist: [
      '黑方片咬着嘴唇瞪着身上的新娘礼服，像只炸毛的小狮子一样冲你龇牙。',
      '可一旦被你按进滚烫的床铺里，她嘴硬的抗拒很快就会化作压抑不住的喘息……',
    ],
  },
  23: {
    love: [
      '白梅花轻轻摘下眼镜放在床头，用指尖温柔地替你按揉着太阳穴，知性的眉眼间满是眷恋。',
      '「星盘早已预示了白梅花会成为您的妻子……能陪伴在魔王大人身边，是我最大的幸运❤」',
    ],
    lust: [
      '白梅花戴着起雾的眼镜贴在你胸口，修道袍下赤裸的双腿主动缠上你的腰侧，呼吸急促而滚烫。',
      '「魔王大人……书卷上从未记载过如此令人沉迷的闺房之乐，请再多教教白梅花吧❤」',
    ],
    obey: [
      '昔日西方要塞的参谋白梅花推了推眼镜，将寝宫的起居日程整理得妥帖周到，安静地陪侍在你身旁。',
      '「既已与您缔结婚约，白梅花自当恪守妻子的礼数，悉听您的调遣。」',
    ],
    resist: [
      '白梅花紧抿着双唇坐在灯下翻阅星象手记，试图用冷静的理智抵抗新婚之夜的羞耻。',
      '但镜片后微微闪烁的眸光与微颤的指尖，却出卖了她逐渐动摇的心防……',
    ],
  },
  24: {
    love: [
      '莉莉温柔地替你缝补好披风的衬里，又端来温热的参汤，看向你的眼神就如同看着相濡以沫的良人。',
      '「能和玛奥一起留在您身边，还能成为您的妻子……莉莉会用一辈子来报答您的温柔❤」',
    ],
    lust: [
      '平日里保守端庄的莉莉一到夜晚便羞红了整张脸，主动解开衣襟把滚烫的身体贴进你怀里。',
      '「夫君大人……姐姐的身体又变得奇怪起来了，今晚也请好好疼爱莉莉吧❤」',
    ],
    obey: [
      '为了守护妹妹而留在魔王城的莉莉换上了整洁的妃子长裙，温顺而认真地打理着你的起居。',
      '「既然已经成了魔王大人的妻子，莉莉会乖乖听话侍奉您的……」',
    ],
    resist: [
      '莉莉双手交叠放在膝上，看着身上的魔妃嫁衣，神情间仍带着几分无措与羞怯。',
      '但一想到妹妹玛奥平平安安地生活在城里，她便轻轻闭上眼睛顺从了你的拥抱……',
    ],
  },
  31: {
    love: [
      '精灵圣女琼在寝宫窗边种满了散发安神清香的魔界月光花，每晚都会含笑依偎在你怀里轻声吟唱精灵祝歌。',
      '「琼早已不再需要古树神明的回应了……因为魔王大人，就是琼此生唯一的信仰与归宿❤」',
    ],
    lust: [
      '琼细长的尖耳红得滴血，她轻轻撩起圣女纱裙跨坐在你膝上，温润的眸子里漾满了情欲的水光。',
      '「魔王大人……请把您的魔力与精种，满满地赐予您的精灵新娘吧❤」',
    ],
    obey: [
      '作为精灵领域献上的联姻圣女，琼恪尽职守地侍立在你的寝宫内，举止温婉而顺从。',
      '「既然代表精灵族成为了您的妃子，琼定当竭尽全力侍奉魔王大人。」',
    ],
    resist: [
      '琼垂着翠绿的眼眸静静坐在婚床上，尖尖的精灵长耳因紧张而微微颤动。',
      '尽管心中尚存对魔界的敬畏，这位温顺的圣女依然没有抗拒你的触碰……',
    ],
  },
  32: {
    love: [
      '普林希斯得意洋洋地把你们的婚戒擦得闪闪发亮，一到晚上就会晃着龙尾主动钻进你的怀里霸占你的胸膛。',
      '「哼哼～能娶到本小姐这么高贵漂亮的古龙皇女当王妃，你可得一辈子把本小姐捧在手心里宠着哦❤」',
    ],
    lust: [
      '普林希斯头顶的龙角烫得惊人，她用尾巴紧紧缠住你的小腿，满脸潮红地贴在你身上磨蹭。',
      '「笨蛋夫君……龙族的发情期可是很难熬的，今晚不把本小姐喂饱可不准睡❤」',
    ],
    obey: [
      '作为龙之山脉联姻的古龙皇女，普林希斯虽然偶尔还会昂着下巴摆摆公主架子，却很老实地陪侍在你身边。',
      '「既、既然本小姐都已经嫁给你当魔妃了，稍微侍奉你一下也是理所当然的嘛！」',
    ],
    resist: [
      '普林希斯抱着枕头缩在婚床床头，身后的龙尾烦躁地拍打着床单，冲你露出小虎牙。',
      '然而一旦被你摸到敏感的龙角与尾巴根，这位傲娇龙皇女的气势便瞬间瓦解了……',
    ],
  },
  33: {
    love: [
      '昔日高高在上的大天使嘉德收拢洁白的双翼将你温柔环抱，冰冷高傲的容颜唯独在你面前融化成万般柔情。',
      '「天界的主神宝座，哪及得上在你怀中做一名魔妃……本宫的羽翼与灵魂，永远只为你一人垂落❤」',
    ],
    lust: [
      '嘉德背后的天使羽翼因激烈的情欲而染上妖艳的绯粉，她主动跨坐在你身上，高傲的喘息里满是食髓知味的饥渴。',
      '「哼……快用你那污秽又炽热的魔界精液，把本宫的圣躯彻底灌满吧❤」',
    ],
    obey: [
      '作为天界败北后下嫁魔殿的大天使，嘉德带着与生俱来的威仪陪侍在你身侧，默许了作为魔王之妻的一切职责。',
      '「本宫既已与你立下婚约，自不会违背誓言……要本宫如何侍寝，直说便是。」',
    ],
    resist: [
      '嘉德紧抿着红唇端坐在寝宫内，周身微弱的圣光仍在徒劳地抗拒着魔界寝宫的靡丽气息。',
      '但当你的手抚过她敏感的羽翼根部时，高傲的大天使还是忍不住泄出了一丝羞愤的娇吟……',
    ],
  },
  34: {
    love: [
      '曾经没有自我的影武者葵希罗，如今每天都会安静地依偎在你身旁，红色的眼眸里第一次有了名为幸福的光彩。',
      '「以前我只是别人的影子……现在，我是您的妻子葵希罗。只要能待在您身边，我就什么都不怕了❤」',
    ],
    lust: [
      '葵希罗无声地褪下紧身夜行衣，紧致温软的躯体主动贴进你怀里，牵起你的手按在自己加速跳动的心口。',
      '「……身体好热，想要魔王大人抱我。今晚……可以做很多次吗❤」',
    ],
    obey: [
      '葵希罗换上了魔妃的寝衣，像最忠实的贴身侍卫兼妻子一样，寸步不离地安静陪侍在你身边。',
      '「您是我的夫君，也是我的主人……无论白昼还是黑夜，请随时吩咐葵希罗。」',
    ],
    resist: [
      '葵希罗安静地坐在床沿，空洞的红瞳怔怔地望着身上的新娘嫁衣，似乎还不太明白「妻子」的含义。',
      '但对于你的靠近与抚摸，她依然顺从地放松了身体……',
    ],
  },
  35: {
    love: [
      '菲娅每天晚上都会抱着她最喜欢的玩偶跑进你的大床，笑嘻嘻地扑进你怀里撒娇。',
      '「嘿嘿～菲娅是魔王大人的小新娘哦！比在王宫里的时候开心一百倍的说❤」',
    ],
    lust: [
      '小公主菲娅红着扑扑的小脸蛋钻进你的被窝，熟门熟路地贴在你怀里轻轻磨蹭着。',
      '「魔王大人……菲娅今天也很乖哦，晚上可以给菲娅满满的宠爱奖励吗的说❤」',
    ],
    obey: [
      '身着精致魔界小礼服的菲娅乖巧地坐在你的王座旁，一边晃着小脚丫一边听话地陪着你。',
      '「既然和魔王大人拉过勾当新娘子了，菲娅每天都会乖乖听话的说♪」',
    ],
    resist: [
      '菲娅抱着软乎乎的枕头缩在豪华的大床深处，眨巴着大眼睛怯生生地看着你。',
      '虽然还有一点点怕生，但温暖的被窝与甜点很快让她放下了戒心……',
    ],
  },
  36: {
    love: [
      '昔日不可一世的狂王彻底折服于你的霸道之下，心甘情愿地侍奉在你的寝宫之中。',
      '「成王败寇……能败在你这样的霸主手里，倒也不算辱没了我。」',
    ],
    lust: [
      '曾经统御大陆的狂王如今满面潮红地跪伏在你榻前，贪婪地索求着你的体温与征服。',
      '「快点……别再吊着我的胃口了，像昨晚那样继续支配我吧……！」',
    ],
    obey: [
      '作为大陆霸权更迭的见证，昔日的狂王收敛了全部锋芒，顺从地陪侍在你身侧。',
      '「既然已经成了你的阶下新娘，我自会认清现在的身份。」',
    ],
    resist: [
      '昔日的狂王紧咬牙关坐在寝宫角落，眼中仍闪烁着不甘雌伏的微光。',
      '但早已被你烙印支配的身体，却在你的注视下不受控制地发热……',
    ],
  },
};

/** 十阶异界远征位面首领（cflag:cid:9387 = 1..10）在与魔王结婚后的专属夜晚生活地文 */
const BOSS_MARRIAGE_YOU_TEXT = {
  1: {
    love: [
      '白露每天都会在寝宫四角摆好自己晒制的安神百花香囊，一到夜晚便红着小脸钻进被窝替你暖床。',
      '「待在夫君大人怀里一点都不害怕了……今晚也请抱着白露、闻着白露身上的花香入睡吧❤」',
    ],
    lust: [
      '白露身上散发着浓郁诱人的催情甜香，只穿着薄薄的纱衣便羞怯而主动地贴上你的胸膛。',
      '「呜……一到晚上身体又开始流甜汗了……夫君大人快抱抱白露，不然被褥又要湿透了啦♥」',
    ],
    obey: [
      '白露乖巧地跪坐在婚床边替你整理睡衣，翠绿麻花辫轻轻晃动。',
      '「既然已经是您的妃子了，白露今晚也会努力乖乖侍寝的……」',
    ],
    resist: [
      '白露缩在宽大的婚床角落紧抱着枕头，但身上的天然花香却在你的靠近下诚实地弥漫开来。',
      '在日夜同床的温柔气息包裹下，胆小的药师娘渐渐放下了防备……',
    ],
  },
  2: {
    love: [
      '克拉拉合上刚核对完的魔城账本，笑眯眯地摘下修女头巾钻进你的怀里。',
      '「白天的账目全都清盘盈利啦，至于晚上的『夫妻公粮』嘛……人家可是一滴都不会给夫君大人打折的哦❤」',
    ],
    lust: [
      '克拉拉穿着剪裁大胆的修女风情趣睡裙跨坐在你腿上，金色狐狸眼水波流转。',
      '「夫君大人，今晚到了收取高额复利的时间咯，快用您最滚烫的本金把人家彻底灌满吧♥」',
    ],
    obey: [
      '克拉拉利落地为你铺好床铺，规规矩矩地坐在床沿微笑。',
      '「按照咱们签好的婚姻契约，今晚的侍寝服务人家也一定会让您满意的♪」',
    ],
    resist: [
      '克拉拉虽然还在小声嘀咕着婚约条款不平等，身体却很诚实地往温暖的被窝中央靠了靠。',
      '面对债主兼夫君的怀抱，精明的代理修女长显然已经放弃了违约的念头……',
    ],
  },
  3: {
    love: [
      '奈菲尔卸下了白日里华丽的金饰，小麦色的柔滑娇躯慵懒地依偎在你怀中，替你轻轻按揉肩颈。',
      '「有夫君大人宠着，妾身再也不用为了生计去跳讨好别人的舞了……今夜只属于我们两个人❤」',
    ],
    lust: [
      '奈菲尔赤着系有金铃的玉足在婚床边跳起贴身艳舞，饱满的D杯曲线在薄纱下紧贴着你厮磨。',
      '「夫君大人，妾身这具身子早就被您调教得离不开您了……快上来和妾身大干一场吧♥」',
    ],
    obey: [
      '奈菲尔伴着清脆的铃音顺从地为你宽衣解带，翠绿桃花眼带着温顺的笑意。',
      '「既已嫁入魔王城，妾身自当用沙海王室最高规格的侍奉讨好夫君大人♪」',
    ],
    resist: [
      '奈菲尔斜倚在丝绸软枕上打量着寝宫的陈设，嘴上虽还带着几分王女的矜持，呼吸却渐渐贴近了你。',
      '在实打实的宠爱与锦衣玉食面前，她的心防正悄然融化……',
    ],
  },
  4: {
    love: [
      '薇薇安抱着自己的炼金软枕熟门熟路地滚进你怀里，149cm的娇小人偶身躯紧紧贴着你的胸口充电。',
      '「只有跟夫君大人贴在一起的时候，核心回路才不会乱跳警告……今晚也要抱着本塔主睡到天亮哦❤」',
    ],
    lust: [
      '薇薇安白里透红的小脸冒着热气，主动掀起睡裙下摆坐到你腿上，紫色眼眸湿漉漉地望着你。',
      '「三倍敏感的霍姆克鲁斯肉体一到晚上就会自动发情啦……快给本塔主注入最浓稠的生命魔力♥」',
    ],
    obey: [
      '薇薇安乖巧地坐在床头，银色姬发式梳理得整整齐齐。',
      '「夜间伴侣同调程序已就绪……主、主人想从哪个接口开始都可以。」',
    ],
    resist: [
      '薇薇安把自己裹成一团蚕蛹缩在床角，只露出一双紫色眼睛偷偷往你这边瞄。',
      '可当你伸手把她捞进怀里时，她只是象征性地蹬了两下小腿便安静了下来……',
    ],
  },
  5: {
    love: [
      '椿用弥漫着阳光花香与温热乳香的G罩杯丰腴身躯将你温柔环抱，手指轻柔地梳理着你的发丝。',
      '「夫君大人今天也辛苦啦♪ 来，枕在椿软乎乎的胸口上，听着摇篮曲安心睡吧❤」',
    ],
    lust: [
      '椿丰硕饱满的胸乳溢着甘甜乳汁，温热湿润的大腿主动缠上你的腰际，眼神迷离而炽热。',
      '「一到夜里，椿的根须和花蕊就渴得厉害呢……快把夫君大人的浓精满满浇灌进来吧♥」',
    ],
    obey: [
      '椿慢吞吞地替你掖好被角，头顶的嫩芽轻轻摇晃，脸上挂着包容的微笑。',
      '「成为夫妻之后，每天晚上都能这样暖洋洋地躺在一起，真的很舒服呢♪」',
    ],
    resist: [
      '椿困倦地揉着眼睛靠在床头，虽然对新婚生活还有些懵懂，却完全不排斥你的贴近。',
      '温吞的树精大姐姐在你的体温熏陶下，呼吸越发绵长柔顺……',
    ],
  },
  6: {
    love: [
      '梅露辛洗去舞台妆容，水蓝色的秀发披散在肩头，依偎在你怀里轻声哼唱着只属于你们的睡前情歌。',
      '「没有聚光灯也没有观众的夜晚，只要能窝在夫君大人怀里，就是梅露辛最幸福的时刻了❤」',
    ],
    lust: [
      '梅露辛穿着半透明的塞壬薄纱睡衣跪在枕边，红着脸握住你的手按在自己胸口，尾音带着甜腻的娇喘。',
      '「夫君大人～今晚的深夜私密演唱会已经开场啦，快让梅露辛用小嘴和蜜穴为您伴奏到天亮吧♥」',
    ],
    obey: [
      '梅露辛乖巧地端来温水替你润嗓，C罩杯的俏丽身姿顺从地靠坐在榻边。',
      '「既然嫁给了头号大金主兼制作人，人家今晚一定会拿出满分的偶像表现侍寝哦♪」',
    ],
    resist: [
      '梅露辛抱着枕头坐在婚床另一侧，嘴上还在念叨着「偶像隐婚守则」，眼神却不住往你身上飘。',
      '当你伸手揽住她的腰时，她只是红着脸轻哼了一声便顺势靠了过来……',
    ],
  },
  7: {
    love: [
      '伊丽莎白早已不再回那口冰冷的棺材睡觉，一到夜里就摇晃着银白双螺旋卷发钻进你的被窝贴着你取暖。',
      '「哼，本伯爵只是觉得你的被窝魔力温度刚刚好而已……笨蛋夫君，还不快把本伯爵抱紧一点❤」',
    ],
    lust: [
      '伊丽莎白舔着小虎牙跨坐在你小腹上，猩红眼眸闪烁着饥渴的媚光，小手急切地解开你的衣扣。',
      '「本伯爵今晚渴得厉害，才不要喝什么蔓越莓汁，快把你最浓最烫的精液喂给本伯爵喝个够♥」',
    ],
    obey: [
      '伊丽莎白穿着精致的哥特蕾丝睡裙端坐在床沿，别扭地把白皙的脖颈与红唇凑到你面前。',
      '「既、既然已经是夫妻了，今晚允许你随便亲吻和享用本伯爵的身体就是了……」',
    ],
    resist: [
      '伊丽莎白把被子拉到下巴处遮住半张红扑扑的小脸，嘴硬地宣称这只是血族的夜间冥想。',
      '但被窝底下悄悄勾住你衣角的小手，早已出卖了这位家里蹲女伯爵的寂寞……',
    ],
  },
  8: {
    love: [
      '赫尔薇尔卸下沉重的白龙护甲，换上素雅的睡袍坐在你身侧，身后覆着细腻白鳞的龙尾温顺地圈住你的手腕。',
      '「……白天在军前不便失礼，但到了夜里，我只是你一个人的妻子。想摸尾巴还是想抱我，都随你❤」',
    ],
    lust: [
      '赫尔薇尔高挑矫健的D杯身躯泛着滚烫的绯红，主动将最敏感的龙尾根部递进你掌心，竖瞳金眸水雾迷离。',
      '「唔嗯……只要被夫君握住尾巴根，身体就完全使不上力气了……快从后面狠狠占有我吧♥」',
    ],
    obey: [
      '赫尔薇尔一丝不苟地替你挂好佩剑与外袍，随后端正地跪坐在婚床旁候命。',
      '「赫尔薇尔已准备就绪。今夜也请夫君下令。」',
    ],
    resist: [
      '赫尔薇尔紧绷着身体躺在婚床外侧，努力想要保持军人的克制，身后的龙尾却在被窝里轻轻蹭到了你的腿。',
      '察觉到你的体温后，冰山女督军的呼吸渐渐变得温顺而绵长……',
    ],
  },
  9: {
    love: [
      '乌列尔散开盘起的金发，收拢洁白的双翼温柔地跪坐在榻边，用近乎崇拜的深情目光凝望着你。',
      '「能在您的寝宫中作为妻子侍奉左右，便是乌列尔此生唯一的救赎与天堂……今夜也请尽情怜爱我吧❤」',
    ],
    lust: [
      '乌列尔满面潮红地敞开修女睡袍，露出E罩杯的饱满雪峰，眼神狂热而迷醉地伏在你膝间。',
      '「夫君大人，乌列尔体内的欲火又在熊熊燃烧了……快用您神圣的肉棒赐予我最激烈的夜间审判吧♥」',
    ],
    obey: [
      '乌列尔双手合十向你虔诚行礼，随后温顺地躺上床榻。',
      '「谨遵夫君大人的旨意，乌列尔这具身心随时准备承受您的洗礼。」',
    ],
    resist: [
      '乌列尔嘴里小声默念着昔日的清心祷词，手指却紧紧抓着婚床的床单。',
      '每当你的手掌抚过她的羽翼，压抑已久的本能便让她的抗拒土崩瓦解……',
    ],
  },
  10: {
    love: [
      '阿斯托莉亚披散着暗金星辉长卷发，用172cm、F罩杯的丰满温暖怀抱将你轻轻拥住，金瞳里满是柔情。',
      '「独守星界空殿一千年，都抵不上在夫君怀里安眠的一夜……来吧吾爱，今晚让阿斯托莉亚好好宠爱你❤」',
    ],
    lust: [
      '这位高贵的星界半神女武神此刻只披着一层薄纱跨坐在你腰间，雪白丰硕的F杯巨乳贴着你的胸膛肆意磨蹭。',
      '「在战场上我是为你撕裂敌阵的军神，但在婚床上，我只是渴望被夫君灌满子宫的痴情女人♥」',
    ],
    obey: [
      '阿斯托莉亚从容优雅地替你解下披风，尽显神代女皇与贤妻的双重风范。',
      '「政事与军务暂且放下吧，今夜本座会全心全意侍奉在夫君身侧。」',
    ],
    resist: [
      '阿斯托莉亚端坐在婚床边，虽然还维持着半神的高贵仪态，眼底却已不再排斥与你同榻而眠。',
      '伴着寝宫温暖的烛火，千年不化的孤高坚冰正在你身边悄然消融……',
    ],
  },
};

// marriage_day_you,cid
//
async function marriage_day_you(cid, y = 1) {
  if (chara(cid).invasion.状态 != 0 || chara(0).invasion.状态 != 0) {
    return y;
  }

  era.print(`${name_of(cid)}与${name_of(0)}一起生活着。`);

  const inner_wife =
    (is_inner_circle(cid) && (era.get(`cflag:${cid}:9355`) || 0) !== 1) ||
    is_summoned_monster(cid);
  const boss_stage = era.get(`cflag:${cid}:9387`) || 0;
  const u_text = UNIQUE_MARRIAGE_YOU_TEXT[cid] || BOSS_MARRIAGE_YOU_TEXT[boss_stage] || null;
  const effective_obey = inner_wife
    ? Math.max(3, chara(cid).system.顺从)
    : chara(cid).system.顺从;

  if (
    chara(cid).stronghold.爱慕 == 1 ||
    (inner_wife && chara(cid).stronghold.淫乱 != 1)
  ) {
    if (cid === 37) {
      await era.printAndWait(
        `「能名正言顺地成为魔王大人的妻子，露露姆哪怕在梦里都会幸福得笑出声来呢❤」`,
      );
      await era.printAndWait(
        `${name_of(cid)}一边把王座厅与寝宫打理得井井有条，一边满眼柔情与自豪地依偎在你身旁侍奉着，夜晚更是主动红着脸向你献上滚烫的身体。`,
      );
    } else if (is_summoned_monster(cid)) {
      await era.printAndWait(
        `「能够从召唤从者晋升为魔王大人名正言顺的魔妃，${name_of(cid)}每天都幸福得快要冒泡了呢❤」`,
      );
      await era.printAndWait(
        `${name_of(cid)}满怀依恋与自豪地伴随在你身侧，无论白天驻防还是夜里侍寝都全心全意地奉献着一切。`,
      );
    } else if (inner_wife) {
      await era.printAndWait(
        `「从今往后不只是您的血脉，也是${(era.get('talent:0:122') || 0) !== 0 ? '父王大人' : '母皇大人'}名正言顺的新娘了呢❤」`,
      );
      await era.printAndWait(
        `${name_of(cid)}常常柔情似水地凝望着你，一脸自豪地贴在你身旁侍奉着，努力修行着如何成为最讨你欢心的魔妃。`,
      );
    } else if (u_text && u_text.love) {
      await era.printAndWait(u_text.love[0]);
      await era.printAndWait(u_text.love[1]);
    } else {
      await era.printAndWait(
        `${name_of(cid)}常常一言不发，柔情似水地凝望着你。一副自豪的样子在你身旁侍奉着。`,
      );
      await era.printAndWait(
        `为成为一个好妃子努力修行着。自动接受着各种羞耻的调教。`,
      );
    }

    era.print(`屈服、欲情、恭顺、耻情宝珠+${effective_obey * y * 10}`);
    // JUEL:cid[6] + = (ABL:cid[10] * y * 10)（变量语义：JUEL 族，cid[6] +）
    era.add(`juel:${cid}:6`, effective_obey * y * 10);
    // JUEL:cid[5] + = (ABL:cid[10] * y * 10)（变量语义：JUEL 族，cid[5] +）
    era.add(`juel:${cid}:5`, effective_obey * y * 10);
    // JUEL:cid[4] + = (ABL:cid[10] * y * 10)（变量语义：JUEL 族，cid[4] +）
    era.add(`juel:${cid}:4`, effective_obey * y * 10);
    // JUEL:cid[8] + = (ABL:cid[10] * y * 10)（变量语义：JUEL 族，cid[8] +）
    era.add(`juel:${cid}:8`, effective_obey * y * 10);
    if (chara(cid).chara.男人) {
      era.print(
        `${clitoris_word(cid)}、乳房、肛门宝珠+${effective_obey * y * 10}`,
      );
      // JUEL:cid[0] + = (ABL:cid[10] * y * 10)（变量语义：JUEL 族，cid[0] +）
      era.add(`juel:${cid}:0`, effective_obey * y * 10);
      // JUEL:cid[14] + = (ABL:cid[10] * y * 10)（变量语义：JUEL 族，cid[14] +）
      era.add(`juel:${cid}:14`, effective_obey * y * 10);
      // JUEL:cid[2] + = (ABL:cid[10] * y * 10)（变量语义：JUEL 族，cid[2] +）
      era.add(`juel:${cid}:2`, effective_obey * y * 10);
    } else {
      era.print(
        `${clitoris_word(cid)}、乳房、肛门、私处宝珠+${effective_obey * y * 10}`,
      );
      // JUEL:cid[0] + = (ABL:cid[10] * y * 10)（变量语义：JUEL 族，cid[0] +）
      era.add(`juel:${cid}:0`, effective_obey * y * 10);
      // JUEL:cid[14] + = (ABL:cid[10] * y * 10)（变量语义：JUEL 族，cid[14] +）
      era.add(`juel:${cid}:14`, effective_obey * y * 10);
      // JUEL:cid[1] + = (ABL:cid[10] * y * 10)（变量语义：JUEL 族，cid[1] +）
      era.add(`juel:${cid}:1`, effective_obey * y * 10);
      // JUEL:cid[2] + = (ABL:cid[10] * y * 10)（变量语义：JUEL 族，cid[2] +）
      era.add(`juel:${cid}:2`, effective_obey * y * 10);
    }
    era.print(`话术+${effective_obey * y * 10}`);
    // JUEL:cid[7] + = (ABL:cid[10] * y * 10)（变量语义：JUEL 族，cid[7] +）
    era.add(`juel:${cid}:7`, effective_obey * y * 10);
    era.print(`苦痛宝珠+${effective_obey * y * 5 + 10}`);
    // JUEL:cid[9] + = (ABL:cid[10] * y * 5 + 10 )（变量语义：JUEL 族，cid[9] +）
    era.add(`juel:${cid}:9`, effective_obey * y * 5 + 10);
    if (chara(cid).chara.男人) {
      era.print(`肛门、口交经验+${y}`);
      // EXP:cid[1] + = y（变量语义：EXP 族，cid[1] +）
      era.add(`exp:${cid}:1`, y);
      // EXP:cid[22] + = y（变量语义：EXP 族，cid[22] +）
      era.add(`exp:${cid}:22`, y);
    } else {
      era.print(`私处、肛门、口交经验+${y}`);
      // EXP:cid[0] + = y（变量语义：EXP 族，cid[0] +）
      era.add(`exp:${cid}:0`, y);
      // EXP:cid[1] + = y（变量语义：EXP 族，cid[1] +）
      era.add(`exp:${cid}:1`, y);
      // EXP:cid[22] + = y（变量语义：EXP 族，cid[22] +）
      era.add(`exp:${cid}:22`, y);
    }
    era.print(`性交经验、精液经验+${y}`);
    // EXP:cid[5] + = y（变量语义：EXP 族，cid[5] +）
    era.add(`exp:${cid}:5`, y);
    // EXP:cid[20] + = y（变量语义：EXP 族，cid[20] +）
    era.add(`exp:${cid}:20`, y);
    era.print(`调教会话经验+${y}`);
    // EXP:cid[73] + = y（变量语义：EXP 族，cid[73] +）
    era.add(`exp:${cid}:73`, y);
    era.print(`自慰经验、调教自慰经验+${y}`);
    // EXP:cid[10] + = y（变量语义：EXP 族，cid[10] +）
    era.add(`exp:${cid}:10`, y);
    // EXP:cid[11] + = y（变量语义：EXP 族，cid[11] +）
    era.add(`exp:${cid}:11`, y);
    era.print(`绝顶经验+${Math.trunc(y / 2)}`);
    // EXP:cid[2] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[2] +）
    era.add(`exp:${cid}:2`, Math.trunc(y / 2));
    await era.printAndWait(`施虐经验、被虐经验+${y}`);
    // EXP:cid[30] + = y（变量语义：EXP 族，cid[30] +）
    era.add(`exp:${cid}:30`, y);
    // EXP:cid[33] + = y（变量语义：EXP 族，cid[33] +）
    era.add(`exp:${cid}:33`, y);
  } else if (chara(cid).stronghold.淫乱 == 1) {
    const body =
      chara(cid).chara.扶她 || chara(cid).chara.男人 ? '阴茎' : '身体';
    if (cid === 37) {
      await era.printAndWait(
        `${name_of(cid)}晃着心形的魅魔尾巴贴在你怀里，露出淫媚而痴迷的笑容，在你的${body}上不停摩挲着。`,
      );
      await era.printAndWait(
        `「唔呵呵……既然露露姆已经是魔王大人的正牌魔妃了，今夜可得把您榨到一滴不剩才算尽职呢❤」`,
      );
    } else if (inner_wife) {
      await era.printAndWait(
        `${name_of(cid)}经常在身边露出妖艳亲昵的笑容，主动跨坐在你腿上摩挲着你的${body}。`,
      );
      await era.printAndWait(
        `「${(era.get('talent:0:122') || 0) !== 0 ? '父王大人' : '母皇大人'}……既然娶了人家，今晚可不许再去别的房间哦❤」`,
      );
    } else if (u_text && u_text.lust) {
      await era.printAndWait(u_text.lust[0]);
      await era.printAndWait(u_text.lust[1]);
    } else {
      await era.printAndWait(
        `${name_of(cid)}经常在身边露出淫媚的笑容，在你的${body}上不停摩挲着。`,
      );
      await era.printAndWait(`心里却盘算着如何偷偷引诱你某几个部下……`);
    }

    era.print(`屈服、欲情、恭顺、耻情宝珠+${chara(cid).system.顺从 * y * 10}`);
    // JUEL:cid[6] + = (ABL:cid[11] * y * 10)（变量语义：JUEL 族，cid[6] +）
    era.add(`juel:${cid}:6`, chara(cid).system.欲望 * y * 10);
    // JUEL:cid[5] + = (ABL:cid[11] * y * 10)（变量语义：JUEL 族，cid[5] +）
    era.add(`juel:${cid}:5`, chara(cid).system.欲望 * y * 10);
    // JUEL:cid[4] + = (ABL:cid[11] * y * 10)（变量语义：JUEL 族，cid[4] +）
    era.add(`juel:${cid}:4`, chara(cid).system.欲望 * y * 10);
    // JUEL:cid[8] + = (ABL:cid[11] * y * 10)（变量语义：JUEL 族，cid[8] +）
    era.add(`juel:${cid}:8`, chara(cid).system.欲望 * y * 10);
    if (chara(cid).chara.男人) {
      era.print(
        `${clitoris_word(cid)}、乳房、肛门宝珠+${chara(cid).system.顺从 * y * 10}`,
      );
      // JUEL:cid[0] + = (ABL:cid[11] * y * 10)（变量语义：JUEL 族，cid[0] +）
      era.add(`juel:${cid}:0`, chara(cid).system.欲望 * y * 10);
      // JUEL:cid[14] + = (ABL:cid[11] * y * 10)（变量语义：JUEL 族，cid[14] +）
      era.add(`juel:${cid}:14`, chara(cid).system.欲望 * y * 10);
      // JUEL:cid[2] + = (ABL:cid[11] * y * 10)（变量语义：JUEL 族，cid[2] +）
      era.add(`juel:${cid}:2`, chara(cid).system.欲望 * y * 10);
    } else {
      era.print(
        `${clitoris_word(cid)}、乳房、肛门、私处宝珠+${chara(cid).system.顺从 * y * 10}`,
      );
      // JUEL:cid[0] + = (ABL:cid[11] * y * 10)（变量语义：JUEL 族，cid[0] +）
      era.add(`juel:${cid}:0`, chara(cid).system.欲望 * y * 10);
      // JUEL:cid[14] + = (ABL:cid[11] * y * 10)（变量语义：JUEL 族，cid[14] +）
      era.add(`juel:${cid}:14`, chara(cid).system.欲望 * y * 10);
      // JUEL:cid[1] + = (ABL:cid[11] * y * 10)（变量语义：JUEL 族，cid[1] +）
      era.add(`juel:${cid}:1`, chara(cid).system.欲望 * y * 10);
      // JUEL:cid[2] + = (ABL:cid[11] * y * 10)（变量语义：JUEL 族，cid[2] +）
      era.add(`juel:${cid}:2`, chara(cid).system.欲望 * y * 10);
    }
    era.print(`话术+${chara(cid).system.欲望 * y * 10}`);
    // JUEL:cid[7] + = (ABL:cid[11] * y * 10)（变量语义：JUEL 族，cid[7] +）
    era.add(`juel:${cid}:7`, chara(cid).system.欲望 * y * 10);
    era.print(`苦痛宝珠+${chara(cid).system.欲望 * y * 5 + 10}`);
    // JUEL:cid[9] + = (ABL:cid[11] * y * 5 + 10)（变量语义：JUEL 族，cid[9] +）
    era.add(`juel:${cid}:9`, chara(cid).system.欲望 * y * 5 + 10);
    if (chara(cid).chara.男人) {
      era.print(`肛门、口交经验+${Math.trunc(y / 2)}`);
      // EXP:cid[1] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[1] +）
      era.add(`exp:${cid}:1`, Math.trunc(y / 2));
      // EXP:cid[22] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[22] +）
      era.add(`exp:${cid}:22`, Math.trunc(y / 2));
    } else {
      era.print(`私处、肛门、口交经验+${Math.trunc(y / 2)}`);
      // EXP:cid[0] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[0] +）
      era.add(`exp:${cid}:0`, Math.trunc(y / 2));
      // EXP:cid[1] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[1] +）
      era.add(`exp:${cid}:1`, Math.trunc(y / 2));
      // EXP:cid[22] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[22] +）
      era.add(`exp:${cid}:22`, Math.trunc(y / 2));
    }
    era.print(`性交经验、精液经验+${Math.trunc(y / 2)}`);
    // EXP:cid[5] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[5] +）
    era.add(`exp:${cid}:5`, Math.trunc(y / 2));
    // EXP:cid[20] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[20] +）
    era.add(`exp:${cid}:20`, Math.trunc(y / 2));
    era.print(`兽奸经验、异常经验、卖淫经验+${Math.trunc(y / 2)}`);
    // EXP:cid[50] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[50] +）
    era.add(`exp:${cid}:50`, Math.trunc(y / 2));
    // EXP:cid[56] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[56] +）
    era.add(`exp:${cid}:56`, Math.trunc(y / 2));
    // EXP:cid[74] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[74] +）
    era.add(`exp:${cid}:74`, Math.trunc(y / 2));
    era.print(`调教会话经验+${Math.trunc(y / 2)}`);
    // EXP:cid[73] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[73] +）
    era.add(`exp:${cid}:73`, Math.trunc(y / 2));
    era.print(`自慰经验、调教自慰经验+${Math.trunc(y / 2)}`);
    // EXP:cid[10] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[10] +）
    era.add(`exp:${cid}:10`, Math.trunc(y / 2));
    // EXP:cid[11] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[11] +）
    era.add(`exp:${cid}:11`, Math.trunc(y / 2));
    era.print(`绝顶经验+${Math.trunc(y / 2)}`);
    // EXP:cid[2] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[2] +）
    era.add(`exp:${cid}:2`, Math.trunc(y / 2));
    era.print(`施虐经验、被虐经验+${Math.trunc(y / 2)}`);
    // EXP:cid[30] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[30] +）
    era.add(`exp:${cid}:30`, Math.trunc(y / 2));
    // EXP:cid[33] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[33] +）
    era.add(`exp:${cid}:33`, Math.trunc(y / 2));
  } else if (chara(cid).system.顺从 >= 3) {
    if (u_text && u_text.obey) {
      await era.printAndWait(u_text.obey[0]);
      await era.printAndWait(u_text.obey[1]);
    } else {
      const role_sym = chara(cid).chara.男人 ? '冒险者' : '勇者';
      await era.printAndWait(
        `${name_of(cid)}作为${role_sym}陷落的象征，勉为其难地陪侍着你身边。`,
      );
      await era.printAndWait(`偶尔象征性的表示期望你的调教……`);
    }

    era.print(
      `屈服、欲情、恭顺、耻情宝珠+${chara(cid).system.欲望 * y * 8 + chara(cid).system.顺从 * y * 8 + 8}`,
    );
    // JUEL:cid[6] + = (ABL:cid[11] * y * 8 + ABL:cid[10] * y * 8 + 8)（变量语义：JUEL 族，cid[6] +）
    era.add(
      `juel:${cid}:6`,
      chara(cid).system.欲望 * y * 8 + chara(cid).system.顺从 * y * 8 + 8,
    );
    // JUEL:cid[5] + = (ABL:cid[11] * y * 8 + ABL:cid[10] * y * 8 + 8)（变量语义：JUEL 族，cid[5] +）
    era.add(
      `juel:${cid}:5`,
      chara(cid).system.欲望 * y * 8 + chara(cid).system.顺从 * y * 8 + 8,
    );
    // JUEL:cid[4] + = (ABL:cid[11] * y * 8 + ABL:cid[10] * y * 8 + 8)（变量语义：JUEL 族，cid[4] +）
    era.add(
      `juel:${cid}:4`,
      chara(cid).system.欲望 * y * 8 + chara(cid).system.顺从 * y * 8 + 8,
    );
    // JUEL:cid[8] + = (ABL:cid[11] * y * 8 + ABL:cid[10] * y * 8 + 8)（变量语义：JUEL 族，cid[8] +）
    era.add(
      `juel:${cid}:8`,
      chara(cid).system.欲望 * y * 8 + chara(cid).system.顺从 * y * 8 + 8,
    );
    if (chara(cid).chara.男人) {
      era.print(
        `${clitoris_word(cid)}、乳房、肛门宝珠+${chara(cid).system.欲望 * y * 8 + chara(cid).system.顺从 * y * 8 + 8}`,
      );
      // JUEL:cid[0] + = (ABL:cid[11] * y * 8 + ABL:cid[10] * y * 8 + 8)（变量语义：JUEL 族，cid[0] +）
      era.add(
        `juel:${cid}:0`,
        chara(cid).system.欲望 * y * 8 + chara(cid).system.顺从 * y * 8 + 8,
      );
      // JUEL:cid[14] + = (ABL:cid[11] * y * 8 + ABL:cid[10] * y * 8 + 8)（变量语义：JUEL 族，cid[14] +）
      era.add(
        `juel:${cid}:14`,
        chara(cid).system.欲望 * y * 8 + chara(cid).system.顺从 * y * 8 + 8,
      );
      // JUEL:cid[2] + = (ABL:cid[11] * y * 8 + ABL:cid[10] * y * 8 + 8)（变量语义：JUEL 族，cid[2] +）
      era.add(
        `juel:${cid}:2`,
        chara(cid).system.欲望 * y * 8 + chara(cid).system.顺从 * y * 8 + 8,
      );
    } else {
      era.print(
        `${clitoris_word(cid)}、乳房、肛门、私处宝珠+${chara(cid).system.欲望 * y * 8 + chara(cid).system.顺从 * y * 8 + 8}`,
      );
      // JUEL:cid[0] + = (ABL:cid[11] * y * 8 + ABL:cid[10] * y * 8 + 8)（变量语义：JUEL 族，cid[0] +）
      era.add(
        `juel:${cid}:0`,
        chara(cid).system.欲望 * y * 8 + chara(cid).system.顺从 * y * 8 + 8,
      );
      // JUEL:cid[14] + = (ABL:cid[11] * y * 8 + ABL:cid[10] * y * 8 + 8)（变量语义：JUEL 族，cid[14] +）
      era.add(
        `juel:${cid}:14`,
        chara(cid).system.欲望 * y * 8 + chara(cid).system.顺从 * y * 8 + 8,
      );
      // JUEL:cid[1] + = (ABL:cid[11] * y * 8 + ABL:cid[10] * y * 8 + 8)（变量语义：JUEL 族，cid[1] +）
      era.add(
        `juel:${cid}:1`,
        chara(cid).system.欲望 * y * 8 + chara(cid).system.顺从 * y * 8 + 8,
      );
      // JUEL:cid[2] + = (ABL:cid[11] * y * 8 + ABL:cid[10] * y * 8 + 8)（变量语义：JUEL 族，cid[2] +）
      era.add(
        `juel:${cid}:2`,
        chara(cid).system.欲望 * y * 8 + chara(cid).system.顺从 * y * 8 + 8,
      );
    }
    await era.printAndWait(
      `话术+${chara(cid).system.欲望 * y * 8 + chara(cid).system.顺从 * y * 8 + 8}`,
    );
    // JUEL:cid[7] + = (ABL:cid[11] * y * 8 + ABL:cid[10] * y * 8 + 8)（变量语义：JUEL 族，cid[7] +）
    era.add(
      `juel:${cid}:7`,
      chara(cid).system.欲望 * y * 8 + chara(cid).system.顺从 * y * 8 + 8,
    );
  } else if (chara(cid).system.反抗刻印 >= 1) {
    if (u_text && u_text.resist) {
      await era.printAndWait(u_text.resist[0]);
      await era.printAndWait(u_text.resist[1]);
    } else {
      await era.printAndWait(
        `${name_of(cid)}被链子锁着，用充满杀意的目光望着你。`,
      );
      await era.printAndWait(`但已经被调教过的身体是诚实的……`);
    }

    era.print(
      `屈服、欲情、恭顺、耻情宝珠+${chara(cid).system.欲望 * y * 5 + chara(cid).system.顺从 * y * 5 + 5}`,
    );
    // JUEL:cid[6] + = (ABL:cid[11] * y * 5 + ABL:cid[10] * y * 5 + 5)（变量语义：JUEL 族，cid[6] +）
    era.add(
      `juel:${cid}:6`,
      chara(cid).system.欲望 * y * 5 + chara(cid).system.顺从 * y * 5 + 5,
    );
    // JUEL:cid[5] + = (ABL:cid[11] * y * 5 + ABL:cid[10] * y * 5 + 5)（变量语义：JUEL 族，cid[5] +）
    era.add(
      `juel:${cid}:5`,
      chara(cid).system.欲望 * y * 5 + chara(cid).system.顺从 * y * 5 + 5,
    );
    // JUEL:cid[4] + = (ABL:cid[11] * y * 5 + ABL:cid[10] * y * 5 + 5)（变量语义：JUEL 族，cid[4] +）
    era.add(
      `juel:${cid}:4`,
      chara(cid).system.欲望 * y * 5 + chara(cid).system.顺从 * y * 5 + 5,
    );
    // JUEL:cid[8] + = (ABL:cid[11] * y * 5 + ABL:cid[10] * y * 5 + 5)（变量语义：JUEL 族，cid[8] +）
    era.add(
      `juel:${cid}:8`,
      chara(cid).system.欲望 * y * 5 + chara(cid).system.顺从 * y * 5 + 5,
    );
  } else {
    if (u_text && u_text.resist) {
      await era.printAndWait(u_text.resist[0]);
      await era.printAndWait(u_text.resist[1]);
    } else {
      await era.printAndWait(`${name_of(cid)}被链子锁着，放弃了似的自暴自弃。`);
      await era.printAndWait(`被恐惧、羞耻与绝望侵蚀着……`);
    }

    await era.printAndWait(
      `屈服、恐惧、痛苦宝珠+${chara(cid).system.欲望 * y * 2 + chara(cid).system.顺从 * y * 2 + 2}`,
    );
    // JUEL:cid[6] + = (ABL:cid[11] * y * 2 + ABL:cid[10] * y * 2 + 2)（变量语义：JUEL 族，cid[6] +）
    era.add(
      `juel:${cid}:6`,
      chara(cid).system.欲望 * y * 2 + chara(cid).system.顺从 * y * 2 + 2,
    );
    // JUEL:cid[9] + = (ABL:cid[11] * y * 2 + ABL:cid[10] * y * 2 + 2)（变量语义：JUEL 族，cid[9] +）
    era.add(
      `juel:${cid}:9`,
      chara(cid).system.欲望 * y * 2 + chara(cid).system.顺从 * y * 2 + 2,
    );
    // JUEL:cid[10] + = (ABL:cid[11] * y * 2 + ABL:cid[10] * y * 2 + 2)（变量语义：JUEL 族，cid[10] +）
    era.add(
      `juel:${cid}:10`,
      chara(cid).system.欲望 * y * 2 + chara(cid).system.顺从 * y * 2 + 2,
    );
  }

  await era.waitAnyKey();
  return y;
}

// marriage_day_lovers,cid[0],cid[1]
//
async function marriage_day_lovers(lover_type, cid, rand = default_rand) {
  const lover_name = lover_display_name(lover_type);
  era.print(`${name_of(cid)}和${lover_name}一起生活着。`);
  await dungeon_town_lover(cid, rand);
  await era.waitAnyKey();
  return 0;
}

// marriage_day_slave
async function marriage_day_slave(cid, spouse) {
  era.print(
    `${name_of(cid)}和${spouse < 0 ? '奴隶' : name_of(spouse)}一起生活着。`,
  );
  await era.waitAnyKey();
  return 0;
}

// orc_marriage_day
async function orc_marriage_day(cid, y = 1, rand = default_rand) {
  await era.printAndWait(
    `${name_of(cid)}和${marriage_name(cid)}在洞穴里生活着。`,
  );

  let jump_to_day40 = false;
  if (cid == 0 && chara(cid).chara.结婚爱情 < 40) {
    if (rand(2) == 0) {
      if (
        chara(cid).chara.私处封印 == 1 ||
        (chara(cid).chara.特别服装类型 == 79 &&
          chara(cid).train.着衣状态 & 64 &&
          game.system.着衣系统) ||
        chara(cid).chara.男人 == 1
      ) {
        await era.printAndWait(
          `${name_of(cid)}好像为变成${marriage_name(cid)}的精液便器而喜悦着……`,
        );
        era.print(`肛门经验+${y}`);
        era.print(`口交经验+${y}`);
        era.print(`精液经验+${y}`);
        // EXP[0] + = y（变量语义：EXP 族，(cid)[0] +）
        era.add(`exp:${cid}:0`, y);
        // EXP[22] + = y（变量语义：EXP 族，(cid)[22] +）
        era.add(`exp:${cid}:22`, y);
        // EXP[20] + = y（变量语义：EXP 族，(cid)[20] +）
        era.add(`exp:${cid}:20`, y);
      } else {
        await era.printAndWait(
          `${name_of(cid)}好像为变成${marriage_name(cid)}的精液便器而喜悦着……`,
        );
        era.print(`私处经验+${y}`);
        era.print(`肛门经验+${y}`);
        era.print(`口交经验+${y}`);
        era.print(`精液经验+${y}`);
        // EXP[0] + = y（变量语义：EXP 族，(cid)[0] +）
        era.add(`exp:${cid}:0`, y);
        // EXP[1] + = y（变量语义：EXP 族，(cid)[1] +）
        era.add(`exp:${cid}:1`, y);
        // EXP[22] + = y（变量语义：EXP 族，(cid)[22] +）
        era.add(`exp:${cid}:22`, y);
        // EXP[20] + = y（变量语义：EXP 族，(cid)[20] +）
        era.add(`exp:${cid}:20`, y);
        // CFLAG[107] + = y（变量语义：CFLAG 族，(cid)[107] +）
        era.add(`cflag:${cid}:107`, y);
      }
      await era.waitAnyKey();
      return y;
    } else if (chara(cid).chara.结婚爱情 > 40) {
      // RAW: GOTO ORC_MARRIAGE_DAY40
      jump_to_day40 = true;
    } else {
      await era.printAndWait(
        `${name_of(cid)}在${marriage_name(cid)}身上感到了爱意。`,
      );
      era.print(`口交经验+${y}`);
      era.print(`精液经验+${y}`);
      // EXP[22] + = y（变量语义：EXP 族，(cid)[22] +）
      era.add(`exp:${cid}:22`, y);
      // EXP[20] + = y（变量语义：EXP 族，(cid)[20] +）
      era.add(`exp:${cid}:20`, y);
      await era.waitAnyKey();
      return y;
    }
  }
  if (jump_to_day40 || chara(cid).chara.结婚爱情 > 40) {
    // RAW: $ORC_MARRIAGE_DAY40

    y = 10 + chara(cid).system.欲望 + chara(cid).train.侍奉技术;
    if (rand(2) == 0) {
      let description = name_of(cid);

      if (chara(cid).system.露出癖 >= 3) {
        description += `在众多${marriage_name(cid)}包围之下，`;
      }

      if (chara(cid).chara.结婚爱情 > 60) {
        description += '已经非常坦然了。';
      }
      if (chara(cid).chara.私处封印 == 1 || chara(cid).chara.男人 == 1) {
        description += '用手指撑开肛门，';
      } else {
        description += '张开大腿，';
      }
      await era.printAndWait(
        `${description}主动引诱${marriage_name(cid)}们进行`,
      );
      if (rand(2) == 0) {
        await era.printAndWait('性欲的处理，并因为成为便器而感到喜悦……');
      } else {
        await era.printAndWait('精液的处理，并因为成为便器而感到喜悦……');
      }
      if (chara(cid).chara.男人) {
        await era.printAndWait(`淫荡地摇着屁股迎合起轮奸的肛交活动`);
      } else {
        await era.printAndWait(`淫荡地摇着腰肢迎合起轮奸的性交活动`);
      }
      await era.printAndWait(
        `上下的穴口都忘记何为廉耻那般地，榨取着${marriage_name(cid)}们的精液……`,
      );
      if (chara(cid).chara.私处封印 == 1 || chara(cid).chara.男人 == 1) {
        era.print(`肛门、性交、口交、精液经验+${y + 5}`);
        // EXP[0] + = y + 5（变量语义：EXP 族，(cid)[0] +）
        era.add(`exp:${cid}:0`, y + 5);
        // EXP[5] + = y + 5（变量语义：EXP 族，(cid)[5] +）
        era.add(`exp:${cid}:5`, y + 5);
        // EXP[22] + = y + 5（变量语义：EXP 族，(cid)[22] +）
        era.add(`exp:${cid}:22`, y + 5);
        // EXP[20] + = y + 5（变量语义：EXP 族，(cid)[20] +）
        era.add(`exp:${cid}:20`, y + 5);
        era.print(
          `${clitoris_word(cid)}、乳房、肛门宝珠+${chara(cid).chara.结婚爱情 * y + 5}`,
        );
        // JUEL:cid[0] + = (CFLAG:cid[602] * y + 5)（变量语义：JUEL 族，cid[0] +）
        era.add(`juel:${cid}:0`, chara(cid).chara.结婚爱情 * y + 5);
        // JUEL:cid[14] + = (CFLAG:cid[602] * y + 5)（变量语义：JUEL 族，cid[14] +）
        era.add(`juel:${cid}:14`, chara(cid).chara.结婚爱情 * y + 5);
        // JUEL:cid[2] + = (CFLAG:cid[602] * y + 5)（变量语义：JUEL 族，cid[2] +）
        era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * y + 5);
      } else {
        era.print(`私处、肛门、性交、口交、精液经验+${y}`);
        // EXP[0] + = y（变量语义：EXP 族，(cid)[0] +）
        era.add(`exp:${cid}:0`, y);
        // EXP[1] + = y（变量语义：EXP 族，(cid)[1] +）
        era.add(`exp:${cid}:1`, y);
        // EXP[5] + = y（变量语义：EXP 族，(cid)[5] +）
        era.add(`exp:${cid}:5`, y);
        // EXP[22] + = y（变量语义：EXP 族，(cid)[22] +）
        era.add(`exp:${cid}:22`, y);
        // EXP[20] + = y（变量语义：EXP 族，(cid)[20] +）
        era.add(`exp:${cid}:20`, y);
        // CFLAG[107] + = y（变量语义：CFLAG 族，(cid)[107] +）
        era.add(`cflag:${cid}:107`, y);
        era.print(
          `${clitoris_word(cid)}、乳房、私处、肛门宝珠+${chara(cid).chara.结婚爱情 * y}`,
        );
        // JUEL:cid[0] + = (CFLAG:cid[602] * y)（变量语义：JUEL 族，cid[0] +）
        era.add(`juel:${cid}:0`, chara(cid).chara.结婚爱情 * y);
        // JUEL:cid[14] + = (CFLAG:cid[602] * y)（变量语义：JUEL 族，cid[14] +）
        era.add(`juel:${cid}:14`, chara(cid).chara.结婚爱情 * y);
        // JUEL:cid[2] + = (CFLAG:cid[602] * y)（变量语义：JUEL 族，cid[2] +）
        era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * y);
        // JUEL:cid[1] + = (CFLAG:cid[602] * y)（变量语义：JUEL 族，cid[1] +）
        era.add(`juel:${cid}:1`, chara(cid).chara.结婚爱情 * y);
      }
      era.print(
        `屈服、欲情、恭顺、耻情宝珠+${chara(cid).chara.结婚爱情 * 15 * y + 5}`,
      );
      // JUEL:cid[6] + = (CFLAG:cid[602] * 25 * y + 5 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 25 * y + 5);
      // JUEL:cid[5] + = (CFLAG:cid[602] * 25 * y + 5 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 25 * y + 5);
      // JUEL:cid[4] + = (CFLAG:cid[602] * 25 * y + 5 )（变量语义：JUEL 族，cid[4] +）
      era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 25 * y + 5);
      // JUEL:cid[8] + = (CFLAG:cid[602] * 25 * y + 5 )（变量语义：JUEL 族，cid[8] +）
      era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 25 * y + 5);
      era.print(`苦痛宝珠+${chara(cid).system.顺从 * y * 50 + 10}`);
      // JUEL:cid[9] + = (ABL:cid[10] * y * 50 + 10 )（变量语义：JUEL 族，cid[9] +）
      era.add(`juel:${cid}:9`, chara(cid).system.顺从 * y * 50 + 10);
      era.print(`绝顶、异常、被虐经验+${Math.trunc((y * 3) / 2)}`);
      // EXP:cid[2] + = Math.trunc(y * 3 / 2)（变量语义：EXP 族，cid[2] +）
      era.add(`exp:${cid}:2`, Math.trunc((y * 3) / 2));
      // EXP:cid[50] + = Math.trunc(y * 3 / 2)（变量语义：EXP 族，cid[50] +）
      era.add(`exp:${cid}:50`, Math.trunc((y * 3) / 2));
      // EXP:cid[30] + = Math.trunc(y * 3 / 2)（变量语义：EXP 族，cid[30] +）
      era.add(`exp:${cid}:30`, Math.trunc((y * 3) / 2));
    } else {
      await era.printAndWait(
        `${name_of(cid)}一闻到${marriage_name(cid)}的肉棒味道就发情了`,
      );
      await era.printAndWait(
        `眼神迷离饥渴地左右吸吮着，迫不及待地侍奉着复数${marriage_name(cid)}们的肉棒……`,
      );
      await era.printAndWait(
        `${name_of(cid)}沐浴在${marriage_name(cid)}的精液里感到了爱意。`,
      );
      era.print(`口交、精液经验+${y}`);
      // EXP[22] + = y（变量语义：EXP 族，(cid)[22] +）
      era.add(`exp:${cid}:22`, y);
      // EXP[20] + = y（变量语义：EXP 族，(cid)[20] +）
      era.add(`exp:${cid}:20`, y);

      era.print(
        `屈服、欲情、恭顺、耻情宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
      );
      // JUEL:cid[6] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[5] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[4] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[4] +）
      era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[8] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[8] +）
      era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      era.print(
        `${clitoris_word(cid)}、乳房宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
      );
      // JUEL:cid[0] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[0] +）
      era.add(`juel:${cid}:0`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[14] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[14] +）
      era.add(`juel:${cid}:14`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      era.print(`饮精绝顶, 异常、被虐经验+${Math.trunc(y / 2)}`);
      // EXP:cid[8] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[8] +）
      era.add(`exp:${cid}:8`, Math.trunc(y / 2));
      // EXP:cid[50] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[50] +）
      era.add(`exp:${cid}:50`, Math.trunc(y / 2));
      // EXP:cid[30] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[30] +）
      era.add(`exp:${cid}:30`, Math.trunc(y / 2));
    }
  } else if (chara(cid).train.性交中毒 >= 1) {
    y = chara(cid).system.欲望 + chara(cid).train.性交中毒;
    await era.printAndWait(
      `数量众多的${marriage_name(cid)}轮奸着${name_of(cid)}……`,
    );
    era.print(
      pick(
        [
          `${name_of(cid)}根本分不清楚插入身体里或者嘴里的是不是丈夫还是其他人的肉棒`,
          `${marriage_name(cid)}们包围着${name_of(cid)}，像是不知停歇的马达那样耸动着胯部`,
          `身上所有能用来性交的地方，全都被${marriage_name(cid)}的肉棒侵犯`,
        ],
        rand,
      ),
    );
    era.print(
      pick(
        [
          `上下的穴口被不停灌注着精液后，又被其他人的肉棒堵的满满的`,
          `一股股浓浊的${marriage_name(cid)}精液不停地灌入${name_of(cid)}的腹中`,
        ],
        rand,
      ),
    );
    if (chara(cid).chara.私处封印 == 1 || chara(cid).chara.男人 == 1) {
      await era.printAndWait(
        `在轮番交替的性交中，${name_of(cid)}的肛门几乎被操到几乎无法合拢`,
      );
      await era.printAndWait(
        `${name_of(cid)}沈醉在被${marriage_name(cid)}们轮奸的喜悦之中了……`,
      );
      era.print(`肛门、口交、性交、精液经验+${y}`);
      // EXP[1] + = y（变量语义：EXP 族，(cid)[1] +）
      era.add(`exp:${cid}:1`, y);
      era.print(
        `${clitoris_word(cid)}、乳房、肛门宝珠+${chara(cid).chara.结婚爱情 * y + 10}`,
      );
      // JUEL:cid[2] + = (CFLAG:cid[602] * y + 10)（变量语义：JUEL 族，cid[2] +）
      era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * y + 10);
    } else {
      await era.printAndWait(
        `在轮番交替的性交中，${name_of(cid)}的小穴几乎被操到几乎无法合拢`,
      );
      await era.printAndWait(
        `${name_of(cid)}沈醉在被${marriage_name(cid)}们轮奸的喜悦之中了……`,
      );
      era.print(`私处、口交、性交、精液经验+${y}`);
      // EXP[0] + = y（变量语义：EXP 族，(cid)[0] +）
      era.add(`exp:${cid}:0`, y);
      // CFLAG[107] + = y（变量语义：CFLAG 族，(cid)[107] +）
      era.add(`cflag:${cid}:107`, y);
      era.print(
        `${clitoris_word(cid)}、乳房、私处宝珠+${chara(cid).chara.结婚爱情 * y + 10}`,
      );
      // JUEL:cid[1] + = (CFLAG:cid[602] * y + 10)（变量语义：JUEL 族，cid[1] +）
      era.add(`juel:${cid}:1`, chara(cid).chara.结婚爱情 * y + 10);
    }
    // EXP[22] + = y（变量语义：EXP 族，(cid)[22] +）
    era.add(`exp:${cid}:22`, y);
    // EXP[5] + = y（变量语义：EXP 族，(cid)[5] +）
    era.add(`exp:${cid}:5`, y);
    // EXP[20] + = y（变量语义：EXP 族，(cid)[20] +）
    era.add(`exp:${cid}:20`, y);
    // JUEL:cid[0] + = (CFLAG:cid[602] * y + 10)（变量语义：JUEL 族，cid[0] +）
    era.add(`juel:${cid}:0`, chara(cid).chara.结婚爱情 * y + 10);
    // JUEL:cid[14] + = (CFLAG:cid[602] * y + 10)（变量语义：JUEL 族，cid[14] +）
    era.add(`juel:${cid}:14`, chara(cid).chara.结婚爱情 * y + 10);

    era.print(
      `屈服、欲情、恭顺、耻情宝珠+${chara(cid).chara.结婚爱情 * 20 * y + 10}`,
    );
    // JUEL:cid[6] + = (CFLAG:cid[602] * 20 * y + 10 )（变量语义：JUEL 族，cid[6] +）
    era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 20 * y + 10);
    // JUEL:cid[5] + = (CFLAG:cid[602] * 20 * y + 10 )（变量语义：JUEL 族，cid[5] +）
    era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 20 * y + 10);
    // JUEL:cid[4] + = (CFLAG:cid[602] * 20 * y + 10 )（变量语义：JUEL 族，cid[4] +）
    era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 20 * y + 10);
    // JUEL:cid[8] + = (CFLAG:cid[602] * 20 * y + 10 )（变量语义：JUEL 族，cid[8] +）
    era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 20 * y + 10);
    era.print(`绝顶经验+${Math.trunc(y / 2)}`);
    // EXP:cid[2] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[2] +）
    era.add(`exp:${cid}:2`, Math.trunc(y / 2));
    await era.printAndWait(`异常、被虐经验+${y}`);
    // EXP:cid[50] + = y（变量语义：EXP 族，cid[50] +）
    era.add(`exp:${cid}:50`, y);
    // EXP:cid[30] + = y（变量语义：EXP 族，cid[30] +）
    era.add(`exp:${cid}:30`, y);
  } else {
    if (rand(2)) {
      await era.printAndWait(
        `${name_of(cid)}作为${marriage_name(cid)}的妻子，被强迫进行着精液处理的服务。`,
      );
      era.print(`口交、精液经验+${y}`);
      // EXP[22] + = y（变量语义：EXP 族，(cid)[22] +）
      era.add(`exp:${cid}:22`, y);
      // EXP[20] + = y（变量语义：EXP 族，(cid)[20] +）
      era.add(`exp:${cid}:20`, y);
    } else {
      await era.printAndWait(
        `${name_of(cid)}被${marriage_name(cid)}压在地板上侵犯，强制履行着夫妻的义务。`,
      );
      if (chara(cid).chara.男人) {
        era.print(`肛门、性交、精液经验+${y}`);
        // EXP[1] + = y（变量语义：EXP 族，(cid)[1] +）
        era.add(`exp:${cid}:1`, y);
      } else {
        era.print(`私处、性交、精液经验+${y}`);
        // EXP[0] + = y（变量语义：EXP 族，(cid)[0] +）
        era.add(`exp:${cid}:0`, y);
      }
      // EXP[5] + = y（变量语义：EXP 族，(cid)[5] +）
      era.add(`exp:${cid}:5`, y);
      // EXP[20] + = y（变量语义：EXP 族，(cid)[20] +）
      era.add(`exp:${cid}:20`, y);
    }

    era.print(
      `屈服、欲情、恭顺、耻情宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`,
    );
    // JUEL:cid[6] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[6] +）
    era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[5] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[5] +）
    era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[4] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[4] +）
    era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[8] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[8] +）
    era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  }
  await era.waitAnyKey();
  return y;
}

// slime_marriage_day,cid
//
async function slime_marriage_day(cid, y = 1) {
  await era.printAndWait(`${name_of(cid)}和${marriage_name(cid)}一同生活着。`);

  await era.printAndWait(
    `${marriage_name(cid)}在${she(cid)}身上所有能进入的洞口里来回蠕动着……`,
  );
  if (chara(cid).system.欲望 >= 3) {
    await era.printAndWait(`${name_of(cid)}情不自禁的自慰了起来……`);
  }
  era.print(
    `屈服、欲情、恭顺、耻情宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`,
  );
  // JUEL:cid[6] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[6] +）
  era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  // JUEL:cid[5] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[5] +）
  era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  // JUEL:cid[4] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[4] +）
  era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  // JUEL:cid[8] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[8] +）
  era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  era.print(
    `${clitoris_word(cid)}、乳房、肛门宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`,
  );
  // JUEL:cid[0] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[0] +）
  era.add(`juel:${cid}:0`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  // JUEL:cid[14] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[14] +）
  era.add(`juel:${cid}:14`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  // JUEL:cid[2] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[2] +）
  era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * 10 * y + 10);

  era.print(`绝顶经验+${Math.trunc(y / 2)}`);
  // EXP:cid[2] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[2] +）
  era.add(`exp:${cid}:2`, Math.trunc(y / 2));
  if (chara(cid).system.欲望 >= 3) {
    era.print(`自慰经验+${y}`);
  }
  if (chara(cid).system.欲望 >= 3) {
    // EXP:cid[10] + = y（变量语义：EXP 族，cid[10] +）
    era.add(`exp:${cid}:10`, y);
  }
  await era.printAndWait(`异常、被虐经验+${y}`);
  // EXP:cid[50] + = y（变量语义：EXP 族，cid[50] +）
  era.add(`exp:${cid}:50`, y);
  // EXP:cid[30] + = y（变量语义：EXP 族，cid[30] +）
  era.add(`exp:${cid}:30`, y);

  return y;
}

// insect_marriage_day,cid
//
async function insect_marriage_day(cid, y = 1, rand = default_rand) {
  await era.printAndWait(`${name_of(cid)}和${marriage_name(cid)}一同生活着。`);

  if (chara(cid).chara.处女 == 0 && chara(cid).chara.男人 == 0) {
    if (
      rand(10) == 0 &&
      chara(cid).system.欲望 >= 5 &&
      chara(cid).chara.妊娠 == 0 &&
      chara(cid).chara.母乳体质 == 0
    ) {
      era.print(
        `今天的${marriage_name(cid)}似乎不太一样，在${name_of(cid)}的子宫肠道里产下大量的卵`,
      );
      era.print(`不一会${name_of(cid)}的肚子迅速的鼓了涨起来……`);
      era.print(
        `随着四散的尿液，百十只${marriage_name(cid)}幼虫从${name_of(cid)}的阴道和肛门里喷射出来……`,
      );
      await era.printAndWait(
        `被折磨一天的${name_of(cid)}被${marriage_name(cid)}改造的肉体开始分泌乳汁……`,
      );
      era.print(
        `欲情、屈服、耻情、苦痛、恐怖宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
      );
      // JUEL:cid[5] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[6] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[8] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[8] +）
      era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[9] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[9] +）
      era.add(`juel:${cid}:9`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[10] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[10] +）
      era.add(`juel:${cid}:10`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      era.print(
        `${clitoris_word(cid)}、乳房、私处、肛门宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
      );
      // JUEL:cid[0] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[0] +）
      era.add(`juel:${cid}:0`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[14] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[14] +）
      era.add(`juel:${cid}:14`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[1] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[1] +）
      era.add(`juel:${cid}:1`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[2] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[2] +）
      era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      await era.printAndWait(`私处、肛门、异常、被虐经验+${y}`);
      // EXP:cid[1] + = y（变量语义：EXP 族，cid[1] +）
      era.add(`exp:${cid}:1`, y);
      // EXP:cid[0] + = y（变量语义：EXP 族，cid[0] +）
      era.add(`exp:${cid}:0`, y);
      // EXP:cid[50] + = y（变量语义：EXP 族，cid[50] +）
      era.add(`exp:${cid}:50`, y);
      // EXP:cid[30] + = y（变量语义：EXP 族，cid[30] +）
      era.add(`exp:${cid}:30`, y);
      era.print(`${name_of(cid)} 获得【${talent_name(130)}】`);
      era.print(`${name_of(cid)} 获得【${talent_name(190)}】`);
      await era.printAndWait(`${name_of(cid)} 获得【${talent_name(191)}】`);
      // TALENT:cid[130]  = 1（变量语义：TALENT 族，cid[130]）
      chara(cid).chara.母乳体质 = 1;
      // TALENT:cid[190]  = 1（变量语义：TALENT 族，cid[190]）
      era.set(`talent:${cid}:190`, 1);
      // TALENT:cid[191]  = 1（变量语义：TALENT 族，cid[191]）
      era.set(`talent:${cid}:191`, 1);
    } else if (
      rand(5) == 0 &&
      chara(cid).system.欲望 >= 5 &&
      chara(cid).chara.妊娠 == 0 &&
      chara(cid).chara.母乳体质 == 1 &&
      chara(cid).chara.母性 == 0
    ) {
      era.print(
        `赤裸着身体挺着巨大肚子正在打扫城堡的${name_of(cid)}突然双腿颤抖着扶着扫帚呻吟着……`,
      );
      era.print(
        `尿液和乳汁四散飞溅，百余只${marriage_name(cid)}幼虫从${name_of(cid)}的阴道和肛门里喷射出来。「啊～～，真不乖，那么快出来了……」`,
      );
      await era.printAndWait(
        `良久，已经习惯多次产下${marriage_name(cid)}幼虫的${name_of(cid)}用慈爱的目光看着一地的孩子们，「哎，又要重新打扫了。」`,
      );
      era.print(
        `欲情、屈服、耻情、苦痛、恐怖宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
      );
      // JUEL:cid[5] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[6] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[8] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[8] +）
      era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[9] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[9] +）
      era.add(`juel:${cid}:9`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[10] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[10] +）
      era.add(`juel:${cid}:10`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      era.print(
        `${clitoris_word(cid)}、乳房、私处、肛门宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
      );
      // JUEL:cid[0] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[0] +）
      era.add(`juel:${cid}:0`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[14] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[14] +）
      era.add(`juel:${cid}:14`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[1] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[1] +）
      era.add(`juel:${cid}:1`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[2] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[2] +）
      era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      await era.printAndWait(`私处、肛门、异常、被虐经验+${y}`);
      // EXP:cid[1] + = y（变量语义：EXP 族，cid[1] +）
      era.add(`exp:${cid}:1`, y);
      // EXP:cid[0] + = y（变量语义：EXP 族，cid[0] +）
      era.add(`exp:${cid}:0`, y);
      // EXP:cid[50] + = y（变量语义：EXP 族，cid[50] +）
      era.add(`exp:${cid}:50`, y);
      // EXP:cid[30] + = y（变量语义：EXP 族，cid[30] +）
      era.add(`exp:${cid}:30`, y);
      era.print(`${name_of(cid)} 获得【${talent_name(155)}】`);
      // TALENT:cid[155]  = 1（变量语义：TALENT 族，cid[155]）
      chara(cid).chara.母性 = 1;
    } else if (
      rand(5) <= 1 &&
      chara(cid).system.欲望 >= 5 &&
      chara(cid).chara.妊娠 == 0 &&
      chara(cid).chara.母性 == 1 &&
      chara(cid).chara.母乳体质 == 1 &&
      chara(cid).system.欲望 <= 9
    ) {
      era.print(
        `你无语地看着总是赤裸着身体在你面前表演《${marriage_name(cid)}出产秀》的 ${name_of(cid)}`,
      );
      era.print(`尿液，乳汁，肠液流了一地，幼虫正在吸食着一切……`);
      era.print(
        `「魔王大人，好像食物不够啊，请您赏孩子一点」说完就给魔王做起了口舌侍奉……`,
      );
      era.print(`${name_of(cid)}对你的好感度上升了 300`);
      await era.printAndWait(
        `${name_of(cid)}为了获得更多的体液，出去捕食了……`,
      );
      // CFLAG:cid[2] + = 300（变量语义：CFLAG 族，cid[2] +）
      chara(cid).chara.好感度 += 300;

      if (
        chara(cid).system.欲望 >= 5 &&
        obedience_points(cid) >= power(2, chara(cid).system.欲望 - 4) * 10000
      ) {
        // JUEL:cid[5] - = (power(2,(ABL:cid[11] - 4)) * 10000)（变量语义：JUEL 族，cid[5] -）
        era.add(
          `juel:${cid}:5`,
          -(power(2, chara(cid).system.欲望 - 4) * 10000),
        );
        // ABL:cid[11] + = 1（变量语义：ABL 族，cid[11] +）
        chara(cid).system.欲望 += 1;
        await era.printAndWait(`${name_of(cid)}欲望等级+1`);
        await era.printAndWait(
          `欲情宝珠减少${power(2, chara(cid).system.欲望 - 4) * 10000}`,
        );
      }
      y += chara(cid).system.欲望;
      era.print(`侍奉快乐经验、卖淫经验+${y * 10}`);
      // EXP:cid[21] + = y * 10（变量语义：EXP 族，cid[21] +）
      era.add(`exp:${cid}:21`, y * 10);
      // EXP:cid[74] + = y * 10（变量语义：EXP 族，cid[74] +）
      era.add(`exp:${cid}:74`, y * 10);
      era.print(
        `欲情、屈服、耻情、苦痛、恐怖宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
      );
      // JUEL:cid[5] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[6] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[8] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[8] +）
      era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[9] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[9] +）
      era.add(`juel:${cid}:9`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[10] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[10] +）
      era.add(`juel:${cid}:10`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      era.print(
        `${clitoris_word(cid)}、乳房、私处、肛门宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
      );
      // JUEL:cid[0] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[0] +）
      era.add(`juel:${cid}:0`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[14] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[14] +）
      era.add(`juel:${cid}:14`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[1] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[1] +）
      era.add(`juel:${cid}:1`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[2] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[2] +）
      era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      await era.printAndWait(`私处、肛门、异常、被虐经验+${y}`);
      // EXP:cid[1] + = y（变量语义：EXP 族，cid[1] +）
      era.add(`exp:${cid}:1`, y);
      // EXP:cid[0] + = y（变量语义：EXP 族，cid[0] +）
      era.add(`exp:${cid}:0`, y);
      // EXP:cid[50] + = y（变量语义：EXP 族，cid[50] +）
      era.add(`exp:${cid}:50`, y);
      // EXP:cid[30] + = y（变量语义：EXP 族，cid[30] +）
      era.add(`exp:${cid}:30`, y);
      if (chara(cid).system.欲望 >= 8 && chara(cid).dungeon.妓女 == 0) {
        await era.printAndWait(
          `经常勾引男性和女性获得体液的${name_of(cid)}成为一出色的妓女，获得【${talent_name(180)}】`,
        );
      }
      if (chara(cid).system.欲望 >= 8 && chara(cid).dungeon.妓女 == 0) {
        // TALENT:cid[180]  = 1（变量语义：TALENT 族，cid[180]）
        era.set(`talent:${cid}:180`, 1);
      }

      if (chara(cid).system.欲望 >= 9 && chara(cid).dungeon.倾城 == 0) {
        if (
          chara(cid).dungeon.私处产卵 == 1 ||
          chara(cid).dungeon.直肠产卵 == 1 ||
          chara(cid).stronghold.蠕虫 == 1 ||
          chara(cid).stronghold.蠕虫 == 1
        ) {
          await era.printAndWait(
            `${name_of(cid)} 发现寄生在两穴的孩子影响到体液获取，只能清除了自己的寄生状态……`,
          );
          if (chara(cid).dungeon.私处产卵 == 1) {
            await era.printAndWait(
              `${name_of(cid)}失去【${talent_name(190)}】`,
            );
          }
          if (chara(cid).dungeon.直肠产卵 == 1) {
            await era.printAndWait(
              `${name_of(cid)}失去【${talent_name(191)}】`,
            );
          }
          if (chara(cid).stronghold.蠕虫 == 1) {
            await era.printAndWait(
              `${name_of(cid)}失去【${talent_name(192)}】`,
            );
          }
          if (chara(cid).dungeon.肛门虫 == 1) {
            await era.printAndWait(
              `${name_of(cid)}失去【${talent_name(193)}】`,
            );
          }
          if (chara(cid).dungeon.私处产卵 == 1) {
            // TALENT:cid[190]  = 0（变量语义：TALENT 族，cid[190]）
            era.set(`talent:${cid}:190`, 0);
          }
          if (chara(cid).dungeon.直肠产卵 == 1) {
            // TALENT:cid[191]  = 0（变量语义：TALENT 族，cid[191]）
            era.set(`talent:${cid}:191`, 0);
          }
          if (chara(cid).stronghold.蠕虫 == 1) {
            // TALENT:cid[192]  = 0（变量语义：TALENT 族，cid[192]）
            chara(cid).stronghold.蠕虫 = 0;
          }
          if (chara(cid).dungeon.肛门虫 == 1) {
            // TALENT:cid[193]  = 0（变量语义：TALENT 族，cid[193]）
            era.set(`talent:${cid}:193`, 0);
          }
        }

        await era.printAndWait(
          `为了获得更多体液，${name_of(cid)}精心打扮自己，完美地展示了自己淫荡的模样，获得【${talent_name(181)}】`,
        );
        // TALENT:cid[181]  = 1（变量语义：TALENT 族，cid[181]）
        era.set(`talent:${cid}:181`, 1);
      }

      if (chara(cid).system.欲望 == 10 && chara(cid).dungeon.巧言 == 0) {
        await era.printAndWait(
          `妓女工作让${name_of(cid)}懂得如何说得更多顾客并且如何呻吟来激发对方更深层的欲望，获得【${talent_name(182)}】`,
        );
      }
      if (chara(cid).system.欲望 == 10 && chara(cid).dungeon.巧言 == 0) {
        // TALENT:cid[182]  = 1（变量语义：TALENT 族，cid[182]）
        era.set(`talent:${cid}:182`, 1);
      }
    } else if (
      rand(5) <= 2 &&
      chara(cid).system.欲望 == 10 &&
      chara(cid).chara.妊娠 == 0 &&
      chara(cid).chara.母性 == 1 &&
      chara(cid).chara.母乳体质 == 1 &&
      chara(cid).dungeon.妓女 == 1 &&
      chara(cid).dungeon.倾城 == 1 &&
      chara(cid).dungeon.巧言 == 1 &&
      (chara(cid).dungeon.歌姫 == 0 ||
        chara(cid).dungeon.舞姫 == 0 ||
        chara(cid).dungeon.魅力 == 0 ||
        chara(cid).dungeon.高人气 == 0)
    ) {
      era.print(
        `为了获得更优质的体液，吸引强大的魔族注意${name_of(cid)}开始学习黑暗艺术……`,
      );
      y += chara(cid).train.卖淫中毒 + chara(cid).system.欲望;

      era.print(
        `《如何利用高潮唱歌技巧大全》《跳跃与体液喷射》《自慰舞蹈精选》`,
      );
      await era.printAndWait(
        `《叫床，潮喷，灌肠，歌舞融合法则》《肉体极限与道具》奇怪的知识习得了……`,
      );

      if (chara(cid).dungeon.魅力 == 0 && chara(cid).train.卖淫中毒 >= 6) {
        await era.printAndWait(
          `舞蹈与歌唱学习让${name_of(cid)}更有气质了，${name_of(cid)}获得【${talent_name(113)}】`,
        );
      }
      if (chara(cid).dungeon.魅力 == 0 && chara(cid).train.卖淫中毒 >= 6) {
        // TALENT:cid[113]  = 0（变量语义：TALENT 族，cid[113]）
        era.set(`talent:${cid}:113`, 0);
      }
      if (chara(cid).dungeon.高人气 == 0 && chara(cid).train.卖淫中毒 >= 8) {
        await era.printAndWait(
          `淫贱与大胆的歌舞表演，让${name_of(cid)}获得更多人的关注，${name_of(cid)}获得【${talent_name(126)}】`,
        );
      }
      if (chara(cid).dungeon.高人气 == 0 && chara(cid).train.卖淫中毒 >= 8) {
        // TALENT:cid[126]  = 1（变量语义：TALENT 族，cid[126]）
        era.set(`talent:${cid}:126`, 1);
      }
      if (chara(cid).dungeon.歌姫 == 0 && chara(cid).train.卖淫中毒 == 10) {
        await era.printAndWait(
          `长久的学习与实践后${name_of(cid)}已经可以在灌肠喷射带来的绝顶高潮中完美的表演歌唱了，${name_of(cid)}获得【${talent_name(185)}】`,
        );
      }
      if (chara(cid).dungeon.歌姫 == 0) {
        // TALENT:cid[185]  = 1（变量语义：TALENT 族，cid[185]）
        era.set(`talent:${cid}:185`, 1);
      }

      if (chara(cid).dungeon.舞姫 == 0 && chara(cid).train.卖淫中毒 == 10) {
        era.print(
          `${name_of(cid)}在舞台上表演曼妙优美的舞姿，旋转跳跃中挥洒出乳汁，肠液，尿液与潮喷液构成的美妙4重绝顶，`,
        );
      }
      if (chara(cid).dungeon.舞姫 == 0 && chara(cid).train.卖淫中毒 == 10) {
        await era.printAndWait(
          `观众们集体鼓掌，并争先恐后给${name_of(cid)}的身体上涂满浓臭的精液或尿液，${name_of(cid)}获得【${talent_name(186)}】`,
        );
      }
      if (chara(cid).dungeon.舞姫 == 0 && chara(cid).train.卖淫中毒 == 10) {
        // TALENT:cid[186]  = 1（变量语义：TALENT 族，cid[186]）
        era.set(`talent:${cid}:186`, 1);
      }

      await era.printAndWait(`卖淫经验+ ${y * 10}`);
      // EXP:cid[74] + = y * 10（变量语义：EXP 族，cid[74] +）
      era.add(`exp:${cid}:74`, y * 10);
      era.print(
        `欲情、屈服、耻情、苦痛、恐怖宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
      );
      // JUEL:cid[5] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[6] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[8] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[8] +）
      era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[9] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[9] +）
      era.add(`juel:${cid}:9`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[10] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[10] +）
      era.add(`juel:${cid}:10`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      era.print(
        `${clitoris_word(cid)}、乳房、私处、肛门宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
      );
      // JUEL:cid[0] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[0] +）
      era.add(`juel:${cid}:0`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[14] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[14] +）
      era.add(`juel:${cid}:14`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[1] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[1] +）
      era.add(`juel:${cid}:1`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[2] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[2] +）
      era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * 5 * y + 5);

      if (
        chara(cid).train.卖淫中毒 <= 9 &&
        desire_points(cid) >= power(2, chara(cid).train.卖淫中毒) * 1500 &&
        obedience_points(cid) >= power(2, chara(cid).train.卖淫中毒) * 2000 &&
        submission_points(cid) >= power(2, chara(cid).train.卖淫中毒) * 1000 &&
        chara(cid).dungeon.卖淫经验 >= power(2, chara(cid).train.卖淫中毒) * 20
      ) {
        // JUEL:cid[4] - = (power(2,(ABL:cid[37])) * 1500)（变量语义：JUEL 族，cid[4] -）
        era.add(`juel:${cid}:4`, -(power(2, chara(cid).train.卖淫中毒) * 1500));
        // JUEL:cid[5] - = (power(2,(ABL:cid[37])) * 2000)（变量语义：JUEL 族，cid[5] -）
        era.add(`juel:${cid}:5`, -(power(2, chara(cid).train.卖淫中毒) * 2000));
        // JUEL:cid[6] - = (power(2,(ABL:cid[37])) * 1000)（变量语义：JUEL 族，cid[6] -）
        era.add(`juel:${cid}:6`, -(power(2, chara(cid).train.卖淫中毒) * 1000));
        // EXP:cid[74] - = (power(2,(ABL:cid[37])) * 20)（变量语义：EXP 族，cid[74] -）
        era.add(`exp:${cid}:74`, -(power(2, chara(cid).train.卖淫中毒) * 20));
        // ABL:cid[37] + = 1（变量语义：ABL 族，cid[37] +）
        chara(cid).train.卖淫中毒 += 1;
        await era.printAndWait(`${name_of(cid)}卖淫等级+1`);
        era.print(`恭顺宝珠减少${power(2, chara(cid).train.卖淫中毒) * 1500}`);
        era.print(`情欲宝珠减少${power(2, chara(cid).train.卖淫中毒) * 2000}`);
        era.print(`情欲宝珠减少${power(2, chara(cid).train.卖淫中毒) * 1000}`);
        await era.printAndWait(
          `卖淫经验减少${power(2, chara(cid).train.卖淫中毒) * 20}`,
        );
      }
      await era.printAndWait(`私处、肛门、异常、被虐经验+${y}`);
      // EXP:cid[1] + = y（变量语义：EXP 族，cid[1] +）
      era.add(`exp:${cid}:1`, y);
      // EXP:cid[0] + = y（变量语义：EXP 族，cid[0] +）
      era.add(`exp:${cid}:0`, y);
      // EXP:cid[50] + = y（变量语义：EXP 族，cid[50] +）
      era.add(`exp:${cid}:50`, y);
      // EXP:cid[30] + = y（变量语义：EXP 族，cid[30] +）
      era.add(`exp:${cid}:30`, y);
    } else if (
      chara(cid).chara.结婚爱情 >= 10 &&
      chara(cid).system.欲望 == 10 &&
      chara(cid).train.卖淫中毒 == 10 &&
      chara(cid).chara.妊娠 == 0 &&
      chara(cid).chara.母性 == 1 &&
      chara(cid).chara.母乳体质 == 1 &&
      chara(cid).dungeon.妓女 == 1 &&
      chara(cid).dungeon.巧言 == 1 &&
      chara(cid).dungeon.歌姫 == 1 &&
      chara(cid).dungeon.舞姫 == 1 &&
      chara(cid).dungeon.倾城 == 1 &&
      chara(cid).dungeon.魅力 == 1 &&
      chara(cid).dungeon.高人气 == 1 &&
      chara(cid).dungeon.苗床 == 0
    ) {
      y += 20;
      await era.printAndWait(
        `万众瞩目的${name_of(cid)}发现自己偏离的当初抚养孩子的本意，决定放弃了一切……`,
      );
      if (chara(cid).dungeon.战士 == 1) {
        // TALENT:cid[200]  = 0（变量语义：TALENT 族，cid[200]）
        era.set(`talent:${cid}:200`, 0);
      }
      if (chara(cid).dungeon.魔法师 == 1) {
        // TALENT:cid[201]  = 0（变量语义：TALENT 族，cid[201]）
        era.set(`talent:${cid}:201`, 0);
      }
      if (chara(cid).dungeon.神官 == 1) {
        // TALENT:cid[202]  = 0（变量语义：TALENT 族，cid[202]）
        era.set(`talent:${cid}:202`, 0);
      }
      if (chara(cid).dungeon.盗贼 == 1) {
        // TALENT:cid[203]  = 0（变量语义：TALENT 族，cid[203]）
        era.set(`talent:${cid}:203`, 0);
      }
      if (chara(cid).dungeon.肉便器 == 1) {
        // TALENT:cid[204]  = 0（变量语义：TALENT 族，cid[204]）
        era.set(`talent:${cid}:204`, 0);
      }
      if (chara(cid).dungeon.骑士 == 1) {
        // TALENT:cid[205]  = 0（变量语义：TALENT 族，cid[205]）
        era.set(`talent:${cid}:205`, 0);
      }
      if (chara(cid).dungeon.巫女 == 1) {
        // TALENT:cid[206]  = 0（变量语义：TALENT 族，cid[206]）
        era.set(`talent:${cid}:206`, 0);
      }
      if (chara(cid).dungeon.忍者 == 1) {
        // TALENT:cid[207]  = 0（变量语义：TALENT 族，cid[207]）
        era.set(`talent:${cid}:207`, 0);
      }
      if (chara(cid).dungeon.弓手 == 1) {
        // TALENT:cid[208]  = 0（变量语义：TALENT 族，cid[208]）
        era.set(`talent:${cid}:208`, 0);
      }
      await era.printAndWait(
        `${name_of(cid)}准备安心的做个母亲……直到魔王的召唤……`,
      );
      if (chara(cid).dungeon.苗床 == 0) {
        // TALENT:cid[209]  = 1（变量语义：TALENT 族，cid[209]）
        era.set(`talent:${cid}:209`, 1);
      }
      await era.printAndWait(`${name_of(cid)}变成了【${talent_name(209)}】`);
      era.print(
        `欲情、屈服、耻情、苦痛、恐怖宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
      );
      // JUEL:cid[5] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[6] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[8] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[8] +）
      era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[9] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[9] +）
      era.add(`juel:${cid}:9`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[10] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[10] +）
      era.add(`juel:${cid}:10`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      era.print(
        `${clitoris_word(cid)}、乳房、私处、肛门宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
      );
      // JUEL:cid[0] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[0] +）
      era.add(`juel:${cid}:0`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[14] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[14] +）
      era.add(`juel:${cid}:14`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[1] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[1] +）
      era.add(`juel:${cid}:1`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[2] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[2] +）
      era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      await era.printAndWait(`私处、肛门、异常、被虐经验+${y}`);
      // EXP:cid[1] + = y（变量语义：EXP 族，cid[1] +）
      era.add(`exp:${cid}:1`, y);
      // EXP:cid[0] + = y（变量语义：EXP 族，cid[0] +）
      era.add(`exp:${cid}:0`, y);
      // EXP:cid[50] + = y（变量语义：EXP 族，cid[50] +）
      era.add(`exp:${cid}:50`, y);
      // EXP:cid[30] + = y（变量语义：EXP 族，cid[30] +）
      era.add(`exp:${cid}:30`, y);
    } else {
      await era.printAndWait(
        `大量的${marriage_name(cid)}附着在${name_of(cid)}的身上`,
      );
      await era.printAndWait(`甚至深入到两穴里蠕动……不停地钻入钻出……`);
      era.print(
        `欲情、屈服、耻情、苦痛、恐怖宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`,
      );
      // JUEL:cid[5] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[6] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[8] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[8] +）
      era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[9] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[9] +）
      era.add(`juel:${cid}:9`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[10] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[10] +）
      era.add(`juel:${cid}:10`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      era.print(
        `${clitoris_word(cid)}、乳房、私处、肛门宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`,
      );
      // JUEL:cid[0] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[0] +）
      era.add(`juel:${cid}:0`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[14] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[14] +）
      era.add(`juel:${cid}:14`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[2] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[2] +）
      era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[1] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[1] +）
      era.add(`juel:${cid}:1`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      await era.printAndWait(`私处、肛门、异常、被虐经验+${y}`);
      // EXP:cid[1] + = y（变量语义：EXP 族，cid[1] +）
      era.add(`exp:${cid}:1`, y);
      // EXP:cid[0] + = y（变量语义：EXP 族，cid[0] +）
      era.add(`exp:${cid}:0`, y);
      // EXP:cid[50] + = y（变量语义：EXP 族，cid[50] +）
      era.add(`exp:${cid}:50`, y);
      // EXP:cid[30] + = y（变量语义：EXP 族，cid[30] +）
      era.add(`exp:${cid}:30`, y);
    }
  } else {
    await era.printAndWait(`${marriage_name(cid)}在肛门里蠕动钻入钻出……`);
    era.print(
      `欲情、屈服、耻情、苦痛、恐怖宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`,
    );
    // JUEL:cid[5] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[5] +）
    era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[6] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[6] +）
    era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[8] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[8] +）
    era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[9] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[9] +）
    era.add(`juel:${cid}:9`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[10] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[10] +）
    era.add(`juel:${cid}:10`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    era.print(
      `${clitoris_word(cid)}、乳房、肛门宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`,
    );
    // JUEL:cid[0] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[0] +）
    era.add(`juel:${cid}:0`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[14] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[14] +）
    era.add(`juel:${cid}:14`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[2] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[2] +）
    era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    await era.printAndWait(`肛门、异常、被虐经验+${y}`);
    // EXP:cid[1] + = y（变量语义：EXP 族，cid[1] +）
    era.add(`exp:${cid}:1`, y);
    // EXP:cid[50] + = y（变量语义：EXP 族，cid[50] +）
    era.add(`exp:${cid}:50`, y);
    // EXP:cid[30] + = y（变量语义：EXP 族，cid[30] +）
    era.add(`exp:${cid}:30`, y);
  }

  return y;
}

// ivy_marriage_day,cid
//
async function ivy_marriage_day(cid, y = 1) {
  await era.printAndWait(`${name_of(cid)}和${marriage_name(cid)}一同生活着。`);

  if (chara(cid).system.欲望 >= 4) {
    era.print(
      `${name_of(cid)} 用爱慕的眼光站在您的身后，一手举着的放满酒水的托盘……`,
    );
    era.print(`当你在宝座上小寐时，后退了几步背靠在一颗魔界植物边上……`);
    era.print(
      `踮着脚翘起了屁股，一手依旧举着托盘，一手把魔界植物的粗大的枝干偷偷送入肛门……`,
    );
    if (chara(cid).chara.男人) {
      era.print(
        `「这里养分多哦」「在魔王大人面前肛交了！」「好粗，要裂开了……好舒服」……`,
      );
    } else {
      era.print(
        `「这里养分多哦」「前面是留给魔王大人的！」「好粗，要裂开了……好舒服」……`,
      );
    }
    era.print(`低声压抑的淫荡呻吟不时地从高潮颤抖的身体中透出……`);
    if (chara(cid).system.侍奉精神 >= 1) {
      y += 2;
      era.print(
        `无法被${marriage_name(cid)}满足的${name_of(cid)}爬倒了你的胯前，伸出舌头舔向你的下体……`,
      );
      if (chara(cid).train.自慰中毒 >= 1) {
        y += 2;
        era.print(`一边给你作着口舌侍奉，一边用手指疯狂自慰着。`);
        era.print(
          `${clitoris_word(cid)}宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`,
        );
        // JUEL:cid[0] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[0] +）
        era.add(`juel:${cid}:0`, chara(cid).chara.结婚爱情 * 10 * y + 10);
        era.print(`口交经验、自慰经验+${y}`);
        // EXP:cid[22] + = y（变量语义：EXP 族，cid[22] +）
        era.add(`exp:${cid}:22`, y);
        // EXP:cid[10] + = y（变量语义：EXP 族，cid[10] +）
        era.add(`exp:${cid}:10`, y);
      } else {
        era.print(`认真的给你作着口舌侍奉……`);
        era.print(`口交经验+${y}`);
        // EXP:cid[22] + = y（变量语义：EXP 族，cid[22] +）
        era.add(`exp:${cid}:22`, y);
      }
      era.print(
        `你被下身的快感弄醒，看见${name_of(cid)}一脸淫荡的样子，忍不住也丢了……`,
      );
      era.print(`${name_of(cid)}把嘴里和自己流出的腥臭体液装入空的杯子……`);
      era.print(`在你的注视下，慢慢的喝了下去……`);
      era.print(`${name_of(cid)} 一边喝着一边高潮绝顶了……`);
      await era.printAndWait(`绝顶经验+${Math.trunc(y / 2)}`);
      // EXP:cid[2] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[2] +）
      era.add(`exp:${cid}:2`, Math.trunc(y / 2));
    }
    await era.printAndWait(
      `${name_of(cid)} 对你的好感提升+100 侍奉快乐+${y * 10}`,
    );
    // CFLAG:cid[2] + = 100（变量语义：CFLAG 族，cid[2] +）
    chara(cid).chara.好感度 += 100;
    // EXP:cid[21] + = y * 10（变量语义：EXP 族，cid[21] +）
    era.add(`exp:${cid}:21`, y * 10);
    era.print(
      `恭顺、欲情、屈服、话术、耻情宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`,
    );
    // JUEL:cid[4] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[4] +）
    era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[5] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[5] +）
    era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[6] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[6] +）
    era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[7] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[7] +）
    era.add(`juel:${cid}:7`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[8] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[8] +）
    era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    await era.printAndWait(`肛门、被虐经验+${y}`);
    // EXP:cid[30] + = y（变量语义：EXP 族，cid[30] +）
    era.add(`exp:${cid}:30`, y);
    // EXP:cid[1] + = y（变量语义：EXP 族，cid[1] +）
    era.add(`exp:${cid}:1`, y);
  } else {
    era.print(
      `你戏谑的看着${name_of(cid)}的四肢被${marriage_name(cid)}的根茎缠住，撅着屁股被固定在地上……`,
    );
    await era.printAndWait(
      `「好痛啊」「为什么又是后面！」「快放开我」……痛苦的喊叫并没有减缓${marriage_name(cid)}的动作`,
    );
    era.print(`恭顺、欲情、屈服宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`);
  }
  era.print(
    `耻情、苦痛、话术、恐怖宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`,
  );
  // JUEL:cid[4] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[4] +）
  era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  // JUEL:cid[5] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[5] +）
  era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  // JUEL:cid[6] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[6] +）
  era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  // JUEL:cid[7] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[7] +）
  era.add(`juel:${cid}:7`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  // JUEL:cid[8] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[8] +）
  era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  // JUEL:cid[9] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[9] +）
  era.add(`juel:${cid}:9`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  // JUEL:cid[10] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[10] +）
  era.add(`juel:${cid}:10`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  era.print(`肛门宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`);
  // JUEL:cid[2] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[2] +）
  era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  await era.printAndWait(`肛门、被虐经验+${y}`);
  // EXP:cid[1] + = y（变量语义：EXP 族，cid[1] +）
  era.add(`exp:${cid}:1`, y);
  // EXP:cid[30] + = y（变量语义：EXP 族，cid[30] +）
  era.add(`exp:${cid}:30`, y);

  return y;
}

// syokusyu_marriage_day,cid
//
async function syokusyu_marriage_day(cid, y = 1) {
  era.print(`${name_of(cid)}和${marriage_name(cid)}一同生活着。`);
  await era.printAndWait(
    `……嘴巴被堵住，只能任凭${marriage_name(cid)}在身上肆虐……`,
  );

  if (
    chara(cid).chara.私处封印 == 1 ||
    (chara(cid).chara.特别服装类型 == 79 &&
      chara(cid).train.着衣状态 & 64 &&
      game.system.着衣系统) ||
    chara(cid).chara.男人 == 1
  ) {
    era.print(
      `${clitoris_word(cid)}、乳房、肛门宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`,
    );
    // JUEL:cid[0] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[0] +）
    era.add(`juel:${cid}:0`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[14] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[14] +）
    era.add(`juel:${cid}:14`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[2] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[2] +）
    era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  } else {
    era.print(
      `${clitoris_word(cid)}、乳房、私处、肛门宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`,
    );
    // JUEL:cid[0] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[0] +）
    era.add(`juel:${cid}:0`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[14] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[14] +）
    era.add(`juel:${cid}:14`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[1] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[1] +）
    era.add(`juel:${cid}:1`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[2] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[2] +）
    era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * 10 * y + 10);

    era.print(`私处经验+${y}`);
    // EXP:cid[0] + = y（变量语义：EXP 族，cid[0] +）
    era.add(`exp:${cid}:0`, y);
  }

  era.print(
    `欲情、屈服、耻情、苦痛、恐怖宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`,
  );
  // JUEL:cid[5] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[5] +）
  era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  // JUEL:cid[6] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[6] +）
  era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  // JUEL:cid[8] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[8] +）
  era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  // JUEL:cid[9] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[9] +）
  era.add(`juel:${cid}:9`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  // JUEL:cid[10] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[10] +）
  era.add(`juel:${cid}:10`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  era.print(`口交、肛门经验+${y}`);
  // EXP:cid[1] + = y（变量语义：EXP 族，cid[1] +）
  era.add(`exp:${cid}:1`, y);
  // EXP:cid[22] + = y（变量语义：EXP 族，cid[22] +）
  era.add(`exp:${cid}:22`, y);
  await era.printAndWait(`触手、被虐经验+${y}`);

  // EXP:cid[55] + = y（变量语义：EXP 族，cid[55] +）
  era.add(`exp:${cid}:55`, y);
  // EXP:cid[30] + = y（变量语义：EXP 族，cid[30] +）
  era.add(`exp:${cid}:30`, y);

  return y;
}

// faily_marriage_day,cid
//
async function faily_marriage_day(cid, y = 1, rand = default_rand) {
  await era.printAndWait(`${name_of(cid)}和${marriage_name(cid)}一同生活着。`);

  await era.printAndWait(`「今天玩点啥呢？塞入哪个玩具好呢？…… 」`);
  y +=
    chara(cid).system.欲望 + chara(cid).system.顺从 + chara(cid).train.卖淫中毒;
  era.print(
    `${clitoris_word(cid)}、恭顺、欲情、屈服、苦痛宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`,
  );
  // JUEL:cid[0] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[0] +）
  era.add(`juel:${cid}:0`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  // JUEL:cid[4] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[4] +）
  era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  // JUEL:cid[5] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[5] +）
  era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  // JUEL:cid[6] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[6] +）
  era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  // JUEL:cid[9] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[9] +）
  era.add(`juel:${cid}:9`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  await era.printAndWait(`肛门、施虐、异常、被虐、绝顶经验+${y}`);
  // EXP:cid[1] + = y（变量语义：EXP 族，cid[1] +）
  era.add(`exp:${cid}:1`, y);
  // EXP:cid[33] + = y（变量语义：EXP 族，cid[33] +）
  era.add(`exp:${cid}:33`, y);
  // EXP:cid[50] + = y（变量语义：EXP 族，cid[50] +）
  era.add(`exp:${cid}:50`, y);
  // EXP:cid[30] + = y（变量语义：EXP 族，cid[30] +）
  era.add(`exp:${cid}:30`, y);
  // EXP:cid[2] + = y（变量语义：EXP 族，cid[2] +）
  era.add(`exp:${cid}:2`, y);
  if (rand(10) == 0) {
    await era.printAndWait(
      `${marriage_name(cid)}对${name_of(cid)}淫荡的身体非常满意，传授给${name_of(cid)}作为调教师的技术……`,
    );
    if (chara(cid).chara.魅惑 == 0) {
      // TALENT:cid[91]  = 1（变量语义：TALENT 族，cid[91]）
      chara(cid).chara.魅惑 = 1;
      await era.printAndWait(`获得了【${talent_name(91)} 】`);
    } else if (chara(cid).dungeon.谜之魅力 == 0) {
      // TALENT:cid[92]  = 1（变量语义：TALENT 族，cid[92]）
      era.set(`talent:${cid}:92`, 1);
      await era.printAndWait(`获得了【${talent_name(92)} 】`);
    } else if (chara(cid).event.威压感 == 0) {
      // TALENT:cid[93]  = 1（变量语义：TALENT 族，cid[93]）
      chara(cid).event.威压感 = 1;
      await era.printAndWait(`获得了【${talent_name(93)} 】`);
    } else {
      await era.printAndWait(
        `但是${name_of(cid)}已经是个出色的调教师了……试试勾引个实验品吧……`,
      );

      if (chara(cid).dungeon.魅力 == 1) {
        y += 1;
      }
      if (chara(cid).dungeon.高人气 == 1) {
        y += 1;
      }
      if (chara(cid).dungeon.妓女 == 1) {
        y += 1;
      }
      if (chara(cid).dungeon.倾城 == 1) {
        y += 1;
      }
      if (chara(cid).dungeon.巧言 == 1) {
        y += 1;
      }
      if (has_regular_customer(cid) == 1) {
        y += 1;
      }
      if (chara(cid).dungeon.歌姫 == 1) {
        y += 1;
      }
      if (chara(cid).dungeon.舞姫 == 1) {
        y += 1;
      }
      await era.printAndWait(`话术+${chara(cid).chara.结婚爱情 * 10 * y + 10}`);
      await era.printAndWait(`卖淫经验+${y * 10}`);
      // JUEL:cid[7] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[7] +）
      era.add(`juel:${cid}:7`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // EXP:cid[74] + = y * 10（变量语义：EXP 族，cid[74] +）
      era.add(`exp:${cid}:74`, y * 10);

      if (
        chara(cid).train.卖淫中毒 >= 4 &&
        chara(cid).system.欲望 >= 3 &&
        chara(cid).dungeon.妓女 == 0
      ) {
        await era.printAndWait(
          `沉迷于在勾引试验品的${name_of(cid)} 更加堕落了，${name_of(cid)}获得【${talent_name(180)}】`,
        );
      }
      if (
        chara(cid).train.卖淫中毒 >= 4 &&
        chara(cid).system.欲望 >= 4 &&
        chara(cid).dungeon.妓女 == 0
      ) {
        // TALENT:cid[180]  = 1（变量语义：TALENT 族，cid[180]）
        era.set(`talent:${cid}:180`, 1);
      }

      if (
        chara(cid).train.卖淫中毒 >= 4 &&
        chara(cid).system.欲望 >= 4 &&
        chara(cid).dungeon.倾城 == 0
      ) {
        await era.printAndWait(
          `${name_of(cid)}精心打扮自己，完美地展示了自己淫荡的模样，${name_of(cid)}获得【${talent_name(181)}】`,
        );
      }
      if (
        chara(cid).train.卖淫中毒 >= 4 &&
        chara(cid).system.欲望 >= 4 &&
        chara(cid).dungeon.倾城 == 0
      ) {
        // TALENT:cid[181]  = 1（变量语义：TALENT 族，cid[181]）
        era.set(`talent:${cid}:181`, 1);
      }

      if (
        chara(cid).train.卖淫中毒 >= 5 &&
        chara(cid).system.欲望 >= 4 &&
        chara(cid).dungeon.倾城 == 0
      ) {
        await era.printAndWait(
          `${name_of(cid)}作为妓女的技术又更进一步，${name_of(cid)}获得【${talent_name(181)}】`,
        );
      }
      if (
        chara(cid).train.卖淫中毒 >= 4 &&
        chara(cid).system.欲望 >= 4 &&
        chara(cid).dungeon.倾城 == 0
      ) {
        // TALENT:cid[181]  = 1（变量语义：TALENT 族，cid[181]）
        era.set(`talent:${cid}:181`, 1);
      }

      if (
        chara(cid).train.卖淫中毒 >= 5 &&
        chara(cid).system.欲望 >= 5 &&
        chara(cid).chara.处女 == 0 &&
        chara(cid).chara.男人 == 0
      ) {
        era.print(`${name_of(cid)} 在${marriage_name(cid)}的特殊藏书馆中学习`);
        era.print(
          `《如何利用高潮唱歌技巧大全》《跳跃与体液喷射》《自慰舞蹈精选》`,
        );
        era.print(
          `《叫床，潮喷，灌肠，歌舞融合法则》《肉体极限与道具》奇怪的知识习得了……`,
        );
        await era.printAndWait(
          `${name_of(cid)} 在小妖精开设的黑暗表演舞台上表演……`,
        );

        if (chara(cid).dungeon.魅力 == 0 && chara(cid).train.卖淫中毒 >= 6) {
          await era.printAndWait(
            `舞蹈与歌唱学习让${name_of(cid)}更有气质了，${name_of(cid)}获得【${talent_name(113)}】`,
          );
        }
        if (chara(cid).dungeon.魅力 == 0 && chara(cid).train.卖淫中毒 >= 6) {
          // TALENT:cid[113]  = 0（变量语义：TALENT 族，cid[113]）
          era.set(`talent:${cid}:113`, 0);
        }
        if (chara(cid).dungeon.高人气 == 0 && chara(cid).train.卖淫中毒 >= 8) {
          await era.printAndWait(
            `淫贱与大胆的歌舞表演，让${name_of(cid)}获得更多人的关注，${name_of(cid)}获得【${talent_name(126)}】`,
          );
        }
        if (chara(cid).dungeon.高人气 == 0 && chara(cid).train.卖淫中毒 >= 8) {
          // TALENT:cid[126]  = 1（变量语义：TALENT 族，cid[126]）
          era.set(`talent:${cid}:126`, 1);
        }
        if (chara(cid).dungeon.歌姫 == 0 && chara(cid).train.卖淫中毒 == 10) {
          await era.printAndWait(
            `长久的学习与实践后${name_of(cid)}已经可以在灌肠喷射带来的绝顶高潮中完美的表演歌唱了，${name_of(cid)}获得【${talent_name(185)}】`,
          );
        }
        if (chara(cid).dungeon.歌姫 == 0) {
          // TALENT:cid[185]  = 1（变量语义：TALENT 族，cid[185]）
          era.set(`talent:${cid}:185`, 1);
        }

        if (chara(cid).dungeon.舞姫 == 0 && chara(cid).train.卖淫中毒 == 10) {
          era.print(
            `${name_of(cid)}在舞台上表演曼妙优美的舞姿，旋转跳跃中挥洒出乳汁，肠液，尿液与潮喷液构成的美妙4重绝顶，`,
          );
        }
        if (chara(cid).dungeon.舞姫 == 0 && chara(cid).train.卖淫中毒 == 10) {
          await era.printAndWait(
            `观众们集体鼓掌，并争先恐后给${name_of(cid)}的身体上涂满浓臭的精液或尿液，${name_of(cid)}获得【${talent_name(186)}】`,
          );
        }
        if (chara(cid).dungeon.舞姫 == 0 && chara(cid).train.卖淫中毒 == 10) {
          // TALENT:cid[186]  = 1（变量语义：TALENT 族，cid[186]）
          era.set(`talent:${cid}:186`, 1);
        }

        if (
          chara(cid).train.卖淫中毒 <= 9 &&
          desire_points(cid) >= power(2, chara(cid).train.卖淫中毒) * 1500 &&
          obedience_points(cid) >= power(2, chara(cid).train.卖淫中毒) * 2000 &&
          submission_points(cid) >=
            power(2, chara(cid).train.卖淫中毒) * 1000 &&
          chara(cid).dungeon.卖淫经验 >=
            power(2, chara(cid).train.卖淫中毒) * 20
        ) {
          // JUEL:cid[4] - = (power(2,(ABL:cid[37])) * 1500)（变量语义：JUEL 族，cid[4] -）
          era.add(
            `juel:${cid}:4`,
            -(power(2, chara(cid).train.卖淫中毒) * 1500),
          );
          // JUEL:cid[5] - = (power(2,(ABL:cid[37])) * 2000)（变量语义：JUEL 族，cid[5] -）
          era.add(
            `juel:${cid}:5`,
            -(power(2, chara(cid).train.卖淫中毒) * 2000),
          );
          // JUEL:cid[6] - = (power(2,(ABL:cid[37])) * 1000)（变量语义：JUEL 族，cid[6] -）
          era.add(
            `juel:${cid}:6`,
            -(power(2, chara(cid).train.卖淫中毒) * 1000),
          );
          // EXP:cid[74] - = (power(2,(ABL:cid[37])) * 20)（变量语义：EXP 族，cid[74] -）
          era.add(`exp:${cid}:74`, -(power(2, chara(cid).train.卖淫中毒) * 20));
          // ABL:cid[37] + = 1（变量语义：ABL 族，cid[37] +）
          chara(cid).train.卖淫中毒 += 1;

          await era.printAndWait(`${name_of(cid)}卖淫等级+1`);
          era.print(
            `恭顺宝珠减少${power(2, chara(cid).train.卖淫中毒) * 1500}`,
          );
          era.print(
            `情欲宝珠减少${power(2, chara(cid).train.卖淫中毒) * 2000}`,
          );
          era.print(
            `情欲宝珠减少${power(2, chara(cid).train.卖淫中毒) * 1000}`,
          );
          await era.printAndWait(
            `卖淫经验减少${power(2, chara(cid).train.卖淫中毒) * 20}`,
          );
        }
        await era.printAndWait(
          `${name_of(cid)} 在表演后被某个贵族看中了，陪贵族玩了一天的变态游戏，把获得的${y * chara(cid).system.欲望 * chara(cid).train.卖淫中毒} G全部献给了国库`,
        );
        const income = y * chara(cid).system.欲望 * chara(cid).train.卖淫中毒;
        era_flag.money += income;
        // EX_FLAG[4444] + = y * ABL:cid[11] * ABL:cid[37]（变量语义：EX_FLAG 族，4444 +）
        era_exflag.legit_money += income;
      }
    }
  }

  return y;
}

// giant_marriage_day,cid
//
async function giant_marriage_day(cid, y = 1, rand = default_rand) {
  await era.printAndWait(`${name_of(cid)}和${marriage_name(cid)}一同生活着。`);
  y +=
    chara(cid).system.欲望 +
    chara(cid).system.顺从 +
    chara(cid).system.抖M气质 +
    Math.trunc(chara(cid).chara.结婚爱情 / 5);
  if (cid === 0 && chara(cid).chara.结婚爱情 < 55) {
    if (chara(cid).chara.私处封印 || chara(cid).chara.男人 == 1) {
      await era.printAndWait(
        `${name_of(cid)}在与${marriage_name(cid)}的肛交中感到喜悦……`,
      );
      era.print(`肛门经验+${y}`);
      era.print(`精液经验+${y}`);
      era.print(`肛门扩张经验+1`);
      // EXP[1] + = y（变量语义：EXP 族，(cid)[1] +）
      era.add(`exp:${cid}:1`, y);
      // EXP[20] + = y（变量语义：EXP 族，(cid)[20] +）
      era.add(`exp:${cid}:20`, y);
      // EXP[53] + = 1（变量语义：EXP 族，(cid)[53] +）
      era.add(`exp:${cid}:53`, 1);
    } else {
      await era.printAndWait(
        `${name_of(cid)}在与${marriage_name(cid)}的性交中感到喜悦……`,
      );
      era.print(`私处经验+${y}`);
      era.print(`精液经验+${y}`);
      era.print(`阴道扩张经验+1`);
      // EXP[0] + = y（变量语义：EXP 族，(cid)[0] +）
      era.add(`exp:${cid}:0`, y);
      // EXP[20] + = y（变量语义：EXP 族，(cid)[20] +）
      era.add(`exp:${cid}:20`, y);
      // EXP[52] + = 1（变量语义：EXP 族，(cid)[52] +）
      era.add(`exp:${cid}:52`, 1);
      // CFLAG[107] + = y（变量语义：CFLAG 族，(cid)[107] +）
      era.add(`cflag:${cid}:107`, y);
    }
  } else if (
    chara(cid).stronghold.淫乱 ||
    chara(cid).chara.结婚爱情 > 50 ||
    (chara(cid).system.欲望 >= 3 && chara(cid).system.抖M气质 >= 3)
  ) {
    await era.printAndWait(
      `${name_of(cid)}与${marriage_name(cid)}来到你的面前，一边交合一边展示着他们和谐的日常。`,
    );
    if (rand(2) == 0) {
      if (chara(cid).chara.私处封印 || chara(cid).chara.男人) {
        if (chara(cid).stronghold.尻穴狂) {
          era.print(
            `${name_of(cid)}主动拨开臀瓣，饥渴地吞吐着${marriage_name(cid)}的巨茎。`,
          );
        } else {
          era.print(
            `${name_of(cid)}的尻穴被扩张到极限，勉强地吞入了${marriage_name(cid)}的巨茎。`,
          );
        }
        era.print(
          pick(
            [
              `光是插入就让${name_of(cid)}的眼神涣散，带着双颊潮红的发情表情流着口水`,
              `一插入就让${name_of(cid)}淫荡地扭动着腰部，急切地像发情的母狗那般`,
              `被调教完成的${name_of(cid)}全身颤抖，激动地配合着交合的动作`,
            ],
            rand,
          ),
        );
        era.print(
          pick(
            [
              `那肚子已经完全变成巨人的形状，在猛烈的撞击抽送之下，发出了痛楚又愉悦的呻吟……`,
              `那不知是${name_of(cid)}的淫液或是巨人的精液从被操开的尻穴不停地喷溅出来，弄脏了地板……`,
              `那幅模样不知是被操坏了还是沉醉在肛交当中无法自拔……`,
              `那连皱褶都被操翻的菊穴，还在不知廉耻地收缩着榨取精液……`,
            ],
            rand,
          ),
        );
        await era.printAndWait(
          `最后，你抓着意识朦胧${name_of(cid)}的头部，让${she(cid)}低下头来舔舐你的下身进行服务`,
        );
        era.print(
          pick(
            [
              `将白浊灌注在这个淫荡的奴隶嘴里……`,
              `将白浊喷溅在这个淫荡奴隶的脸上……`,
            ],
            rand,
          ),
        );
        await era.printAndWait('');
        era.print(`肛门、性交、精液、口交经验+${y}`);
        era.print(`肛门扩张经验+1`);
        // EXP[1] + = y（变量语义：EXP 族，(cid)[1] +）
        era.add(`exp:${cid}:1`, y);
        // EXP[5] + = y（变量语义：EXP 族，(cid)[5] +）
        era.add(`exp:${cid}:5`, y);
        // EXP[20] + = y（变量语义：EXP 族，(cid)[20] +）
        era.add(`exp:${cid}:20`, y);
        // EXP[22] + = y（变量语义：EXP 族，(cid)[22] +）
        era.add(`exp:${cid}:22`, y);
        // EXP[53] + = 1（变量语义：EXP 族，(cid)[53] +）
        era.add(`exp:${cid}:53`, 1);

        era.print(
          `屈服、欲情、恭顺、耻情宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
        );
        // JUEL:cid[6] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[6] +）
        era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 5 * y + 5);
        // JUEL:cid[5] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[5] +）
        era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 5 * y + 5);
        // JUEL:cid[4] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[4] +）
        era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 5 * y + 5);
        // JUEL:cid[8] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[8] +）
        era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 5 * y + 5);
        era.print(
          `${clitoris_word(cid)}、肛门宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
        );
        // JUEL:cid[0] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[0] +）
        era.add(`juel:${cid}:0`, chara(cid).chara.结婚爱情 * 5 * y + 5);
        // JUEL:cid[2] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[2] +）
        era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * 5 * y + 5);
        era.print(`苦痛宝珠+${chara(cid).system.顺从 * y * 50 + 10}`);
        // JUEL:cid[9] + = (ABL:cid[10] * y * 50 + 10 )（变量语义：JUEL 族，cid[9] +）
        era.add(`juel:${cid}:9`, chara(cid).system.顺从 * y * 50 + 10);
        era.print(`绝顶、异常、被虐经验+${Math.trunc(y / 2)}`);
        // EXP:cid[2] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[2] +）
        era.add(`exp:${cid}:2`, Math.trunc(y / 2));
        // EXP:cid[50] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[50] +）
        era.add(`exp:${cid}:50`, Math.trunc(y / 2));
        // EXP:cid[30] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[30] +）
        era.add(`exp:${cid}:30`, Math.trunc(y / 2));
      } else {
        era.print(
          `${name_of(cid)}主动拨开臀瓣，饥渴地吞吐着${marriage_name(cid)}的巨茎。`,
        );
        era.print(
          pick(
            [
              `光是插入就让${name_of(cid)}的眼神涣散，带着双颊潮红的发情表情流着口水`,
              `一插入就让${name_of(cid)}淫荡地扭动着腰部，急切地像发情的母狗那般`,
              `被调教完成的${name_of(cid)}全身颤抖，激动地配合着交合的动作`,
            ],
            rand,
          ),
        );
        era.print(
          pick(
            [
              `那肚子已经完全变成巨人的形状，在猛烈的撞击抽送之下，发出了痛楚又愉悦的呻吟……`,
              `那不知是${name_of(cid)}的淫液或是巨人的精液从被操开的肉穴不停地喷溅出来，弄脏了地板……`,
              `那幅模样不知是被操坏了还是沉醉在性交当中无法自拔……`,
              `那连肉壁都被操翻的小穴，还在不知廉耻地收缩着榨取精液……`,
            ],
            rand,
          ),
        );
        await era.printAndWait(
          `最后，你抓着意识朦胧${name_of(cid)}的头部，让她低下头来舔舐你的下身进行服务`,
        );
        era.print(
          pick(
            [
              `将白浊灌注在这个淫荡的奴隶嘴里……`,
              `将白浊喷溅在这个淫荡奴隶的脸上……`,
            ],
            rand,
          ),
        );
        era.print(`私处、性交、精液、口交经验+${y}`);
        era.print(`阴道扩张经验+1`);
        // EXP[0] + = y（变量语义：EXP 族，(cid)[0] +）
        era.add(`exp:${cid}:0`, y);
        // EXP[5] + = y（变量语义：EXP 族，(cid)[5] +）
        era.add(`exp:${cid}:5`, y);
        // EXP[20] + = y（变量语义：EXP 族，(cid)[20] +）
        era.add(`exp:${cid}:20`, y);
        // EXP[22] + = y（变量语义：EXP 族，(cid)[22] +）
        era.add(`exp:${cid}:22`, y);
        // EXP[52] + = y（变量语义：EXP 族，(cid)[52] +）
        era.add(`exp:${cid}:52`, y);
        // CFLAG[107] + = 1（变量语义：CFLAG 族，(cid)[107] +）
        era.add(`cflag:${cid}:107`, 1);

        era.print(
          `屈服、欲情、恭顺、耻情宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
        );
        // JUEL:cid[6] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[6] +）
        era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 5 * y + 5);
        // JUEL:cid[5] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[5] +）
        era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 5 * y + 5);
        // JUEL:cid[4] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[4] +）
        era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 5 * y + 5);
        // JUEL:cid[8] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[8] +）
        era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 5 * y + 5);
        era.print(
          `${clitoris_word(cid)}、私处宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
        );
        // JUEL:cid[0] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[0] +）
        era.add(`juel:${cid}:0`, chara(cid).chara.结婚爱情 * 5 * y + 5);
        // JUEL:cid[1] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[1] +）
        era.add(`juel:${cid}:1`, chara(cid).chara.结婚爱情 * 5 * y + 5);
        era.print(`苦痛宝珠+${chara(cid).system.顺从 * y * 50 + 10}`);
        // JUEL:cid[9] + = (ABL:cid[10] * y * 50 + 10 )（变量语义：JUEL 族，cid[9] +）
        era.add(`juel:${cid}:9`, chara(cid).system.顺从 * y * 50 + 10);
        era.print(`绝顶经验、异常、被虐经验+${Math.trunc(y / 2)}`);
        // EXP:cid[2] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[2] +）
        era.add(`exp:${cid}:2`, Math.trunc(y / 2));
        // EXP:cid[50] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[50] +）
        era.add(`exp:${cid}:50`, Math.trunc(y / 2));
        // EXP:cid[30] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[30] +）
        era.add(`exp:${cid}:30`, Math.trunc(y / 2));
      }
    } else {
      await era.printAndWait(
        `${name_of(cid)}弯腰背对着你，将已经被${marriage_name(cid)}调教好的性器暴露出来`,
      );
      await era.printAndWait(
        `像是迫不及待展示成果那样，淫荡地摸着自己的胸部自慰又扭摆着臀部进行引诱`,
      );
      await era.printAndWait(
        `若说那下半身像水性杨花的荡妇，而上半身又像贤妻那般积极地用口舌侍奉着${marriage_name(cid)}的巨茎`,
      );
      await era.printAndWait(
        `在你好奇伸手去检查${name_of(cid)}那饥渴的肉穴能扩张到多大的时候`,
      );
      await era.printAndWait(
        `${name_of(cid)}轻易地用肉穴吞进你的整个手掌，然后发出不知廉耻的呻吟`,
      );
      await era.printAndWait(
        `一边渴求着${marriage_name(cid)}的精液，一边绞紧肉穴舍不得让你的手离开……`,
      );
      era.print(`口交、精液、自慰、被虐经验+${y}`);
      // EXP[22] + = y（变量语义：EXP 族，(cid)[22] +）
      era.add(`exp:${cid}:22`, y);
      // EXP[20] + = y（变量语义：EXP 族，(cid)[20] +）
      era.add(`exp:${cid}:20`, y);
      // EXP[10] + = y（变量语义：EXP 族，(cid)[10] +）
      era.add(`exp:${cid}:10`, y);
      // EXP:cid[30] + = y（变量语义：EXP 族，cid[30] +）
      era.add(`exp:${cid}:30`, y);
      if (chara(cid).chara.私处封印 || chara(cid).chara.男人) {
        era.print(`肛门扩张经验+1`);
        // EXP[52] + = 1（变量语义：EXP 族，(cid)[52] +）
        era.add(`exp:${cid}:52`, 1);
        era.print(
          `${clitoris_word(cid)}、肛门宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
        );
        // JUEL:cid[0] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[0] +）
        era.add(`juel:${cid}:0`, chara(cid).chara.结婚爱情 * 5 * y + 5);
        // JUEL:cid[2] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[2] +）
        era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      } else {
        era.print(`阴道扩张经验+1`);
        // EXP[52] + = 1（变量语义：EXP 族，(cid)[52] +）
        era.add(`exp:${cid}:52`, 1);
        era.print(
          `${clitoris_word(cid)}、私处宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
        );
        // JUEL:cid[0] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[0] +）
        era.add(`juel:${cid}:0`, chara(cid).chara.结婚爱情 * 5 * y + 5);
        // JUEL:cid[1] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[1] +）
        era.add(`juel:${cid}:1`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      }
      era.print(
        `屈服、欲情、恭顺、耻情宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
      );
      // JUEL:cid[6] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[5] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[4] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[4] +）
      era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[8] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[8] +）
      era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      era.print(`苦痛宝珠+${chara(cid).system.顺从 * y * 50 + 10}`);
      // JUEL:cid[9] + = (ABL:cid[10] * y * 50 + 10 )（变量语义：JUEL 族，cid[9] +）
      era.add(`juel:${cid}:9`, chara(cid).system.顺从 * y * 50 + 10);
    }
    await era.printAndWait(
      `${name_of(cid)} 对你的好感提升+100 侍奉快乐+${y * 10}`,
    );
    // CFLAG:cid[2] + = 100（变量语义：CFLAG 族，cid[2] +）
    chara(cid).chara.好感度 += 100;
    // EXP:cid[21] + = y * 10（变量语义：EXP 族，cid[21] +）
    era.add(`exp:${cid}:21`, y * 10);
  } else if (chara(cid).system.顺从 >= 2 || chara(cid).chara.结婚爱情 > 30) {
    if (rand(2) == 0) {
      if (chara(cid).chara.私处封印 || chara(cid).chara.男人 == 1) {
        await era.printAndWait(
          `${name_of(cid)}为了减轻与${marriage_name(cid)}肛交的痛楚，只好先用巨大的假阳具自慰地扩张着菊穴`,
        );
        await era.printAndWait(
          `最后强忍住被撕裂的恐惧，顺从地坐在${marriage_name(cid)}身上`,
        );
        await era.printAndWait(`一边扭摆着腰部一边进行着夫妻的职责……`);
        era.print(`肛门、自慰、精液、性交经验+${y}`);
        era.print(`肛门扩张经验+${Math.trunc(y / 2)}`);
        // EXP[1] + = y（变量语义：EXP 族，(cid)[1] +）
        era.add(`exp:${cid}:1`, y);
        // EXP[10] + = y（变量语义：EXP 族，(cid)[10] +）
        era.add(`exp:${cid}:10`, y);
        // EXP[5] + = y（变量语义：EXP 族，(cid)[5] +）
        era.add(`exp:${cid}:5`, y);
        // EXP[20] + = y（变量语义：EXP 族，(cid)[20] +）
        era.add(`exp:${cid}:20`, y);
        // EXP[53] + = Math.trunc(y / 2)（变量语义：EXP 族，(cid)[53] +）
        era.add(`exp:${cid}:53`, Math.trunc(y / 2));
        era.print(`肛门宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`);
        // JUEL:cid[2] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[2] +）
        era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      } else {
        await era.printAndWait(
          `${name_of(cid)}为了减轻与${marriage_name(cid)}性交的痛楚，只好先用巨大的假阳具自慰地扩张着小穴`,
        );
        await era.printAndWait(
          `最后强忍住被撕裂的恐惧，顺从地坐在${marriage_name(cid)}身上`,
        );
        await era.printAndWait(`一边扭摆着腰部一边进行着夫妻的职责……`);
        era.print(`私处、自慰、精液、性交经验+${y}`);
        era.print(`阴道扩张经验+${Math.trunc(y / 2)}`);
        // EXP[0] + = y（变量语义：EXP 族，(cid)[0] +）
        era.add(`exp:${cid}:0`, y);
        // EXP[10] + = y（变量语义：EXP 族，(cid)[10] +）
        era.add(`exp:${cid}:10`, y);
        // EXP[5] + = y（变量语义：EXP 族，(cid)[5] +）
        era.add(`exp:${cid}:5`, y);
        // EXP[20] + = y（变量语义：EXP 族，(cid)[20] +）
        era.add(`exp:${cid}:20`, y);
        // EXP[52] + = Math.trunc(y / 2)（变量语义：EXP 族，(cid)[52] +）
        era.add(`exp:${cid}:52`, Math.trunc(y / 2));
        era.print(`私处宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`);
        // JUEL:cid[1] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[1] +）
        era.add(`juel:${cid}:1`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      }
      era.print(
        `屈服、欲情、恭顺、耻情宝珠+${chara(cid).chara.结婚爱情 * 20 * y + 10}`,
      );
      // JUEL:cid[6] + = (CFLAG:cid[602] * 20 * y + 10 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 20 * y + 10);
      // JUEL:cid[5] + = (CFLAG:cid[602] * 20 * y + 10 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 20 * y + 10);
      // JUEL:cid[4] + = (CFLAG:cid[602] * 20 * y + 10 )（变量语义：JUEL 族，cid[4] +）
      era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 20 * y + 10);
      // JUEL:cid[8] + = (CFLAG:cid[602] * 20 * y + 10 )（变量语义：JUEL 族，cid[8] +）
      era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 20 * y + 10);
      era.print(`苦痛宝珠+${chara(cid).system.顺从 * y * 20 + 10}`);
      // JUEL:cid[9] + = (ABL:cid[10] * y * 50 + 10 )（变量语义：JUEL 族，cid[9] +）
      era.add(`juel:${cid}:9`, chara(cid).system.顺从 * y * 50 + 10);
    } else {
      era.print(
        pick(
          [
            `${name_of(cid)}的腰部被${marriage_name(cid)}的手掌紧锢住`,
            `${name_of(cid)}的肚子鼓成了${marriage_name(cid)}阴茎的形状`,
            `被${marriage_name(cid)}阴茎插入的${name_of(cid)}，发出凄厉的惨叫`,
          ],
          rand,
        ),
      );
      era.print(
        pick(
          [
            `宛如飞机杯一样被${marriage_name(cid)}肆意侵犯着`,
            `就像被人掌控的娃娃一样，无法阻止对方侵犯的行为`,
            `就像被钉在木桩上一样，只能被动地接受狂风暴雨般的抽送`,
          ],
          rand,
        ),
      );
      if (chara(cid).chara.私处封印 || chara(cid).chara.男人 == 1) {
        await era.printAndWait(
          `在初期的痛苦过后，${name_of(cid)}渐渐在与${marriage_name(cid)}的肛交中感到了喜悦……`,
        );
        era.print(`肛门、精液、性交经验+${y}`);
        era.print(`肛门扩张经验+${Math.trunc(y / 2)}`);
        // EXP[1] + = y（变量语义：EXP 族，(cid)[1] +）
        era.add(`exp:${cid}:1`, y);
        // EXP[5] + = y（变量语义：EXP 族，(cid)[5] +）
        era.add(`exp:${cid}:5`, y);
        // EXP[20] + = y（变量语义：EXP 族，(cid)[20] +）
        era.add(`exp:${cid}:20`, y);
        // EXP[53] + = Math.trunc(y / 2)（变量语义：EXP 族，(cid)[53] +）
        era.add(`exp:${cid}:53`, Math.trunc(y / 2));
        era.print(`肛门宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`);
        // JUEL:cid[2] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[2] +）
        era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      } else {
        await era.printAndWait(
          `在初期的痛苦过后，${name_of(cid)}渐渐在与${marriage_name(cid)}的性交中感到了喜悦……`,
        );
        era.print(`私处、精液、性交经验+${y}`);
        era.print(`阴道扩张经验+${Math.trunc(y / 2)}`);
        // EXP[0] + = y（变量语义：EXP 族，(cid)[0] +）
        era.add(`exp:${cid}:0`, y);
        // EXP[5] + = y（变量语义：EXP 族，(cid)[5] +）
        era.add(`exp:${cid}:5`, y);
        // EXP[20] + = y（变量语义：EXP 族，(cid)[20] +）
        era.add(`exp:${cid}:20`, y);
        // EXP[52] + = Math.trunc(y / 2)（变量语义：EXP 族，(cid)[52] +）
        era.add(`exp:${cid}:52`, Math.trunc(y / 2));
        // CFLAG[107] + = y（变量语义：CFLAG 族，(cid)[107] +）
        era.add(`cflag:${cid}:107`, y);
        era.print(`私处宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`);
        // JUEL:cid[1] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[1] +）
        era.add(`juel:${cid}:1`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      }
      era.print(
        `屈服、欲情、恭顺、耻情宝珠+${chara(cid).chara.结婚爱情 * 20 * y + 10}`,
      );
      // JUEL:cid[6] + = (CFLAG:cid[602] * 20 * y + 10 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 20 * y + 10);
      // JUEL:cid[5] + = (CFLAG:cid[602] * 20 * y + 10 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 20 * y + 10);
      // JUEL:cid[4] + = (CFLAG:cid[602] * 20 * y + 10 )（变量语义：JUEL 族，cid[4] +）
      era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 20 * y + 10);
      // JUEL:cid[8] + = (CFLAG:cid[602] * 20 * y + 10 )（变量语义：JUEL 族，cid[8] +）
      era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 20 * y + 10);
      era.print(`苦痛宝珠+${chara(cid).system.顺从 * y * 20 + 10}`);
      // JUEL:cid[9] + = (ABL:cid[10] * y * 50 + 10 )（变量语义：JUEL 族，cid[9] +）
      era.add(`juel:${cid}:9`, chara(cid).system.顺从 * y * 50 + 10);
      era.print(`绝顶、异常、被虐经验+${Math.trunc(y / 2)}`);
      // EXP:cid[2] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[2] +）
      era.add(`exp:${cid}:2`, Math.trunc(y / 2));
      // EXP:cid[50] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[50] +）
      era.add(`exp:${cid}:50`, Math.trunc(y / 2));
      // EXP:cid[30] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[30] +）
      era.add(`exp:${cid}:30`, Math.trunc(y / 2));
    }
  } else {
    if (rand(2)) {
      await era.printAndWait(
        `${name_of(cid)}无法承受${marriage_name(cid)}的巨茎，拼命说服对方接受其他方式的性服务`,
      );
      await era.printAndWait(
        `最后只能屈辱地一边自慰一边用口舌进行精液的处理。`,
      );
      era.print(`自慰、口交、精液经验+${y * 5}`);
      // EXP[10] + = y * 5（变量语义：EXP 族，(cid)[10] +）
      era.add(`exp:${cid}:10`, y * 5);
      // EXP[22] + = y * 5（变量语义：EXP 族，(cid)[22] +）
      era.add(`exp:${cid}:22`, y * 5);
      // EXP[20] + = y * 5（变量语义：EXP 族，(cid)[20] +）
      era.add(`exp:${cid}:20`, y * 5);
      era.print(
        `${clitoris_word(cid)}、乳房宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`,
      );
      // JUEL:cid[0] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[0] +）
      era.add(`juel:${cid}:0`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[14] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[14] +）
      era.add(`juel:${cid}:14`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    } else {
      await era.printAndWait(
        `${name_of(cid)}无法承受${marriage_name(cid)}的巨茎，一边求饶一边接受扩张的调教`,
      );
      await era.printAndWait(
        `${name_of(cid)}的肉穴被${marriage_name(cid)}粗长的手指抽插侵犯着……`,
      );
      if (chara(cid).chara.男人 || chara(cid).chara.私处封印) {
        era.print(`肛门宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`);
        // JUEL:cid[2] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[2] +）
        era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * 5 * y + 5);
        era.print(`肛门经验+${y * 5}`);
        era.print(`肛门扩张经验+1`);
        // EXP[1] + = y*5（变量语义：EXP 族，(cid)[1] +）
        era.add(`exp:${cid}:1`, y * 5);
        // EXP[53] + = 1（变量语义：EXP 族，(cid)[53] +）
        era.add(`exp:${cid}:53`, 1);
      } else {
        era.print(`私处宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`);
        // JUEL:cid[1] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[1] +）
        era.add(`juel:${cid}:1`, chara(cid).chara.结婚爱情 * 5 * y + 5);
        era.print(`私处经验+${y * 5}`);
        era.print(`阴道扩张经验+1`);
        // EXP[0] + = y（变量语义：EXP 族，(cid)[0] +）
        era.add(`exp:${cid}:0`, y);
        // EXP[52] + = 1（变量语义：EXP 族，(cid)[52] +）
        era.add(`exp:${cid}:52`, 1);
      }
    }
    era.print(
      `屈服、欲情、恭顺、耻情宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`,
    );
    // JUEL:cid[6] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[6] +）
    era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[5] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[5] +）
    era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[4] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[4] +）
    era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[8] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[8] +）
    era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    era.print(`话术+${chara(cid).chara.结婚爱情 * 10 * y + 10}`);
    // JUEL:cid[7] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[7] +）
    era.add(`juel:${cid}:7`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    era.print(`苦痛宝珠+${chara(cid).system.顺从 * y * 10 + 10}`);
    // JUEL:cid[9] + = (ABL:cid[10] * y * 10 + 10 )（变量语义：JUEL 族，cid[9] +）
    era.add(`juel:${cid}:9`, chara(cid).system.顺从 * y * 10 + 10);
    era.print(`绝顶经验+${Math.trunc(y / 2)}`);
    // EXP:cid[2] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[2] +）
    era.add(`exp:${cid}:2`, Math.trunc(y / 2));
  }
  // 换屏规则（ADR-0009）：结算数字的裸 print 是本段最后一批输出，回主
  // 菜单换屏前要经按键确认（waitAnyKey 只在有未读输出时才等）
  await era.waitAnyKey();

  return y;
}

// man_marriage_day,cid
//
async function man_marriage_day(cid, y = 1, rand = default_rand) {
  const partner_age = chara(cid).chara.恋父情结
    ? '中年'
    : chara(cid).chara.正太控
      ? '少年'
      : '';
  await era.printAndWait(
    `${name_of(cid)}和${partner_age}${marriage_name(cid)}一同生活着。`,
  );

  if (cid === 0 && chara(cid).chara.结婚爱情 < 55) {
    if (
      chara(cid).chara.私处封印 == 1 ||
      (chara(cid).chara.特别服装类型 == 79 &&
        chara(cid).train.着衣状态 & 64 &&
        game.system.着衣系统) ||
      chara(cid).chara.男人 == 1
    ) {
      await era.printAndWait(
        `${name_of(cid)}的肛门接受了${partner_age}${marriage_name(cid)}的阴茎。`,
      );
      era.print(`肛门宝珠+${y}`);
      era.print(`恭顺宝珠+${y}`);
      era.print(`肛门经验+${y}`);
      era.print(`精液经验+${y}`);
      // JUEL[2] + = y（变量语义：JUEL 族，(cid)[2] +）
      era.add(`juel:${cid}:2`, y);
      // JUEL[4] + = y（变量语义：JUEL 族，(cid)[4] +）
      era.add(`juel:${cid}:4`, y);
      // EXP[1] + = y（变量语义：EXP 族，(cid)[1] +）
      era.add(`exp:${cid}:1`, y);
      // EXP[20] + = y（变量语义：EXP 族，(cid)[20] +）
      era.add(`exp:${cid}:20`, y);
    } else {
      await era.printAndWait(
        `${name_of(cid)}的阴道接受了${partner_age}${marriage_name(cid)}的阴茎。`,
      );
      era.print(`私处宝珠+${y}`);
      era.print(`恭顺宝珠+${y}`);
      era.print(`私处经验+${y}`);
      era.print(`精液经验+${y}`);
      // JUEL[1] + = y（变量语义：JUEL 族，(cid)[1] +）
      era.add(`juel:${cid}:1`, y);
      // JUEL[4] + = y（变量语义：JUEL 族，(cid)[4] +）
      era.add(`juel:${cid}:4`, y);
      // EXP[0] + = y（变量语义：EXP 族，(cid)[0] +）
      era.add(`exp:${cid}:0`, y);
      // EXP[20] + = y（变量语义：EXP 族，(cid)[20] +）
      era.add(`exp:${cid}:20`, y);
      // CFLAG[107] + = y（变量语义：CFLAG 族，(cid)[107] +）
      era.add(`cflag:${cid}:107`, y);
    }
  } else if (
    chara(cid).stronghold.淫乱 == 1 ||
    chara(cid).chara.结婚爱情 > 50
  ) {
    let description = '';
    if (chara(cid).system.抖M气质 >= 3) {
      description += '全身都被绳子束缚着，';
      // 赋值 BONUS[1] + = y
    }

    description += name_of(cid);

    if (chara(cid).system.露出癖 >= 3) {
      description += '在丈夫朋友的围观下，';
      // 赋值 BONUS[0] + = y
    }

    if (chara(cid).train.抖S气质 >= 3) {
      description += '戴着道具';
    }

    description += `和${partner_age}`;

    if (chara(cid).chara.结婚爱情 > 80) {
      description += '不停地变换着各种体位，';
    } else if (chara(cid).chara.结婚爱情 > 65) {
      description += '热情地相拥着，';
    } else {
      description += '和睦地相拥着，';
    }

    if (
      chara(cid).chara.私处封印 == 1 ||
      (chara(cid).chara.特别服装类型 == 79 &&
        chara(cid).train.着衣状态 & 64 &&
        game.system.着衣系统) ||
      chara(cid).chara.男人 == 1
    ) {
      await era.printAndWait(`${description}沉醉在肛交的快感之中了……`);
      era.print(`肛门宝珠+${y}`);
      era.print(`肛门经验+${y}`);
      era.print(`精液经验+${y}`);
      // JUEL[2] + = y（变量语义：JUEL 族，(cid)[2] +）
      era.add(`juel:${cid}:2`, y);
      // EXP[1] + = y（变量语义：EXP 族，(cid)[1] +）
      era.add(`exp:${cid}:1`, y);
      // EXP[20] + = y（变量语义：EXP 族，(cid)[20] +）
      era.add(`exp:${cid}:20`, y);

      era.print(
        `屈服、欲情、恭顺、耻情、苦痛宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
      );
      // JUEL:cid[6] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[5] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[4] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[4] +）
      era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[8] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[8] +）
      era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[9] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[9] +）
      era.add(`juel:${cid}:9`, chara(cid).chara.结婚爱情 * 5 * y + 5);

      era.print(`话术+${chara(cid).chara.结婚爱情 * 5 * y + 5}`);
      // JUEL:cid[7] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[7] +）
      era.add(`juel:${cid}:7`, chara(cid).chara.结婚爱情 * 5 * y + 5);

      await era.printAndWait(`绝顶经验+${Math.trunc(y / 2)}`);
      // EXP:cid[2] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[2] +）
      era.add(`exp:${cid}:2`, Math.trunc(y / 2));
    } else {
      await era.printAndWait(`${description}专心地享受造人的过程……`);
      era.print(`私处宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`);
      era.print(`恭顺宝珠+${y}`);
      era.print(`私处经验+${y}`);
      era.print(`精液经验+${y}`);
      // JUEL[1] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，(cid)[1] +）
      era.add(`juel:${cid}:1`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // EXP[0] + = y（变量语义：EXP 族，(cid)[0] +）
      era.add(`exp:${cid}:0`, y);
      // EXP[20] + = y（变量语义：EXP 族，(cid)[20] +）
      era.add(`exp:${cid}:20`, y);
      // CFLAG[107] + = y（变量语义：CFLAG 族，(cid)[107] +）
      era.add(`cflag:${cid}:107`, y);

      era.print(
        `屈服、欲情、恭顺、耻情、苦痛宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
      );
      // JUEL:cid[6] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[5] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[4] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[4] +）
      era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[8] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[8] +）
      era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[9] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[9] +）
      era.add(`juel:${cid}:9`, chara(cid).chara.结婚爱情 * 5 * y + 5);

      era.print(`话术+${chara(cid).chara.结婚爱情 * 5 * y + 5}`);
      // JUEL:cid[7] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[7] +）
      era.add(`juel:${cid}:7`, chara(cid).chara.结婚爱情 * 5 * y + 5);

      await era.printAndWait(`绝顶经验+${Math.trunc(y / 2)}`);
      // EXP:cid[2] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[2] +）
      era.add(`exp:${cid}:2`, Math.trunc(y / 2));
    }

    if (chara(cid).chara.正太控 == 1 && chara(cid).system.欲望 >= 4) {
      if (rand(5) == 0 && chara(cid).chara.看轻贞操 == 1) {
        await era.printAndWait(
          `${partner_age}${marriage_name(cid)}那幼小的阴茎无法满足${name_of(cid)}`,
        );
        await era.printAndWait(
          `${name_of(cid)}终于忍耐不住体内的欲望……偷偷的卖春了……`,
        );
        era.print(
          `屈服、欲情、恭顺宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
        );
        await era.printAndWait(`卖淫经验+${y * 5}`);
        // JUEL:cid[6] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[6] +）
        era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 5 * y + 5);
        // JUEL:cid[5] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[5] +）
        era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 5 * y + 5);
        // JUEL:cid[4] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[4] +）
        era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 5 * y + 5);
        // EXP:cid[74] + = y * 5（变量语义：EXP 族，cid[74] +）
        era.add(`exp:${cid}:74`, y * 5);
      }
      if (rand(5) <= 1) {
        await era.printAndWait(
          `${name_of(cid)}越来越渴望欺负可爱的${partner_age}${marriage_name(cid)}`,
        );
        await era.printAndWait(
          `眼中闪着施虐的欲望的${name_of(cid)}绑住了${partner_age}${marriage_name(cid)}…`,
        );
        era.print(`欲情宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`);
        // JUEL:cid[5] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[5] +）
        era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 5 * y + 5);
        await era.printAndWait(`施虐、异常经验+${y * 3}`);
        // EXP:cid[33] + = y * 3（变量语义：EXP 族，cid[33] +）
        era.add(`exp:${cid}:33`, y * 3);
        // EXP:cid[50] + = y * 3（变量语义：EXP 族，cid[50] +）
        era.add(`exp:${cid}:50`, y * 3);
      }
    } else if (chara(cid).chara.恋父情结 == 1 && chara(cid).system.欲望 >= 4) {
      if (rand(5) == 0 && chara(cid).chara.看轻贞操 == 1) {
        await era.printAndWait(
          `年轻时纵欲过渡的${partner_age}${marriage_name(cid)}已经无法满足${name_of(cid)}`,
        );
        await era.printAndWait(
          `${name_of(cid)}终于忍耐不住体内的欲望……偷偷的卖春了……`,
        );
        era.print(
          `屈服、欲情、恭顺宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
        );
        await era.printAndWait(`卖淫经验+${y * 5}`);
        // JUEL:cid[6] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[6] +）
        era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 5 * y + 5);
        // JUEL:cid[5] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[5] +）
        era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 5 * y + 5);
        // JUEL:cid[4] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[4] +）
        era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 5 * y + 5);
        // EXP:cid[74] + = y * 5（变量语义：EXP 族，cid[74] +）
        era.add(`exp:${cid}:74`, y * 5);
      }
      if (rand(5) <= 1 || chara(cid).event.受虐狂 == 1) {
        await era.printAndWait(
          `${name_of(cid)}越来越渴望${partner_age}${marriage_name(cid)}的欺负……`,
        );
        await era.printAndWait(
          `故意做了错事，期待着${partner_age}${marriage_name(cid)}的惩罚……`,
        );
        era.print(`苦痛、屈服宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`);
        // JUEL:cid[9] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[9] +）
        era.add(`juel:${cid}:9`, chara(cid).chara.结婚爱情 * 5 * y + 5);
        // JUEL:cid[6] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[6] +）
        era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 5 * y + 5);
        await era.printAndWait(`被虐、异常、绝顶经验+${y * 3}`);
        // EXP:cid[2] + = y * 3（变量语义：EXP 族，cid[2] +）
        era.add(`exp:${cid}:2`, y * 3);
        // EXP:cid[30] + = y * 3（变量语义：EXP 族，cid[30] +）
        era.add(`exp:${cid}:30`, y * 3);
        // EXP:cid[50] + = y * 3（变量语义：EXP 族，cid[50] +）
        era.add(`exp:${cid}:50`, y * 3);
      }
    }
  } else if (chara(cid).system.顺从 >= 2 || chara(cid).chara.结婚爱情 > 30) {
    if (
      chara(cid).chara.私处封印 == 1 ||
      (chara(cid).chara.特别服装类型 == 79 &&
        chara(cid).train.着衣状态 & 64 &&
        game.system.着衣系统) ||
      chara(cid).chara.男人 == 1
    ) {
      await era.printAndWait(
        `${name_of(cid)}习惯了用菊穴和${partner_age}${marriage_name(cid)}过夫妻生活了。`,
      );
      era.print(`肛门宝珠+${chara(cid).chara.结婚爱情 * 20 * y + 10}`);
      era.print(`肛门经验+${y}`);
      era.print(`精液经验+${y}`);
      // JUEL[2] + = (CFLAG:cid[602] * 20 * y + 10 )（变量语义：JUEL 族，(cid)[2] +）
      era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * 20 * y + 10);
      // EXP[1] + = y（变量语义：EXP 族，(cid)[1] +）
      era.add(`exp:${cid}:1`, y);
      // EXP[20] + = y（变量语义：EXP 族，(cid)[20] +）
      era.add(`exp:${cid}:20`, y);

      era.print(
        `屈服、欲情、恭顺、耻情、苦痛宝珠+${chara(cid).chara.结婚爱情 * 20 * y + 10}`,
      );
      // JUEL:cid[6] + = (CFLAG:cid[602] * 20 * y + 10 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 20 * y + 10);
      // JUEL:cid[5] + = (CFLAG:cid[602] * 20 * y + 10 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 20 * y + 10);
      // JUEL:cid[4] + = (CFLAG:cid[602] * 20 * y + 10 )（变量语义：JUEL 族，cid[4] +）
      era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 20 * y + 10);
      // JUEL:cid[8] + = (CFLAG:cid[602] * 20 * y + 10 )（变量语义：JUEL 族，cid[8] +）
      era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 20 * y + 10);
      // JUEL:cid[9] + = (CFLAG:cid[602] * 20 * y + 10 )（变量语义：JUEL 族，cid[9] +）
      era.add(`juel:${cid}:9`, chara(cid).chara.结婚爱情 * 20 * y + 10);

      era.print(`话术+${chara(cid).chara.结婚爱情 * 20 * y + 10}`);
      // JUEL:cid[7] + = (CFLAG:cid[602] * 20 * y + 10 )（变量语义：JUEL 族，cid[7] +）
      era.add(`juel:${cid}:7`, chara(cid).chara.结婚爱情 * 20 * y + 10);

      await era.printAndWait(`绝顶经验+${Math.trunc(y / 2)}`);
      // EXP:cid[2] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[2] +）
      era.add(`exp:${cid}:2`, Math.trunc(y / 2));
    } else {
      await era.printAndWait(
        `${name_of(cid)}习惯了和${partner_age}${marriage_name(cid)}过夫妻生活了。`,
      );
      era.print(`私处宝珠+${chara(cid).chara.结婚爱情 * 20 * y + 10}`);
      era.print(`私处经验+${y}`);
      era.print(`精液经验+${y}`);
      // JUEL[1] + = (CFLAG:cid[602] * 20 * y + 10)（变量语义：JUEL 族，(cid)[1] +）
      era.add(`juel:${cid}:1`, chara(cid).chara.结婚爱情 * 20 * y + 10);
      // EXP[0] + = y（变量语义：EXP 族，(cid)[0] +）
      era.add(`exp:${cid}:0`, y);
      // EXP[20] + = y（变量语义：EXP 族，(cid)[20] +）
      era.add(`exp:${cid}:20`, y);
      // CFLAG[107] + = y（变量语义：CFLAG 族，(cid)[107] +）
      era.add(`cflag:${cid}:107`, y);

      era.print(
        `屈服、欲情、恭顺、耻情、苦痛宝珠+${chara(cid).chara.结婚爱情 * 20 * y + 10}`,
      );
      // JUEL:cid[6] + = (CFLAG:cid[602] * 20 * y + 10 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 20 * y + 10);
      // JUEL:cid[5] + = (CFLAG:cid[602] * 20 * y + 10 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 20 * y + 10);
      // JUEL:cid[4] + = (CFLAG:cid[602] * 20 * y + 10 )（变量语义：JUEL 族，cid[4] +）
      era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 20 * y + 10);
      // JUEL:cid[8] + = (CFLAG:cid[602] * 20 * y + 10 )（变量语义：JUEL 族，cid[8] +）
      era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 20 * y + 10);
      // JUEL:cid[9] + = (CFLAG:cid[602] * 20 * y + 10 )（变量语义：JUEL 族，cid[9] +）
      era.add(`juel:${cid}:9`, chara(cid).chara.结婚爱情 * 20 * y + 10);

      era.print(`话术+${chara(cid).chara.结婚爱情 * 20 * y + 10}`);
      // JUEL:cid[7] + = (CFLAG:cid[602] * 20 * y + 10 )（变量语义：JUEL 族，cid[7] +）
      era.add(`juel:${cid}:7`, chara(cid).chara.结婚爱情 * 20 * y + 10);

      await era.printAndWait(`绝顶经验+${Math.trunc(y / 2)}`);
      // EXP:cid[2] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[2] +）
      era.add(`exp:${cid}:2`, Math.trunc(y / 2));
    }
  } else {
    if (
      chara(cid).chara.私处封印 == 1 ||
      (chara(cid).chara.特别服装类型 == 79 &&
        chara(cid).train.着衣状态 & 64 &&
        game.system.着衣系统) ||
      chara(cid).chara.男人 == 1
    ) {
      await era.printAndWait(`${name_of(cid)}的肛门被强行侵犯。`);
      era.print(`肛门宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`);
      era.print(`肛门经验+${y}`);
      era.print(`精液经验+${y}`);
      // JUEL:cid[2] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[2] +）
      era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // EXP:cid[1] + = y（变量语义：EXP 族，cid[1] +）
      era.add(`exp:${cid}:1`, y);
      // EXP:cid[20] + = y（变量语义：EXP 族，cid[20] +）
      era.add(`exp:${cid}:20`, y);

      era.print(
        `屈服、欲情、恭顺、耻情、苦痛宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`,
      );
      // JUEL:cid[6] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[5] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[4] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[4] +）
      era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[8] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[8] +）
      era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[9] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[9] +）
      era.add(`juel:${cid}:9`, chara(cid).chara.结婚爱情 * 10 * y + 10);

      era.print(`话术+${chara(cid).chara.结婚爱情 * 10 * y + 10}`);
      // JUEL:cid[7] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[7] +）
      era.add(`juel:${cid}:7`, chara(cid).chara.结婚爱情 * 10 * y + 10);

      await era.printAndWait(`绝顶经验+${Math.trunc(y / 2)}`);
      // EXP:cid[2] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[2] +）
      era.add(`exp:${cid}:2`, Math.trunc(y / 2));
    } else {
      await era.printAndWait(
        `${name_of(cid)}被${marriage_name(cid)}强行播种。`,
      );
      era.print(`私处宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`);
      era.print(`私处经验+${y}`);
      era.print(`精液经验+${y}`);
      // JUEL:cid[1] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[1] +）
      era.add(`juel:${cid}:1`, chara(cid).chara.结婚爱情 * 10 * y + 10);

      // EXP:cid[0] + = y（变量语义：EXP 族，cid[0] +）
      era.add(`exp:${cid}:0`, y);
      // EXP:cid[20] + = y（变量语义：EXP 族，cid[20] +）
      era.add(`exp:${cid}:20`, y);
      // CFLAG:cid[107] + = y（变量语义：CFLAG 族，cid[107] +）
      era.add(`cflag:${cid}:107`, y);

      era.print(
        `屈服、欲情、恭顺、耻情、苦痛宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`,
      );
      // JUEL:cid[6] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[5] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[4] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[4] +）
      era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[8] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[8] +）
      era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[9] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[9] +）
      era.add(`juel:${cid}:9`, chara(cid).chara.结婚爱情 * 10 * y + 10);

      era.print(`话术+${chara(cid).chara.结婚爱情 * 10 * y + 10}`);
      // JUEL:cid[7] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[7] +）
      era.add(`juel:${cid}:7`, chara(cid).chara.结婚爱情 * 10 * y + 10);

      await era.printAndWait(`绝顶经验+${Math.trunc(y / 2)}`);
      // EXP:cid[2] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[2] +）
      era.add(`exp:${cid}:2`, Math.trunc(y / 2));
    }
  }

  return y;
}

// girl_marriage_day,cid
//
async function girl_marriage_day(cid, y = 1, rand = default_rand) {
  const partner_age = chara(cid).chara.恋母情结
    ? '熟女'
    : chara(cid).chara.正太控
      ? '幼女'
      : '';

  await era.printAndWait(
    `${name_of(cid)}和${partner_age}${marriage_name(cid)}一同生活着。`,
  );

  if (chara(cid).chara.男人 || chara(cid).chara.扶她) {
    if (chara(cid).chara.阴茎的状态 == 2) {
      if (
        marriage_partner_status(cid) == 0 &&
        rand(10) == 0 &&
        game.dungeon.游戏设定 & 128
      ) {
        // CFLAG[603]  = 1（变量语义：CFLAG 族，(cid)[603]）
        era.set(`cflag:${cid}:603`, 1);
      } else if (marriage_partner_status(cid) == 1 && rand(10) == 0) {
        // CFLAG[603]  = 2（变量语义：CFLAG 族，(cid)[603]）
        era.set(`cflag:${cid}:603`, 2);
      } else if (marriage_partner_status(cid) == 1 && rand(9) == 0) {
        // CFLAG[603]  = 0（变量语义：CFLAG 族，(cid)[603]）
        era.set(`cflag:${cid}:603`, 0);
      } else if (marriage_partner_status(cid) == 2 && rand(10) == 0) {
        // CFLAG[603]  = 3（变量语义：CFLAG 族，(cid)[603]）
        era.set(`cflag:${cid}:603`, 3);
      } else if (marriage_partner_status(cid) == 2 && rand(9) == 0) {
        // CFLAG[603]  = 0（变量语义：CFLAG 族，(cid)[603]）
        era.set(`cflag:${cid}:603`, 0);
      }

      if (
        marriage_partner_status(cid) == 2 ||
        marriage_partner_status(cid) == 3
      ) {
        await era.printAndWait(
          `${partner_age}${marriage_name(cid)}对${name_of(cid)}的短小包茎已经感到厌倦了。`,
        );
      } else if (rand(2) == 0) {
        await era.printAndWait(
          `短小包茎的${name_of(cid)}无法满足${partner_age}${marriage_name(cid)}，没抽动几次就去了。`,
        );
      } else {
        await era.printAndWait(
          `短小包茎的${name_of(cid)}被${partner_age}${marriage_name(cid)}用手轻易地搞定。`,
        );
      }
    } else if (chara(cid).chara.阴茎的状态 == 1) {
      if (rand(2) == 0) {
        await era.printAndWait(
          `巨根的${name_of(cid)}被${partner_age}${marriage_name(cid)}缠着做了通宵。`,
        );
      } else {
        await era.printAndWait(
          `巨根的${name_of(cid)}被${partner_age}${marriage_name(cid)}榨取了好几次。`,
        );
      }
    } else if (chara(cid).chara.阴茎的状态 == 4) {
      await era.printAndWait(
        `持有马阴茎的${name_of(cid)}像要把${partner_age}${marriage_name(cid)}操坏似的持续做爱着。`,
      );
    } else {
      if (rand(2) == 0) {
        await era.printAndWait(`${name_of(cid)}成为肉壶的俘虏了。`);
      } else {
        await era.printAndWait(
          `${name_of(cid)}腰都快被${partner_age}${marriage_name(cid)}弄得直不起来了。`,
        );
      }
    }
  } else if (chara(cid).train.百合中毒 >= 1 || cid === 0) {
    if (rand(2) == 0) {
      await era.printAndWait(
        `${name_of(cid)}在与${partner_age}${marriage_name(cid)}的生活中感到喜悦……`,
      );
    } else {
      await era.printAndWait(
        `${name_of(cid)}在与${partner_age}${marriage_name(cid)}的情爱中感到喜悦……`,
      );
    }
  } else if (chara(cid).chara.百合气质 >= 1) {
    await era.printAndWait(
      `${name_of(cid)}被${partner_age}${marriage_name(cid)}抱着，也不是不能接受。`,
    );
  } else {
    await era.printAndWait(`${name_of(cid)}紧紧地封闭着自己的心。`);

    await era.printAndWait(
      `愤怒的${partner_age}${marriage_name(cid)}拿起了鞭子狠狠的教育了${name_of(cid)}`,
    );
    era.print(`苦痛、屈服宝珠+${chara(cid).chara.结婚爱情 * 2 * y + 2}`);
    // JUEL:cid[9] + = (CFLAG:cid[602] * 2 * y + 2 )（变量语义：JUEL 族，cid[9] +）
    era.add(`juel:${cid}:9`, chara(cid).chara.结婚爱情 * 2 * y + 2);
    // JUEL:cid[6] + = (CFLAG:cid[602] * 2 * y + 2 )（变量语义：JUEL 族，cid[6] +）
    era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 2 * y + 2);
    await era.printAndWait(`被虐、异常、绝顶经验+${y}`);
    // EXP:cid[2] + = y（变量语义：EXP 族，cid[2] +）
    era.add(`exp:${cid}:2`, y);
    // EXP:cid[30] + = y（变量语义：EXP 族，cid[30] +）
    era.add(`exp:${cid}:30`, y);
    // EXP:cid[50] + = y（变量语义：EXP 族，cid[50] +）
    era.add(`exp:${cid}:50`, y);
  }

  if (marriage_partner_status(cid) == 1) {
    await era.printAndWait(
      `${name_of(cid)}的${marriage_name(cid)}妻子有外遇了。`,
    );
  } else if (marriage_partner_status(cid) == 2) {
    await era.printAndWait(
      `从门缝里偷看到，${name_of(cid)}的${marriage_name(cid)}妻子正在床上与陌生男子做爱。`,
    );
    await era.printAndWait(`${name_of(cid)}悄悄地离开了那个地方……`);
  } else if (marriage_partner_status(cid) == 3) {
    await era.printAndWait(
      `从门缝里偷看到，${name_of(cid)}的腹部膨胀的${marriage_name(cid)}妻子正在床上与陌生男子做爱。`,
    );
    await era.printAndWait(`${name_of(cid)}悄悄地离开了那个地方……`);
  }

  if (marriage_partner_status(cid) == 2 || marriage_partner_status(cid) == 3) {
    await era.printAndWait(`${name_of(cid)}考虑着如何报复出轨的妻子`);
    if (rand(2) == 0 && chara(cid).event.施虐狂 == 0) {
      await era.printAndWait(`于是，欲望驱使下，${name_of(cid)}卖春了……`);
      era.print(`屈服、欲情、恭顺宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`);
      await era.printAndWait(`卖淫经验+${y * 2}`);
      // JUEL:cid[6] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[5] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[4] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[4] +）
      era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // EXP:cid[74] + = y * 2（变量语义：EXP 族，cid[74] +）
      era.add(`exp:${cid}:74`, y * 2);
    } else {
      await era.printAndWait(
        `于是，${name_of(cid)}抽出鞭子准备狠狠的教训${partner_age}${marriage_name(cid)}`,
      );
      era.print(`欲情宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`);
      // JUEL:cid[5] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      await era.printAndWait(`施虐、异常经验+${y * 2}`);
      // EXP:cid[33] + = y * 2（变量语义：EXP 族，cid[33] +）
      era.add(`exp:${cid}:33`, y * 2);
      // EXP:cid[50] + = y * 2（变量语义：EXP 族，cid[50] +）
      era.add(`exp:${cid}:50`, y * 2);
    }
  } else if (chara(cid).chara.男人) {
    era.print(`阴茎宝珠+${y * 10}`);
    era.print(`欲情宝珠+${y * 10}`);
    era.print(`射精经验+1`);
    // JUEL[0] + = y * 10（变量语义：JUEL 族，(cid)[0] +）
    era.add(`juel:${cid}:0`, y * 10);
    // JUEL[5] + = y * 10（变量语义：JUEL 族，(cid)[5] +）
    era.add(`juel:${cid}:5`, y * 10);
    // EXP[3] + = 1（变量语义：EXP 族，(cid)[3] +）
    chara(cid).train.射精经验 += 1;
  } else if (chara(cid).chara.扶她) {
    if (
      (chara(cid).chara.看轻贞操 == 1 ||
        chara(cid).chara.双性恋 == 1 ||
        chara(cid).event.露出狂 == 1 ||
        chara(cid).system.欲望 >= 3) &&
      rand(2) == 0
    ) {
      await era.printAndWait(`欲望驱使下，${name_of(cid)}卖春了……`);
      era.print(`屈服、欲情、恭顺宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`);
      await era.printAndWait(`卖淫经验+${y * 2}`);
      // JUEL:cid[6] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[5] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[4] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[4] +）
      era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // EXP:cid[74] + = y * 2（变量语义：EXP 族，cid[74] +）
      era.add(`exp:${cid}:74`, y * 2);
    } else if (
      chara(cid).stronghold.淫乱 == 1 ||
      chara(cid).dungeon.妓女 == 1 ||
      chara(cid).dungeon.倾城 == 1 ||
      has_regular_customer(cid) == 1 ||
      is_courting(cid) == 1
    ) {
      await era.printAndWait(`欲望驱使下，${name_of(cid)}卖春了……`);
      era.print(`屈服、欲情、恭顺宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`);
      await era.printAndWait(`卖淫经验+${y * 2}`);
      // JUEL:cid[6] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[5] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[4] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[4] +）
      era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // EXP:cid[74] + = y * 2（变量语义：EXP 族，cid[74] +）
      era.add(`exp:${cid}:74`, y * 2);
    }

    if (
      (chara(cid).event.施虐狂 == 1 || chara(cid).chara.小恶魔 == 1) &&
      rand(10) <= 6
    ) {
      await era.printAndWait(
        `意犹未尽的${name_of(cid)}抽出鞭子狠狠的教训了${partner_age}${marriage_name(cid)}`,
      );
      era.print(`欲情宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`);
      // JUEL:cid[5] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      await era.printAndWait(`施虐、异常经验+${y * 2}`);
      // EXP:cid[33] + = y * 2（变量语义：EXP 族，cid[33] +）
      era.add(`exp:${cid}:33`, y * 2);
      // EXP:cid[50] + = y * 2（变量语义：EXP 族，cid[50] +）
      era.add(`exp:${cid}:50`, y * 2);
    } else if (chara(cid).event.受虐狂 == 1) {
      await era.printAndWait(
        `${name_of(cid)}叼着鞭子，像狗一样爬到${partner_age}${marriage_name(cid)}跟前……`,
      );
      era.print(`苦痛、屈服宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`);
      // JUEL:cid[9] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[9] +）
      era.add(`juel:${cid}:9`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[6] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      await era.printAndWait(`被虐、异常、绝顶经验+${y * 3}`);
      // EXP:cid[2] + = y * 3（变量语义：EXP 族，cid[2] +）
      era.add(`exp:${cid}:2`, y * 3);
      // EXP:cid[30] + = y * 3（变量语义：EXP 族，cid[30] +）
      era.add(`exp:${cid}:30`, y * 3);
      // EXP:cid[50] + = y * 3（变量语义：EXP 族，cid[50] +）
      era.add(`exp:${cid}:50`, y * 3);
    }
  } else {
    if (
      (chara(cid).chara.看轻贞操 == 1 ||
        chara(cid).chara.双性恋 == 1 ||
        chara(cid).event.露出狂 == 1 ||
        chara(cid).system.欲望 >= 3) &&
      rand(2) == 0
    ) {
      await era.printAndWait(`欲望驱使下，${name_of(cid)}卖春了……`);
      era.print(`屈服、欲情、恭顺宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`);
      await era.printAndWait(`卖淫经验+${y * 2}`);
      // JUEL:cid[6] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[5] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[4] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[4] +）
      era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // EXP:cid[74] + = y * 2（变量语义：EXP 族，cid[74] +）
      era.add(`exp:${cid}:74`, y * 2);
    } else if (
      chara(cid).stronghold.淫乱 == 1 ||
      chara(cid).dungeon.妓女 == 1 ||
      chara(cid).dungeon.倾城 == 1 ||
      has_regular_customer(cid) == 1 ||
      is_courting(cid) == 1
    ) {
      await era.printAndWait(`欲望驱使下，${name_of(cid)}卖春了……`);
      era.print(`屈服、欲情、恭顺宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`);
      await era.printAndWait(`卖淫经验+${y * 2}`);
      // JUEL:cid[6] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[5] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[4] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[4] +）
      era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // EXP:cid[74] + = y * 2（变量语义：EXP 族，cid[74] +）
      era.add(`exp:${cid}:74`, y * 2);
    }

    if (
      (chara(cid).event.施虐狂 == 1 || chara(cid).chara.小恶魔 == 1) &&
      rand(10) <= 6
    ) {
      await era.printAndWait(
        `意犹未尽的${name_of(cid)}抽出鞭子狠狠的教训了${partner_age}${marriage_name(cid)}`,
      );
      era.print(`欲情宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`);
      // JUEL:cid[5] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      await era.printAndWait(`施虐、异常经验+${y * 2}`);
      // EXP:cid[33] + = y * 2（变量语义：EXP 族，cid[33] +）
      era.add(`exp:${cid}:33`, y * 2);
      // EXP:cid[50] + = y * 2（变量语义：EXP 族，cid[50] +）
      era.add(`exp:${cid}:50`, y * 2);
    } else if (chara(cid).event.受虐狂 == 1) {
      await era.printAndWait(
        `${name_of(cid)}叼着鞭子，像狗一样爬到${partner_age}${marriage_name(cid)}跟前……`,
      );
      era.print(`苦痛、屈服宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`);
      // JUEL:cid[9] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[9] +）
      era.add(`juel:${cid}:9`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[6] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      await era.printAndWait(`被虐、异常、绝顶经验+${y * 3}`);
      // EXP:cid[2] + = y * 3（变量语义：EXP 族，cid[2] +）
      era.add(`exp:${cid}:2`, y * 3);
      // EXP:cid[30] + = y * 3（变量语义：EXP 族，cid[30] +）
      era.add(`exp:${cid}:30`, y * 3);
      // EXP:cid[50] + = y * 3（变量语义：EXP 族，cid[50] +）
      era.add(`exp:${cid}:50`, y * 3);
    }
  }

  if (marriage_partner_status(cid) == 3 && rand(10)) {
    await era.printAndWait(
      `${name_of(cid)}的${marriage_name(cid)}妻子平安分娩。`,
    );

    // CFLAG[603]  = 2（变量语义：CFLAG 族，(cid)[603]）
    era.set(`cflag:${cid}:603`, 2);
  }

  return y;
}

// beast_marriage_day,cid
//
async function beast_marriage_day(cid, y = 1) {
  await era.printAndWait(`${name_of(cid)}和${marriage_name(cid)}一同生活着。`);

  if (chara(cid).event.牝犬 == 1 || cid === 0) {
    if (
      chara(cid).chara.私处封印 == 1 ||
      (chara(cid).chara.特别服装类型 == 79 &&
        chara(cid).train.着衣状态 & 64 &&
        game.system.着衣系统) ||
      chara(cid).chara.男人 == 1
    ) {
      await era.printAndWait(
        `${name_of(cid)}如牝犬一般吐着舌头兴奋地扭动腰肢迎接着${marriage_name(cid)}。`,
      );
      era.print(
        `屈服、欲情、恭顺、耻情宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
      );
      // JUEL:cid[6] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[5] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[4] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[4] +）
      era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[8] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[8] +）
      era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      era.print(`肛门宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`);
      // JUEL:cid[2] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[2] +）
      era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      era.print(`绝顶经验+${Math.trunc(y / 2)}`);
      // EXP:cid[2] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[2] +）
      era.add(`exp:${cid}:2`, Math.trunc(y / 2));
      await era.printAndWait(`兽奸、异常、被虐经验+${y}`);
      // EXP:cid[56] + = y（变量语义：EXP 族，cid[56] +）
      era.add(`exp:${cid}:56`, y);
      // EXP:cid[50] + = y（变量语义：EXP 族，cid[50] +）
      era.add(`exp:${cid}:50`, y);
      // EXP:cid[30] + = y（变量语义：EXP 族，cid[30] +）
      era.add(`exp:${cid}:30`, y);
    } else {
      await era.printAndWait(
        `${name_of(cid)}如牝犬一般吐着舌头兴奋地扭动腰肢迎接着${marriage_name(cid)}。`,
      );
      era.print(
        `屈服、欲情、恭顺、耻情宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`,
      );
      // JUEL:cid[6] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[5] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[4] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[4] +）
      era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[8] + = (CFLAG:cid[602] * 5 * y + 5 )（变量语义：JUEL 族，cid[8] +）
      era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      era.print(`私处、肛门宝珠+${chara(cid).chara.结婚爱情 * 5 * y + 5}`);

      // JUEL:cid[2] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[2] +）
      era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * 5 * y + 5);
      // JUEL:cid[1] + = (CFLAG:cid[602] * 5 * y + 5)（变量语义：JUEL 族，cid[1] +）
      era.add(`juel:${cid}:1`, chara(cid).chara.结婚爱情 * 5 * y + 5);

      era.print(`苦痛宝珠+${chara(cid).system.顺从 * y * 50 + 10}`);
      // JUEL:cid[9] + = (ABL:cid[10] * y * 50 + 10 )（变量语义：JUEL 族，cid[9] +）
      era.add(`juel:${cid}:9`, chara(cid).system.顺从 * y * 50 + 10);

      era.print(`绝顶经验+${Math.trunc(y / 2)}`);
      // EXP:cid[2] + = Math.trunc(y / 2)（变量语义：EXP 族，cid[2] +）
      era.add(`exp:${cid}:2`, Math.trunc(y / 2));
      await era.printAndWait(`兽奸、异常、被虐经验+${y}`);
      // EXP:cid[56] + = y（变量语义：EXP 族，cid[56] +）
      era.add(`exp:${cid}:56`, y);
      // EXP:cid[50] + = y（变量语义：EXP 族，cid[50] +）
      era.add(`exp:${cid}:50`, y);
      // EXP:cid[30] + = y（变量语义：EXP 族，cid[30] +）
      era.add(`exp:${cid}:30`, y);

      // CFLAG:cid[107] + = y（变量语义：CFLAG 族，cid[107] +）
      era.add(`cflag:${cid}:107`, y);
    }
  } else if (chara(cid).train.兽奸中毒 >= 1 || chara(cid).chara.结婚爱情 > 40) {
    if (
      chara(cid).chara.私处封印 == 1 ||
      (chara(cid).chara.特别服装类型 == 79 &&
        chara(cid).train.着衣状态 & 64 &&
        game.system.着衣系统) ||
      chara(cid).chara.男人 == 1
    ) {
      await era.printAndWait(
        `${name_of(cid)}如牝犬一般吐着舌头兴奋地扭动腰肢迎接着${marriage_name(cid)}。`,
      );
      era.print(
        `屈服、欲情、恭顺、耻情宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`,
      );
      // JUEL:cid[6] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[5] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[4] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[4] +）
      era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[8] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[8] +）
      era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      era.print(`肛门宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`);
      // JUEL:cid[2] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[2] +）
      era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      era.print(`苦痛宝珠+${chara(cid).system.顺从 * y * 100 + 10}`);
      // JUEL:cid[9] + = (ABL:cid[10] * y * 100 + 10 )（变量语义：JUEL 族，cid[9] +）
      era.add(`juel:${cid}:9`, chara(cid).system.顺从 * y * 100 + 10);
      era.print(`绝顶经验+${y}`);
      // EXP:cid[2] + = y（变量语义：EXP 族，cid[2] +）
      era.add(`exp:${cid}:2`, y);
      await era.printAndWait(`兽奸、异常、被虐经验+${y * 2}`);
      // EXP:cid[56] + = y * 2（变量语义：EXP 族，cid[56] +）
      era.add(`exp:${cid}:56`, y * 2);
      // EXP:cid[50] + = y * 2（变量语义：EXP 族，cid[50] +）
      era.add(`exp:${cid}:50`, y * 2);
      // EXP:cid[30] + = y * 2（变量语义：EXP 族，cid[30] +）
      era.add(`exp:${cid}:30`, y * 2);
    } else {
      await era.printAndWait(
        `${name_of(cid)}如牝犬一般吐着舌头兴奋地扭动腰肢迎接着${marriage_name(cid)}。`,
      );
      era.print(
        `屈服、欲情、恭顺、耻情宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`,
      );
      // JUEL:cid[6] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[5] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[4] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[4] +）
      era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[8] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[8] +）
      era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      era.print(`私处、肛门宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`);

      // JUEL:cid[2] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[2] +）
      era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[1] + = (CFLAG:cid[602] * 10 * y + 10)（变量语义：JUEL 族，cid[1] +）
      era.add(`juel:${cid}:1`, chara(cid).chara.结婚爱情 * 10 * y + 10);

      era.print(`苦痛宝珠+${chara(cid).system.顺从 * y * 100 + 10}`);
      // JUEL:cid[9] + = (ABL:cid[10] * y * 100 + 10 )（变量语义：JUEL 族，cid[9] +）
      era.add(`juel:${cid}:9`, chara(cid).system.顺从 * y * 100 + 10);

      era.print(`绝顶经验+${y}`);
      // EXP:cid[2] + = y（变量语义：EXP 族，cid[2] +）
      era.add(`exp:${cid}:2`, y);
      await era.printAndWait(`兽奸、异常、被虐经验+${y * 2}`);
      // EXP:cid[56] + = y * 2（变量语义：EXP 族，cid[56] +）
      era.add(`exp:${cid}:56`, y * 2);
      // EXP:cid[50] + = y * 2（变量语义：EXP 族，cid[50] +）
      era.add(`exp:${cid}:50`, y * 2);
      // EXP:cid[30] + = y * 2（变量语义：EXP 族，cid[30] +）
      era.add(`exp:${cid}:30`, y * 2);
    }
  } else {
    await era.printAndWait(
      `从不正眼看${marriage_name(cid)}，${name_of(cid)}陷入了深深的绝望中……`,
    );
    await era.printAndWait(
      `屈服、恐怖宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`,
    );
    // JUEL:cid[6] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[6] +）
    era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[10] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[10] +）
    era.add(`juel:${cid}:10`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  }

  return y;
}

// brain_marriage_day,cid
//
async function brain_marriage_day(cid, y = 1, rand = default_rand) {
  let fantasy;
  if (chara(cid).stronghold.淫乱 || chara(cid).stronghold.爱慕) {
    fantasy = name_of(0);
  } else if (chara(cid).dungeon.恋人) {
    fantasy = LOVER_NAMES.get(chara(cid).dungeon.恋人) || '恋人';
  } else if (chara(cid).chara.成为勇者前的生活 == 21 || chara(cid).chara.人妻) {
    fantasy = '在故乡等待的伴侣';
  } else if (chara(cid).train.兽奸中毒 >= 1) {
    fantasy = '魔兽';
  } else {
    fantasy = '性幻想对象';
  }
  y =
    (chara(cid).system.欲望 || 0) +
    (chara(cid).system.露出癖 || 0) +
    (chara(cid).train.自慰中毒 || 0);
  await era.printAndWait(`${name_of(cid)}和${marriage_name(cid)}一同生活着。`);
  if (chara(cid).event.漏尿癖 == 1 || rand(20) == 0) {
    await era.printAndWait(
      `偶然看到${marriage_name(cid)}的样子，${name_of(cid)}就忍不住失禁了。`,
    );
    if (chara(cid).event.漏尿癖 == 0) {
      await era.printAndWait(`${name_of(cid)}获得【${talent_name(57)}】`);
      // TALENT:cid[57]  = 1（变量语义：TALENT 族，cid[57]）
      chara(cid).event.漏尿癖 = 1;
    }
    await era.printAndWait(`放尿、异常经验+${y}`);
    // EXP:cid[31] + = y（变量语义：EXP 族，cid[31] +）
    chara(cid).system.放尿经验 += y;
    // EXP:cid[50] + = y（变量语义：EXP 族，cid[50] +）
    era.add(`exp:${cid}:50`, y);
    await era.printAndWait(
      `屈服、恐怖宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`,
    );
    // JUEL:cid[6] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[6] +）
    era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[10] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[10] +）
    era.add(`juel:${cid}:10`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  } else {
    await era.printAndWait(
      `被${marriage_name(cid)}从耳朵侵犯脑部的${name_of(cid)}，翻着白眼流着口水失神了`,
    );
    await era.printAndWait(
      `因为${marriage_name(cid)}分泌的体液产生了异常的幻觉`,
    );
    era.print(
      pick(
        [
          `${name_of(cid)}走到人来人往的街道上，脱掉衣服公开自慰着，不断地反覆高潮直到晕倒为止……`,
          `因幻觉的作用，${name_of(cid)}将大厅当成浴室，开始脱衣服当众洗澡了起来……`,
          `${name_of(cid)}将庭园的大树当成${fantasy}进行求爱，用大腿紧紧夹紧着树干，不知廉耻地摩擦着……`,
          `${name_of(cid)}将楼梯的扶杆当成${fantasy}，张开大腿坐在上面，用下体不停地摩擦着……`,
        ],
        rand,
      ),
    );
    await era.printAndWait(`调教失神经验+1`);
    await era.printAndWait(`调教自慰经验+${chara(cid).chara.结婚爱情 * y}`);
    // EXP:cid[65] + = 1（变量语义：EXP 族，cid[65] +）
    chara(cid).train.调教失神经验 += 1;
    // EXP:cid[11] + = y * CFLAG:cid[602]（变量语义：EXP 族，cid[11] +）
    era.add(`exp:${cid}:11`, y * chara(cid).chara.结婚爱情);
    await era.printAndWait(
      `${clitoris_word(cid)}、欲情、恭顺、耻情宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`,
    );
    // JUEL:cid[0] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[0] +）
    era.add(`juel:${cid}:0`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[5] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[5] +）
    era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[4] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[4] +）
    era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 10 * y + 10);
    // JUEL:cid[8] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[8] +）
    era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 10 * y + 10);
  }

  return y;
}

// horse_marriage_day,cid
//
async function horse_marriage_day(cid, y = 1, rand = default_rand) {
  await era.printAndWait(
    `${name_of(cid)}和${marriage_name(cid)}一起在马厩里生活着。`,
  );

  if (chara(cid).event.牝犬 == 1 || cid === 0) {
    if (rand(2) == 0) {
      if (
        chara(cid).chara.私处封印 == 1 ||
        (chara(cid).chara.特别服装类型 == 79 &&
          chara(cid).train.着衣状态 & 64 &&
          game.system.着衣系统) ||
        chara(cid).chara.男人 == 1
      ) {
        await era.printAndWait(
          `${name_of(cid)}嬉笑着跨上了木马，沉浸在与${marriage_name(cid)}的肛交之中……`,
        );

        era.print(
          `屈服、欲情、恭顺、耻情宝珠+${chara(cid).chara.结婚爱情 * 15 * y + 10}`,
        );
        // JUEL:cid[6] + = (CFLAG:cid[602] * 15 * y + 10 )（变量语义：JUEL 族，cid[6] +）
        era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 15 * y + 10);
        // JUEL:cid[5] + = (CFLAG:cid[602] * 15 * y + 10 )（变量语义：JUEL 族，cid[5] +）
        era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 15 * y + 10);
        // JUEL:cid[4] + = (CFLAG:cid[602] * 15 * y + 10 )（变量语义：JUEL 族，cid[4] +）
        era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 15 * y + 10);
        // JUEL:cid[8] + = (CFLAG:cid[602] * 15 * y + 10 )（变量语义：JUEL 族，cid[8] +）
        era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 15 * y + 10);
        era.print(`肛门宝珠+${chara(cid).chara.结婚爱情 * 15 * y + 10}`);
        // JUEL:cid[2] + = (CFLAG:cid[602] * 15 * y + 10)（变量语义：JUEL 族，cid[2] +）
        era.add(`juel:${cid}:2`, chara(cid).chara.结婚爱情 * 15 * y + 10);
        era.print(`苦痛宝珠+${chara(cid).system.顺从 * y * 200 + 10}`);
        // JUEL:cid[9] + = (ABL:cid[10] * y * 200 + 10 )（变量语义：JUEL 族，cid[9] +）
        era.add(`juel:${cid}:9`, chara(cid).system.顺从 * y * 200 + 10);
        era.print(`绝顶经验+${y * 10}`);
        // EXP:cid[2] + = y * 10（变量语义：EXP 族，cid[2] +）
        era.add(`exp:${cid}:2`, y * 10);
        era.print(`兽奸、异常、被虐经验+${y * 10}`);
        // EXP:cid[56] + = y * 10（变量语义：EXP 族，cid[56] +）
        era.add(`exp:${cid}:56`, y * 10);
        // EXP:cid[50] + = y * 10（变量语义：EXP 族，cid[50] +）
        era.add(`exp:${cid}:50`, y * 10);
        // EXP:cid[30] + = y * 10（变量语义：EXP 族，cid[30] +）
        era.add(`exp:${cid}:30`, y * 10);

        era.print(`肛门经验+${y * 10}`);
        await era.printAndWait(`肛门扩张经验+${y * 10}`);
        // EXP:cid[1] + = y * 10（变量语义：EXP 族，cid[1] +）
        era.add(`exp:${cid}:1`, y * 10);
        // EXP:cid[53] + = y * 10（变量语义：EXP 族，cid[53] +）
        era.add(`exp:${cid}:53`, y * 10);
      } else {
        era.print(
          `屈服、欲情、恭顺、耻情宝珠+${chara(cid).chara.结婚爱情 * 15 * y + 10}`,
        );
        // JUEL:cid[6] + = (CFLAG:cid[602] * 15 * y + 10 )（变量语义：JUEL 族，cid[6] +）
        era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 15 * y + 10);
        // JUEL:cid[5] + = (CFLAG:cid[602] * 15 * y + 10 )（变量语义：JUEL 族，cid[5] +）
        era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 15 * y + 10);
        // JUEL:cid[4] + = (CFLAG:cid[602] * 15 * y + 10 )（变量语义：JUEL 族，cid[4] +）
        era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 15 * y + 10);
        // JUEL:cid[8] + = (CFLAG:cid[602] * 15 * y + 10 )（变量语义：JUEL 族，cid[8] +）
        era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 15 * y + 10);
        era.print(`私处宝珠+${chara(cid).chara.结婚爱情 * 15 * y + 10}`);

        // JUEL:cid[1] + = (CFLAG:cid[602] * 15 * y + 10)（变量语义：JUEL 族，cid[1] +）
        era.add(`juel:${cid}:1`, chara(cid).chara.结婚爱情 * 15 * y + 10);

        era.print(`苦痛宝珠+${chara(cid).system.顺从 * y * 200 + 10}`);
        // JUEL:cid[9] + = (ABL:cid[10] * y * 20 + 10 )（变量语义：JUEL 族，cid[9] +）
        era.add(`juel:${cid}:9`, chara(cid).system.顺从 * y * 20 + 10);

        era.print(`绝顶经验+${y * 10}`);
        // EXP:cid[2] + = y * 10（变量语义：EXP 族，cid[2] +）
        era.add(`exp:${cid}:2`, y * 10);
        era.print(`兽奸、异常、被虐经验+${y * 10}`);
        // EXP:cid[56] + = y * 10（变量语义：EXP 族，cid[56] +）
        era.add(`exp:${cid}:56`, y * 10);
        // EXP:cid[50] + = y * 10（变量语义：EXP 族，cid[50] +）
        era.add(`exp:${cid}:50`, y * 10);
        // EXP:cid[30] + = y * 10（变量语义：EXP 族，cid[30] +）
        era.add(`exp:${cid}:30`, y * 10);
        era.print(`私处经验+${y * 10}`);
        await era.printAndWait(`阴道扩张经验+${y * 10}`);
        // EXP:cid[0] + = y * 10（变量语义：EXP 族，cid[0] +）
        era.add(`exp:${cid}:0`, y * 10);
        // EXP:cid[52] + = y * 10（变量语义：EXP 族，cid[52] +）
        era.add(`exp:${cid}:52`, y * 10);

        // CFLAG:cid[107] + = y（变量语义：CFLAG 族，cid[107] +）
        era.add(`cflag:${cid}:107`, y);
      }
    } else {
      await era.printAndWait(
        `${name_of(cid)}把${marriage_name(cid)}满溢的精液喝光了。`,
      );

      era.print(
        `屈服、欲情、恭顺、耻情宝珠+${chara(cid).chara.结婚爱情 * 10 * y + 10}`,
      );
      // JUEL:cid[6] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[6] +）
      era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[5] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[5] +）
      era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[4] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[4] +）
      era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      // JUEL:cid[8] + = (CFLAG:cid[602] * 10 * y + 10 )（变量语义：JUEL 族，cid[8] +）
      era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 10 * y + 10);
      era.print(`口交经验+${y * 5}`);
      era.print(`精液经验+${y * 5}`);
      // EXP:cid[22] + = y * 5（变量语义：EXP 族，cid[22] +）
      era.add(`exp:${cid}:22`, y * 5);
      // EXP:cid[20] + = y * 5（变量语义：EXP 族，cid[20] +）
      era.add(`exp:${cid}:20`, y * 5);
      await era.printAndWait(`兽奸经验+${y * 5}`);
      // EXP:cid[56] + = y * 5（变量语义：EXP 族，cid[56] +）
      era.add(`exp:${cid}:56`, y * 5);
    }
  } else if (chara(cid).train.兽奸中毒 >= 1 || chara(cid).chara.结婚爱情 > 40) {
    await era.printAndWait(
      `${name_of(cid)}细心地舔舐着${marriage_name(cid)}的阴茎。`,
    );

    era.print(
      `屈服、欲情、恭顺、耻情宝珠+${chara(cid).chara.结婚爱情 * 8 * y + 8}`,
    );
    // JUEL:cid[6] + = (CFLAG:cid[602] * 8 * y + 8 )（变量语义：JUEL 族，cid[6] +）
    era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 8 * y + 8);
    // JUEL:cid[5] + = (CFLAG:cid[602] * 8 * y + 8 )（变量语义：JUEL 族，cid[5] +）
    era.add(`juel:${cid}:5`, chara(cid).chara.结婚爱情 * 8 * y + 8);
    // JUEL:cid[4] + = (CFLAG:cid[602] * 8 * y + 8 )（变量语义：JUEL 族，cid[4] +）
    era.add(`juel:${cid}:4`, chara(cid).chara.结婚爱情 * 8 * y + 8);
    // JUEL:cid[8] + = (CFLAG:cid[602] * 8 * y + 8 )（变量语义：JUEL 族，cid[8] +）
    era.add(`juel:${cid}:8`, chara(cid).chara.结婚爱情 * 8 * y + 8);
    era.print(`口交经验+${y * 5}`);
    era.print(`精液经验+${y * 5}`);
    // EXP:cid[22] + = y * 5（变量语义：EXP 族，cid[22] +）
    era.add(`exp:${cid}:22`, y * 5);
    // EXP:cid[20] + = y * 5（变量语义：EXP 族，cid[20] +）
    era.add(`exp:${cid}:20`, y * 5);
    await era.printAndWait(`兽奸经验+${y * 5}`);
    // EXP:cid[56] + = y * 5（变量语义：EXP 族，cid[56] +）
    era.add(`exp:${cid}:56`, y * 5);
  } else {
    await era.printAndWait(`${name_of(cid)}蹲在马厩的角落里，深深地绝望了。`);
    await era.printAndWait(
      `屈服、恐怖宝珠+${chara(cid).chara.结婚爱情 * 8 * y + 8}`,
    );
    // JUEL:cid[6] + = (CFLAG:cid[602] * 8 * y + 8 )（变量语义：JUEL 族，cid[6] +）
    era.add(`juel:${cid}:6`, chara(cid).chara.结婚爱情 * 8 * y + 8);
    // JUEL:cid[10] + = (CFLAG:cid[602] * 8 * y + 8 )（变量语义：JUEL 族，cid[10] +）
    era.add(`juel:${cid}:10`, chara(cid).chara.结婚爱情 * 8 * y + 8);
  }

  return y;
}

// ---------------------------------------------------------------------------
// A6 婚后纪念（2026-10-24 日常剧情加厚）：每月同日的纪念段。
//
// 本块为纯新增，上方既有场景函数一律未动。纪念段只做演出，不改点数、
// 经验与任何状态；每段收尾 waitAnyKey，由主入口在纪念日直接 return 0，
// 本时段跳过常规配偶场景，下个时段恢复正常。
// ---------------------------------------------------------------------------

// marriage_day_anniversary：按配偶类型分发纪念段，统一走 narrative 上下文
async function marriage_day_anniversary(cid, marriage_type, lover_type = 0) {
  await with_style('narrative', async () => {
    if (marriage_type === 900) {
      await marriage_anniversary_dog(cid);
    } else if (marriage_type === 901) {
      await marriage_anniversary_you(cid);
    } else if (marriage_type === 902) {
      await marriage_anniversary_lover(cid, lover_type);
    } else if (
      (marriage_partner_character(cid) || 0) > 0 ||
      marriage_type > 902
    ) {
      await marriage_anniversary_chara(cid);
    } else {
      await marriage_anniversary_monster(cid);
    }
    await era.waitAnyKey();
  });
  return 0;
}

// 野狗配偶：野狗叼东西来讨好的滑稽温情
async function marriage_anniversary_dog(cid) {
  const name = name_of(cid);
  await era.printAndWait(
    `野狗不知从哪里叼来半根啃剩的骨头，郑重其事地摆在${name}脚边。`,
  );
  await era.printAndWait(
    `它围着${name}转了两圈，尾巴摇个不停，一副等着领赏的模样。`,
  );
  era.print(
    `${name}把骨头推了回去，野狗愣了愣，又叼回来摆上。来回三趟，最后一人一狗把骨头分着啃完了。`,
  );
}

// 魔王本人配偶：您与她的纪念，语气按素质分爱慕/淫乱两支；素质两不沾的
// （被锁链拴着陪侍的那类）另给一支安静的收场，免得纪念日演错语气
async function marriage_anniversary_you(cid) {
  const name = name_of(cid);
  const inner_wife =
    (is_inner_circle(cid) && (era.get(`cflag:${cid}:9355`) || 0) !== 1) ||
    is_summoned_monster(cid);
  if (cid === 37 && chara(cid).stronghold.淫乱 != 1) {
    await era.printAndWait(`${name}早早把寝宫点缀上魔界夜光花，在案几上摆好两只剔透的酒杯。`);
    await era.printAndWait(`「魔王大人，今天可是咱们成婚满月的纪念日哦♪ 露露姆每一天都在心里甜滋滋地数着呢❤」`);
    era.print(`您饮尽杯中果酒，${name}便幸福地依偎进您怀里，魅魔尾巴轻轻缠上您的手腕。`);
  } else if (chara(cid).stronghold.爱慕 == 1 || inner_wife) {
    await era.printAndWait(`${name}把屋子收拾了一遍，又在桌上摆出两只杯子。`);
    await era.printAndWait(`「这个日子，我一直数着呢。」给您斟满的时候，手很稳。`);
    era.print(
      `您喝了一口。${name}就在您身边坐下，谁都没有再说话，谁也没有必要说话。`,
    );
  } else if (chara(cid).stronghold.淫乱 == 1) {
    await era.printAndWait(
      `${name}一反常态地没有闹，贴在您身边坐下，手指一圈一圈缠着您的小臂。`,
    );
    await era.printAndWait(`「这个日子我可记着呢。庆祝的法子，昨晚就盘算好了。」`);
    era.print(`凑到您耳边，把法子一条一条数出来。数到第三条，您按住了她的嘴。`);
  } else if (is_unique_cast(cid)) {
    await era.printAndWait(`寝宫里的烛火比往常更暖一些，桌上静静摆着两只酒杯。`);
    await era.printAndWait(`您把其中一只杯子推到${name}面前，没有多说什么。`);
    era.print(`${name}怔怔地望着杯中晃动的倒影，指尖轻轻摩挲着杯沿，直到夜色深沉。`);
  } else {
    await era.printAndWait(`链子今天没有换新的，屋里比往常安静。`);
    await era.printAndWait(`您把一只杯子放到${name}够得着的地方，没有说话。`);
    era.print(`${name}低着头看了很久。酒没有喝，杯子握了一整夜。`);
  }
}

// 恋人配偶：两人相处的小片段
async function marriage_anniversary_lover(cid, lover_type) {
  const name = name_of(cid);
  const lover_name = LOVER_NAMES.get(lover_type) ?? '恋人';
  await era.printAndWait(
    `${name}和${lover_name}难得都没什么事，凑在檐廊下分一碟果子。`,
  );
  era.print(`最大的一颗被让了出去，让得不动声色。`);
  await era.printAndWait(
    `一碟果子吃完，天也黑透了。谁都没提该回去了，就又坐了一会儿。`,
  );
}

// 角色配偶（CFLAG:609>0 及 902 以外的角色婚姻）：婚礼对象的日常
async function marriage_anniversary_chara(cid) {
  const name = name_of(cid);
  const family = search_family(cid, 'MARRIAGE');
  const spouse_name = family < 0 ? '奴隶' : name_of(family);
  await era.printAndWait(
    `今天${name}和${spouse_name}都没有早起，两个人在床上多赖了一会儿。`,
  );
  era.print(
    `${spouse_name}替${name}把散开的头发一缕一缕拢好，动作生疏，胜在认真。`,
  );
  await era.printAndWait(
    `日子和往常没有什么不同。往后的日子，大概也会这样过下去。`,
  );
}

// 怪物配偶（900 以外的异种配偶）：通用一段，语感随各怪物配偶场景
async function marriage_anniversary_monster(cid) {
  const name = name_of(cid);
  const monster_name = marriage_name(cid);
  await era.printAndWait(
    `${monster_name}今天难得安分，没有缠着${name}，只是远远跟着，赶也赶不走。`,
  );
  era.print(`到了夜里，又悄悄凑回来，贴着${name}睡下的地方停下，一动也不动。`);
  await era.printAndWait(
    `这样的日子说不上为什么特别。可每个月到了这一天，${monster_name}总是安分得反常。`,
  );
}

module.exports = {
  marriage_day,
  marriage_day_dog,
  marriage_day_you,
  marriage_day_lovers,
  marriage_day_slave,
  orc_marriage_day,
  slime_marriage_day,
  insect_marriage_day,
  ivy_marriage_day,
  syokusyu_marriage_day,
  faily_marriage_day,
  giant_marriage_day,
  man_marriage_day,
  girl_marriage_day,
  beast_marriage_day,
  brain_marriage_day,
  horse_marriage_day,
};
