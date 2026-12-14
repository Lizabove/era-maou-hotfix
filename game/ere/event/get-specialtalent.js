/**
 * @file 特殊素质获得判定（issue #405）：调教/据点侧信息达标后追加素质与
 * 强制体变的检查。
 *
 * 两处调用（回合结算与调教主循环，见下方调用点注释）都传 SEIIN（有无射精，
 * 后续 `EXP:0` 增量判定用），本文件函数签名与既有调用一致（默认参数按原样保留），
 * 不改任何调用点。
 *
 * 移植说明：
 *   - 「TARGET 不是已加入角色」的越界检查按 #21 扁平化的 ID 语义改写
 *     （page-select-target.js 先例）：判「cid 不在已加入角色列表」；
 *   - 全篇 `%TALENTNAME:n%`/`%EX_TALENTNAME:n%` 一律走名字表运行时查询
 *     （`talentname:n`/`ex_talentname(n)`），不硬编码中文标签——
 *     数据驱动查表，硬编码等于另开一份可能与 `yml/Talent.yml` 不一致的
 *     真相源；
 *   - **闘姫の修得段（`EXP:76 → TALENT:188`）是死代码**：它紧邻的上一句是
 *     无条件 `CALL CHECK_SPECIALSKIL_BODYSHIFT` + `RETURN 0`（核对过其上
 *     全部 IF/ENDIF 均已闭合，两行是顶层无条件语句），此后的闘姫判定永远
 *     执行不到；全库唯一给 `TALENT:188` 赋值的地方就是这段死代码，「争斗
 *     女王」素质因此在旧实现里事实上从未被授予。移植不构造这段不可达
 *     逻辑（与 `END31` 同类死代码处置方式一致：不实现，
 *     登记说明）；
 *   - `PRECIPITATE_WITHDRAWAL_BE_A_WRECK` 式的「门槛与生效素质错位」在本
 *     文件不存在，但**「強化素質」段的 101/103 两个移除走 PRINTFORMW（等
 *     键），105/107 两个走 PRINTFORM（不等键）**——字面量如此，保留这一
 *     不对称；
 *   - CFLAG:9 之外没有其他跨函数残留依赖，TARGET 全部显式改成 `cid` 参数
 *     （issue #5 决议第 6 条：函数内部一律参数化，不读全局角色指针）。
 */

'use strict';

const era = require('#/era-electron');
const { should_tiptoe } = require('#/system/train/stature-gate');
const { game } = require('#/facade/game');
const { chara_callname, chara_nickname } = require('#/utils/callname-utils');
const { ex_talentname } = require('#/chara/chara-ex');
const { log_caught_error } = require('#/utils/safe-catch');

const MASTER = 0;

function get(name) {
  return era.get(name) || 0;
}
function talent(cid, n) {
  return get(`talent:${cid}:${n}`);
}
function set_talent(cid, n, v) {
  era.set(`talent:${cid}:${n}`, v);
}
function abl(cid, n) {
  return get(`abl:${cid}:${n}`);
}
function set_abl(cid, n, v) {
  era.set(`abl:${cid}:${n}`, v);
}
function exp(cid, n) {
  return get(`exp:${cid}:${n}`);
}
function cflag(cid, n) {
  return get(`cflag:${cid}:${n}`);
}
function set_cflag(cid, n, v) {
  era.set(`cflag:${cid}:${n}`, v);
}
function mark(cid, n) {
  return get(`mark:${cid}:${n}`);
}
function juel(cid, n) {
  return get(`juel:${cid}:${n}`);
}
function base(cid, n) {
  return get(`base:${cid}:${n}`);
}
function talent_name(n) {
  return era.get(`talentname:${n}`) || '';
}
function she(cid) {
  return talent(cid, 122) ? '他' : '她';
}

/** 通用「素质消失」渲染：PRINTFORMW（等键）+ TALENT:id = 0 */
async function remove_talent_wait(cid, id) {
  if (talent(cid, id)) {
    await era.printAndWait(
      `${chara_callname(cid)}失去了【${talent_name(id)}】。`,
    );
    set_talent(cid, id, 0);
  }
}

/** 通用「素质消失」渲染：PRINTFORM（不等键）+ TALENT:id = 0（強化素質段用） */
function remove_talent_now(cid, id) {
  if (talent(cid, id)) {
    era.print(`${chara_callname(cid)}失去了【${talent_name(id)}】。`);
    set_talent(cid, id, 0);
  }
}

/**
 * 【克制(20)】【冷漠(21)】的组合消失渲染（同形式两处）：
 * 一行内拼出「的【…】【…】失去了。」+「否定点数减半。」+ JUEL:100 减半。
 */
function remove_dislike_talents_20_21(cid) {
  if (talent(cid, 20) || talent(cid, 21)) {
    let line = `${chara_callname(cid)}的`;
    if (talent(cid, 20)) {
      line += `【${talent_name(20)}】`;
      set_talent(cid, 20, 0);
    }
    if (talent(cid, 21)) {
      line += `【${talent_name(21)}】`;
      set_talent(cid, 21, 0);
    }
    era.print(`${line}失去了。`);
    era.print('否定宝珠减半。');
    era.set(`juel:${cid}:100`, Math.floor(juel(cid, 100) / 2));
  }
}

/**
 * 【压抑(32)】【抵抗(34)】【嫉妒(84)】的组合消失渲染。84 号分支打印
 * 84 号自身的名字——与移除的素质一致（#650 修复：原先误打印 32 号的
 * 名字「压抑」）。
 */
function remove_dislike_talents_32_34_84(cid) {
  if (talent(cid, 32) || talent(cid, 34) || talent(cid, 84)) {
    let line = `${chara_callname(cid)}的`;
    if (talent(cid, 32)) {
      line += `【${talent_name(32)}】`;
      set_talent(cid, 32, 0);
    }
    if (talent(cid, 34)) {
      line += `【${talent_name(34)}】`;
      set_talent(cid, 34, 0);
    }
    if (talent(cid, 84)) {
      line += `【${talent_name(84)}】`;
      set_talent(cid, 84, 0);
    }
    era.print(`${line}失去了。`);
    era.print('否定宝珠减半。');
    era.set(`juel:${cid}:100`, Math.floor(juel(cid, 100) / 2));
  }
}

/**
 * 【贞操封印(273)】力量消失后的解封选择（同形式两处，
 * 两个输入循环各一份）。
 *
 * #710：两枚选项改成按钮（正文的 `- ` 是既有文案，编号由引擎按 showAcc
 * 拼）。printAndWait 的两次等键都在按钮之前，最后的等键之后才打印按钮，
 * 编号在本轮的按钮集里点得动；越界输入由引擎当场拒收，重问分支因此
 * 结构性不可达（结构保留）。
 */
async function offer_release_seal(cid) {
  const name = chara_callname(cid);
  await era.printAndWait(`${name}的【${talent_name(273)}】的力量消失了……`);
  await era.printAndWait('如果是现在的话，可以解开封印。要解开封印吗？');
  era.println(); // 空行：前一句已收尾，此处落在空行上
  for (;;) {
    era.printButton('- 保留封印', 0);
    era.printButton('- 解开封印', 1);
    const result = await era.input();
    if (result === 0 || result === 1) {
      if (result === 1) {
        await era.printAndWait(`${name}失去了【${talent_name(273)}】。`);
        set_talent(cid, 273, 0);
      }
      return;
    }
  }
}

/** 玛奥（预设角色 17）的替身判定（同形式两处） */
async function check_mao_avatar(cid) {
  if (cid === 17) {
    // #21：角色号=预设号，NO:TARGET==17 直译为 cid===17
    era.set(`ex_talent:${cid}:3`, 1);
    await era.printAndWait(
      `${chara_callname(cid)}一阵眩晕、似乎拥有了【${ex_talentname(3)}】的素质……`,
    );
  }
}

