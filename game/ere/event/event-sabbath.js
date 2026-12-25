/**
 * @file 安息日事件（issue #405）：满月献祭与三日一次的信徒仪式。
 *
 * 调用点 event-nextday.js 的角色事件段（每角色每日，#400 接入），
 * 这张工单只落两个函数的真身，不改调用点、不做调用侧接入——
 * `ere/event/event-nextday.js` 保留调用注释。
 *
 * 移植说明：
 *   - CFLAG:1 = 角色状态（0=調教中/默认待机 1=待機 2=侵攻中…11=召喚酔い）。
 *     0 同时是绝大多数角色平时的默认值——只有真的进入某个特殊状态才会偏离 0，
 *     故 sabbath 的 `CFLAG:1 != 0 → 排除` 与「非调教状态排除」两种读法
 *     在实践中重合，照原样搬运条件；
 *   - DAY:2（当月第几日）落 era_flag.date（#5 决议，flag:10002）；
 *   - 随机取一条演出按 kojo-dungeon-ravish-man.js 先例
 *     译为 `pick(list, rand)` + `rand` 形参（缺省 Math.random，测试注入
 *     定值序）；
 *   - 角色称呼读 chara_callname（#5 决议，callname 表无引擎对应）。
 *   - **sabbath_day 的种族向分支（TALENT:315==11/12「大地女神」「大海女神」
 *     冒渎）是死代码，不构造**：函数入口的无条件检查要求「至少持有法术或
 *     咒术之一」，而这两个种族分支要触发，必须先让 TALENT:250 分支与
 *     TALENT:242 分支的 elseif 判定落空——对共享的 `TALENT:17||TALENT:282`
 *     子句已经为真的前提下，落空即 TALENT:242==0 且 TALENT:250==0，而这
 *     组合在入口就已经返回，函数根本到不了这里。三次独立验证（两次人工
 *     逐行核对、一次夹具穷举 242/250 四种取值组合只命中前两分支）结论一致，
 *     处置方式同 `get-specialtalent.js` 的闘姫死代码：不实现，登记说明；
 */

'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { chara } = require('#/facade/chara');
const { chara_callname } = require('#/utils/callname-utils');
const { is_inner_circle } = require('#/chara/chara-category');

function get(name) {
  return era.get(name) || 0;
}
function talent(cid, n) {
  return get(`talent:${cid}:${n}`);
}
function abl(cid, n) {
  return get(`abl:${cid}:${n}`);
}
function cflag(cid, n) {
  return get(`cflag:${cid}:${n}`);
}
function add_exp(cid, n, v) {
  era.add(`exp:${cid}:${n}`, v);
}
function add_juel(cid, n, v) {
  era.add(`juel:${cid}:${n}`, v);
}

/** 随机取一条（DATAFORM 数组的等价物） */
function pick(list, rand) {
  return list[rand(list.length)];
}

const default_rand = (n) => Math.floor(Math.random() * n);

/**
 * sabbath：满月（当月 15 日）时，淫乱且持有法术/咒术素质的
 * 角色对地下城怪物进行性施舍，按经历分支结算私处/肛门/精液/兽奸经验与
 * 对应快感点数。
 *
 * @param {number} cid 角色 ID（事件循环的当前目标）
 * @param {(n: number) => number} [rand] 随机源（[0,n) 整数；缺省
 *   均匀随机，测试注入定值序）
 * @returns {Promise<number>} 0（调用方不读）
 */
