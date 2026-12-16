/**
 * @file 调教后自主行为检查。
 *
 * 移植说明（有意偏离）：
 *   - **CHARADEAD_CHECK 的 `BASE:0 = -1` 落到 0**：引擎自动钳制 base
 *     （小于 0 时重置为 0，大于 maxbase 时重置为 maxbase——
 *     `dev-guides/09-static.md:203`），ere 侧写不进 -1。**后果不是「等价」**：
 *     魔王死亡且有继任者时，旧魔王的身体留在场上，角色信息展示
 *     对 `BASE:0 < 0` 显示 ★死亡★，ere 只能落到「体力 0」那一档的
 *     ★濒死★。后续判死全部走 `< 1`，所以除显示档位外的行为不受影响。
 *     写入仍写 -1，钳制是引擎的行为。
 *   - TEMP / TEMPMAOU 是从未被赋值的死变量：`IF !TEMP || ...` 恒走第一支，
 *     ELSEIF 的叙事不可达，不构造。
 */

const era = require('#/era-electron');
const passout_state = require('#/system/train/passout-state');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
// maou_kouho 的真身（ere/event/event-nextday.js）——另一处调用点正是
// 本文件的 charadead_check，ere 侧此前只有 EVENTEND 的魔王倒下分支
// 引用它
const { maou_kouho } = require('#/event/event-nextday');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const { self_kojo } = require('#/kojo/kojo-system');
const { self_call } = require('#/kojo/kojo-text');
const { chara_callname } = require('#/utils/callname-utils');
const { log_caught_error } = require('#/utils/safe-catch');
const { on, TIER } = require('#/system/event/registry');
const { st_up, get_current_stage_lv_cap } = require('#/dungeon/dungeon-lvup');

/** 角色首次获得爱慕(85)/淫乱(76)时的等级追平标记槽位 */
const SLOT_FALLEN_LV_SYNCED = 9460;

/**
 * 角色获得【爱慕(talent:85)】或【淫乱(talent:76)】时，若其当前等级低于
 * Math.min(魔王当前等级, get_current_stage_lv_cap(cid).cap)，则自动循环调用
 * st_up(cid) 追平该等级，补满体力/气力并打印清晰提示；原本等级更高则保持不变。
 *
 * @param {number} cid 角色 ID（须 > 0）
 * @param {object} [opts]
 * @param {boolean} [opts.wait=false] 是否在提示后等待按键
 * @param {boolean} [opts.silent=false] 是否静默不打印（供现代 UI 壳层自行组装提示）
 * @param {boolean} [opts.force=false] 是否忽略一次性标记强制检查
 * @returns {Promise<{ synced: boolean, leveled: number, from_lv: number, to_lv: number, message: string }>}
 */
async function sync_fallen_level_to_maou(cid, opts = {}) {
  const res = { synced: false, leveled: 0, from_lv: 0, to_lv: 0, message: '' };
  if (!(cid > 0)) return res;
  const has_love = (era.get(`talent:${cid}:85`) || 0) !== 0;
  const has_lust = (era.get(`talent:${cid}:76`) || 0) !== 0;
  if (!has_love && !has_lust) return res;
  if (!opts.force && (era.get(`cflag:${cid}:${SLOT_FALLEN_LV_SYNCED}`) || 0) !== 0) {
    return res;
  }
  era.set(`cflag:${cid}:${SLOT_FALLEN_LV_SYNCED}`, 1);

  const cur_lv = Number(era.get(`cflag:${cid}:9`) || 0);
  const maou_lv = Number(era.get('cflag:0:9') || 0);
  const stage_cap = Number(get_current_stage_lv_cap(cid)?.cap || 30);
  const target_lv = Math.min(maou_lv, stage_cap);
  res.from_lv = cur_lv;
  res.to_lv = cur_lv;

  if (cur_lv >= target_lv) {
    return res;
  }

  let guard_iter = 0;
  while ((era.get(`cflag:${cid}:9`) || 0) < target_lv && guard_iter < 2000) {
    st_up(cid);
    guard_iter += 1;
  }

  const final_lv = Number(era.get(`cflag:${cid}:9`) || cur_lv);
  const max_hp = Number(era.get(`maxbase:${cid}:0`) || 0);
  const max_mp = Number(era.get(`maxbase:${cid}:1`) || 0);
  if (max_hp > 0) era.set(`base:${cid}:0`, max_hp);
  if (max_mp > 0) era.set(`base:${cid}:1`, max_mp);

  const talent_label = has_love ? '爱慕' : '淫乱';
  const msg = `【魔力共鸣】${chara_name(cid)}因觉醒【${talent_label}】而承接魔王威权，等级由 Lv.${cur_lv} 追平至 Lv.${final_lv}，体力与气力已补满。`;
  res.synced = final_lv > cur_lv;
  res.leveled = Math.max(0, final_lv - cur_lv);
  res.to_lv = final_lv;
  res.message = msg;

  if (res.synced && !opts.silent) {
    era.print(msg);
    if (opts.wait) {
      await era.waitAnyKey();
    }
  }
  return res;
}

/**
 * leftover_q 是跨函数全局。AFTERTRAIN 自慰检查写，SELF_KOJO（K2 等）读
 * （调教后自慰口上里 Q == 1 助手 / Q == 2 野狗）。
 */
let leftover_q = 0;
/**
 * leftover_s 是跨函数全局。AFTERTRAIN 性交检查写次数，SELF_KOJO 的
 * 调教后性交支读 `s`。
 */
let leftover_s = 0;
/**
 * leftover_sale 在出售链是卖出价。SELL_CHARA 写完再调 SELF_KOJO。
 */
let leftover_sale = 0;