/**
 * $STEP1 内【爱慕(85)】的觉醒分支：顺从经验 1000 以上、条件
 * 达标时授予【爱慕】，并清理一批互斥/负面素质。
 */
async function love_awakening(cid) {
  const name = chara_callname(cid);
  await era.printAndWait(`${name}柔情似水地看着你……`);
  era.print(
    `${name}因${chara_nickname(MASTER)}的行为而感到喜悦。想粘着你，想为你分忧，为你做些什么……渴望着你的宠爱。`,
  );
  await era.printAndWait(`${name}获得了【${talent_name(85)}】。`);
  {
    const { emit_isekai_hook } = require('#/chara/chara-isekai');
    await emit_isekai_hook(cid, 'fallen_love', { wait: true });
  }
  set_talent(cid, 85, 1);

  if (talent(cid, 76) === 0) {
    game.event.爱或淫乱人数 += 1; // FLAG:30
  }

  // 【傲娇(18)】+【反抗(11)】→【反抗】变【顺从相关(13)】
  if (talent(cid, 11) && talent(cid, 18)) {
    await era.printAndWait(
      `${name}失去了【${talent_name(11)}】，获得了【${talent_name(13)}】。`,
    );
    set_talent(cid, 11, 0);
    set_talent(cid, 13, 1);
  }
  // 非【傲娇】的【反抗】直接消失
  if (talent(cid, 18) === 0 && talent(cid, 11)) {
    await era.printAndWait(`${name}失去了【${talent_name(11)}】。`);
    set_talent(cid, 11, 0);
  }

  remove_dislike_talents_20_21(cid);
  await remove_talent_wait(cid, 27); // 一线不越
  await remove_talent_wait(cid, 151); // 绝不侍奉
  await remove_talent_wait(cid, 84); // 嫉妒
  await remove_talent_wait(cid, 377); // 狂信者
  if (talent(cid, 378)) {
    era.print(`${name}曾引以为傲的圣洁戒律，在对${chara_nickname(MASTER)}满溢的爱意面前彻底消融了……`);
    await remove_talent_wait(cid, 378); // 精神洁癖
  }
  if (talent(cid, 380)) {
    era.print(`${name}卸下了强撑到底的傲慢伪装，温顺地垂下了眼帘……`);
    await remove_talent_wait(cid, 380); // 虚张声势
  }
  await remove_talent_wait(cid, 381); // 心智壁垒

  if (base(cid, 10) > 0) {
    const remaining = Math.floor(base(cid, 10) / 2);
    await era.printAndWait(`${name}时日无多，生命还剩下${remaining}天。`);
  }
  if (talent(cid, 274)) {
    // TALENT:魂缚（yml/Talent.yml id 274）
    era.print(`${name}被束缚的灵魂，在向自己的爱与欲望屈服时被解放了。`);
    await era.printAndWait(`${name}失去了【${talent_name(274)}】。`);
    set_talent(cid, 274, 0);
  }
  if (talent(cid, 273) === 1) {
    await offer_release_seal(cid);
  }
  await check_mao_avatar(cid);
}

/**
 * $STEP1 内【淫乱(76)】的觉醒分支：欲望与感觉综合值达标时
 * 授予【淫乱】，并清理一批互斥/负面素质与种族堕落转化。
 */
async function lewdness_awakening(cid) {
  const name = chara_callname(cid);
  await era.printAndWait(`${name}看你的眼神，好像忘记了你还有上半身……`);
  era.print(`${name}沉迷于${chara_nickname(MASTER)}给予的快感之中了……`);
  await era.printAndWait(`${name}获得了【${talent_name(76)}】。`);
  {
    const { emit_isekai_hook } = require('#/chara/chara-isekai');
    await emit_isekai_hook(cid, 'fallen_lust', { wait: true });
  }
  set_talent(cid, 76, 1);

  if (talent(cid, 85) === 0) {
    game.event.爱或淫乱人数 += 1; // FLAG:30
  }

  remove_dislike_talents_20_21(cid);
  await remove_talent_wait(cid, 27); // 一线不越
  remove_dislike_talents_32_34_84(cid); // 压抑/抵抗/嫉妒（bug 按原样保留）
  await remove_talent_wait(cid, 71); // 否定快感
  await remove_talent_wait(cid, 150); // 从不自慰
  await remove_talent_wait(cid, 377); // 狂信者
  if (talent(cid, 378)) {
    era.print(`浑身沾满白浊与爱液的${name}非但不再感到恶心，反而沉醉地嗅着身上的淫靡气息……`);
    await remove_talent_wait(cid, 378); // 精神洁癖
  }
  if (talent(cid, 379)) {
    era.print(`${name}长久以来压抑在理智外壳下的情欲彻底决堤，化作了不知餍足的贪婪本能……`);
    await remove_talent_wait(cid, 379); // 闷骚禁欲
  }
  if (talent(cid, 380)) {
    era.print(`被快感彻底击穿心理防线的${name}再也嘴硬不起来，哭喊着沦为了肉欲的俘虏……`);
    await remove_talent_wait(cid, 380); // 虚张声势
  }
  await remove_talent_wait(cid, 381); // 心智壁垒

  // 悪堕ちする种族は悪堕ちする（未持有【魂缚】才判定）
  if (talent(cid, 274) === 0) {
    if (talent(cid, 314) === 1) {
      await era.printAndWait(`${name}从高洁的精灵，堕落为卑微的肉壶了。`);
      set_talent(cid, 314, 7);
      if (talent(cid, 244) === 0) {
        set_talent(cid, 253, 1); // 青肌以外变褐色肌
      }
      set_talent(cid, 255, 0);
    } else if (talent(cid, 314) === 6) {
      await era.printAndWait(
        `${name}纯洁的灵魂完全堕落了，成为了被淫靡欲望所支配的下等性奴隶。`,
      );
      set_talent(cid, 314, 8);
      if (talent(cid, 244) === 0) {
        set_talent(cid, 253, 1);
      }
      set_talent(cid, 255, 0);
    }
  }

  if (talent(cid, 273) === 1) {
    await offer_release_seal(cid);
  }
  await check_mao_avatar(cid);
}

/** $STEP1：MARK:3==0（无反抗刻印）时的忠诚度进阶判定 */
async function step1(cid) {
  const name = chara_callname(cid);
  if (cflag(cid, 2) >= 1000) {
    const erosion = cflag(cid, 9391);
    if (talent(cid, 376) !== 0 && erosion < 85) {
      set_talent(cid, 376, 0);
    }
    const love_req_favor = erosion >= 15 ? 1500 : 1000;
    const love_blocked = erosion >= 50 || talent(cid, 376) !== 0;
    if (
      !love_blocked &&
      cflag(cid, 2) >= love_req_favor &&
      abl(cid, 10) >= 3 &&
      exp(cid, 21) >= 200 && // EXPLV:5（era-utils/exp-level.js）
      talent(cid, 76) === 0 &&
      talent(cid, 85) === 0 &&
      talent(cid, 184) === 0 &&
      mark(cid, 2) >= 3 &&
      abl(cid, 16) >= 3
    ) {
      await love_awakening(cid);
    } else if (
      abl(cid, 11) >= 3 &&
      abl(cid, 0) + abl(cid, 1) + abl(cid, 2) + abl(cid, 3) >= 10 &&
      exp(cid, 50) >= 3 &&
      talent(cid, 85) === 0 &&
      talent(cid, 76) === 0 &&
      mark(cid, 1) === 3 &&
      mark(cid, 2) >= 2
    ) {
      await lewdness_awakening(cid);
    }

    if (
      cflag(cid, 2) >= 2000 &&
      cflag(cid, 0) < 2 &&
      (talent(cid, 76) || talent(cid, 85))
    ) {
      // 顺从 Lv5 达成 + 可卖出/助手化（与爱慕/淫乱觉醒同轮连贯判定，不再被 else if 互斥阻断）
      await era.printAndWait(`${name}带着崇敬的眼神看着你……`);
      era.print(
        `${name}无论是灵魂还是肉体，都全心全意地献给${chara_nickname(MASTER)}了……`,
      );
      if (abl(cid, 10) < 5) {
        set_abl(cid, 10, 5);
        era.print('顺从Lv5了');
      }
      if (cflag(cid, 0) < 1) {
        era.print(`${name}可以被卖掉了。`);
      }
      await era.printAndWait(`${name}可以做助手了。`);
      set_cflag(cid, 0, 2);
    }

    if (
      cflag(cid, 2) >= 5000 &&
      abl(cid, 10) >= 5 &&
      mark(cid, 1) === 3 &&
      mark(cid, 2) === 3
    ) {
      await remove_talent_wait(cid, 150);
      await remove_talent_wait(cid, 151);
      await remove_talent_wait(cid, 152);
    }
  }
}