async function sabbath(cid, rand = default_rand) {
  // 自己人（露露姆与魔王直属后代）属于魔界王座直属眷属，不参与堕落人类信徒的邪神集会
  if (is_inner_circle(cid)) return 0;
  // 调教状态以外排除（文件头 CFLAG:1 语义）
  if (cflag(cid, 1) !== 0) {
    return 0;
  }
  // 14 日双周满月正日（(day_count + 1) % 14 === 0）以外排除
  if (((era_flag.day_count || 0) + 1) % 14 !== 0) {
    return 0;
  }
  // 无法术且无咒术排除
  if (talent(cid, 242) === 0 && talent(cid, 250) === 0) {
    return 0;
  }
  // 非淫乱排除
  if (talent(cid, 76) === 0) {
    return 0;
  }

  // 各种经历次数：F 口交 A 肛门 B 胸 V 私处 S 精液 Z 兽奸
  let count_a = 0;
  let count_v = 0;
  let count_s = 0;
  let count_z = 0;

  const name = chara_callname(cid);
  const is_futa = talent(cid, 121) !== 0; // 扶她
  const is_male = talent(cid, 122) !== 0; // 男奴隶

  // 开场：全裸的魔族女性/女奴隶陪侍（男）｜阴茎勃起（扶她）｜邪恶服装（其余）
  const opening = is_male
    ? '全裸的魔族女性和女奴隶在陪侍着，'
    : is_futa
      ? '暴露乳房的装束让阴茎勃起了，'
      : '穿着乳房、性器、屁股全部暴露的邪恶服装，';
  await era.printAndWait(
    `${name}参与了献给无名的淫荡女神的仪式，${opening}对地下城里的怪物们，进行了性施舍。`,
  );

  if (is_male) {
    // 男奴隶：抱着魔族女人，将精液施舍给了她
    era.print(`${name}抱着魔族女人，`);
    await era.printAndWait('将精液施舍给了她。');
  } else if (is_futa) {
    // 扶她：抱着魔族女人，将精液施舍给了她（处女/私处封印分支侍奉方式不同）
    era.print(`${name}抱着魔族女人，`);
    await era.printAndWait('将精液施舍给了她。');
    if (talent(cid, 0) || talent(cid, 273)) {
      // 处女或私处封印：只能用肛门侍奉
      era.print(`${name}因为性器被封印着，`);
      await era.printAndWait('所以使用肛门不停地侍奉着阴茎。');
      if (talent(cid, 77)) {
        // 尻穴狂：从后穴传来的快感
        await era.printAndWait(`${name}陶醉在从后穴传递向前穴的快感中。`);
        count_a += 1;
      }
      count_a += rand(10) + 1;
      count_s += count_a + rand(10);
    } else {
      await era.printAndWait('将自己能用上的穴，全部拿来侍奉阴茎。');
      count_v += rand(10) + 1;
      count_a += rand(10) + 1;
      count_s += count_a + count_v + rand(10);
    }
  } else if (talent(cid, 0)) {
    // 处女：肛门侍奉
    era.print(`${name}纯洁的性器上被贴上了封条。`);
    await era.printAndWait('所以使用肛门不停地侍奉着阴茎。');
    if (talent(cid, 77)) {
      await era.printAndWait(`${name}因肛门的快感而愉悦着。`);
      count_a += 1;
    }
    count_a += rand(10) + 1;
    count_s += count_a + rand(10);
  } else if (talent(cid, 273)) {
    // 私处封印：肛门侍奉
    era.print(`${name}因为性器被封印着，`);
    await era.printAndWait('所以使用肛门不停地侍奉着阴茎。');
    if (talent(cid, 77)) {
      await era.printAndWait(`${name}陶醉在从后穴传递向前穴的快感中。`);
      count_a += 1;
    }
    count_a += rand(10) + 1;
    count_s += count_a + rand(10);
  } else if (
    cflag(cid, 42) === 79 &&
    (cflag(cid, 40) & 64) !== 0 &&
    get('flag:37')
  ) {
    // 贞操带（装备 79，装饰位 40 第 64 位，FLAG:37 贞操带系统开关）
    era.print(`${name}因为带着贞操带，`);
    await era.printAndWait('菊穴和嘴巴被塞得满满的，不曾空闲。');
    if (talent(cid, 77)) {
      await era.printAndWait(`${name}陶醉在从后穴传递向前穴的快感中。`);
      count_a += 1;
    }
    count_a += rand(10) + 1;
    count_s += count_a + rand(10);
  } else if (abl(cid, 39) >= 1 && rand(2) === 0) {
    // 兽奸中毒：地下城野兽群交
    if (abl(cid, 17) >= 1) {
      // 露出癖：慕名而来的人潮
      era.print(
        `${name}有着喜欢与野兽交配的传闻，聚集了很多从地下城里慕名而来的人。`,
      );
      count_v += abl(cid, 17);
      count_a += abl(cid, 17);
    }
    await era.printAndWait(`${name}满心欢喜地用性器迎接了猪的阴茎。`);
    era.print('为路人呈现了一场献给邪神的兽奸秀。');
    if (talent(cid, 75)) {
      count_v += 1; // 性爱狂
    }
    if (talent(cid, 77)) {
      count_a += 1; // 尻穴狂
    }
    count_v += rand(10) + abl(cid, 39);
    count_a += rand(10) + abl(cid, 39);
    count_s += count_a + count_v + rand(10);
    count_z += count_s;
  } else {
    // 其余：路过的怪物们轮流侵犯
    if (abl(cid, 17) >= 1) {
      era.print(`${name}在观众的欢呼声中，开始了乱交派对。`);
      count_v += abl(cid, 17);
      count_a += abl(cid, 17);
    }
    if (abl(cid, 16) >= 1) {
      era.print(
        `无论是多么丑陋的怪物和魔族，${name}都一视同仁地给予了性施舍。`,
      );
      count_v += abl(cid, 16);
      count_a += abl(cid, 16);
    }
    era.print(`有空的怪物们不停地排着队，将她所有能用的穴都侵犯了一遍。`);
    await era.printAndWait(
      '浑身里里外外都沾满了精液，整个广场被异样的臭味笼罩着。',
    );
    if (talent(cid, 75)) {
      count_v += 1;
    }
    if (talent(cid, 77)) {
      count_a += 1;
    }
    count_v += rand(10) + 1;
    count_a += rand(10) + 1;
    count_s += count_a + count_v + rand(10);
  }

  // 经验结算
  if (count_a > 0) {
    era.print(`肛门经验+${count_a}`); // %EXPNAME:1%
    add_exp(cid, 1, count_a);
  }
  if (count_v > 0) {
    era.print(`私处经验+${count_v}`); // %EXPNAME:0%
    add_exp(cid, 0, count_v);
  }
  const intercourse = count_a + count_v;
  if (intercourse > 0) {
    era.print(`性交经验+${intercourse}`); // %EXPNAME:5%
    add_exp(cid, 5, intercourse);
  }
  if (count_s > 0) {
    era.print(`精液经验+${count_s}`); // %EXPNAME:20%
    add_exp(cid, 20, count_s);
  }
  if (count_z > 0) {
    era.print(`兽奸经验+${count_z}`); // %EXPNAME:56%
    add_exp(cid, 56, count_z);
  }
  if (count_a > 0) {
    era.print(`肛门宝珠+${count_a}`); // %PALAMNAME:2%
    add_juel(cid, 2, count_a);
  }
  if (count_v > 0) {
    era.print(`私处宝珠+${count_v}`); // %PALAMNAME:1%
    add_juel(cid, 1, count_v);
  }
  const shame = (count_a + count_v + count_s + count_z) * 10;
  if (shame > 0) {
    era.print(`欲情宝珠+${shame}`); // %PALAMNAME:5%
    era.print(`耻情宝珠+${shame}`); // %PALAMNAME:8%
    add_juel(cid, 5, shame);
    add_juel(cid, 8, shame);
  }

  // 童贞丧失（男性初次同性仪式的副作用，随开场分支可能已非处）
  if (talent(cid, 1)) {
    era.print('【童贞丧失】');
    chara(cid).train.童贞 = 0;
  }

  await era.waitAnyKey();
  return 0;
}

