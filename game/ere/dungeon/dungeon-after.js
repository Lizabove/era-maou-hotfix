/**
 * @file 迷宫战果结算（issue #179，阶段 3 H10）：dungeon_after 与奖惩两分支。
 *
 * 调用点：ere/system/turnend-settle.js 结算主循环（全角色每回合；随这张
 * 工单接入）。
 *
 * 说明（有意偏离，均注明依据）：
 *   - 经全局 A 传角色（CFLAG:A:1 / SAVESTR:A / EXP:A:N）的做法改为 ere
 *     侧显式传参 cid（#5 决议第六条）；RESULT（INPUT 的输入值）改局部变量；
 *   - SAVESTR:A → name_of（CONTEXT.md「称呼」：本作 SAVESTR:x = 名前）；
 *   - 奖惩两分支的选项菜单（三行、九项）自 #572 起
 *     升格为 `era.printButton`（PR #53 通则，正文不写 [编号] 前缀）。
 *     **#180 的纯文本先例不适用于此处**：那一条针对的是「WAIT 夹在选项
 *     之间」的界面（page-dungeon-info2.js 的逐层 WAIT），按钮会在后续回传
 *     时被清出白名单/禁用；本文件两处的 WAIT 都在菜单**之前**
 *     （gohoubi 与 osioski；选项与紧跟的 INPUT 成对），选项打印后紧接
 *     `input_choice`，中途没有
 *     成功回传，按钮照常可点（引擎 app.asar 的 returnFromButton /
 *     getButtonObject 与 valCount 三处机制，逐字见 #180、#572 的核对）。
 *     随之「越界值重问」支在实机上不可达，保留结构不补用例
 *     （page-ability-up.js 文件头同款登记）；
 *   - ABL/EXP 走门面（chara 域：顺从/欲望/私处感觉/肛门感觉/露出癖/抖M
 *     气质；dungeon 域：私处/肛门/绝顶/性交/自慰/调教自慰/精液/口交/私处
 *     扩张/肛门扩张/兽奸/药物经验）；EXP:23（爱情）/EXP:81（勋章）无门面
 *     字段，裸寻址 + 注释；JUEL 表无所有权产物（#70），读写均裸寻址；
 *   - **TFLAG:18 改经 choice 参数链内传递**（这张工单的结论）：各分支开头
 *     `TFLAG:18 = N` 的 N 与 INPUT 的 RESULT 同值，唯一读者是同链的口上
 *     分发（读 TFLAG:18 选台词）——ere 引擎的 tflag 桶 beginTrain 建 /
 *     endTrain 删，当时的结论是「调教外（EVENTTURNEND）写 `tflag:18` 落进
 *     引擎缺省处理分支、era.error 且丢失」（engine-bundle 驱动 setVar 的
 *     探针实证，结论全文见 ere/kojo/kojo-dungeon-after.js 文件头）。故
 *     result 直接作为第二参传给口上分发，各分支的赋值行不落、序号值
 *     原样透传；
 *     TFLAG:18 的调教期语义（足コキ / SYSTEM_SOURCE）不受影响——那
 *     些调用点桶在场，仍走 era.set。
 *     **#508 补记**：本链唯一的调用点（turnend-settle.js:163）
 *     自 #508 起落在回合结算开出的调教窗口内——`tflag:18` 在该语境下已能
 *     落值，「窗口外写不落」不再是本链的现状描述。参数链保持不动：已实现、
 *     与 era.set 等价（值同、读者同），不因窗口出现回头改；后续若有人
 *     想恢复直写，注意口上侧读的是 choice 参数、不读 tflag:18；
 *   - CFLAG:A:504（要求的奖赏种类，フラグまとめ CFLAG:504）裸寻址；
 *     CFLAG:A:7 是穿孔位图（&1 乳首，フラグまとめ CFLAG:7），位判定
 *     裸寻址；
 *   - MONEY / EX_FLAG:4444 → era_flag.money / era_exflag.legit_money
 *     （dungeon-trap.js 先例）；
 *   - osioski 的 ELSEIF RESULT == 9 是死分支——输入循环
 *     保留结构，不另登记；
 *   - 文本的繁/日字按 #60 归一为简体（経験→经验、糞→粪、終→终、
 *     给→给、頭→头、呑→吞、幇→帮、説→说、帯→带、浄→净），玩家可见
 *     文本一律简体的有意识偏离。
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { chara } = require('#/facade/chara');
const {
  gohoubi_after_koujo,
  osioski_koujo,
} = require('#/kojo/kojo-dungeon-after');
const { record_digest } = require('#/dungeon/dungeon-digest');

/** 名字承载（#5 决议；savestr 通道不存在，dungeon-trap.js 同款） */
function name_of(cid) {
  return era.get(`callname:${cid}:-1`) ?? '';
}

/**
 * INPUT 循环（RESULT < 0 或 >= 上界时 GOTO 重输）。
 *
 * #572 起两个调用点的选项都打成了按钮，白名单＝按钮集，越界值由引擎
 * 拒收（弹「输入不合法」），`while` 那支在实机上不可达——保留结构
 * 与文案，不补用例（page-ability-up.js 文件头同款登记）。
 *
 * @param {number} upper 合法输入的上界（gohoubi 3 / osioski 9）
 * @returns {Promise<number>} 合法的选择值
 */