/**
 * SELF_KOJO 读的妄想对象（AFTERTRAIN 自慰检查的妄想对象：0 主人 / 1 助手 / 2 野狗）。
 * @returns {number}
 */
function peek_aftertrain_q() {
  return leftover_q;
}

/**
 * SELF_KOJO 读的性交次数。
 * @returns {number}
 */
function peek_aftertrain_s() {
  return leftover_s;
}

/**
 * SELF_KOJO 出售支读的卖出价。
 * @returns {number}
 */
function peek_sale_price() {
  return leftover_sale;
}

/**
 * 写入出售口上要读的卖出价。
 * @param {number} v
 */
function remember_sale_price(v) {
  leftover_sale = v;
}

/**
 * AFTERTRAIN 性交检查未跑时，测试写入性交回数。
 * @param {number} v
 */
function remember_aftertrain_s(v) {
  leftover_s = v;
}

/**
 * 获取角色称呼（callname:${id}:-1）
 * @param {number} cid
 * @returns {string}
 */
function chara_name(cid) {
  return chara_callname(cid);
}

/** GETCHARA(n) 的等价物：在场返回角色号（= cid，#21 扁平化），不在场 -1 */
function get_chara(no) {
  return era.getAddedCharacters().includes(no) ? no : -1;
}

/**
 * charadead_check：调教后死亡检查。
 *
 * 返回值：0 = 存活（或濒死自动结束）；1 = 目标已死（调用方跳过 SELF_CHECK，
 * 死亡删除分支接管）。尾行还有一个第二返回值，它是死变量、没有读者，
 * ere 侧只回数值结果。
 *
 * TEMP / TEMPMAOU 是从未被赋值的死变量：`!TEMP || ...` 恒走第一支
 * （目标名 + 「死掉了……」），ELSEIF 的「身体死掉了/苏醒了」叙事
 * 不可达，不构造。
 *
 * BASE:0 = -1 的写：引擎自动把 base 钳到 0~maxbase（`dev-guides/09-static.md:203`
 * ——小于 0 重置为 0），写入落盘即 0。**这不是等价替换**：角色信息展示
 * 对 `BASE:0 < 0` 显示 ★死亡★，ere 只剩 ★濒死★（文件头「移植说明」有
 * 完整说明）。判死全部走 `< 1`，除显示档位外的行为不受影响；写入仍写
 * -1。
 *
 * @returns {Promise<number>} 0/1（QUIT 路径 throw，不返回）
 */
async function charadead_check() {
  const target = era_flag.target;
  // 菲娅线推进（EX_FLAG:2807 落在 160-169 段且调教对象是菲娅 → 170）
  const route = era_exflag.route_35;
  if (route >= 160 && route < 170 && target === get_chara(35)) {
    era_exflag.route_35 = 170;
    era.set(`cflag:${target}:515`, 0);
  }

  // 生きてるなら問題ナシ（BASE:0 = 目标的体力）
  if ((era.get(`base:${target}:0`) || 0) > 0) {
    return 0;
  }

  // 瀕死時に調教を自動終了（FLAG:35 = 濒死自动结束开关，
  // event-comend.js 同一变量）：体力钳到 1 后按存活返回
  if (era.get('flag:35')) {
    if ((era.get(`base:${target}:0`) || 0) < 1) {
      chara(target).dungeon.体力 = 1;
    }
    return 0;
  }

  // mowangsiwang（TARGET == 0 = 魔王自己倒下）
  if (target === 0) {
    if (!era_exflag.next_maou) {
      // 无继任（EX_FLAG:3 = 0）：GAMEOVER + INPUT + QUIT。QUIT 是
      // throw 型（#148）：之后的死亡口上/死亡旗整段不可达
      era.print(
        '-------------------------------GAMEOVER---------------------------------',
      );
      await era.input();
      era.quit();
    } else {
      // 继任候补的确定（净效果 = 最后一个持 EX_TALENT:3 的角色，
      // event-nextday.js 的 JSDoc 有证明）
      maou_kouho();
      era.print(
        '-------------------------------GAMEOVER---------------------------------',
      );
      era.print(
        '------------------------------------------------------------------------',
      );
      await era.waitAnyKey(); // PRINTW
      era.print(
        '------------------------------------------------------------------------',
      );
      await era.waitAnyKey();
      era.print(
        '------------------------------------------------------------------------',
      );
      await era.waitAnyKey();
      era.print(
        '-------------------------------@@@@@@@@---------------------------------',
      );
      await era.waitAnyKey();
      const successor = era_exflag.next_maou;
      const successor_name = chara_name(successor);
      // 四分支叙事（称呼读 callname:${id}:-1，#5 决议）
      if (
        successor !== get_chara(17) &&
        (successor === era_flag.player || successor === era_flag.assi)
      ) {
        // 分支一：候补是调教者或助手（旁观的旧身体）
        era.print('你猛的醒了过来、看见了倒在了自己身旁的原本属于自己的身体');
        await era.waitAnyKey();
        era.print('你似乎明白了什么……');
        await era.waitAnyKey();
        era.print(`从一旁的巨大镜子中映出的是${successor_name}的身影……`);
        await era.waitAnyKey();
        era.print(`「果然……${self_call(successor)}……死了呢」`);
        await era.waitAnyKey();
      } else if (
        successor !== get_chara(17) &&
        successor !== era_flag.player &&
        successor !== era_flag.assi
      ) {
        // 分支二：候补另有其人（似曾相识的房间）
        era.print('你猛的醒了过来、看着这似曾相识的房间……');
        await era.waitAnyKey();
        era.print('你似乎明白了什么……');
        await era.waitAnyKey();
        era.print(`从一旁的镜子中映出的是${successor_name}的身影……`);
        await era.waitAnyKey();
        era.print(`「果然……${self_call(successor)}……死了呢」`);
        await era.waitAnyKey();
      } else if (
        successor === get_chara(17) &&
        (successor === era_flag.player || successor === era_flag.assi)
      ) {
        // 分支三：候补是 17 号且在身旁
        era.print(`${successor_name}看着倒在眼前的东西……`);
        await era.waitAnyKey();
        era.print('心中有些怅然若失……');
        await era.waitAnyKey();
        era.print(
          `但很快、${successor_name}似乎感受到了什么似的，眼中闪过了一丝光芒`,
        );
        await era.waitAnyKey();
        era.print(`==============${successor_name}成为魔王了==============`);
        await era.waitAnyKey();
      } else if (
        successor === get_chara(17) &&
        (successor !== era_flag.player || successor !== era_flag.assi)
      ) {
        // 分支四：候补是 17 号且不在身旁（|| 写法——17 号已在前
        // 一支被 (==PLAYER || ==ASSI) 挡过，这里的 OR 与 AND 同效）
        era.print(`${successor_name}突然像丢了魂似的瘫坐在地上……`);
        await era.waitAnyKey();
        era.print(
          `但很快、${successor_name}似乎感受到了什么似的，眼中闪过了一丝光芒`,
        );
        await era.waitAnyKey();
        era.print(`==============${successor_name}成为魔王了==============`);
        await era.waitAnyKey();
      }
    }
  }

  // 死亡時口上（TFLAG:13 = 999 的事件码；EVENTEND 尚在调教期，
  // tflag 表开着——self_check 的同款调法）
  game.train.初吻与自我口上 = 999;
  await self_kojo();
  era.drawLine();
  era.println(); // PRINTL（空行）
  // TEMP 恒 0 → 恒走第一支（ELSEIF 不可达，见 JSDoc）
  era.print(`${chara_name(target)}死掉了……`);
  era.println(); // 空行：GAMEOVER 横幅与后文隔开
  era.drawLine();
  // BASE:0 = -1（引擎把 base 钳到 0，★死亡★ 显示不出来——见文件头
  // 「移植说明」的这处偏离；写入仍保留 -1 的意图）
  chara(target).dungeon.体力 = -1;

  // FLAG:1000–1099 = 预设 1–100 的苏生标记（-2 = 已死）。苏生会重新
  // 创建预设角色，无法恢复后代本人，因此只登记该范围内的固定角色 ID。
  if (target >= 1 && target <= 100) {
    era.set(`flag:${target + 999}`, -2);
  }

  // キャラの殺害回数に加算
  game.event.杀死人数 += 1;

  // 殺した人数が3人以上で、【威圧感】が付く（TALENT:93）
  if (game.event.杀死人数 >= 3 && !era.get('talent:0:93')) {
    era.print(`${chara_name(0)}掌握了【${era.get('talentname:93') ?? ''}】。`);
    await era.waitAnyKey(); // 等待确认
    era.set('talent:0:93', 1);
  }

  return 1; // RETURN 1, TEMP（TEMP 无读者，见 JSDoc）
}