/**
 * sabbath_day：每 3 日一次的信徒集会演出（陷落且信仰值 ≥40
 * 的持法术/咒术角色），四种题材按四选一随机分派，纯演出、无数值结算。
 *
 * @param {number} cid 角色 ID（事件循环的当前目标）
 * @param {(n: number) => number} [rand] 随机源（[0,n) 整数；缺省
 *   均匀随机，测试注入定值序）
 * @returns {Promise<number>} 0
 */
async function sabbath_day(cid, rand = default_rand) {
  // 自己人（露露姆与魔王直属后代）不参与背弃人类女神教会的信徒集会
  if (is_inner_circle(cid)) return 0;
  // 每 3 日一次（按累计天数 day_count % 3 === 0，脱钩公历 date）
  if ((era_flag.day_count || 0) % 3 !== 0) {
    return 0;
  }
  // 未陷落排除
  if (cflag(cid, 0) === 0) {
    return 0;
  }
  // 信仰值需 ≥40
  if (cflag(cid, 152) < 40) {
    return 0;
  }

  // 若已立教且该角色已归入改宗祭司团（含修女/巫女/圣女/圣武士/审判密探/法术/咒术/冒渎者），
  // 升级为「{教团名}」魔王降临礼并结算布道推进
  try {
    const cult = require('#/system/stronghold/maou-cult');
    if (cult.is_cult_founded() && cult.is_cult_priestess(cid)) {
      const name = chara_callname(cid);
      const res = cult.report_sabbath_preach(cid);
      era.println();
      era.print(
        `【${res.cult_name} · 安息日礼拜】${name}身披圣职礼袍主持了献给「${res.cult_name}」的魔王降临礼，`,
      );
      if (talent(cid, 315) === 12) {
        await era.printAndWait(
          `昔日的圣女当众将大海女神的圣水倾覆于祭坛之外，向信众宣讲着侍奉魔王大人的无上荣光……`,
        );
      } else if (talent(cid, 315) === 11) {
        await era.printAndWait(
          `昔日的巫女摘下丰饶花冠践于足下，引着信众齐声咏唱起属于魔王的暗夜祷词……`,
        );
      } else if (talent(cid, 315) === 2) {
        await era.printAndWait(
          `曾经的修女轻抚胸前改铸的暗黑圣徽，温柔而坚定地带领信众向魔王献上虔诚誓言……`,
        );
      } else if (talent(cid, 315) === 29 || talent(cid, 315) === 31) {
        await era.printAndWait(
          `曾经执守秩序的骑士单膝跪于投影水晶前，以魔王之名重新颁布了新教戒律……`,
        );
      } else if (talent(cid, 250)) {
        await era.printAndWait(
          `她以咒文改写地底死亡女神的古老祭礼，将阴冷香火尽数献入魔王神座之下……`,
        );
      } else {
        await era.printAndWait(
          `她借法阵点亮影像水晶，让纯洁神圣女神的信徒们在震撼中纷纷改宗归心……`,
        );
      }
      era.print(
        `　└ 传教度+${res.score}，恩宠+${res.grace}${res.dread ? `，畏怖+${res.dread}` : ''}${res.god_name ? `，${res.god_name}动摇+${res.god_dmg}` : ''}`,
      );
      for (const n of res.notes) era.print(`　${n}`, { color: '#ffd27d' });
      await era.waitAnyKey();
      return 0;
    }
  } catch (_) {}

  // 无法术且无咒术排除（原版无名淫荡女神集会门槛）
  if (talent(cid, 242) === 0 && talent(cid, 250) === 0) {
    return 0;
  }

  const user = rand(4); // 题材编号
  const name = chara_callname(cid);
  // 段首的空行：上一事件的收尾已结束当前行，这里补一个空行
  era.println();
  // 仪式播报之后是空源码行（没有换行输出），故不补空行
  // （#597；空源码行不产生输出）
  era.print(`${name}参与了献给无名的淫荡女神的仪式，`);

  if (user === 0 && get('item:22')) {
    // 兽奸仪式（需持有「野良犬」道具 22）
    await era.printAndWait(
      pick(
        [
          '祭坛前，信徒的少女和山羊交配了起来……',
          '为了收集狗的精液的女信徒用嘴巴不停收集着……',
          '祭坛前，信徒的人妻和狗交配着……',
        ],
        rand,
      ),
    );
  } else if (user === 1 && cflag(cid, 152) > 80) {
    // 乱交仪式
    await era.printAndWait(
      pick(
        [
          '祭坛前，信众们开始做起了爱……',
          '新婚的信众夫妇们玩起了交换Play……',
          '祭坛前年轻的信众们乱交了起来……',
        ],
        rand,
      ),
    );
  } else if (
    user === 2 &&
    cflag(cid, 152) > 60 &&
    talent(cid, 250) &&
    (talent(cid, 17) || talent(cid, 282))
  ) {
    // 冒渎昔日信仰的死亡女神
    era.print('向潜藏地底的死亡女神');
    await era.printAndWait(
      pick(['献上了她被侵犯着的淫荡画像……', '的圣器里自慰发泄着……'], rand),
    );
  } else if (
    user === 2 &&
    cflag(cid, 152) > 60 &&
    talent(cid, 242) &&
    (talent(cid, 17) || talent(cid, 282))
  ) {
    // 冒渎昔日信仰的纯洁神圣女神
    era.print('向纯洁的神圣女神');
    await era.printAndWait(
      pick(
        ['唱起了她被人侵犯着的歌词……', '展示着她的信徒在野外被玷污的画面……'],
        rand,
      ),
    );
  } else {
    // （315==11/12 种族分支）是死代码，不构造，见文件头
    // 其余：泛用题材
    await era.printAndWait(
      pick(
        [
          '祭坛前，信徒的女孩自慰了起来……',
          '献上了淫荡的雕像，信徒的少年在那上面喷上了精液……',
          '献上了信徒的女精灵和兽人做爱的模样……',
        ],
        rand,
      ),
    );
  }

  return 0;
}

module.exports = { sabbath, sabbath_day };