async function input_choice(upper) {
  let result = await era.input();
  while (result < 0 || result >= upper) {
    result = await era.input();
  }
  return result;
}

/**
 * dungeon_after：战果结算的分派层。
 *
 * 任务归来状态 CFLAG:x:1 == 5（凯旋）→ 奖赏；== 6（败北）→ 惩罚；两分支
 * 结束后状态归 0。其余状态不动作。
 *
 * @param {number} cid 角色 ID
 * @returns {Promise<number>} 恒 return 0（调用方不读）
 */
async function dungeon_after(cid) {
  if (chara(cid).invasion.状态 === 5) {
    await gohoubi(cid);
    chara(cid).invasion.状态 = 0;
    record_digest(cid, 'after', '凯旋受赏');
  } else if (chara(cid).invasion.状态 === 6) {
    await osioski(cid);
    chara(cid).invasion.状态 = 0;
    record_digest(cid, 'after', '败北受罚');
  }
  return 0;
}

/**
 * 奖赏的档位表（gohoubi，顺从 ABL:10 → LOCAL:10）。
 * ABL:10 > 10 时 LOCAL:10 保持 0（局部量初值）。
 * @param {number} cid 角色 ID
 * @returns {number} 欲情/私处/肛门点数的增量
 */
function gohoubi_reward_level(cid) {
  return (
    [150, 300, 600, 1200, 2500, 5000, 10000, 20000, 40000, 80000, 150000][
      chara(cid).system.顺从
    ] ?? 0
  );
}

/**
 * 惩罚的两张档位表（osioski）：LOCAL:10 按顺从（欲情增量）、
 * LOCAL:11 按欲望（苦痛/屈服增量）。
 * @param {number} cid 角色 ID
 * @returns {{ju: number, desire: number}} 顺从档位 / 欲望档位的点数
 */
function osioski_reward_levels(cid) {
  const table = [50, 100, 200, 400, 800, 1500, 3000, 6000, 12000, 25000, 50000];
  return {
    ju: table[chara(cid).system.顺从] ?? 0,
    desire: table[chara(cid).system.欲望] ?? 0,
  };
}

/**
 * gohoubi：奖赏分支——凯旋奴隶的犒赏。
 *
 * 三选（[0] 应份 / [1] 勋章 / [2] 承诺之物），第三选按该奴隶要求的奖赏
 * 种类（CFLAG:x:504）分十档：0 金币（金库不足回落否定）/ 1-3 兽奸（犬・
 * 豚・馬）/ 4 接吻 / 5 性交 / 6 精液 / 7 乱交 / 8 饮尿 / 9 童贞狩。
 * 兽奸・性交・乱交・童贞狩按身体（处女或男人 → 肛门，否则私处；性交与
 * 童贞狩按私处/肛门感觉高低）分两分支，各自加算 JUEL 点数与 EXP 经验。
 * 每档结算中段 CALL gohoubi_after_koujo（口上分发，ere/kojo/
 * kojo-dungeon-after.js；未移植的性格不发一言）。
 *
 * @param {number} cid 角色 ID
 * @returns {Promise<void>} 无显式返回
 */