/**
 * aftertrain_sex_check：调教后通常性交检查
 * @returns {Promise<number>} 执行回数或 0
 */
async function aftertrain_sex_check() {
  leftover_s = 0;
  const target = era_flag.target;
  if (target < 0) return 0;
  if (era.get(`talent:${target}:135`)) return 0; // 未成熟
  if (!era.get(`talent:${target}:85`) && !era.get(`talent:${target}:76`))
    return 0; // 爱慕 / 淫乱
  if ((era.get(`exp:${target}:5`) || 0) < 30) return 0; // 性交经验 >= 30
  if (era.get(`talent:${target}:0`) || era.get(`talent:${target}:122`))
    return 0; // 处女 / 男性

  // 贞操带 / 贞操封印
  if (
    (era.get(`cflag:${target}:42`) || 0) === 79 &&
    (era.get(`cflag:${target}:40`) || 0) & 64
  ) {
    return 0;
  }
  if (era.get(`cflag:${target}:273`)) return 0;

  // 女性魔王（百合/假阳具）与男性/扶她魔王均可触发调教后余韵性交
  if ((era.get(`base:${target}:0`) || 0) < 500) return 0; // 濒死

  let s = 0;
  const abl2 = era.get(`abl:${target}:2`) || 0; // V感觉
  if (abl2 === 4) s += 1;
  else if (abl2 === 5) s += 2;
  else if (abl2 >= 6) s += 3;

  const abl30 = era.get(`abl:${target}:30`) || 0; // 性交中毒
  if (abl30 > 0) s += Math.floor(abl30 / 2) + 1;

  if (s <= 0) return 0;

  const abl11 = era.get(`abl:${target}:11`) || 0; // 欲望
  const abl16 = era.get(`abl:${target}:16`) || 0; // 侍奉精神
  const palam5 = era.get(`palam:${target}:5`) || 0; // 欲情
  const palamlv3 = 3000;
  const palamlv4 = 10000;

  if (abl11 >= 5 && abl16 >= 5 && palam5 >= palamlv4) s += 2;
  if (abl11 === 4 && abl16 >= 4 && palam5 >= palamlv4) s += 1;
  if (
    abl11 >= 7 &&
    (era.get(`abl:${target}:5`) || 0) >= 6 &&
    palam5 >= palamlv3
  )
    s += 1;
  if (abl11 >= 4 && abl2 >= 3 && palam5 >= palamlv3) s += 1;

  if (era.get(`talent:${target}:85`)) s += 1; // 爱慕
  if (era.get(`talent:${target}:76`)) s += 1; // 淫乱
  if (era.get(`talent:${target}:75`)) s += 2; // 性爱狂

  if (era.get(`talent:${target}:70`))
    s += 1; // 接受快感
  else if (era.get(`talent:${target}:71`)) s -= 2; // 否定快感

  if (s <= 0) return 0;

  const target_name = chara_name(target);
  const master_name = chara_name(0);

  era.drawLine();
  era.print(`${master_name}和${target_name}抑制不住无法冷却的兴奋，`);
  era.print(`回到床上做了${s}次……`);
  // 上一行已结束当前行；空源码行不产生输出，这里不补空行（#597；
  // ere 的 print 自成一行）

  // 口上事件码 TFLAG:13 = 4 后调 SELF_KOJO（在私处经验播报之前）
  leftover_s = s;
  game.train.初吻与自我口上 = 4;
  await self_kojo();
  // 【清账 2026-10-17 · ④b】AM `SHOW_WILLGET_JUEL.ERB:137-140` 的
  //   「対応した珠の取得+50%」：持 `Ｖ性向` 时，该孔（快Ｖ）的珠 **×1.50**
  //   （`@CALC_JUEL` 的 `CASE "快Ｖ"` 支 + `SIF TALENT:Ｖ性向 → TIMES LOCAL, 1.50`）。
  //   本作 `Ｖ性向` = `talent:234`（B3 落地）。显示行同步。
  const v_juel = Math.floor(s * 200 * ((era.get(`talent:${target}:234`) || 0) ? 1.5 : 1));
  era.print(`私处经验+${s}`);
  era.print(`性交经验+${s}`);
  era.print(`私处宝珠+${v_juel}`);
  era.print(`恭顺宝珠+${s * 100}`);
  era.print(`欲情宝珠+${s * 250}`);
  await era.waitAnyKey();

  const { chara } = require('#/facade/chara');
  chara(target).dungeon.私处经验 += s;
  chara(target).dungeon.性交经验 += s;
  if (!era.get(`talent:${target}:122`) && !era.get('talent:0:122')) {
    era.print(`百合经验+${s * 2}`);
    era.add(`exp:${target}:40`, s * 2);
  }
  era.add(`juel:${target}:1`, v_juel);
  era.add(`juel:${target}:4`, s * 100);
  era.add(`juel:${target}:5`, s * 250);

  const abl10 = era.get(`abl:${target}:10`) || 0; // 顺从
  if (abl10 + abl2 + abl16 >= 13) {
    era.print(`${target_name}在依依不舍地拉着${master_name}的袖子，`);
    await era.waitAnyKey();
    era.print(`但${master_name}抖开了那只手，离开房间。`);
    await era.waitAnyKey();
  }

  return 1;
}