/** 精饮相关素质【喜欢精液(47)】 */
async function semen_liking(cid) {
  if (talent(cid, 47) !== 0) {
    return;
  }
  const name = chara_callname(cid);
  if (
    abl(cid, 12) >= 7 &&
    abl(cid, 13) >= 7 &&
    exp(cid, 22) >= 2000 &&
    talent(cid, 52) === 0 &&
    cflag(cid, 600) >= 100
  ) {
    await era.printAndWait(
      `${name}因为不断地强制精饮绝顶，终于完全适应了精液的味道……`,
    );
    await era.printAndWait('甚至还喜欢上了。');
    await era.printAndWait(`${name}获得了【${talent_name(47)}】。`);
    set_talent(cid, 47, 1);
  } else if (
    abl(cid, 12) >= 5 &&
    abl(cid, 13) >= 5 &&
    exp(cid, 22) >= 1500 &&
    talent(cid, 52) === 0 &&
    cflag(cid, 600) >= 80
  ) {
    await era.printAndWait(`${name}喜欢上了精液的味道……`);
    await era.printAndWait(`${name}获得了【${talent_name(47)}】。`);
    set_talent(cid, 47, 1);
  } else if (
    abl(cid, 12) >= 5 &&
    abl(cid, 13) >= 5 &&
    exp(cid, 22) >= 1000 &&
    talent(cid, 52) &&
    cflag(cid, 600) >= 50
  ) {
    await era.printAndWait(`${name}感到似乎离不开精液了……`);
    await era.printAndWait(`${name}获得了【${talent_name(47)}】。`);
    set_talent(cid, 47, 1);
  }
}

/** 特殊技能素质【擅用舌头(52)】 */
async function skilled_tongue(cid) {
  const name = chara_callname(cid);
  if (talent(cid, 51)) {
    if (
      abl(cid, 12) >= 7 &&
      abl(cid, 13) >= 7 &&
      exp(cid, 22) >= 1500 &&
      talent(cid, 52) === 0
    ) {
      await era.printAndWait(
        `${name}通过持续的侍奉，侍奉技术获得了飞跃的进步……`,
      );
      await era.printAndWait(`${name}获得了【${talent_name(52)}】。`);
      set_talent(cid, 52, 1);
    }
  } else if (
    abl(cid, 12) >= 5 &&
    abl(cid, 13) >= 5 &&
    exp(cid, 22) >= 1000 &&
    talent(cid, 52) === 0
  ) {
    await era.printAndWait(`${name}的侍奉技术精进了……`);
    await era.printAndWait(`${name}获得了【${talent_name(52)}】。`);
    set_talent(cid, 52, 1);
  }
}

/** 特殊性癖/性感素质：施虐狂/受虐狂/露出狂/牝犬/主从逆转·异种恋慕 */
async function fetish_talents(cid) {
  const name = chara_callname(cid);

  if (
    abl(cid, 20) >= 4 &&
    abl(cid, 12) >= 4 &&
    exp(cid, 33) >= 300 &&
    talent(cid, 83) === 0
  ) {
    await era.printAndWait(`${name}的眼神变得凌厉了……`);
    era.print(`${name}学会了将快乐建立在他人的痛苦之上。`);
    await era.printAndWait(`${name}获得了【${talent_name(83)}】。`);
    set_talent(cid, 83, 1);
  }

  if (
    abl(cid, 21) >= 4 &&
    abl(cid, 17) >= 2 &&
    exp(cid, 30) >= 300 &&
    talent(cid, 88) === 0
  ) {
    await era.printAndWait(`${name}的眼神变得卑微了……`);
    era.print('将痛楚和快感视为一体，学会了享受被支配，被凌辱的喜悦。');
    await era.printAndWait(`${name}获得了【${talent_name(88)}】。`);
    set_talent(cid, 88, 1);
  }

  if (
    abl(cid, 17) >= 4 &&
    abl(cid, 21) >= 2 &&
    exp(cid, 11) + exp(cid, 31) + exp(cid, 54) >= 200 &&
    talent(cid, 89) === 0
  ) {
    await era.printAndWait(`${name}的神情变得害羞……`);
    era.print(
      `但是，却学会了将这份羞耻变成快感。将自己的被羞辱的姿态呈现他人，令${she(cid)}感到身心无比圆满。`,
    );
    await era.printAndWait(`${name}获得了【${talent_name(89)}】。`);
    set_talent(cid, 89, 1);
  }

  if (
    abl(cid, 11) >= 5 &&
    abl(cid, 39) >= 3 &&
    exp(cid, 56) >= 300 &&
    talent(cid, 136) === 0
  ) {
    await era.printAndWait(`${name}的行为彻底变化了……`);
    era.print('整天喜欢四脚爬爬地在地上爬行，一边扭腰抬臀，一边仰视着你。');
    era.print('完全像是一只发春的牝犬一样。');
    await era.printAndWait(`${name}获得了【${talent_name(136)}】。`);
    set_talent(cid, 136, 1);
  }

  if (
    abl(cid, 11) >= 3 &&
    abl(cid, 21) >= 2 &&
    exp(cid, 63) >= 100 &&
    talent(cid, 293) === 0 &&
    talent(cid, 294) === 0
  ) {
    await era.printAndWait(`${name}的情形似乎有点奇怪……`);
    era.print(`对着使役的怪物${name}以头扣地，并进行着成为怪物从属的誓约`);
    era.print('身体宛如触电一般地颤抖着，那通红的脸庞还露出扭曲般愉悦的表情……');
    await era.printAndWait(`${name}得到了【${talent_name(293)}】`);
    set_talent(cid, 293, 1);
  } else if (
    abl(cid, 11) >= 3 &&
    abl(cid, 16) >= 3 &&
    exp(cid, 64) >= 100 &&
    talent(cid, 293) === 0 &&
    talent(cid, 294) === 0
  ) {
    await era.printAndWait(`${name}的情形似乎有点奇怪……`);
    era.print(`${name}将使役的怪物当成对等的存在，并确定了心中的爱意`);
    era.print(`想着这段超越魔界立场的恋情，${name}露出了期望的微笑……`);
    await era.printAndWait(`${name}获得了【${talent_name(294)}】`);
    set_talent(cid, 294, 1);
  }
}

/**
 * 特殊性感素质：阴蒂/私处/肛门/乳房「狂」系四选一（SEXSKILL
 * 系统）。两重「已集齐四个」检查（外层 SIF、内层 SEXSKILL_COUNT==4）
 * 效果相同，合并为一次判定。
 */