async function gohoubi(cid) {
  const name = name_of(cid);
  const is_summon =
    (era.get(`talent:${cid}:220`) || 0) === 1 || (cid >= 200 && cid !== 222);
  const is_expedition_boss = (era.get(`cflag:${cid}:9387`) || 0) > 0;
  const is_unique_heroine = [17, 20, 21, 22, 23, 24, 31, 32, 33, 34, 35, 37].includes(cid);
  const is_fallen =
    (era.get(`talent:${cid}:85`) || 0) === 1 || (era.get(`talent:${cid}:76`) || 0) === 1;

  era.println(); // PRINTL
  if (is_summon) {
    era.print(`${name}击退入侵者后兴冲冲地回到王座前讨赏，`);
  } else if (is_expedition_boss) {
    era.print(`${name}提着沾染硝烟的兵刃从迷宫凯旋，单膝跪在王座前复命，`);
  } else if (is_unique_heroine && is_fallen) {
    era.print(`${name}击退入侵的勇者后带着几分雀跃回到你身边，`);
  } else {
    era.print(`${name}打倒了勇者，凯旋而归，来到你的身边，`);
  }
  await era.waitAnyKey();
  era.print(`请赐予${name}奖励。`);
  // 【v1.3.3】提醒出击前讨要的承诺（人多时记不住）
  const promised = promised_reward_label(cid);
  era.print(`（出击前你曾答应${name}：${promised}）`, { color: '#ffd27a' });
  await era.waitAnyKey();

  // 选项菜单——三行选项升格为按钮（理由见文件头，#572）
  era.printButton('这是你的本分', 0);
  era.printButton('授予勋章', 1);
  era.printButton(`赐予承诺的东西（${promised}）`, 2);
  // $INPUT_LOOP（白名单＝上面三枚按钮，越界值由引擎拒收）
  const result = await input_choice(3);

  // LOCAL:10 = 顺从档位（点数增量）
  const local10 = gohoubi_reward_level(cid);
  const lv = era.get(`cflag:${cid}:9`) || 0; // CFLAG:9 = 等级

  if (result === 0) {
    // 应份——否定点数
    era.print(`${name}嘟着嘴回到了自己的房间。`);
    await era.waitAnyKey();
    era.print(`否定宝珠增加${lv * 60}`);
    await era.waitAnyKey();
    era.add(`juel:${cid}:100`, lv * 60); // JUEL:100 否定点数
    await gohoubi_after_koujo(cid, result);
  } else if (result === 1) {
    // 勋章（按本趟战功 cflag:505 结算 1~3 枚）
    const merit_cnt = Math.max(1, Math.min(3, era.get(`cflag:${cid}:505`) || 1));
    era.print(`${name}被授予了勋章，`);
    await era.waitAnyKey();
    // 乳首穿孔位（CFLAG:7 & 1）立着 → 摘钉换勋章；否则按身份触发同款细节巧思
    if (((era.get(`cflag:${cid}:7`) || 0) & 1) === 1) {
      era.print(`${name}毫不犹豫地把乳钉换成了勋章，`);
      await era.waitAnyKey();
    } else if ((era.get(`talent:${cid}:261`) || 0) === 1) {
      era.print(`${name}咕啾一声把勋章裹进半透明的胸口凝胶里，透着微光得意地晃了晃，`);
      await era.waitAnyKey();
    } else if (is_expedition_boss) {
      era.print('昔日镇守异界的霸主如今乖乖俯首，亲手将魔界勋章别在了胸甲前，');
      await era.waitAnyKey();
    } else if (is_unique_heroine && (era.get(`talent:${cid}:85`) || 0) === 1) {
      era.print(`${name}轻轻吻过勋章边缘，珍重地把它别在了离胸口最近的位置，`);
      await era.waitAnyKey();
    }
    era.print(`${name}自豪地把勋章戴在身上。`); // PRINTFORML（不等键）
    era.print(
      merit_cnt > 1
        ? `勋章经验+${merit_cnt}（连战嘉奖）`
        : '勋章经验+1',
    );
    await era.waitAnyKey();
    chara(cid).event.勋章经验 += merit_cnt; // EXP:81（event 域门面）
    try {
      require('#/system/equip/weapon-restore').weapon_restore(cid);
    } catch (_) {
      /* 兜底 */
    }
    await gohoubi_after_koujo(cid, result);
  } else if (result === 2) {
    // 承诺之物——按 CFLAG:x:504 分档
    const gift = era.get(`cflag:${cid}:504`) || 0; // CFLAG:504 要求的奖赏
    // 处女（TALENT:0）、男人（TALENT:122）、私处封印（TALENT:273）或上锁贞操带 → 肛门分支
    const anal =
      (era.get(`talent:${cid}:0`) || 0) === 1 ||
      (era.get(`talent:${cid}:122`) || 0) === 1 ||
      (era.get(`talent:${cid}:273`) || 0) === 1 ||
      ((era.get(`cflag:${cid}:42`) || 0) === 79 &&
        ((era.get(`cflag:${cid}:40`) || 0) & 64) !== 0);
    // 性交・童贞狩的分支判断条件：非肛门受限且私处感觉 > 肛门感觉
    const vaginal_first =
      !anal && chara(cid).system.私处感觉 > chara(cid).system.肛门感觉;

    if (gift === 0) {
      // 金币
      if (era_flag.money >= lv * 100) {
        const reward_gold = lv * 100;
        era.print(`你赐给${name}装满${reward_gold}金币的袋子。`);
        await era.waitAnyKey();
        if (is_summon || cid === 37) {
          era.print('牢里的勇者看着魔界眷属捧着沉甸甸的赏金喜笑颜开，愈发绝望……');
        } else {
          era.print(`被抓住的勇者看到${name}如此堕落，很受打击……`);
        }
        await era.waitAnyKey();
        era_flag.money -= reward_gold;
        era_exflag.legit_money -= reward_gold; // EX_FLAG:4444 非作弊资金
        chara(cid).dungeon.所持金 += reward_gold; // CFLAG:580 真实入账角色所持金
        await gohoubi_after_koujo(cid, result);
      } else {
        era.print(`你准备赐给${name}${lv * 100}金币。`);
        await era.waitAnyKey();
        era.print('但是副官突然小声对你说金库里没有那么多钱了……');
        await era.waitAnyKey();
        era.print('你只好改口说奴隶不需要奖赏');
        await era.waitAnyKey();
        era.print(`${name}嘟着嘴回到了自己的房间。`);
        await era.waitAnyKey();
        era.print(`否定宝珠增加${lv * 60}`);
        await era.waitAnyKey();
        era.add(`juel:${cid}:100`, lv * 60);
        // 金库不足分支无口上调用（有意保留），不补
      }
    } else if (gift === 1) {
      // 犬と兽奸
      if (anal) {
        era.print(`${name}全裸着，撑开尻穴在狗屋前勾引着狗，`);
        await era.waitAnyKey();
        era.print(
          `狗跨到身上开始交配，${name}发出像野兽一样的娇喘，用尻穴高潮了，`,
        );
        await era.waitAnyKey();
        era.print('由于战斗的余韵，交配比平常更激烈且持久。');
        await era.waitAnyKey();
        await gohoubi_after_koujo(cid, result);
        era.print(`欲情宝珠+${local10}`);
        await era.waitAnyKey();
        era.print(`肛门宝珠+${local10}`);
        await era.waitAnyKey();
        era.print('肛门经验+10');
        era.print('绝顶经验+5');
        era.print('兽奸经验+10');
        await era.waitAnyKey();
        era.add(`juel:${cid}:2`, local10); // JUEL:2 肛门
        era.add(`juel:${cid}:5`, local10); // JUEL:5 欲情
        chara(cid).dungeon.肛门经验 += 10;
        chara(cid).dungeon.绝顶经验 += 5;
        chara(cid).dungeon.兽奸经验 += 10;
      } else {
        era.print(`${name}全裸着，摇着屁股在狗屋前勾引着狗，`);
        await era.waitAnyKey();
        era.print(
          `狗跨到身上开始交配，${name}发出像野兽一样的娇喘，用绝顶高潮了，`,
        );
        await era.waitAnyKey();
        era.print('由于战斗的余韵，交配比平常更激烈且持久。');
        await era.waitAnyKey();
        await gohoubi_after_koujo(cid, result);
        era.print(`私处宝珠+${local10}`);
        await era.waitAnyKey();
        era.print(`欲情宝珠+${local10}`);
        await era.waitAnyKey();
        era.print('私处经验+10');
        era.print('绝顶经验+5');
        era.print('兽奸经验+10');
        await era.waitAnyKey();
        era.add(`juel:${cid}:1`, local10); // JUEL:1 私处
        era.add(`juel:${cid}:5`, local10);
        chara(cid).dungeon.私处经验 += 10;
        chara(cid).dungeon.绝顶经验 += 5;
        chara(cid).dungeon.兽奸经验 += 10;
      }
    } else if (gift === 2) {
      // 豚と兽奸（两分支文本相同）
      era.print(`${name}全裸身体冲进猪窝，着迷地贪求着钻头一样的猪阴茎，`);
      await era.waitAnyKey();
      era.print(
        `因为母猪的登场，公猪们都兴奋了起来，一头头地爬跨到${name}身上，`,
      );
      await era.waitAnyKey();
      era.print(`${name}发出猪叫，醉心于猪的交配中……`);
      await era.waitAnyKey();
      await gohoubi_after_koujo(cid, result);
      if (anal) {
        era.print(`肛门宝珠+${local10}`);
        await era.waitAnyKey();
        era.print(`欲情宝珠+${local10}`);
        await era.waitAnyKey();
        era.print('肛门经验+10');
        era.print('绝顶经验+5');
        era.print('兽奸经验+10');
        await era.waitAnyKey();
        era.add(`juel:${cid}:2`, local10);
        era.add(`juel:${cid}:5`, local10);
        chara(cid).dungeon.肛门经验 += 10;
        chara(cid).dungeon.绝顶经验 += 5;
        chara(cid).dungeon.兽奸经验 += 10;
      } else {
        era.print(`私处宝珠+${local10}`);
        await era.waitAnyKey();
        era.print(`欲情宝珠+${local10}`);
        await era.waitAnyKey();
        era.print('私处经验+10');
        era.print('绝顶经验+5');
        era.print('兽奸经验+10');
        await era.waitAnyKey();
        era.add(`juel:${cid}:1`, local10);
        era.add(`juel:${cid}:5`, local10);
        chara(cid).dungeon.私处经验 += 10;
        chara(cid).dungeon.绝顶经验 += 5;
        chara(cid).dungeon.兽奸经验 += 10;
      }
    } else if (gift === 3) {
      // 馬と兽奸（扩张经验随分支）
      era.print(
        `${name}脸朝下被固定在台子上，想到接下来的变态性爱，爱液沿着大腿流下来，`,
      );
      await era.waitAnyKey();
      era.print(
        `小个子的马被牵了进来，跨到了${name}的身上，股间巨大的马阴茎已经勃起，`,
      );
      await era.waitAnyKey();
      era.print(
        `激烈的交配终于开始了，台上的${name}口吐泡沫，滴着爱液，沉迷于快感之中。`,
      );
      await era.waitAnyKey();
      await gohoubi_after_koujo(cid, result);
      if (anal) {
        era.print(`肛门宝珠+${local10}`);
        await era.waitAnyKey();
        era.print(`欲情宝珠+${local10}`);
        await era.waitAnyKey();
        era.print('肛门经验+10');
        era.print('绝顶经验+5');
        era.print('兽奸经验+10');
        era.print('肛门扩张经验+10');
        await era.waitAnyKey();
        era.add(`juel:${cid}:2`, local10);
        era.add(`juel:${cid}:5`, local10);
        chara(cid).dungeon.肛门经验 += 10;
        chara(cid).dungeon.绝顶经验 += 5;
        chara(cid).dungeon.肛门扩张经验 += 10;
        chara(cid).dungeon.兽奸经验 += 10;
      } else {
        era.print(`私处宝珠+${local10}`);
        await era.waitAnyKey();
        era.print(`欲情宝珠+${local10}`);
        await era.waitAnyKey();
        era.print('私处经验+10');
        era.print('绝顶经验+5');
        era.print('兽奸经验+10');
        era.print('阴道扩张经验+10');
        await era.waitAnyKey();
        era.add(`juel:${cid}:1`, local10);
        era.add(`juel:${cid}:5`, local10);
        chara(cid).dungeon.私处经验 += 10;
        chara(cid).dungeon.绝顶经验 += 5;
        chara(cid).dungeon.私处扩张经验 += 10;
        chara(cid).dungeon.兽奸经验 += 10;
      }
    } else if (gift === 4) {
      // 接吻
      era.print(`${name}含情脉脉地闭上眼睛，张开双手，要求和你接吻，`);
      await era.waitAnyKey();
      era.print(`你牵起她的手，温柔地吻住了${name}的嘴唇。`);
      await era.waitAnyKey();
      await gohoubi_after_koujo(cid, result);
      era.print('爱情经验+10');
      await era.waitAnyKey();
      chara(cid).train.爱情经验 += 10; // EXP:23（train 域门面）
    } else if (gift === 5) {
      // セックス（私处/肛门感觉定分支）
      era.print(`你抱住了${name}因为战斗而发热的身体，`);
      await era.waitAnyKey();
      if (vaginal_first) {
        era.print('充满爱意地在她私处中抽插。');
        await era.waitAnyKey();
        await gohoubi_after_koujo(cid, result);
        era.print(`私处宝珠+${local10}`);
        await era.waitAnyKey();
        era.print(`欲情宝珠+${local10}`);
        await era.waitAnyKey();
        era.print('私处经验+10');
        era.print('性交经验+10');
        era.print('绝顶经验+5');
        await era.waitAnyKey();
        era.add(`juel:${cid}:1`, local10);
        era.add(`juel:${cid}:5`, local10);
        chara(cid).dungeon.私处经验 += 10;
        chara(cid).dungeon.性交经验 += 10;
        chara(cid).dungeon.绝顶经验 += 5;
      } else {
        era.print('用阴茎抚慰了饥渴不安的肛门。');
        await era.waitAnyKey();
        await gohoubi_after_koujo(cid, result);
        era.print(`肛门宝珠+${local10}`);
        await era.waitAnyKey();
        era.print(`欲情宝珠+${local10}`);
        await era.waitAnyKey();
        era.print('肛门经验+10');
        era.print('性交经验+10');
        era.print('绝顶经验+5');
        await era.waitAnyKey();
        era.add(`juel:${cid}:2`, local10);
        era.add(`juel:${cid}:5`, local10);
        chara(cid).dungeon.肛门经验 += 10;
        chara(cid).dungeon.性交经验 += 10;
        chara(cid).dungeon.绝顶经验 += 5;
      }
    } else if (gift === 6) {
      // ザーメン
      era.print(
        `${name}顺从地跪下，张开嘴巴，伸出了舌头乞求着精液。看见她这个模样，你射出了精液。`,
      );
      await era.waitAnyKey();
      era.print(
        `${name}用手将洒落的的精液沾起来舔干净，充满爱意地吮吸起你的阴茎。`,
      );
      await era.waitAnyKey();
      await gohoubi_after_koujo(cid, result);
      era.print(`欲情宝珠+${local10}`);
      await era.waitAnyKey();
      era.print('口交经验+10');
      era.print('精液经验+5');
      await era.waitAnyKey();
      era.add(`juel:${cid}:5`, local10);
      chara(cid).dungeon.口交经验 += 10;
      chara(cid).dungeon.精液经验 += 5;
    } else if (gift === 7) {
      // 乱交
      era.print('怪物和魔族都齐聚的乱交派对开始了，');
      await era.waitAnyKey();
      era.print(
        `${name}是主角，不管男女都一起疯狂交换着，身上涂满了精液和爱液，`,
      );
      await era.waitAnyKey();
      era.print(`最后，所有人在${name}身上齐射着精液和小便，派对就结束了。`);
      await era.waitAnyKey();
      await gohoubi_after_koujo(cid, result);
      if (anal) {
        era.print(`肛门宝珠+${local10}`);
        await era.waitAnyKey();
        era.print(`欲情宝珠+${local10}`);
        await era.waitAnyKey();
        era.print('肛门经验+10');
        era.print('绝顶经验+5');
        await era.waitAnyKey();
        era.add(`juel:${cid}:2`, local10);
        era.add(`juel:${cid}:5`, local10);
        chara(cid).dungeon.肛门经验 += 10;
        chara(cid).dungeon.绝顶经验 += 5;
      } else {
        era.print(`私处宝珠+${local10}`);
        await era.waitAnyKey();
        era.print(`欲情宝珠+${local10}`);
        await era.waitAnyKey();
        era.print('私处经验+10');
        era.print('绝顶经验+5');
        await era.waitAnyKey();
        era.add(`juel:${cid}:1`, local10);
        era.add(`juel:${cid}:5`, local10);
        chara(cid).dungeon.私处经验 += 10;
        chara(cid).dungeon.绝顶经验 += 5;
      }
    } else if (gift === 8) {
      // おしっこ——魔王非扶她（121）非男人（122）时是秘裂
      const organ =
        !era.get('talent:0:121') && !era.get('talent:0:122') ? '秘裂' : '阴茎';
      era.print(`在吮吸着${organ}的${name}的嘴里，尿了出来。`);
      await era.waitAnyKey();
      era.print(`${name}高兴地咕嘟咕嘟地喝着，`);
      await era.waitAnyKey();
      era.print('洒在地板上的，也意犹未尽地用舌头舔干净……');
      await era.waitAnyKey();
      await gohoubi_after_koujo(cid, result);
      era.print(`欲情宝珠+${local10}`);
      await era.waitAnyKey();
      era.add(`juel:${cid}:5`, local10);
    } else if (gift === 9) {
      // 童贞狩り——首行 PRINTFORM 不换行，与分支判词拼一行
      era.print(`${name}将被选中的魔族处男的肉棒`);
      if (vaginal_first) {
        era.print('用私处吞入了，');
        await era.waitAnyKey();
        era.print('教给了他性交的快乐。');
        await era.waitAnyKey();
        await gohoubi_after_koujo(cid, result);
        era.print(`私处宝珠+${local10}`);
        await era.waitAnyKey();
        era.print(`欲情宝珠+${local10}`);
        await era.waitAnyKey();
        era.print('私处经验+10');
        era.print('性交经验+10');
        era.print('绝顶经验+5');
        await era.waitAnyKey();
        era.add(`juel:${cid}:1`, local10);
        era.add(`juel:${cid}:5`, local10);
        chara(cid).dungeon.私处经验 += 10;
        chara(cid).dungeon.性交经验 += 10;
        chara(cid).dungeon.绝顶经验 += 5;
      } else {
        era.print('用肛门吞入着，');
        await era.waitAnyKey();
        era.print('用尻穴帮他破处了。');
        await era.waitAnyKey();
        await gohoubi_after_koujo(cid, result);
        era.print(`肛门宝珠+${local10}`);
        await era.waitAnyKey();
        era.print(`欲情宝珠+${local10}`);
        await era.waitAnyKey();
        era.print('肛门经验+10');
        era.print('性交经验+10');
        era.print('绝顶经验+5');
        await era.waitAnyKey();
        era.add(`juel:${cid}:2`, local10);
        era.add(`juel:${cid}:5`, local10);
        chara(cid).dungeon.肛门经验 += 10;
        chara(cid).dungeon.性交经验 += 10;
        chara(cid).dungeon.绝顶经验 += 5;
      }
    }
    // ELSE 空档（CFLAG:504 > 9 或负值）——无动作
  }
}