/**
 * aftertrain_analsex_check：调教后肛门性交检查
 * @returns {Promise<number>}
 */
async function aftertrain_analsex_check() {
  const target = era_flag.target;
  if (target < 0) return 0;
  if (!era.get(`talent:${target}:85`) && !era.get(`talent:${target}:76`))
    return 0;
  if ((era.get(`exp:${target}:5`) || 0) < 30) return 0;
  if ((era.get(`base:${target}:0`) || 0) < 500) return 0;

  let s = 0;
  const abl3 = era.get(`abl:${target}:3`) || 0; // A感觉
  if (abl3 === 4) s += 1;
  else if (abl3 === 5) s += 2;
  else if (abl3 >= 6) s += 3;

  const abl30 = era.get(`abl:${target}:30`) || 0;
  if (abl30 > 0) s += Math.floor(abl30 / 2) + 1;

  if (s <= 0) return 0;

  const abl11 = era.get(`abl:${target}:11`) || 0;
  const abl16 = era.get(`abl:${target}:16`) || 0;
  const palam5 = era.get(`palam:${target}:5`) || 0;
  const palamlv3 = 3000;
  const palamlv4 = 10000;

  if (abl11 >= 5 && abl16 >= 5 && palam5 >= palamlv4) s += 2;
  if (abl11 === 4 && abl16 >= 4 && palam5 >= palamlv4) s += 1;
  if (
    abl11 >= 7 &&
    (era.get(`abl:${target}:5`) || 0) >= 6 &&
    palam5 >= palamlv3
  )
    s += 1;
  if (
    abl11 >= 4 &&
    (era.get(`abl:${target}:2`) || 0) >= 3 &&
    palam5 >= palamlv3
  )
    s += 1;

  if (era.get(`talent:${target}:85`)) s += 1;
  if (era.get(`talent:${target}:76`)) s += 1;
  if (era.get(`talent:${target}:75`)) s += 2;

  if (era.get(`talent:${target}:70`)) s += 1;
  else if (era.get(`talent:${target}:71`)) s -= 2;

  if (s <= 0) return 0;

  const target_name = chara_name(target);
  const master_name = chara_name(0);

  era.drawLine();
  era.print(`${master_name}和${target_name}抑制不住无法冷却的兴奋，`);
  era.print(`回到床上做了${s}次……`);
  // （空源码行不产生输出）：上一行的 PRINTFORML
  // 已结束那一行，这里不补空行（#597，与
  // 通常性交检查同源）

  // 【清账 2026-10-17 · ④b】同 ④b：持 `Ａ性向`(`talent:235`) ⇒ 快Ａ 珠 ×1.50
  //   （AM `SHOW_WILLGET_JUEL.ERB:141-144`）。
  const a_juel = Math.floor(s * 200 * ((era.get(`talent:${target}:235`) || 0) ? 1.5 : 1));
  era.print(`肛门经验+${s}`);
  era.print(`性交经验+${s}`);
  era.print(`肛门宝珠+${a_juel}`);
  era.print(`恭顺宝珠+${s * 100}`);
  era.print(`欲情宝珠+${s * 250}`);
  await era.waitAnyKey();

  const { chara } = require('#/facade/chara');
  chara(target).dungeon.肛门经验 += s;
  chara(target).dungeon.性交经验 += s;
  era.add(`juel:${target}:2`, a_juel);
  era.add(`juel:${target}:4`, s * 100);
  era.add(`juel:${target}:5`, s * 250);

  const abl10 = era.get(`abl:${target}:10`) || 0;
  if (abl10 + abl3 + abl16 >= 13) {
    era.print(`${target_name}在依依不舍地拉着${master_name}的袖子，`);
    await era.waitAnyKey();
    era.print(`但${master_name}抖开了那只手，离开房间……`);
    await era.waitAnyKey();
  }

  return 1;
}