async function arousal_specialty(cid) {
  const held = [74, 75, 77, 78].filter((id) => talent(cid, id));
  if (held.length === 4) {
    return;
  }
  const count = held.length;
  const exp1 = 100 + 50 * count; // SEXSKILL_EXP:1
  const exp2 = 100 + 10 * count; // SEXSKILL_EXP:2
  const exp3 = 300 + 50 * count; // SEXSKILL_EXP:3

  if (count > 0) {
    const eligible =
      (talent(cid, 74) === 0 &&
        abl(cid, 0) >= 5 &&
        exp(cid, 11) >= exp1 &&
        exp(cid, 2) >= exp2) ||
      (talent(cid, 75) === 0 &&
        talent(cid, 122) &&
        abl(cid, 0) >= 5 &&
        exp(cid, 5) >= exp3 &&
        exp(cid, 2) >= exp1) ||
      (talent(cid, 75) === 0 &&
        abl(cid, 2) >= 5 &&
        exp(cid, 0) >= exp3 &&
        exp(cid, 2) >= exp2) ||
      (talent(cid, 77) === 0 &&
        abl(cid, 3) >= 5 &&
        exp(cid, 32) >= exp3 &&
        exp(cid, 2) >= exp2) ||
      (talent(cid, 78) === 0 &&
        talent(cid, 122) &&
        abl(cid, 1) >= 5 &&
        juel(cid, 14) >= exp1 &&
        exp(cid, 2) >= exp2) ||
      (talent(cid, 78) === 0 &&
        abl(cid, 1) >= 5 &&
        exp(cid, 54) >= exp1 &&
        exp(cid, 2) >= exp2);
    if (!eligible) {
      return;
    }
  }

  const name = chara_callname(cid);

  if (
    abl(cid, 0) >= 4 &&
    exp(cid, 11) >= 100 &&
    exp(cid, 2) >= 100 &&
    talent(cid, 74) === 0
  ) {
    await era.printAndWait(`总觉得最近，${name}连呼吸都变得色情了起来……`);
    era.print(
      `调教结束之后，${name}当着${chara_nickname(MASTER)}的面，肆无忌惮地继续玩弄着自己的`,
    );
    era.print(talent(cid, 121) || talent(cid, 122) ? '阴茎' : '阴蒂');
    era.print('。');
    await era.printAndWait(`${name}获得了【${talent_name(74)}】。`);
    set_talent(cid, 74, 1);
    return;
  }

  if (
    abl(cid, 2) >= 4 &&
    exp(cid, 0) >= 300 &&
    exp(cid, 2) >= 100 &&
    talent(cid, 75) === 0
  ) {
    await era.printAndWait(`${name}最近对私处的运用，越来越炉火纯青……`);
    await era.printAndWait(
      `调教结束之后，${name}依依不舍地抱着${chara_nickname(MASTER)}，恳求着欢好。`,
    );
    await era.printAndWait(`${name}获得了【${talent_name(75)}】。`);
    set_talent(cid, 75, 1);
    return;
  }
  if (
    talent(cid, 122) &&
    abl(cid, 0) >= 4 &&
    exp(cid, 5) >= 300 &&
    exp(cid, 2) >= 100 &&
    talent(cid, 75) === 0
  ) {
    await era.printAndWait(`${name}最近对性器的运用，越来越炉火纯青……`);
    await era.printAndWait(
      `调教结束之后，${name}依依不舍地抱着${chara_nickname(MASTER)}，恳求着欢好。`,
    );
    await era.printAndWait(`${name}获得了【${talent_name(75)}】。`);
    set_talent(cid, 75, 1);
    return;
  }

  if (
    abl(cid, 3) >= 4 &&
    exp(cid, 32) >= 300 &&
    exp(cid, 2) >= 100 &&
    talent(cid, 77) === 0
  ) {
    await era.printAndWait(`${name}最近好像学会了控制直肠的蠕动……`);
    await era.printAndWait(
      `调教结束之后，${name}一边摆弄自己的肛门，一边用勾引的眼神目送${chara_nickname(MASTER)}。`,
    );
    await era.printAndWait(`${name}获得了【${talent_name(77)}】。`);
    set_talent(cid, 77, 1);
    return;
  }

  if (
    abl(cid, 1) >= 4 &&
    exp(cid, 54) >= 100 &&
    exp(cid, 2) >= 100 &&
    talent(cid, 78) === 0 &&
    talent(cid, 122) === 0
  ) {
    await era.printAndWait(
      `最近，总觉得${name}的胸部，好像有着神奇的引力一般……`,
    );
    await era.printAndWait(
      `调教结束之后，${name}用尖立的乳头直直地对着${chara_nickname(MASTER)}，眼里充满了勾人的销魂神色。`,
    );
    await era.printAndWait(`${name}获得了【${talent_name(78)}】。`);
    set_talent(cid, 78, 1);
    return;
  }
  if (
    abl(cid, 1) >= 4 &&
    juel(cid, 14) >= 100 &&
    exp(cid, 2) >= 100 &&
    talent(cid, 78) === 0 &&
    talent(cid, 122)
  ) {
    await era.printAndWait(`最近，${name}总觉得胸部越发敏感……`);
    await era.printAndWait(
      `调教结束之后，${name}用尖立的乳头直直地对着${chara_nickname(MASTER)}，眼里充满了渴望。`,
    );
    await era.printAndWait(`${name}获得了【${talent_name(78)}】。`);
    set_talent(cid, 78, 1);
  }

  // ============================================================
  // 【B3，操作者 2026-10-16 拍板】AM 的 `Ｖ性向` / `Ａ性向`
  //   （本作 `yml/Talent.yml` 的 234 / 235；AM 侧是 `CSV/TALENT.csv:230` / `:235`）
  //
  // AM 原文的语义（`PRINT_STATE.ERB:674-675`）：
  //   「[～性向] **非常喜欢該部位獲得快感。対応的珠的取得+50％。对该部位敏感度本身没有影響**」
  //
  // ⚠ **授予点为什么落在这里（自定口径，必须记档）**：
  //   AM 的这两条**没有自动取得条件** —— 只在
  //     ① `ABLUP90_素質獲得.ERB:141-144`（`Ｖ性向`）/ `:155-158`（`Ａ性向`）的
  //        「**素质获得菜单**」里作为**无条件**条目出现（`IS_GET:230` / `IS_GET:235`），
  //     ② 几处**角色口上**事件（`EVENT_K33:4623`、`EVENT_K40:317/405`、`EVENT_K43:425-429`、
  //        `EVENT_K57_LONG:733/788`）。
  //   而**本作没有「素质获得」菜单**（全库 grep「素質獲得/素质获得」零命中），
  //   `CEVENT` 那套口上侧机制也没搬（决策：C1 不做）⇒ 两条路都不可用。
  //   ⇒ 按决策⑦「**机制倾向魔王**」，采用**本作自己的既有机制**：
  //     `get-specialtalent.js` 的「特殊素质获得判定」（本作已经把同族的 `78 弄乳狂`
  //     = AM `Ｂ性向` 放在这里自动取得 ⇒ 同族同办）。
  //
  // ⚠ **条件是对称推导的（自定）**：`弄乳狂`(78) 的条件形状是
  //   「对应感觉 ABL ≥ 4 && 两条经验 ≥ 100 && 未持有」，这里照同一形状换轴：
  //     Ｖ性向 → `abl:2 私处感觉` + `exp:0 私处经验` + `exp:2 绝顶经验`
  //     Ａ性向 → `abl:3 肛门感觉` + `exp:1 肛门经验` + `exp:2 绝顶经验`
  //   性别门照 AM 原文：`Ｖ性向` 的菜单条目在 `IF TALENT:男性 == 0` 里 ✓，
  //   `Ａ性向` 的条目**没有**性别门 ✓。
  // ============================================================
}

/**
 * AM / eraYM 性向与特化素质独立觉醒判定（不受原版四狂 74/75/77/78 持有数或前置门拦截）
 */