/**
 * osioski：惩罚分支——败北奴隶的处罚。
 *
 * 九选（[0] 不做 / [1] 电椅 / [2] 当街自慰 / [3] 当街脱粪 / [4] 鞭 /
 * [5] 小便器 / [6] 打扫厕所 / [7] 不给吃饭 / [8] 媚药放置），部分选项按
 * 素质/能力分两分支（抖M气质・露出癖・受虐狂/淫乱），各自加算 JUEL 点数与
 * EXP 经验。每档结算中段 CALL osioski_koujo（口上分发，同上）。
 *
 * @param {number} cid 角色 ID
 * @returns {Promise<void>} 恒 return 0
 */
async function osioski(cid) {
  const name = name_of(cid);
  era.println(); // PRINTL
  era.print(`${name}没有发现勇者（或者是输了），失败而归`);
  await era.waitAnyKey();
  era.print(`要处罚${name}吗？`);
  await era.waitAnyKey();

  // 选项菜单（PRINT/PRINTL 三行拼行的纯文本，升格为按钮后
  // 按按钮平铺逐行渲染；行尾用于列对齐的全角空格随之失去意义，
  // 不保留）
  era.printButton('什么也不做', 0);
  era.printButton('低压电椅刑', 1);
  era.printButton('当街自慰刑', 2);
  era.printButton('当街脱粪刑', 3);
  era.printButton('鞭刑', 4);
  era.printButton('小便器刑', 5);
  era.printButton('打扫厕所刑', 6);
  era.printButton('不给吃饭刑', 7);
  era.printButton('媚药放置刑', 8);
  // $INPUT_LOOP（白名单＝上面九枚按钮）
  const result = await input_choice(9);

  // 档位表：LOCAL:10 顺从（欲情）/ LOCAL:11 欲望（苦痛・屈服）
  const { ju: local10, desire: local11 } = osioski_reward_levels(cid);
  const dabM = chara(cid).system.抖M气质 >= 3; // ABL:21
  const exposure = chara(cid).system.露出癖; // ABL:17

  if (result === 0) {
    // 什么也不做
    era.print(`${name}露出了放心的表情回到自己房间了。`);
    await era.waitAnyKey();
    await osioski_koujo(cid, result);
  } else if (result === 1) {
    // 低压电椅刑
    era.print(`把${name}绑在电椅上，用较弱的电流进行折磨，`);
    await era.waitAnyKey();
    if (dabM) {
      era.print(`${name}带着恍惚的表情，因为电击的痛苦，两腿间都湿了。`);
      await era.waitAnyKey();
      await osioski_koujo(cid, result);
      era.print(`苦痛宝珠+${local11}`);
      await era.waitAnyKey();
      era.add(`juel:${cid}:9`, local11); // JUEL:9 苦痛
      era.print(`欲情宝珠+${local10}`);
      await era.waitAnyKey();
      era.add(`juel:${cid}:5`, local10);
      era.print(`屈服宝珠+${local11}`);
      await era.waitAnyKey();
      era.add(`juel:${cid}:6`, local11); // JUEL:6 屈服
    } else {
      era.print(`${name}哭叫着，在电击的痛苦中漏出了小便。`);
      await era.waitAnyKey();
      await osioski_koujo(cid, result);
      era.print(`苦痛宝珠+${local11}`);
      await era.waitAnyKey();
      era.add(`juel:${cid}:9`, local11);
      era.print(`屈服宝珠+${local11}`);
      await era.waitAnyKey();
      era.add(`juel:${cid}:6`, local11);
    }
  } else if (result === 2) {
    // 当街自慰刑（露出癖 >= 4 定分支）
    era.print(`让${name}全裸着，在地下城的主干道正中央自慰。`);
    await era.waitAnyKey();
    if (exposure >= 4) {
      era.print(
        `${name}不停地说着淫秽不堪的话语，向路过的魔族展示着自己淫乱的姿态。`,
      );
      await era.waitAnyKey();
      await osioski_koujo(cid, result);
      era.print(`欲情宝珠+${local10}`);
      await era.waitAnyKey();
      era.add(`juel:${cid}:5`, local10);
      era.print(`屈服宝珠+${local11}`);
      await era.waitAnyKey();
      era.add(`juel:${cid}:6`, local11);
      era.print('自慰经验+3');
      era.print('调教自慰经验+3');
      await era.waitAnyKey();
      chara(cid).dungeon.自慰经验 += 3;
      chara(cid).dungeon.调教自慰经验 += 3;
    } else {
      era.print(`${name}面红耳赤，战战兢兢地自慰着。`);
      await era.waitAnyKey();
      await osioski_koujo(cid, result);
      era.print(`耻情宝珠+${local11}`);
      await era.waitAnyKey();
      era.add(`juel:${cid}:8`, local11); // JUEL:8 耻情
      era.print(`屈服宝珠+${local11}`);
      await era.waitAnyKey();
      era.add(`juel:${cid}:6`, local11);
      era.print('自慰经验+1');
      era.print('调教自慰经验+1');
      await era.waitAnyKey();
      chara(cid).dungeon.自慰经验 += 1;
      chara(cid).dungeon.调教自慰经验 += 1;
    }
  } else if (result === 3) {
    // 当街脱粪刑（露出癖 >= 6 定分支）
    era.print(`让${name}全裸着，在地下城的主干道正中央脱粪。`);
    await era.waitAnyKey();
    if (exposure >= 6) {
      era.print(`${name}感受着当众的开放感，淫荡地自慰了起来，`);
      await era.waitAnyKey();
      era.print(`路过的魔族都用轻蔑的表情冷眼看着${name}。`);
      await era.waitAnyKey();
      await osioski_koujo(cid, result);
      era.print(`欲情宝珠+${local10}`);
      await era.waitAnyKey();
      era.add(`juel:${cid}:5`, local10);
      era.print(`屈服宝珠+${local11}`);
      await era.waitAnyKey();
      era.add(`juel:${cid}:6`, local11);
      era.print('自慰经验+3');
      await era.waitAnyKey();
      chara(cid).dungeon.自慰经验 += 3;
    } else {
      era.print(`${name}面红耳赤，一边脱粪，一边因为过度的羞耻失声痛哭。`);
      await era.waitAnyKey();
      era.print(`路过的魔族都用侮蔑的表情冷眼看着${name}`);
      await era.waitAnyKey();
      await osioski_koujo(cid, result);
      era.print(`耻情宝珠+${local11}`);
      await era.waitAnyKey();
      era.add(`juel:${cid}:8`, local11);
      era.print(`屈服宝珠+${local11}`);
      await era.waitAnyKey();
      era.add(`juel:${cid}:6`, local11);
    }
  } else if (result === 4) {
    // 鞭刑（抖M气质 >= 3 定分支）
    era.print(`把${name}绑起来，用鞭子抽打，`);
    await era.waitAnyKey();
    if (dabM) {
      era.print(`${name}带着恍惚的表情，欢叫着沉醉在被鞭打的快感中。`);
      await era.waitAnyKey();
      await osioski_koujo(cid, result);
      era.print(`苦痛宝珠+${local11}`);
      await era.waitAnyKey();
      era.add(`juel:${cid}:9`, local11);
      era.print(`欲情宝珠+${local10}`);
      await era.waitAnyKey();
      era.add(`juel:${cid}:5`, local10);
      era.print(`屈服宝珠+${local11}`);
      await era.waitAnyKey();
      era.add(`juel:${cid}:6`, local11);
    } else {
      era.print(`被鞭子痛打的${name}哭喊着，小便都漏了出来。`);
      await era.waitAnyKey();
      await osioski_koujo(cid, result);
      era.print(`苦痛宝珠+${local11}`);
      await era.waitAnyKey();
      era.add(`juel:${cid}:9`, local11);
      era.print(`屈服宝珠+${local11}`);
      await era.waitAnyKey();
      era.add(`juel:${cid}:6`, local11);
    }
  } else if (result === 5) {
    // 小便器刑（受虐狂 TALENT:88 或淫乱 TALENT:76 定分支）
    era.print(`将${name}固定在小便器上，让使用者尽情地往她身上撒尿，`);
    await era.waitAnyKey();
    if (
      (era.get(`talent:${cid}:88`) || 0) === 1 ||
      (era.get(`talent:${cid}:76`) || 0) === 1
    ) {
      era.print(`${name}十分兴奋，用嘴巴接饮着小便，`);
      await era.waitAnyKey();
      era.print(`${name}沾满了尿，带着恍惚的表情，腿间不停地流出爱液。`);
      await era.waitAnyKey();
      await osioski_koujo(cid, result);
      era.print(`苦痛宝珠+${local11}`);
      await era.waitAnyKey();
      era.add(`juel:${cid}:9`, local11);
      era.print(`欲情宝珠+${local10}`);
      await era.waitAnyKey();
      era.add(`juel:${cid}:5`, local10);
      era.print(`屈服宝珠+${local11}`);
      await era.waitAnyKey();
      era.add(`juel:${cid}:6`, local11);
    } else {
      era.print(
        `${name}悲伤地哭喊着，但是使用者仍然毫不留情地把小便淋在她的脸上，`,
      );
      await era.waitAnyKey();
      era.print(`结果，${name}全身沾满小便，带着绝望的表情不断呓语着。`);
      await era.waitAnyKey();
      await osioski_koujo(cid, result);
      era.print(`苦痛宝珠+${local11}`);
      await era.waitAnyKey();
      era.add(`juel:${cid}:9`, local11);
      era.print(`屈服宝珠+${local11}`);
      await era.waitAnyKey();
      era.add(`juel:${cid}:6`, local11);
    }
  } else if (result === 6) {
    // 打扫厕所刑
    era.print(`${name}的处罚是打扫厕所，`);
    await era.waitAnyKey();
    era.print(`${name}一脸不满地把厕所打扫干净了。`);
    await era.waitAnyKey();
    await osioski_koujo(cid, result);
    era.print(`屈服宝珠+${local11}`);
    await era.waitAnyKey();
    era.add(`juel:${cid}:6`, local11);
  } else if (result === 7) {
    // 不给吃饭刑
    era.print(`${name}的处罚是不给饭食，`);
    await era.waitAnyKey();
    era.print(`${name}的肚子，发出咕咕的叫声。`);
    await era.waitAnyKey();
    await osioski_koujo(cid, result);
    era.print(`屈服宝珠+${local11}`);
    await era.waitAnyKey();
    era.add(`juel:${cid}:6`, local11);
  } else if (result === 8) {
    // 媚药放置刑
    era.print(`将${name}的身体固定住，注射了几乎是危险剂量的强力媚药，`);
    await era.waitAnyKey();
    era.print('药效马上就发作了，全身都成了敏感带，令人发狂地痒了起来。');
    await era.waitAnyKey();
    era.print('让魔族的年轻百合女在旁边待机，桌上放了各种各样的淫具，');
    await era.waitAnyKey();
    era.print(
      `对女孩下了命令，不时地让${name}舒服一下免得发疯，但是要做好高潮管理，`,
    );
    await era.waitAnyKey();
    era.print(
      `${name}不断说出各种淫荡和屈辱的话语，乞求着凌辱，旁边的女孩却一副冷淡的表情不为所动。`,
    );
    await era.waitAnyKey();
    era.print(`听着${name}拼命哭喊的声音，你走出了房间。`);
    await era.waitAnyKey();
    await osioski_koujo(cid, result);
    era.print(`苦痛宝珠+${local11}`);
    await era.waitAnyKey();
    era.add(`juel:${cid}:9`, local11);
    era.print(`欲情宝珠+${local10}`);
    await era.waitAnyKey();
    era.add(`juel:${cid}:5`, local10);
    era.print(`屈服宝珠+${local11}`);
    await era.waitAnyKey();
    era.add(`juel:${cid}:6`, local11);
    era.print('药物经验+10');
    await era.waitAnyKey();
    chara(cid).dungeon.药物经验 += 10;
  }
  // ELSEIF RESULT == 9 是死分支（输入循环拦回 >= 9，文件头），
  // 0-8 全被上方覆盖——有意保留结构，不另设分支
  return 0;
}

/**
 * 【v1.3.3】出击时讨要的承诺（CFLAG:x:504）的可读摘要，凯旋讨赏时提醒玩家当初答应了什么。
 * 与 gohoubi 第三选的十档一一对应。
 * @param {number} cid
 * @returns {string}
 */
function promised_reward_label(cid) {
  const gift = era.get(`cflag:${cid}:504`) || 0;
  const lv = era.get(`cflag:${cid}:9`) || 0;
  const labels = {
    0: `一袋金币（${lv * 100} G）`,
    1: '与犬交合',
    2: '与猪交合',
    3: '与马交合',
    4: '与你接吻',
    5: '与你欢爱',
    6: '品尝你的精液',
    7: '举办乱交派对',
    8: '喝下你的尿',
    9: '为魔族处男破处',
  };
  return labels[gift] ?? '（未约定）';
}

module.exports = { dungeon_after, gohoubi, osioski, promised_reward_label };