/**
 * aftertrain_lesbiansex_check：百合中毒百合检查
 * @param {number} sex_result 之前的性交返回值 S
 * @returns {Promise<number>}
 */
async function aftertrain_lesbiansex_check(sex_result = 0) {
  const target = era_flag.target;
  const assi = era_flag.assi;
  if (target < 0 || assi < 0) return 0;
  if (era.get(`talent:${target}:122`) || era.get(`talent:${assi}:122`))
    return 0;

  const abl22 = era.get(`abl:${target}:22`) || 0; // 百合气质
  const abl0 = era.get(`abl:${target}:0`) || 0; // C感觉
  const abl10 = era.get(`abl:${target}:10`) || 0; // 顺从
  const abl11 = era.get(`abl:${target}:11`) || 0; // 欲望
  if (abl22 < 2 || abl0 < 3 || abl10 < 2 || abl11 < 2) return 0;

  const target_les_addict = era.get(`abl:${target}:33`) || 0;
  const assi_les_addict = era.get(`abl:${assi}:33`) || 0;
  if (target_les_addict === 0 && assi_les_addict === 0) return 0;

  if ((era.get(`base:${target}:0`) || 0) < 500) return 0;

  let n = 0;
  if (target_les_addict === 1) n += 1;
  else if (target_les_addict === 2) n += 2;
  else if (target_les_addict === 3) n += 3;
  else if (target_les_addict === 4) n += 5;
  else if (target_les_addict === 5) n += 7;
  else if (target_les_addict >= 6) n += 9;

  if (assi_les_addict === 1) n += 1;
  else if (assi_les_addict === 2) n += 2;
  else if (assi_les_addict === 3) n += 5;
  else if (assi_les_addict === 4) n += 8;
  else if (assi_les_addict === 5) n += 13;
  else if (assi_les_addict >= 6) n += 18;

  if (n <= 0) return 0;

  const palam5 = era.get(`palam:${target}:5`) || 0;
  const palamlv3 = 3000;
  if (abl22 >= 5 && palam5 >= palamlv3) n += 1;
  if ((era.get(`abl:${assi}:22`) || 0) >= 3 && palam5 >= palamlv3) n += 1;
  if (
    abl11 >= 7 &&
    (era.get(`abl:${target}:5`) || 0) >= 6 &&
    palam5 >= palamlv3
  )
    n += 1;
  if (
    abl11 >= 4 &&
    (era.get(`abl:${target}:2`) || 0) >= 3 &&
    palam5 >= palamlv3
  )
    n += 1;

  // 相性
  const relation = era.get(`relation:${target}:${assi}`) || 0;
  if (relation > 0) {
    n = Math.floor((n * relation) / 100);
  }

  if (era.get(`talent:${target}:24`)) n -= 1; // 保守的
  if (era.get(`talent:${assi}:24`)) n -= 1;
  if (era.get(`talent:${target}:27`)) n -= 1; // 戒备森严
  if (era.get(`talent:${assi}:27`)) n -= 1;

  if (era.get(`talent:${target}:81`)) n += 2; // 双性恋
  if (era.get(`talent:${assi}:81`)) n += 2;
  if (era.get(`talent:${target}:76`)) n += 1; // 淫乱
  if (era.get(`talent:${assi}:76`)) n += 1;

  if (era.get(`talent:${target}:70`)) n += 1;
  else if (era.get(`talent:${target}:71`)) n -= 2;

  if (era.get(`talent:${assi}:70`)) n += 1;
  else if (era.get(`talent:${assi}:71`)) n -= 2;

  if (n <= 0) return 0;

  const target_name = chara_name(target);
  const assi_name = chara_name(assi);
  const master_name = chara_name(0);

  if (sex_result === 1) {
    era.drawLine();
    era.print(`${master_name}出去之后，`);
  } else {
    era.print('调教结束之后，');
  }
  era.print(`${target_name}和${assi_name}好像又百合PLAY了${n}回。`);
  await era.waitAnyKey();

  // TFLAG:13 = 2; CALL SELF_KOJO
  game.train.初吻与自我口上 = 2;
  await self_kojo();

  const exp2_add = Math.floor((n * 100 * abl10) / 500);
  era.print(`百合经验+${n * 20}`);
  if (exp2_add > 0) {
    era.print(`绝顶经验+${exp2_add}`);
  }
  era.print(`阴核宝珠+${n * 100 * abl10}`);
  era.print(`欲情宝珠+${n * 200}`);

  chara(target).train.百合经验 += n * 20;
  chara(target).dungeon.绝顶经验 += exp2_add;
  era.add(`juel:${target}:0`, n * 100 * abl10);
  era.add(`juel:${target}:5`, n * 200);

  const abl12 = era.get(`abl:${target}:12`) || 0; // 技巧
  const abl16 = era.get(`abl:${target}:16`) || 0; // 侍奉精神
  if (era.get(`talent:${assi}:121`)) {
    // 助手是扶她
    era.print(`精液经验+${n}`);
    era.print(`屈服宝珠+${n * 100 * (abl12 + abl16)}`);
    era.print(`习得宝珠+${n * 100 * (abl12 + abl16)}`);
    chara(target).dungeon.精液经验 += n;
    era.add(`juel:${target}:6`, n * 100 * (abl12 + abl16));
    era.add(`juel:${target}:7`, n * 100 * (abl12 + abl16));
  } else {
    era.print(`屈服宝珠+${n * 50 * (abl12 + abl16)}`);
    era.print(`习得宝珠+${n * 50 * (abl12 + abl16)}`);
    era.add(`juel:${target}:6`, n * 50 * (abl12 + abl16));
    era.add(`juel:${target}:7`, n * 50 * (abl12 + abl16));
  }

  if (era.get(`talent:${assi}:83`)) {
    // 助手抖S
    era.print(`被虐快乐经验+${n}`);
    const abl21 = era.get(`abl:${target}:21`) || 0;
    if (n * 100 * abl21 > 0) {
      era.print(`苦痛宝珠+${n * 100 * abl21}`);
    }
    era.add(`juel:${target}:9`, n * 100 * abl21);
    chara(target).dungeon.被虐快乐经验 += n;
  }

  if (era.get(`talent:${target}:121`)) {
    // 目标是扶她
    era.print(`射精经验+${n}`);
    era.print(`耻情宝珠+${n * 100}`);
    chara(target).train.射精经验 += n;
    era.add(`juel:${target}:8`, n * 100);
  }

  if (
    era.get(`talent:${target}:121`) &&
    era.get(`talent:${assi}:121`) &&
    abl16 >= 3 &&
    (era.get(`abl:${target}:32`) || 0) >= 3
  ) {
    era.print(`${assi_name}和${target_name}`);
    if (era_flag.time === 0) {
      era.print('从早到晚都在吮吸着彼此的阴茎。');
    } else {
      era.print('整晚都在吮吸着彼此的阴茎。');
    }
    await era.waitAnyKey();

    era.print(`射精经验+${n}`);
    era.print(`精液经验+${n}`);
    era.print(`侍奉快乐经验+${n}`);
    era.print(`口交经验+${n}`);
    era.print(`欲情宝珠+${n * 100}`);
    era.print(`屈服宝珠+${n * 100}`);
    era.print(`耻情宝珠+${n * 100}`);

    chara(target).train.射精经验 += n;
    chara(target).dungeon.精液经验 += n;
    chara(target).dungeon.侍奉快乐经验 += n;
    chara(target).dungeon.口交经验 += n;
    era.add(`juel:${target}:5`, n * 100);
    era.add(`juel:${target}:6`, n * 100);
    era.add(`juel:${target}:8`, n * 100);
  }

  return 1;
}