async function am_ym_special_talents(cid) {
  const name = chara_callname(cid);
  if (
    abl(cid, 2) >= 4 &&
    exp(cid, 0) >= 100 &&
    exp(cid, 2) >= 100 &&
    talent(cid, 234) === 0 &&
    talent(cid, 122) === 0
  ) {
    await era.printAndWait(`最近，${name}总觉得小穴深处，有种说不出的渴求……`);
    await era.printAndWait(`${name}获得了【${talent_name(234)}】。`);
    set_talent(cid, 234, 1);
  }
  if (
    abl(cid, 3) >= 4 &&
    exp(cid, 1) >= 100 &&
    exp(cid, 2) >= 100 &&
    talent(cid, 235) === 0
  ) {
    await era.printAndWait(`最近，${name}总觉得后穴里，有种说不出的痒意……`);
    await era.printAndWait(`${name}获得了【${talent_name(235)}】。`);
    set_talent(cid, 235, 1);
  }
  if (
    abl(cid, 0) >= 4 &&
    exp(cid, 2) >= 100 &&
    talent(cid, 236) === 0
  ) {
    await era.printAndWait(`最近，${name}对敏感尖端的爱抚愈发食髓知味……`);
    await era.printAndWait(`${name}获得了【${talent_name(236)}】。`);
    set_talent(cid, 236, 1);
  }
  if (
    abl(cid, 1) >= 4 &&
    exp(cid, 2) >= 100 &&
    talent(cid, 237) === 0
  ) {
    await era.printAndWait(`最近，${name}只要胸部被触碰便会不由自主地挺起胸膛……`);
    await era.printAndWait(`${name}获得了【${talent_name(237)}】。`);
    set_talent(cid, 237, 1);
  }
  if (
    ((abl(cid, 6) >= 4 && exp(cid, 2) >= 100) || (abl(cid, 16) >= 4 && exp(cid, 22) >= 60)) &&
    talent(cid, 238) === 0
  ) {
    await era.printAndWait(`最近，${name}对唇舌与口腔的刺激变得格外着迷……`);
    await era.printAndWait(`${name}获得了【${talent_name(238)}】。`);
    set_talent(cid, 238, 1);
  }
  if (
    (abl(cid, 6) >= 5 || abl(cid, 16) >= 5) &&
    exp(cid, 22) >= 80 &&
    talent(cid, 353) === 0
  ) {
    await era.printAndWait(`最近，${name}的唇舌变得愈发敏感，连亲吻与含吮都会令其浑身发软……`);
    await era.printAndWait(`${name}获得了【${talent_name(353)}】。`);
    set_talent(cid, 353, 1);
  }
  // ============================================================
  // 【0.6.9 新增后天调教素质自然觉醒与首次获得地文（354/355/356/371/372/373/375）】
  // 对标 AM `ERB/ABLUP/ABLUP90_素質獲得.ERB:105-240` 与 eraYM `ERB/TRAIN_MAIN/EVENT_SUB.ERB:410-560`
  // ============================================================
  // 354 易绝顶：绝顶经验(exp:2) >= 150 且 欲望(abl:11) >= 4
  if (
    exp(cid, 2) >= 150 &&
    abl(cid, 11) >= 4 &&
    talent(cid, 354) === 0 &&
    (era.get(`talent:${cid}:354`) || 0) === 0
  ) {
    await era.printAndWait(`经过连日来高强度的快感冲刷，${name}的身体已经彻底记住了攀上巅峰的髓味……`);
    await era.printAndWait(`如今哪怕只是指尖轻微的撩拨，${name}也会浑身剧烈痉挛着迎来高潮。`);
    await era.printAndWait(`${name}获得了【${talent_name(354)}】。`);
    set_talent(cid, 354, 1);
  }
  // 355 娇喘体质：露出癖(abl:17) >= 3 且 绝顶经验(exp:2) >= 80
  if (
    abl(cid, 17) >= 3 &&
    exp(cid, 2) >= 80 &&
    talent(cid, 355) === 0 &&
    (era.get(`talent:${cid}:355`) || 0) === 0
  ) {
    await era.printAndWait(`${name}的声带与呼吸已被调教得无比敏感，再也无法把快感压抑在喉咙深处……`);
    await era.printAndWait(`每当敏感带被触碰，连${name}自己都会被口中漏出的甜腻娇喘羞得浑身发烫。`);
    await era.printAndWait(`${name}获得了【${talent_name(355)}】。`);
    set_talent(cid, 355, 1);
  }
  // 356 奉仕天性：侍奉精神(abl:16) >= 4 且 侍奉快乐经验(exp:21) >= 100
  if (
    abl(cid, 16) >= 4 &&
    exp(cid, 21) >= 100 &&
    talent(cid, 356) === 0 &&
    (era.get(`talent:${cid}:356`) || 0) === 0
  ) {
    await era.printAndWait(`调教结束后，${name}依然跪伏在${chara_nickname(MASTER)}膝前，眼神温顺而期待地注视着主人的手掌……`);
    await era.printAndWait(`对如今的${name}而言，竭尽全力取悦主人已成为刻进骨髓里的天性本能。`);
    await era.printAndWait(`${name}获得了【${talent_name(356)}】。`);
    set_talent(cid, 356, 1);
  }
  // 371 接吻魔：顺从(abl:10) >= 4 且 侍奉精神(abl:16) >= 4 且 爱情经验(exp:22) >= 60
  if (
    abl(cid, 10) >= 4 &&
    abl(cid, 16) >= 4 &&
    exp(cid, 22) >= 60 &&
    talent(cid, 371) === 0 &&
    (era.get(`talent:${cid}:371`) || 0) === 0
  ) {
    await era.printAndWait(`即便在调教告一段落之后，${name}仍依依不舍地${should_tiptoe(MASTER, cid) ? '踮起脚尖' : '主动凑近'}索求着${chara_nickname(MASTER)}的嘴唇……`);
    await era.printAndWait(`只要双唇相接、舌尖交缠，${name}的眼眸便会瞬间融化成一汪春水，腰肢酥软得站立不住。`);
    await era.printAndWait(`${name}获得了【${talent_name(371)}】。`);
    set_talent(cid, 371, 1);
  }
  // 372 精爱味觉：精液中毒(abl:32) >= 4 且 精液经验(exp:20) >= 120
  if (
    abl(cid, 32) >= 4 &&
    exp(cid, 20) >= 120 &&
    talent(cid, 372) === 0 &&
    (era.get(`talent:${cid}:372`) || 0) === 0
  ) {
    await era.printAndWait(`${name}伸出粉舌意犹未尽地舔舐着唇角残留的白浊，喉结发出甘美满足的吞咽声……`);
    await era.printAndWait(`曾经令${she(cid)}皱眉的浓烈腥气，如今已彻底化作令${she(cid)}食髓知味的无上甘露。`);
    await era.printAndWait(`${name}获得了【${talent_name(372)}】。`);
    set_talent(cid, 372, 1);
  }
  // 373 极度受虐：抖M气质(abl:21) >= 5 且 苦痛快乐经验(exp:30) >= 150 且 已持受虐狂(88)
  if (
    abl(cid, 21) >= 5 &&
    exp(cid, 30) >= 150 &&
    talent(cid, 88) !== 0 &&
    talent(cid, 373) === 0 &&
    (era.get(`talent:${cid}:373`) || 0) === 0
  ) {
    await era.printAndWait(`鞭痕与束缚在${name}紧绷的肌肤上烙下鲜红印记，${she(cid)}却仰起潮红的脸庞发出恍惚的欢愉叹息……`);
    await era.printAndWait(`寻常的爱抚已无法满足${name}，唯有刻骨的剧痛与凌虐才能令${she(cid)}直达战栗的极乐绝顶！`);
    await era.printAndWait(`${name}获得了【${talent_name(373)}】。`);
    set_talent(cid, 373, 1);
  }
  // 375 两穴狂：私处感觉(abl:2) >= 5 且 肛门感觉(abl:3) >= 5 且 持自慰狂/淫壶/尻穴狂
  if (
    abl(cid, 2) >= 5 &&
    abl(cid, 3) >= 5 &&
    (talent(cid, 75) !== 0 || talent(cid, 232) !== 0) &&
    (talent(cid, 77) !== 0 || talent(cid, 233) !== 0) &&
    talent(cid, 375) === 0 &&
    (era.get(`talent:${cid}:375`) || 0) === 0
  ) {
    await era.printAndWait(`调教结束之后，${name}依然不知羞耻地用双手同时掰开泥泞的前穴与贪婪收缩的后庭……`);
    await era.printAndWait(`${name}的前后双穴已被彻底开发贯通，唯有两穴同时被滚烫地填满蹂躏才能令其满足！`);
    await era.printAndWait(`${name}获得了【${talent_name(375)}】。`);
    set_talent(cid, 375, 1);
  }
}