/**
 * aftertrain_masturbation_check：自慰检查
 * @param {number} sex_result S
 * @param {number} les_result N
 * @param {(n: number) => number} [rand]
 * @returns {Promise<number>}
 */
async function aftertrain_masturbation_check(
  sex_result = 0,
  les_result = 0,
  rand = (n) => Math.floor(Math.random() * n),
) {
  const target = era_flag.target;
  const assi = era_flag.assi;
  if (target < 0) return 0;
  if (
    (era.get(`abl:${target}:0`) || 0) < 3 ||
    (era.get(`abl:${target}:11`) || 0) < 2
  )
    return 0;
  if (era.get(`talent:${target}:150`)) return 0; // 从不自慰
  if ((era.get(`base:${target}:0`) || 0) < 500) return 0;

  let a = 0;
  leftover_q = 0;
  const abl31 = era.get(`abl:${target}:31`) || 0; // 自慰中毒
  if (abl31 === 1) a += 1;
  else if (abl31 === 2) a += 2;
  else if (abl31 === 3) a += 4;
  else if (abl31 === 4) a += 6;
  else if (abl31 === 5) a += 9;
  else if (abl31 >= 6) a += 14;

  const abl11 = era.get(`abl:${target}:11`) || 0;
  const palam5 = era.get(`palam:${target}:5`) || 0;
  const palamlv3 = 3000;
  const palamlv4 = 10000;

  if (era.get(`talent:${target}:60`) && abl11 >= 3 && palam5 >= palamlv3)
    a += 1;
  if (assi >= 0) {
    if (era.get(`talent:${assi}:118`) && abl11 >= 4 && palam5 >= palamlv3)
      a += 1;
  }

  const abl17 = era.get(`abl:${target}:17`) || 0;
  if (abl11 >= 5 && abl17 >= 4 && palam5 >= palamlv4) a += 1;
  if (abl11 >= 4 && abl17 >= 3 && palam5 >= palamlv4) a += 1;

  if (a <= 0) return 0;
  if (era.get(`talent:${target}:74`)) a = Math.floor(a * 1.5);
  if (assi >= 0 && era.get(`talent:${assi}:118`)) a = Math.floor(a * 1.2);

  if (era.get(`talent:${target}:17`)) a += 1;
  if (era.get(`talent:${target}:33`)) a += 1;

  if (era.get(`talent:${target}:15`)) a -= 1;
  if (era.get(`talent:${target}:20`)) a -= 1;
  if (era.get(`talent:${target}:32`)) a -= 1;

  if (era.get(`talent:${target}:70`)) a += 1;
  else if (era.get(`talent:${target}:71`)) a -= 2;

  if (era.get(`talent:${target}:76`)) a += 1;
  if (a <= 0) return 0;

  const target_name = chara_name(target);
  const assi_name = assi >= 0 ? chara_name(assi) : '';
  const master_name = chara_name(0);

  era.drawLine();
  let prefix = '调教结束之后，';
  if (les_result === 1) prefix = `${assi_name}出去之后，`;
  else if (sex_result === 1) prefix = `${master_name}出去之后，`;

  let q = 0;
  const abl22 = era.get(`abl:${target}:22`) || 0;
  const abl39 = era.get(`abl:${target}:39`) || 0;

  if (!era.get(`talent:${target}:85`) && les_result === 1 && abl22 > rand(5)) {
    era.print(
      `${target_name}在${prefix}好像一边想着${assi_name}，一边自慰了${a}次。`,
    );
    q = 1;
  } else if (
    !era.get(`talent:${target}:85`) &&
    abl39 > rand(5) &&
    (era.get('item:22') || 0) > 0
  ) {
    era.print(
      `${target_name}在${prefix}好像一边妄想着与野狗交配，一边自慰了${a}次。`,
    );
    q = 2;
  } else {
    era.print(
      `${target_name}在${prefix}好像一边想着${master_name}，一边自慰了${a}次。`,
    );
    q = 0;
  }

  // TFLAG:13 = 1; CALL SELF_KOJO
  leftover_q = q;
  game.train.初吻与自我口上 = 1;
  await self_kojo(undefined, q);
  era.print(`自慰经验+${a}`);
  const { chara } = require('#/facade/chara');
  chara(target).dungeon.自慰经验 += a;

  if (era.get(`talent:${target}:122`)) {
    era.print(`阴茎宝珠+${a * 500}`);
  } else {
    era.print(`阴核宝珠+${a * 500}`);
  }
  era.print(`恭顺宝珠+${a * 100}`);
  era.print(`欲情宝珠+${a * 250}`);
  await era.waitAnyKey();

  era.add(`juel:${target}:0`, a * 500);
  era.add(`juel:${target}:4`, a * 100);
  era.add(`juel:${target}:5`, a * 250);

  const abl10 = era.get(`abl:${target}:10`) || 0;
  const abl21 = era.get(`abl:${target}:21`) || 0;
  if (abl10 + abl17 + abl21 >= 10 && era_flag.time === 0) {
    era.print(`在那之后${target_name}来报告了。`);
    era.print(`耻情宝珠+${a * 200}`);
    era.add(`juel:${target}:8`, a * 200);
  }

  if ((abl10 >= 5 || abl11 >= 5) && q === 0) {
    era.print(`无论自慰了多少次，也无法填满对${master_name}的欲望。`);
    await era.waitAnyKey();
  } else if (
    (abl11 >= 5 || (era.get(`abl:${target}:33`) || 0) >= 3) &&
    q === 1
  ) {
    era.print(`无论自慰了多少次，也无法填满对${assi_name}的欲望。`);
    await era.waitAnyKey();
  } else if ((abl11 >= 5 || abl39 >= 3) && q === 2) {
    era.print('无论自慰了多少次，也无法填满对兽交的欲望。');
    await era.waitAnyKey();
  }

  return 1;
}

/**
 * aftertrain_beastsex_check：兽奸检查
 * @returns {Promise<number>}
 */
async function aftertrain_beastsex_check() {
  const target = era_flag.target;
  if (target < 0) return 0;
  if (era.get(`talent:${target}:135`)) return 0; // 未成熟
  if ((era.get(`exp:${target}:56`) || 0) < 50) return 0; // 兽奸经验 >= 50
  if (era.get(`talent:${target}:0`) || era.get(`talent:${target}:122`))
    return 0; // 处女 / 男性

  if (
    (era.get(`cflag:${target}:42`) || 0) === 79 &&
    (era.get(`cflag:${target}:40`) || 0) & 64
  ) {
    return 0;
  }
  if (era.get(`cflag:${target}:273`)) return 0;
  if ((era.get('item:22') || 0) === 0) return 0;
  if ((era.get(`base:${target}:0`) || 0) < 500) return 0;

  let b = 0;
  const abl39 = era.get(`abl:${target}:39`) || 0; // 兽奸中毒
  if (abl39 === 0) b -= 2;
  else if (abl39 === 1) b -= 1;
  else if (abl39 === 2) b += 0;
  else if (abl39 === 3) b += 1;
  else if (abl39 === 4) b += 2;
  else if (abl39 === 5) b += 3;
  else if (abl39 >= 6) b += 4;

  const abl11 = era.get(`abl:${target}:11`) || 0;
  const abl17 = era.get(`abl:${target}:17`) || 0;
  const palam5 = era.get(`palam:${target}:5`) || 0;
  const palamlv3 = 3000;
  const palamlv4 = 10000;

  if (era.get(`talent:${target}:124`) && abl11 >= 3 && palam5 >= palamlv3)
    b += 1;
  if (abl11 >= 5 && abl17 >= 4 && palam5 >= palamlv4) b += 1;
  if (abl11 >= 4 && abl17 >= 3 && palam5 >= palamlv4) b += 1;

  if (era.get(`talent:${target}:136`)) b += 2; // 牝犬

  if (b <= 0) return 0;

  if (era.get(`talent:${target}:17`)) b += 1;
  if (era.get(`talent:${target}:33`)) b += 1;
  if (era.get(`talent:${target}:124`)) b += 1;

  if (era.get(`talent:${target}:15`)) b -= 1;
  if (era.get(`talent:${target}:20`)) b -= 1;
  if (era.get(`talent:${target}:32`)) b -= 1;
  if (era.get(`talent:${target}:62`) && !era.get(`talent:${target}:64`)) b -= 2;

  if (era.get(`talent:${target}:70`)) b += 1;
  else if (era.get(`talent:${target}:71`)) b -= 2;

  if (era.get(`talent:${target}:76`)) b += 1;

  if (era.get(`talent:${target}:136`)) b = Math.floor(b * 1.5);

  if (b <= 0) return 0;

  const target_name = chara_name(target);

  era.drawLine();
  era.print(`之后，${target_name}悄悄地去了饲养狗的狗舍，进行了${b}次交配。`);

  era.print(`兽奸经验+${b}`);
  era.print(`绝顶经验+${b}`);
  era.print(`性交经验+${b}`);
  const { chara } = require('#/facade/chara');
  chara(target).dungeon.兽奸经验 += b;
  chara(target).dungeon.私处经验 += b;
  chara(target).dungeon.性交经验 += b;

  // 【清账 2026-10-17 · ④b】同 ④b：持 `Ｖ性向`(`talent:234`) ⇒ 快Ｖ 珠 ×1.50
  const b_juel = Math.floor(b * 200 * ((era.get(`talent:${target}:234`) || 0) ? 1.5 : 1));
  era.print(`私处宝珠+${b_juel}`);
  era.print(`屈服宝珠+${b * 300}`);
  era.print(`耻情宝珠+${b * 200}`);
  await era.waitAnyKey();

  era.add(`juel:${target}:1`, b_juel);
  era.add(`juel:${target}:6`, b * 300);
  era.add(`juel:${target}:8`, b * 200);

  const abl10 = era.get(`abl:${target}:10`) || 0;
  const abl21 = era.get(`abl:${target}:21`) || 0;
  if (abl10 + abl17 + abl21 >= 12 && era_flag.time === 0) {
    const tail = era.get(`talent:${target}:124`) ? '摇着尾巴，' : '';
    era.print(`在那之后${target_name}${tail}来报告了。`);
    era.print(`耻情宝珠+${b * 200}`);
    // 二次累加与显示同按兽奸回数 B（#270：曾用自慰回数残留，显示与实得不符）
    era.add(`juel:${target}:8`, b * 200);
  }

  return 1;
}