/** 強化素質（FLAG:73 <= 0 时启用）：淫核/淫壶/淫肛/淫乳/性豪 */
async function enhanced_talents(cid) {
  if (get('flag:73') > 0) {
    return;
  }
  const name = chara_callname(cid);
  const master = chara_nickname(MASTER);

  if (
    abl(cid, 0) >= 5 &&
    exp(cid, 11) >= 100 &&
    exp(cid, 2) >= 300 &&
    talent(cid, 230) === 0
  ) {
    await era.printAndWait(`${name}好像无法停止娇媚的呻吟，`);
    era.print(`${name}在调教结束之后依然哀求着${master}为`);
    era.print(talent(cid, 122) ? '他缓解' : '她解除');
    era.print(
      talent(cid, 121) || talent(cid, 122) ? '阴茎的肿涨。' : '阴蒂的肿痛。',
    );
    era.print('但一摸下去，');
    era.print(talent(cid, 122) ? '他便喘息了起来，' : '她便高声娇喘起来，');
    era.print('越来越亢奋了……');
    if (talent(cid, 122)) {
      await era.printAndWait(`${name}获得了【绝伦】。`);
    } else {
      await era.printAndWait(`${name}获得了【${talent_name(230)}】。`);
    }
    set_talent(cid, 230, 1);
  }

  if (
    abl(cid, 2) >= 5 &&
    exp(cid, 0) >= 300 &&
    exp(cid, 2) >= 300 &&
    talent(cid, 232) === 0
  ) {
    await era.printAndWait(`${name}不停地发出【唔～唔～唔……】的勾魂声音……`);
    await era.printAndWait(
      `${name}在调教结束之后依然哀求着${master}疼爱${she(cid)}的子宫。但一插进去，${she(cid)}便全身夸张地痉挛了起来，子宫口依依不舍地紧紧吸啜着龟头……`,
    );
    await era.printAndWait(`${name}获得了【${talent_name(232)}】。`);
    set_talent(cid, 232, 1);
  }

  if (
    abl(cid, 3) >= 5 &&
    exp(cid, 32) >= 300 &&
    exp(cid, 2) >= 300 &&
    talent(cid, 233) === 0
  ) {
    await era.printAndWait(`${name}用舌头轻轻地舔着嘴唇……`);
    await era.printAndWait(
      `${name}在调教结束之后依然哀求着${master}疼爱${she(cid)}的后穴。但一插进去，${she(cid)}便全身夸张地痉挛了起来，直肠疯狂地蠕动，摩擦着阴茎……`,
    );
    await era.printAndWait(`${name}获得了【${talent_name(233)}】。`);
    set_talent(cid, 233, 1);
  }

  if (
    abl(cid, 1) >= 5 &&
    exp(cid, 54) >= 100 &&
    exp(cid, 2) >= 300 &&
    talent(cid, 231) === 0
  ) {
    await era.printAndWait(`${name}主动引导你的手推拿自己的胸部……`);
    await era.printAndWait(
      `${name}在调教结束之后依然哀求着${master}玩弄${she(cid)}的胸部。但一摸下去，${she(cid)}便昂首咬牙，爱液四射，高声娇喘起来了……`,
    );
    await era.printAndWait(`${name}获得了【${talent_name(231)}】。`);
    set_talent(cid, 231, 1);
  }

  if (
    talent(cid, 230) &&
    talent(cid, 231) &&
    talent(cid, 232) &&
    talent(cid, 233) &&
    talent(cid, 272) === 0
  ) {
    await era.printAndWait(`${name}获得了【${talent_name(272)}】。`);
    set_talent(cid, 272, 1);
    // TALENT:101/TALENT:103 走 PRINTFORMW（等键），TALENT:105/TALENT:107 走
    // PRINTFORM（不等键）——
    // 字面量不对称，按原样保留
    await remove_talent_wait(cid, 101);
    await remove_talent_wait(cid, 103);
    remove_talent_now(cid, 105);
    remove_talent_now(cid, 107);
  }
}

/** 时常发情（FLAG:75 <= 0 时启用） */
async function constant_arousal(cid) {
  if (get('flag:75') > 0) {
    return;
  }
  if (talent(cid, 271) !== 0) {
    return;
  }
  if (!(cflag(cid, 81) >= 700 && cflag(cid, 82) >= 2250)) {
    return;
  }
  const name = chara_callname(cid);
  await era.printAndWait(`${name}最近总是面带红霞……`);
  const parts = [`${name}的`];
  if (talent(cid, 122) || talent(cid, 121)) {
    parts.push('龟头');
  }
  if (talent(cid, 121)) {
    parts.push('和');
  }
  if (talent(cid, 122) === 0) {
    parts.push('私处');
  }
  parts.push('总是有透明的爱液滚滚涌出……');
  era.print(parts.join(''));
  await era.printAndWait(`${name}获得了【${talent_name(271)}】。`);
  set_talent(cid, 271, 1);

  if (talent(cid, 43) === 0 && talent(cid, 42) === 0) {
    await era.printAndWait(`${name}获得了【${talent_name(42)}】。`);
    set_talent(cid, 42, 1);
  } else if (talent(cid, 43)) {
    await era.printAndWait(`${name}失去了【${talent_name(43)}】。`);
    set_talent(cid, 43, 0);
  }

  remove_dislike_talents_32_34_84(cid);
  await remove_talent_wait(cid, 71); // 否定快感
  await remove_talent_wait(cid, 30); // 看重贞操
}

/**
 * urethra_body_talents：**身体系素质的经验触发**（2026-10-18 补）。
 *
 * == 为什么要有这一段 ==
 * `_codex_audit/incomplete/_talent-acquire3.cjs` 扫出 37 个素质**全库没有任何写入点**
 * （只在表里有名字、判定侧有的还已经在读，但**永远没人给它盖章**）⇒ 玩家再怎么玩也拿不到。
 * 操作者原话：「很多素质可能根本没有获得的办法（不是调教中可以获得的）」。
 * 本函数按「对应经验过线即习得」补上其中四条，范式照抄同文件的
 * `constant_arousal`（条件 → `printAndWait` 演出 → `set_talent`）。
 *
 * ⚠ **阈值口径**：AM 的原始阈值本作无从对照（没有 AM 源码），这里统一取 **20**，
 *   与同文件 `check_specialskil_bodyshift` 的 `exp(cid,62) >= 20`（同族妊娠不能）同档。
 *   属**口径选择**，不是 AM 逐字。
 *
 * @param {number} cid 角色 ID
 * @returns {Promise<void>}
 */
async function urethra_body_talents(cid) {
  const name = () => chara_callname(cid);
  // 349 子宫性感：子宫奸经验（EXP:136）≥ 20
  if (exp(cid, 136) >= 20 && talent(cid, 349) === 0) {
    await era.printAndWait(`${name()}的子宫口被反复顶开，深处开始会自己发烫……`);
    await era.printAndWait(`${name()}获得了【${talent_name(349)}】。`);
    set_talent(cid, 349, 1);
  }
  // 348 吸精体质：精饮经验（EXP:88）≥ 20
  if (exp(cid, 88) >= 20 && talent(cid, 348) === 0) {
    await era.printAndWait(`${name()}喝下的东西多了，身体开始主动贪求那股味道……`);
    await era.printAndWait(`${name()}获得了【${talent_name(348)}】。`);
    set_talent(cid, 348, 1);
  }
  // 351 射精量强化：射精经验（EXP:3）≥ 20
  // ⚠ 本作加门：没有阴茎的（纯女性）不给 —— 这条管的是射精量，女性拿到后
  //   情报页会显示「射出来的量比常人多」（玩家 2026-10-29 报；与
  //   `system/train/wish-mark.js` 的淫纹授予门、`chara-talents.js` 的显示门同一口径）。
  if (
    exp(cid, 3) >= 20 &&
    talent(cid, 351) === 0 &&
    (talent(cid, 121) !== 0 || talent(cid, 122) !== 0)
  ) {
    await era.printAndWait(`${name()}被榨出的次数太多了，量反而越来越多……`);
    await era.printAndWait(`${name()}获得了【${talent_name(351)}】。`);
    set_talent(cid, 351, 1);
  }
  // 352 腸液分泌体質：肛门经验（EXP:1）≥ 20
  if (exp(cid, 1) >= 20 && talent(cid, 352) === 0) {
    await era.printAndWait(`${name()}的后穴被玩惯了，里面的肠液开始自己渗出来……`);
    await era.printAndWait(`${name()}获得了【${talent_name(352)}】。`);
    set_talent(cid, 352, 1);
  }

  // —— 尿道系（331 / 333 / 335）：由尿道经验族推导 ——
  // 331 尿道口弛缓：尿道扩张经验（EXP:59）≥ 20
  if (exp(cid, 59) >= 20 && talent(cid, 331) === 0) {
    await era.printAndWait(`${name()}的尿道口被撑得松软，连指尖都能轻易进去了……`);
    await era.printAndWait(`${name()}获得了【${talent_name(331)}】。`);
    set_talent(cid, 331, 1);
  }
  // 333 尿道扩张中毒：尿道经验（EXP:67）≥ 20
  if (exp(cid, 67) >= 20 && talent(cid, 333) === 0) {
    await era.printAndWait(`${name()}开始主动索求那种被贯穿的感觉了……`);
    await era.printAndWait(`${name()}获得了【${talent_name(333)}】。`);
    set_talent(cid, 333, 1);
  }
  // 335 尿道名器：尿道性交经验（EXP:68）≥ 20
  if (exp(cid, 68) >= 20 && talent(cid, 335) === 0) {
    await era.printAndWait(`${name()}的尿道把形状记了下来，缠得又紧又听话……`);
    await era.printAndWait(`${name()}获得了【${talent_name(335)}】。`);
    set_talent(cid, 335, 1);
  }

  // —— 弛缓 / 扩张三件（345 / 346 / 347）——
  // 345 膣口弛缓：私处经验（EXP:0）≥ 30
  if (exp(cid, 0) >= 30 && talent(cid, 345) === 0) {
    await era.printAndWait(`${name()}的膣口被撑得松了，很轻易就能吞下……`);
    await era.printAndWait(`${name()}获得了【${talent_name(345)}】。`);
    set_talent(cid, 345, 1);
  }
  // 346 子宫口弛缓：子宫奸经验（EXP:136）≥ 50（比 349 更高的门槛）
  if (exp(cid, 136) >= 50 && talent(cid, 346) === 0) {
    await era.printAndWait(`${name()}的子宫口被顶开了太多次，已经软得关不拢……`);
    await era.printAndWait(`${name()}获得了【${talent_name(346)}】。`);
    set_talent(cid, 346, 1);
  }
  // 347 纵深菊穴：肛门经验（EXP:1）≥ 50
  if (exp(cid, 1) >= 50 && talent(cid, 347) === 0) {
    await era.printAndWait(`${name()}的深处被拓得更开了……`);
    await era.printAndWait(`${name()}获得了【${talent_name(347)}】。`);
    set_talent(cid, 347, 1);
  }

  // —— 336 尿道完美契合 ——
  // **神似形不似**（操作者 2026-10-18 拍板：「不补历史记忆体系，参考现有魔王的数值，
  //   大概拿这个素质的代入感做进来就行」）。
  //
  // AM 的原始口径（`FUNCTION_COM.ERB:532-541` 的 `@CHECK`）：
  //   `LOCAL = CALCF("尿道履歴：Ｐ記憶", ARG, ARG:1) * 100 / BASE:ARG:尿道履歴：記憶母数`，
  //   `< 50` 一律返回 0；`COMF60_インサート総合.ERB:1750` 再按 50/60/70/80/90/100 六档
  //   乘「尿道快楽」与「屈従」1.25~3.00；`AFTERTRA.ERB:347` 每次尿道性交经验增长时盖章。
  //   ⇒ 那套**历史记忆体系**（記憶母数 + 按 partner 的 Ｐ記憶）本作没有、也不建。
  //
  // 本作的等价合成（只读既有量表，不新增槽）：
  //   契合度 = 尿道扩张(ABL:18, 0-5) × 15 + 尿道名器度(ABL:25) / 4，夹到 0-100；
  //   **< 50 视为 0**（与 AM 同一条下限）。
  //   两个输入分别代表「被撑开到什么程度」与「记住的形状有多贴合」，合起来就是
  //   AM 那句「Ｐ記憶 / 記憶母数」的可读近似，且完全走本作已有的成长曲线。
  // ⚠ 第二版：只读 `ABL:18 尿道扩张` —— 它**有写入点**（com-urethra.js:1084 的 derive_dilation）。
  //   原本还想掺 `ABL:25 尿道名器度`，但全库扫描显示 **abl:24/25 都没有任何写入点**（永远是 0），
  //   掺进去等于掺了一个死量（正是操作者担心的那种「死点」）⇒ 去掉。
  const fit_raw = Math.min(100, (abl(cid, 18) || 0) * 20);
  const fit = fit_raw < 60 ? 0 : fit_raw;
  if (fit >= 50 && talent(cid, 336) === 0) {
    await era.printAndWait(`${name()}的尿道已经和那个形状合上了，插进来时不再抗拒……`);
    await era.printAndWait(`${name()}获得了【${talent_name(336)}】。`);
    set_talent(cid, 336, 1);
  }
}

/** 喜欢精液の习得（TFLAG:110 强制精饮绝顶触发 + seiin 参数） */
async function forced_semen_liking(cid, seiin) {  // 逐字是 `IF TFLAG:110 && TALENT:47 == 0 && SEIIN`。**ERE 侧有意调整
  // 了三个操作数的次序**：EraElectron 的 tflag 桶随 endTrain 销毁（旧引擎
  // 里它始终在场），而回合结算 EVENTTURNEND 正是调教外的调用点、SEIIN 取
  // 默认 0——照原序先读 TFLAG:110 会直接抛 key error。
  // `&&` 的结论与次序无关，先判 SEIIN 的短路结果与原序逐字等价（SEIIN 为 0
  // 时两支都是「不习得」），顺带把「调教外不读 tflag」这条引擎约束显式化。
  // 另一处调用点（调教主循环）传 SEIIN = 1，在调教期内、tflag 在场。
  if (!seiin || !game.event.精爱味觉 || talent(cid, 47) !== 0) {
    return;
  }
  const name = chara_callname(cid);
  await era.printAndWait(`${name}最近一见到你，就感到舌干唇燥……`);
  era.print('在没有任何性刺激的情况下，也渴望着饮精液了。');
  await era.printAndWait(`${name}获得了【${talent_name(47)}】。`);
  set_talent(cid, 47, 1);
  await remove_talent_wait(cid, 62); // 反感污臭
  if (abl(cid, 32) < 3) {
    await era.printAndWait(`${name}的精液中毒Lv3了。`);
    set_abl(cid, 32, 3);
  }
  game.event.精爱味觉 = 0; // 取得フラグのリセット
}