/**
 * self_check：调教后行为检查
 * @param {(n: number) => number} [rand]
 * @returns {Promise<number>}
 */
async function self_check(rand) {
  // 逆レイプ関連のもの
  if (era.get('cflag:0:61')) {
    const { chara } = require('#/facade/chara');
    chara(0).train.逆强暴 = 0;
  }

  const target = era_flag.target;
  if (target < 0) return 0;

  // 失神中に調教終了したらスルー
  if (passout_state.get(target) >= 1) {
    return 0;
  }

  // 調教後の性交渉チェック
  let s = 0;
  const abl2 = era.get(`abl:${target}:2`) || 0; // V感觉
  const abl3 = era.get(`abl:${target}:3`) || 0; // A感觉
  const is_male = era.get(`talent:${target}:122`);
  const is_virgin = era.get(`talent:${target}:0`);

  if (is_male || (!is_male && abl2 < abl3) || (is_virgin && abl3 >= 3)) {
    s = await aftertrain_analsex_check();
  } else {
    s = await aftertrain_sex_check();
  }

  // 百合中毒によるレズチェック
  const n = await aftertrain_lesbiansex_check(s);

  // 自慰中毒による自慰チェック
  await aftertrain_masturbation_check(s, n, rand);

  // 兽奸中毒による兽奸チェック
  await aftertrain_beastsex_check();

  // 爱慕(85)/淫乱(76)等级追平检查（调教后立即同步）
  try {
    await sync_fallen_level_to_maou(target, { wait: true });
  } catch (_) {
    log_caught_error('event/event-aftertrain:self_check_sync_lv', _);
  }

  // 专属角色上位 AM/YM 素质动态觉醒检查
  try {
    await require('#/event/unique-awakening-events').check_unique_awakenings(target);
    require('#/event/line-expedition-bosses').on_boss_aftertrain(target);
  } catch (_) {
    log_caught_error('event/event-aftertrain:self_check', _);
  }
  try {
    await require('#/system/event-bus-lite').call_handler('quest:state_daily');
  } catch (_) {
    log_caught_error('event/event-aftertrain:self_check', _);
  }

  return 0;
}

module.exports = {
  charadead_check,
  aftertrain_analsex_check,
  aftertrain_beastsex_check,
  aftertrain_lesbiansex_check,
  aftertrain_masturbation_check,
  aftertrain_sex_check,
  peek_aftertrain_q,
  peek_aftertrain_s,
  peek_sale_price,
  remember_aftertrain_s,
  remember_sale_price,
  self_check,
  sync_fallen_level_to_maou,
};

// 回合结束兜底：捕获 EVENTEND 珠结算与 EVENTTURNEND check_specialskil 新授予爱慕(85)/淫乱(76)的角色
on(
  'EVENTTURNEND',
  async () => {
    try {
      const added = era.getAddedCharacters ? era.getAddedCharacters() : [];
      for (const cid of added) {
        if (cid <= 0) continue;
        if ((era.get(`base:${cid}:0`) || 0) < 1) continue;
        if ((era.get(`cflag:${cid}:1`) || 0) === 2) continue;
        if (
          ((era.get(`talent:${cid}:85`) || 0) !== 0 ||
            (era.get(`talent:${cid}:76`) || 0) !== 0) &&
          (era.get(`cflag:${cid}:${SLOT_FALLEN_LV_SYNCED}`) || 0) === 0
        ) {
          await sync_fallen_level_to_maou(cid, { wait: true });
        }
      }
    } catch (err) {
      log_caught_error('event/event-aftertrain:turnend_sync_fallen_lv', err);
    }
  },
  TIER.LATER,
);

require('#/system/event-bus-lite').register_handler('aftertrain:remember_sale_price', remember_sale_price);