/** マイナス素质の消灭 */
async function negative_talent_removal(cid) {
  if (abl(cid, 16) >= 5 && talent(cid, 151)) {
    await remove_talent_wait(cid, 151);
  }
  if (abl(cid, 31) >= 5 && talent(cid, 150)) {
    await remove_talent_wait(cid, 150);
  }
  if (talent(cid, 122) && talent(cid, 82)) {
    if (abl(cid, 23) >= 5) {
      await remove_talent_wait(cid, 82);
    }
  } else if (abl(cid, 30) >= 3 && abl(cid, 32) >= 3 && talent(cid, 82)) {
    await remove_talent_wait(cid, 82);
  }
  if (abl(cid, 22) >= 5 && talent(cid, 79)) {
    await remove_talent_wait(cid, 79);
  }
}

/** マスターの特殊能力（堕とした人数 5 人以上） */
async function master_charm() {
  if (game.event.爱或淫乱人数 >= 5 && talent(MASTER, 92) === 0) {
    await era.printAndWait(
      `${chara_callname(MASTER)}掌握了【${talent_name(92)}】。`,
    );
    set_talent(MASTER, 92, 1);
  }
}

/** 妓女・倾城の修得 */
async function prostitution_talents(cid) {
  const name = chara_callname(cid);
  if (
    talent(cid, 315) === 5 &&
    exp(cid, 74) >= 80 &&
    mark(cid, 3) === 0 &&
    abl(cid, 11) >= 1 &&
    talent(cid, 180) === 0
  ) {
    await era.printAndWait(`${name}无法逃离作为妓女的生活方式……`);
    await era.printAndWait(`${name}获得了【${talent_name(180)}】。`);
    set_talent(cid, 180, 1);
  } else if (
    exp(cid, 74) >= 100 &&
    mark(cid, 3) === 0 &&
    abl(cid, 11) >= 2 &&
    abl(cid, 12) >= 1 &&
    talent(cid, 180) === 0
  ) {
    await era.printAndWait(`${name}以出卖肉体为主要的生活方式……`);
    await era.printAndWait(`${name}获得了【${talent_name(180)}】。`);
    set_talent(cid, 180, 1);
  }

  if (
    talent(cid, 315) === 5 &&
    exp(cid, 74) >= 160 &&
    mark(cid, 3) === 0 &&
    talent(cid, 180) === 1 &&
    talent(cid, 181) === 0
  ) {
    await era.printAndWait(`${name}热衷于从事分开双腿的工作……`);
    await era.printAndWait(`${name}获得了【${talent_name(181)}】。`);
    set_talent(cid, 181, 1);
  } else if (
    exp(cid, 74) >= 200 &&
    mark(cid, 3) === 0 &&
    talent(cid, 180) === 1 &&
    talent(cid, 181) === 0
  ) {
    await era.printAndWait(`${name}热衷于从事分开双腿的工作……`);
    await era.printAndWait(`${name}获得了【${talent_name(181)}】。`);
    set_talent(cid, 181, 1);
  }
}

/** 妄信の修得 */
async function blind_faith(cid) {
  const name = chara_callname(cid);
  if (
    talent(cid, 85) &&
    exp(cid, 81) >= 5 &&
    mark(cid, 3) === 0 &&
    abl(cid, 10) >= 4 &&
    talent(cid, 86) === 0
  ) {
    await era.printAndWait('爱会使人盲目的吗？我们也许不得而知。');
    await era.printAndWait(`但${name}对你，却一定是盲目的……`);
    await era.printAndWait(`${name}获得了【${talent_name(86)}】。`);
    set_talent(cid, 86, 1);
    {
      const { emit_isekai_hook } = require('#/chara/chara-isekai');
      await emit_isekai_hook(cid, 'fallen_slave', { wait: true });
    }
  } else if (
    talent(cid, 76) &&
    exp(cid, 81) >= 10 &&
    mark(cid, 3) === 0 &&
    abl(cid, 10) >= 5 &&
    talent(cid, 86) === 0
  ) {
    await era.printAndWait('放荡的人，很难谈得上有什么纪律意识。');
    await era.printAndWait(
      `但通过出色的调教，淫乱的${name}已经对你言听计从了……`,
    );
    await era.printAndWait(`${name}获得了【${talent_name(86)}】。`);
    set_talent(cid, 86, 1);
    {
      const { emit_isekai_hook } = require('#/chara/chara-isekai');
      await emit_isekai_hook(cid, 'fallen_slave', { wait: true });
    }
  }
}

/** $STEP2：与反抗刻印无关、每次调用都要跑的其余素质判定 */
async function step2(cid, seiin) {
  await semen_liking(cid);
  await skilled_tongue(cid);
  await fetish_talents(cid);
  await arousal_specialty(cid);
  await am_ym_special_talents(cid);
  await enhanced_talents(cid);
  await constant_arousal(cid);
  await urethra_body_talents(cid); // 【2026-10-18 补】349/348/351/352 的经验触发
  await forced_semen_liking(cid, seiin);
  await negative_talent_removal(cid);
  await master_charm();
  await prostitution_talents(cid);
  await blind_faith(cid);
}

/**
 * check_specialskil_bodyshift：不受本人意志左右的强制体变
 * 判定（【崩坏】状态下也会作用，入口检查即为此调用它）。
 *
 * @param {number} cid 角色 ID（事件循环的当前目标）
 * @returns {Promise<number>} 0
 */
async function check_specialskil_bodyshift(cid) {
  if (exp(cid, 62) >= 20 && talent(cid, 158) === 0) {
    // 异种妊娠经验 20 以上 →【同族妊娠不能】
    const name = chara_callname(cid);
    await era.printAndWait(
      `${name}生育了太多异种的孩子，已经无法为同族生育了。`,
    );
    await era.printAndWait(`${name}获得了【${talent_name(158)}】`);
    set_talent(cid, 158, 1);
  }
  return 0;
}

/**
 * check_specialskil（闘姫死代码段不构造，见文件头）：调教/据点
 * 侧信息达标后的特殊素质获得总入口。
 *
 * @param {number} cid 角色 ID（事件循环的当前目标）
 * @param {number} [seiin=0] 有无射精（默认 0；强制精饮绝顶次数
 *   超过阈值时由调用方置真，见 forced_semen_liking 的门槛判定）
 * @returns {Promise<number>} 0
 */
async function check_specialskil(cid, seiin = 0) {
  // 「TARGET 不是已加入角色」的越界检查——#21 扁平化后按「不在已加入
  // 角色列表」判定（page-select-target.js 先例）
  if (!era.getAddedCharacters().includes(cid)) {
    return 0;
  }
  if (talent(cid, 9)) {
    // 【崩坏】状态下仍会触发强制体变
    await check_specialskil_bodyshift(cid);
    return 0;
  }

  if (mark(cid, 3) === 0) {
    await step1(cid);
  }
  await step2(cid, seiin);

  await check_specialskil_bodyshift(cid);
  try {
    require('#/chara/chara-make-inherit').resolve_talent_conflicts(cid);
  } catch (_) {
    log_caught_error('event/get-specialtalent:check_specialskil', _);
  }
  return 0;
  // （闘姫の修得）是死代码，不构造，见文件头
}

module.exports = { check_specialskil, check_specialskil_bodyshift, offer_release_seal };
