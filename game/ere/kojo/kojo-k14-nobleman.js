/* eslint-disable no-irregular-whitespace, no-dupe-else-if */
/**
 * @file 貴公子口上 K14：EVENTTRAIN 存在标志 + 主体 + 二回目以降 + 调教结束 +
 *       指令口上 + 兽奸/死斗场/NTR/处刑/博物馆/流放/肉便器/迎击奖惩等非调教
 *       入口（issue #245）。
 *
 * == 角色设定 ==
 *
 * 男角色口上（ショタっ子～若者くらい，育ちがよく礼儀正しい；愛だと忠実な
 * 僕となり執事っぽくなる）。素質 174（貴公子）→ GET_KOJO_NUM = 114 →
 * 分发 key 14。K14 是「可男可女」的口上：全篇按 TALENT:122（男）与
 * CFLAG:70 性転換済（已变性）双分档，另有 TALENT:314 == 9（魔族）组合档。
 *
 * == 已性转（CFLAG:70）的跨域读 ==
 *
 * 性転換済（male→female 改造完成标志）由据点改造流程写入
 * （CFLAG:T:70 = 1），属主 stronghold（ownership/cflag-ownership.yml
 * "70-71"）。本文件全篇在「性転換済み」分支里**只读**它（与 TALENT:122 == 0
 * 一起判「原本是男人、现已变为女性的身体」），走
 * `chara(target).stronghold.已性转` 门面（tools/facade-names.js #245 补名）。
 *
 * == 整句日文残留（两处） ==
 *
 * 一处（愛+魔族化・性転換済み・調教前から魔族分档的过场白）与另一处
 * （DUNGEON_VICTORY_K14 臆病・悲観分档台词）两句是汉化未译的整句日文残留
 * （全库 PRINT 行仅此两处超过 7 个假名的整句）。词级整句译作简体对白
 * （tools/lang-table.js #245 收录）：WORD_MAP 的整句映射把
 * 日文原句对上 JS 译文，玩家可见文本由此统一为简体。
 *
 * == 空模板骨架（与 K9 DOG_KOJO_9 相同的判定，#251 先例） ==
 *
 * kojo_message_com_14、dog_kojo_14、
 * colosseum_kojo_14、ntr_koujo_k14 与处刑
 * 六函数（EXUCUTION/MUSEUM/BANISHMENT/PUBLIC_EXUCUTION/GROTESQUE）
 * 全部是**未填写的模板骨架**——保留完整的分支状态机（各
 * SELECTCOM 与 CFLAG 计数器写入齐全），但 PRINTFORMW 均为空参数（
 * `PRINTFORMW ` 后无任何正文，合计 942 处）。这不是转换漏译——本文件
 * 角色（貴公子/K14）就是只填了开头/结束/部分特殊指令口上、其余指令留空的
 * 模板残片；未填写的 PRINTFORMW 一律保留为 `await era.printAndWait('')`
 * （与 K9 相同，逐行核对确认，不补写台词）。
 *
 * benki_koujo_k14 只有 FLAG:62 == 9（野外露出配信）的
 * 常識改変两档填了台词，其余档位留空。
 *
 * self_kojo_k14 TFLAG:13 分派各支的 PRINTFORMW 亦全空
 * （调教后自慰/百合PLAY/朝口交/调教后性交/夜袭/卖却/妊娠发觉/生产/育儿室/
 * 亲离/死亡/寿命 十二支保留状态机骨架）。
 *
 * == 未实现的功能段（相关分支不接入） ==
 *
 * - 简易助手口上（CFLAG:202 段）未实现：EVENTTRAIN 里无助手与有助手
 *   都落 k14_kojo2（二回目以降）。
 * - KOJO_MESSAGE_COM_14 无助手跳过的检查，助手调教时照常出声。
 * - EVENTTRAIN 状态机没有崩坏（TALENT:9）分档，也没有「淫乱且魔族化」
 *   的组合档：这两类角色走链上其余分档。
 *
 * 分片进度（issue #245 分片合入）：
 *   S1（95a2ef6）：EVENTTRAIN/EVENTEND/K14_KOJO2/存在标志一对。
 *   S2（c6255cb）：KOJO_MESSAGE_COM_14 全篇（空模板骨架，525
 *     处空 PRINTFORMW；含穿环 SELECTCOM 87 的 piercing_state 读、P
 *     声明补写）。
 *   S3（本片）：DOG_KOJO_14/KOJO_MESSAGE_PALAMCNG_14
 *     （P1-P4/A 局部声明补写）/KOJO_MESSAGE_MARKCNG_14
 *     /SELF_KOJO_K14/DUNGEON_RYOUZYOKU_K14
 *     与 _AFTER_K14/BENKI_KOUJO_K14（填了
 *     常识改写与野外露出配信档，%SELF_CALL(A)% 转 self_call(a)）/
 *     DUNGEON_VICTORY_K14（含臆病档整句日文归一）/
 *     DUNGEON_ATTACK_K14/COLOSSEUM_KOJO_14。
 *     COM 检查的 DOG/COLOSSEUM CALL 由注释改真实调用。
 *   S4（本片）：NTR_KOUJO_K14（P 参数分档，CFLAG:650-657 旗
 *     标）+ 处刑系五入口（EXUCUTION/MUSEUM/BANISHMENT/PUBLIC_EXUCUTION/
 *     GROTESQUE，TFLAG:16/500/510/520/530 分档空模板）+
 *     ENTERENEMY_KOUJO_K14（台词已填）+ GOHOUBI_REQUEST
 *     （按 CFLAG:A:504 要求奖赏分档，台词已填，%SAVESTR:A% →
 *     chara_callname(a)）+ GOHOUBI_AFTER/OSIOKI
 *     （读 TFLAG:18，choice 参数传入不使用）+ GOBI
 *     （语尾 PRINTFORM，ARG:0 分档 + 随机三选）。
 *   S5（本片）：全家族注册（key 14）+ main-loop require 接入 +
 *     gen-facade strict-list 补 kojo-k14-nobleman.js。
 *
 * 这张工单无 SELL_MATURO_K0 调用（SELF_KOJO 卖却分支为空模板，无 CALL 行）。
 *
 * == dog_kojo_14 已补词（独立补全工单）==
 *
 * 上面「空模板骨架」那段针对 **kojo_message_com_14**（525 处）仍然成立，
 * 但 **dog_kojo_14 不再是空模板**：155 处空 `printAndWait('')` + 5 处
 * `print('')`（共 160 处）已逐格填词；状态机（CFLAG 读写、mark/talent 判据、
 * `return 0`、`// CFLAG:NNN = N（变量语义…）` 注释）**一字未动**。
 * 覆盖的 13 条 SELECTCOM（0/1/5/6/9/21/27/30/31/34/37/43/56）每条都有台词。
 *
 * 六档判据（原样保留，档位语义与 K5 的 `pick_tier` 同构）：
 *   TALENT:136（屈服刻印满＋淫乱）→ **最沉档**，kojo.X = 7
 *   TALENT:76 淫乱               → 6
 *   TALENT:85 爱慕               → 5
 *   MARK:2 == 3                  → 4
 *   MARK:2 == 2                  → 3
 *   MARK:2 <= 1（其余）          → 2（最低档）
 *
 * **曲线按「K14 是男性（贵公子）」重定，不照抄 K5（女性）那套**
 * 「求救 → 认命 → 麻木 → 只肯在他面前哭 → 沉溺 → 迎合」：
 *   2 = **用礼数当铠甲顶撞**（「我可是个男人啊…！」），不是求救；
 *   3 = **认命但保全体面**（「…请进吧。我咬着牙呢。」）；
 *   4 = **麻木到自我厌恶、体面开始解体**（「别叫我看见自己的胸口。」）；
 *   5 = **情绪转向他、交出难堪**（「…呜，多谢您，还肯这样待我。」）；
 *   6 = **把受辱改写成侍奉、执事腔成立**（「这里，是执事的活。」）；
 *   7 = **接管节奏**（「节拍由我数…${heart(1)}」）—— 不是 K5 的「炫耀受得住」，
 *     是**以侍奉为荣**。
 * 兽奸对男性的羞辱轴不是「被弄脏成了女人」，是**被当畜生用、体面被拆掉**，
 * 所以高位不写哭、不写求抱，写**更整齐、更周到、更主动**。
 * 自称 **我**（全篇不用 `sc()`：`%SELF_CALL%` 取 CSTR:60、缺省即「我」，
 * 与本文件已写正文与 `kojo-newplay-k14.js:14` 的语感注释一致；`俺` 0 处、
 * `人家` 0 处）—— 与 K5 的乡下腔、K19 的「小的」、K903 的「本宫」都不混。
 * 称调教者 **魔王大人**（全档统一，与本文件已写正文一致；K5 那套
 * 未建立关系 =「你」、建立后 =「主人」的 `{ADDR}` 解析**这里不用**）。
 * 句尾沿用本文件惯例：中文逗号「，」、单省略号「…」（不是 K5 的「……」），
 * 心形用 `${heart(1)}`（与本文件其余已写正文同一写法）。
 *
 * 初始格（15 处 `kojo.X == 0` / `kojo.接吻 == 0`）按各格**自己的判据**
 * 分档（TALENT:0 处女 / TALENT:85 / TALENT:136 / TALENT:76 / ABL:16 / ABL:21 等），
 * 台词各自对应该判据，不共用一句。
 */

'use strict';
const { maybe_opener } = require('#/kojo/openers');
const { dog_ref } = require('#/kojo/dog-ref');
const target = { lazy: true };

const era = require('#/era-electron');
const { is_assiplay, player_rod_mode, target_is_male } = require('#/kojo/player-anatomy');
const { on, TIER } = require('#/system/event/registry');
const era_flag = require('#/era-utils/era-flag');
const { heart, self_call, self_call_first, allow_legacy_resist_first, mark_first_played } = require('#/kojo/kojo-text');
// 本项目新增 play（COM136–159）的 K14 专属口上。见该模块文件头。
const { kojo_newplay_14 } = require('#/kojo/kojo-newplay-k14');
const { kojo_thicken_14, kojo_append_after_14 } = require('#/kojo/kojo-k14-thicken');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const { PALAMLV } = require('#/era-utils/palam-level');
const { chara_callname, chara_name } = require('#/utils/callname-utils');
const { piercing_state } = require('#/system/train/piercing-state');
const {
  kojo_message_com_family,
  kojo_append_after_family,
  self_kojo_family,
  kojo_message_palamcng_family,
  kojo_message_markcng_family,
  benki_koujo_family,
  enterenemy_koujo_family,
  dungeon_victory_family,
  dungeon_attack_family,
  ntr_koujo_family,
  exucution_koujo_family,
  museum_koujo_family,
  banishment_koujo_family,
  public_exucution_koujo_family,
  grotesque_koujo_family,
  gobi_koujo_family,
} = require('#/kojo/kojo-system');
const {
  gohoubi_after_koujo_family,
  osioski_koujo_family,
  gohoubi_request_koujo_family,
} = require('#/kojo/kojo-dungeon-after');
const {
  ryouzyoku_kojo_family,
  ryouzyoku_after_kojo_family,
} = require('#/kojo/kojo-dungeon-ravish');

// EVENTTRAIN #PRI 档：存在标志 + 总开关补 0
on(
  'EVENTTRAIN',
  () => {
    game.kojo.口上存在_14 = 1; // FLAG:114 = 1（K14 口上存在标志）
    if (game.kojo.口上开关 === 0) {
      game.kojo.口上开关 = 2;
    }
  },
  TIER.PRI,
);

// EVENTEND #LATER 档：调教结束清存在标志
on(
  'EVENTEND',
  () => {
    game.kojo.口上存在_14 = 0;
  },
  TIER.LATER,
);

/**
 * EVENTTRAIN NORMAL 档：调教开始时的口上。
 *
 * 检查：FLAG:7 <= 0 跳过、TALENT:174 != 1 跳过；此后按 CFLAG:201
 * 状态机推进：
 *   - 初调教（201 == 0）：男魔族（TALENT:122 && 魔族 314==9）/
 *     魔族+已性转（314==9 && CFLAG:70 && !122）/ 通常男（122）/ 已性转
 *     （CFLAG:70 && !122）四档，置 201=1；前两档另置 370=1（魔族スイッチ１），
 *     已性转档 RETURN 1（性転換済み的初调教有完整过场）。
 *   - 魔族化（201<5 && 370==0 && 魔族 && 无爱无淫乱）：仅一次，
 *     置 370=2。
 *   - NTR 再捕获（201>=1 && CFLAG:650==1）：爱/淫乱与それ以外
 *     两档，清 650=0。
 *   - 屈服刻印 Lv1/2/3：各一次，201 推进 2/3/4。
 *   - 淫乱（201<5 && 76 && !85）：201=5。
 *   - 爱（201<6 && 85）：男/已性转两档，201=6。
 *   - 爱+魔族化（314==9 && 201<8 && 85 && !76）：370==1（調教前
 *     から魔族）/370==2（調教後に魔族）/それ以外（陥落後に魔族）三档 ×
 *     男/已性转两分档，201=8。
 *   - 无崩坏（TALENT:9）分档：崩坏角色走链上其余分档（见文件头）。
 *   - 无助手（ASSI < 0）与其余（有助手，简易助手段未实现）都调
 *     k14_kojo2。
 *
 * 已性转判定统一走 `chara(target).stronghold.已性转`（CFLAG:70，见文件头）。
 */
on('EVENTTRAIN', async () => {
  const target = era_flag.target;
  if ((era.get(`ex_talent:${target}:2`) || 0) !== 0) return 0;
  if (((era.get(`talent:${target}:220`) || 0) !== 0 || (target >= 201 && target <= 210) || target === 100) && (era.get(`ex_talent:${target}:2`) || 0) === 0) return 0;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const master_name = chara_name(0); // %NAME:MASTER%（MASTER 恒角色 0）
  const kojo = chara(target).kojo;
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  const scf = () => self_call_first(target); // %SELF_CALL_FIRST(TARGET)%

  if ((game.kojo.口上开关 || 0) <= 0) {
    return 0;
  }
  if (era.get(`talent:${target}:174`) != 1) {
    return 0;
  }

  if ((era.get(`cflag:${target}:9387`) || 0) > 0) {
    if (kojo.初调教 == 0) kojo.初调教 = 1;
    return 0;
  }
  if (kojo.初调教 == 0) {
    era.drawLine();

    // 男魔族
    if (
      era.get(`talent:${target}:122`) &&
      era.get(`talent:${target}:314`) == 9
    ) {
      await era.printAndWait(`历经数次改造，${target_name}已彻底化作魔族。`);
      await era.printAndWait(
        `${master_name}推门探看时，${target_name}正盯着自己异变的双手，眉心紧锁，难掩烦躁。`,
      );
      await era.printAndWait(
        `（体内的燥热压都压不住……这股漆黑的魔力，竟已在血脉里生了根……）`,
      );
      await era.printAndWait(
        `${maybe_opener('breath', target, 0.15)}「魔、魔王大人……不对！${sc()}怎么会脱口叫出这种称呼……！休想让我屈膝，可这副身子为何自己低了头……！」`,
      );
      await era.printAndWait(
        `化为魔族的${target_name}紧攥双拳，试图以怒意压过体内翻涌的异样。`,
      );
      await era.printAndWait(
        `然而身为魔族对魔族之王的敬服早已刻进骨血，连抬眼抗衡都变得艰难。`,
      );
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
      // 魔族スイッチ１
      kojo.魔族化 = 1;
    } else if (
      era.get(`talent:${target}:314`) == 9 &&
      chara(target).stronghold.已性转 &&
      ((era.get(`talent:${target}:122`) || 0) == 0)
    ) {
      // 魔族（已性转）
      await era.printAndWait(
        `${target_name}在反复改造中被塑成女体，随后又被彻底转化为魔族。`,
      );
      await era.printAndWait(
        `${master_name}踏入房内时，${target_name}正按着发烫的胸口，神色慌乱而屈辱。`,
      );
      await era.printAndWait(
        `（这副陌生女体里的魔力竟如此躁动……小腹深处还在隐隐发烫，真是荒唐……${heart(1)}）`,
      );
      await era.printAndWait(
        `「是魔王种下的魔力在作祟吗……还是说，连这副身躯都在背叛我……」`,
      );
      await era.printAndWait(
        `「魔、魔王大人……唔！住口，${sc()}绝不是来向你行礼的……！可膝盖怎么发软了……！」`,
      );
      await era.printAndWait(
        `被改头换面的${target_name}咬紧唇瓣，想要倾吐满腔怨怼。`,
      );
      await era.printAndWait(
        `可俯首效忠魔族之王时涌上的甘美酥麻，却一点点吞没了抵抗的念头。`,
      );
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
      // 魔族スイッチ１
      kojo.魔族化 = 1;
    } else if (era.get(`talent:${target}:122`)) {
      // 通常（男）
      await era.printAndWait(
        `「放肆！堂堂魔王竟行如此卑劣之事。听好了，${sc()}宁折不弯，绝不会向你低头！」`,
      );
      await era.printAndWait(`他挺直脊背厉声呵斥，紧绷的眼底却藏不住几分强压下去的惊惧。`);
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
    } else if (
      chara(target).stronghold.已性转 &&
      ((era.get(`talent:${target}:122`) || 0) == 0)
    ) {
      // 性転換済み（已变性为女性）
      await era.printAndWait(
        `在${master_name}的恣意摆布下，${target_name}被强行改造成了纤细的女性身躯。`,
      );
      await era.printAndWait(
        `「卑鄙的魔王！立刻把${sc()}的身体恢复原状，休想拿这种下作手段羞辱人！」`,
      );
      await era.printAndWait(
        `${master_name}刚一进门，${target_name}便抬眼怒视，声音因羞恼而发紧。`,
      );
      await era.printAndWait(
        `「${sc()}堂堂男儿，绝不是你掌中玩弄的女子！喂，你这家伙到底有没有在听！」`,
      );
      await era.printAndWait(
        `话音未落，${target_name}便被${master_name}轻而易举地反手按倒在床榻上。`,
      );
      await era.printAndWait(
        `「唔！放手！你这家伙想对${sc()}做什么……！别用那种脏手碰我，快松开！」`,
      );
      await era.printAndWait(
        `昔日的男儿气力已然散尽，他，不，她终将在陌生而汹涌的快感里学会俯首。`,
      );
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
      return 1;
    }
  } else if (
    kojo.初调教 < 5 &&
    kojo.魔族化 == 0 &&
    era.get(`talent:${target}:314`) == 9 &&
    ((era.get(`talent:${target}:85`) || 0) == 0) &&
    ((era.get(`talent:${target}:76`) || 0) == 0)
  ) {
    // 魔族化（1 回のみ）初回調教後魔族化、陥落前
    await era.printAndWait(
      `彻底转化为魔族后，${target_name}望着自己面目全非的模样，神色沉入谷底。`,
    );
    await era.printAndWait(`察觉到你步入房中，那双紧绷的眼眸一时不知该如何应对。`);
    await era.printAndWait(
      `「可恨的魔王……立刻把${sc()}的身体彻底复原，别让我顶着这副魔族的躯壳！」`,
    );
    await era.printAndWait(
      `话虽硬气，化作魔族的${sc()}却已在本能深处生出敬畏，面对魔族之王竟难以真正违逆。`,
    );
    // 魔族スイッチ２
    kojo.魔族化 = 2;
    return 1;
  } else if (kojo.初调教 >= 1 && kojo.NTR再捕获 == 1) {
    // NTR 再捕获
    if (era.get(`talent:${target}:85`) || era.get(`talent:${target}:76`)) {
      // 愛・淫乱
      era.drawLine();
      await era.printAndWait(
        `「万分抱歉，魔王大人。身为您的随从，${sc()}竟失了定力，轻易被外人引诱……请您责罚。」`,
      );
      // NTR スイッチ解除
      kojo.NTR再捕获 = 0;
    } else {
      era.drawLine();
      await era.printAndWait(`「啧……兜兜转转，怎么又落回你手里了！」`);
      // NTR スイッチ解除
      kojo.NTR再捕获 = 0;
    }
    return 1;
  } else if (kojo.初调教 < 2 && era.get(`mark:${target}:2`) == 1) {
    // 屈服刻印Lv1
    era.drawLine();
    await era.printAndWait(
      `「别得意得太早，魔王。这点屈辱还折不断${sc()}的骨头，我绝不会顺从你。」`,
    );
    // CFLAG:201  = 2（变量语义：CFLAG 族，201）
    kojo.初调教 = 2;
    return 1;
  } else if (kojo.初调教 < 3 && era.get(`mark:${target}:2`) == 2) {
    // 屈服刻印Lv2
    era.drawLine();
    if (era.get(`talent:${target}:122`)) {
      await era.printAndWait(`「唔……今天也要继续那种失礼的折腾吗……」`);
    } else if (
      chara(target).stronghold.已性转 &&
      ((era.get(`talent:${target}:122`) || 0) == 0)
    ) {
      // 性転換済み
      await era.printAndWait(
        `${maybe_opener('cheek', target, 0.15)}「唔……这副女体竟会如此轻易泛起快意……不行，我明明是男儿，怎么能沉溺其中……」`,
      );
    }
    // CFLAG:201  = 3（变量语义：CFLAG 族，201）
    kojo.初调教 = 3;
    return 1;
  } else if (
    kojo.初调教 < 4 &&
    era.get(`mark:${target}:2`) == 3 &&
    ((era.get(`talent:${target}:85`) || 0) == 0)
  ) {
    // 屈服刻印Lv3
    era.drawLine();
    if (era.get(`talent:${target}:122`)) {
      await era.printAndWait(`「对不住了，各位……${sc()}怕是快要守不住最后的体面了……」`);
    } else if (
      chara(target).stronghold.已性转 &&
      ((era.get(`talent:${target}:122`) || 0) == 0)
    ) {
      // 性転換済み
      await era.printAndWait(
        `「如此令人发软的快意……${sc()}竟觉得，自己快要彻底活成这副女体该有的模样了……」`,
      );
    }
    // CFLAG:201  = 4（变量语义：CFLAG 族，201）
    kojo.初调教 = 4;
    return 1;
  } else if (
    kojo.初调教 < 5 &&
    era.get(`talent:${target}:76`) == 1 &&
    ((era.get(`talent:${target}:85`) || 0) == 0)
  ) {
    // 淫乱
    era.drawLine();
    if (era.get(`talent:${target}:122`)) {
      // 通常
      await era.printAndWait(
        `「魔王大人，您总算来了。${sc()}早已净身候着，这副身子此刻正渴得发慌，还请您早些吩咐。」`,
      );
    } else if (
      chara(target).stronghold.已性转 &&
      ((era.get(`talent:${target}:122`) || 0) == 0)
    ) {
      // 性転換済み
      await era.printAndWait(
        `「魔王大人，${sc()}已恭候多时了。您赐下的这副女体早已湿热难耐，请您尽管验看吧。」`,
      );
    }
    // CFLAG:201  = 5（变量语义：CFLAG 族，201）
    kojo.初调教 = 5;
    return 1;
  } else if (kojo.初调教 < 6 && era.get(`talent:${target}:85`) == 1) {
    // 愛
    era.drawLine();
    if (era.get(`talent:${target}:122`)) {
      // 通常
      await era.printAndWait(
        `「魔王大人……${sc()}已打消了所有抗拒的念头。所以……」`,
      );
      await era.printAndWait(
        `「请允许${sc()}留在您身侧效力。哪怕只是端茶递水、打理杂务，我也愿以执事之礼追随敬爱的魔王大人。」`,
      );
      await era.printAndWait(
        `你听罢${target_name}的请愿，只淡淡颔首，吩咐他既愿效忠，今后便用心侍奉左右。`,
      );
      await era.printAndWait(`「遵命。今后定当竭尽所能，绝不辜负魔王大人的期许。」`);
      await era.printAndWait(
        `你伸手握住${target_name}早已挺立的阴茎缓缓套弄，唇角勾起愉悦而危险的弧度。`,
      );
    } else if (
      chara(target).stronghold.已性转 &&
      ((era.get(`talent:${target}:122`) || 0) == 0)
    ) {
      // 性転換済み
      await era.printAndWait(
        `「魔王大人……${sc()}已经不再抗拒您了。所以，请听我一言……」`,
      );
      await era.printAndWait(
        `${maybe_opener('cheek', target, 0.15)}「${sc()}愿倾尽全力侍奉您。只要是敬爱的魔王大人所愿，无论何事我都甘之如饴。」`,
      );
      await era.printAndWait(
        `「连同这副身躯，也请您随意差遣。只是……像${sc()}这样原为男儿、如今变成女子的身子，您真的愿意接纳吗？」`,
      );
      await era.printAndWait(
        `你听罢${target_name}的剖白，伸手抬起她的下颌，命她既已立誓，今后便好生伺候。`,
      );
      await era.printAndWait(`「遵命，一切谨遵魔王大人吩咐。${heart(1)}」`);
      if (era.get(`talent:${target}:0`) == 1) {
        await era.printAndWait(
          `「${target_name}的初次，正是为了献给您才一直珍重留存至今的。${heart(1)}」`,
        );
      }
      await era.printAndWait(
        `你掌心沿着满眼欣喜的${target_name}柔韧的躯体缓缓游走，脸上浮起满意而冷冽的笑意。`,
      );
    }
    // CFLAG:201  = 6（变量语义：CFLAG 族，201）
    kojo.初调教 = 6;
    return 1;
  } else if (
    era.get(`talent:${target}:314`) == 9 &&
    kojo.初调教 < 8 &&
    era.get(`talent:${target}:85`) == 1 &&
    ((era.get(`talent:${target}:76`) || 0) == 0)
  ) {
    // 愛+魔族化
    era.drawLine();
    if (era.get(`talent:${target}:122`)) {
      // 男
      if (kojo.魔族化 == 1) {
        // 調教前から魔族
        await era.printAndWait(
          `「魔王大人……您当初将${sc()}转化为魔族，正是为了今日这一刻吧。」`,
        );
        await era.printAndWait(
          `你推门而入时，${target_name}早已端正单膝跪地，抬起温顺而澄澈的眼眸迎接你。`,
        );
        await era.printAndWait(
          `「尊贵的魔王大人，${sc()}已坦然接受身为魔族的命运。从今往后，我愿永世追随您左右。」`,
        );
        await era.printAndWait(
          `「无论何等严苛的指令，${target_name}都会分毫不差地为您办妥。」`,
        );
        if (era.get(`talent:${target}:77`) == 1) {
          await era.printAndWait(
            `「连同${target_name}这副已被您调教熟透的后穴，也请您不必客气，随时取用。${heart(1)}」`,
          );
        }
        await era.printAndWait(
          `不久前还扬言讨伐你的名门男冒险者，如今已彻底化作誓死效忠的魔族近侍。`,
        );
        await era.printAndWait(
          `你将俯首顺从的${target_name}揽入怀中，唇边浮现志得意满的冷笑。`,
        );
        // CFLAG:201  = 8（变量语义：CFLAG 族，201）
        kojo.初调教 = 8;
        return 1;
      } else if (kojo.魔族化 == 2) {
        // 調教後に魔族
        await era.printAndWait(
          `「唔……魔王大人！${scf()}、${sc()}……」`,
        );
        await era.printAndWait(
          `你步入房内时，${target_name}神色虽仍带着几分犹疑，却已本能地屈膝行礼相迎。`,
        );
        await era.printAndWait(
          `「尊贵的魔王大人，${sc()}不会再动摇了。既已身负魔族血脉，我便愿长伴您身侧，寸步不离。」`,
        );
        await era.printAndWait(
          `「所以……请您对${scf()}、对${sc()}多加垂怜，再多疼爱我一些吧。」`,
        );
        if (era.get(`talent:${target}:77`) == 1) {
          await era.printAndWait(
            `「${target_name}这早已为您敞开的后穴，也请魔王大人尽情驱策吧。」`,
          );
        }
        await era.printAndWait(
          `你伸臂轻轻抱住了眼眶泛红、几欲落泪的${target_name}。`,
        );
        await era.printAndWait(
          `看来连日调教已然奏效，${target_name}的心意彻底倾注到了你身上。`,
        );
        // CFLAG:201  = 8（变量语义：CFLAG 族，201）
        kojo.初调教 = 8;
        return 1;
      } else {
        // 陥落後に魔族
        await era.printAndWait(
          `「魔王大人，承蒙您赐予魔族之身，${sc()}感激不尽。」`,
        );
        await era.printAndWait(
          `你刚一进屋，${target_name}便带着柔和而恭谨的神色跪地行礼。`,
        );
        await era.printAndWait(
          `「如此一来，${sc()}便终于与您同为魔族，再无隔阂了。」`,
        );
        await era.printAndWait(
          `${target_name}低头端详着自己蜕变后的魔族身躯，随即再度郑重屈膝。`,
        );
        await era.printAndWait(
          `「从今往后，${target_name}愿以魔族近仆之身，时刻听候魔王大人差遣。」`,
        );
        if (era.get(`talent:${target}:77`) == 1) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「${target_name}早已为您备妥的后穴，也请魔王大人随时享用。${heart(1)}」`,
          );
        }
        // CFLAG:201  = 8（变量语义：CFLAG 族，201）
        kojo.初调教 = 8;
        return 1;
      }
    } else if (
      chara(target).stronghold.已性转 &&
      ((era.get(`talent:${target}:122`) || 0) == 0)
    ) {
      // 性転換済み
      if (kojo.魔族化 == 1) {
        // 調教前から魔族
        await era.printAndWait(
          `「魔王大人……您先重塑我的躯体，又将${sc()}化作魔族，都是为了此刻吧。」`,
        );
        await era.printAndWait(
          `你步入房中时，${target_name}正以柔顺而端庄的仪态跪伏在地，静候你的脚步。`,
        );
        await era.printAndWait(
          `「尊贵的魔王大人，${sc()}已彻底接纳这副魔族女体。余生漫长，请容我永远侍奉在您身侧。」`,
        );
        await era.printAndWait(`「只要是魔王大人的意愿，我定会倾力达成。」`);
        if (era.get(`talent:${target}:0`) == 1) {
          await era.printAndWait(
            `「${target_name}的初次，正是为了献给您才一直谨慎守护至今的。${heart(1)}」`,
          );
        }
        await era.printAndWait(
          `任谁也不会想到，眼前这名眉眼温润、恭敬跪迎的魔族女子，不久前还是举剑讨伐你的名门少年。`,
        );
        await era.printAndWait(
          `你将顺从依偎过来的${target_name}紧紧拥入怀中，眼底掠过幽深笑意。`,
        );
        // CFLAG:201  = 8（变量语义：CFLAG 族，201）
        kojo.初调教 = 8;
        return 1;
      } else if (kojo.魔族化 == 2) {
        // 調教後に魔族
        await era.printAndWait(
          `「唔……魔王大人……${scf()}、${sc()}……」`,
        );
        await era.printAndWait(
          `你踏进房间时，${target_name}虽仍带着几分恍惚，却已轻提身姿跪下行礼。`,
        );
        await era.printAndWait(
          `「尊贵的魔王大人，${sc()}不再迷惘了。无论是这副女体还是魔族之血，我都已甘心领受，只愿常伴您左右。」`,
        );
        await era.printAndWait(
          `「所以……请您再多垂怜${scf()}、多疼爱${sc()}一些吧。」`,
        );
        if (era.get(`talent:${target}:0`) == 1) {
          await era.printAndWait(
            `「${target_name}的初次，除了魔王大人以外，绝不会交予任何旁人。」`,
          );
        }
        await era.printAndWait(
          `你放轻力道，将泪光盈睫的${target_name}拥进怀里。`,
        );
        await era.printAndWait(
          `日复一日的调教终于开花结果，${target_name}已对你生出真挚的爱慕。`,
        );
        // CFLAG:201  = 8（变量语义：CFLAG 族，201）
        kojo.初调教 = 8;
        return 1;
      } else {
        // 陥落後に魔族
        await era.printAndWait(
          `「魔王大人，承蒙您赐下魔族之血，${sc()}不胜荣幸。」`,
        );
        await era.printAndWait(
          `你推门进入时，${target_name}正含笑垂首跪在门前，礼数周全地迎候你。`,
        );
        await era.printAndWait(
          `「如此一来，${sc()}便能以魔族之身与您并肩同往，再无生离之忧了。」`,
        );
        await era.printAndWait(
          `${target_name}低首抚过自己已化作魔族的纤细身躯，随即再次优雅屈膝。`,
        );
        await era.printAndWait(
          `「从今往后，${target_name}愿永远作为您忠实的贴身随从，随时听候魔王大人号令。」`,
        );
        if (era.get(`talent:${target}:0`) == 1) {
          await era.printAndWait(
            `「${target_name}珍藏至今的初次，本就是留待魔王大人亲手采撷的。${heart(1)}」`,
          );
        }
        // CFLAG:201  = 8（变量语义：CFLAG 族，201）
        kojo.初调教 = 8;
        return 1;
      }
    }
  } else if (era_flag.assi < 0) {
    // 助手がいない場合は二回目以降へ
    await k14_kojo2(); // CALL K14_KOJO2
  } else {
    // 口上のある助手が居ない場合は、通常の二回目以降の口上へ飛ぶ
    await k14_kojo2(); // CALL K14_KOJO2
  }
});

/**
 * k14_kojo2：调教开始口上的二回目以降。
 *
 * 分档（各带 FLAG:7 == 2 门槛）：反抗刻印Lv3（MARK:3==3）→ 屈服刻印
 * Lv0/1/2/3（MARK:2 按档，Lv2/3 各含男/已性转两分档）→ 淫乱（TALENT:76，
 * RAND:3 三选一随机台词）→ 爱（TALENT:85，RAND:3 三选一随机台词）。
 *
 * @param {(n: number) => number} [rand] RAND:N 的随机源（缺省均匀随机）
 * @returns {Promise<number>} 0（TRYCALLFORM 不读返回值）
 */
async function k14_kojo2(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%

  if (era.get(`mark:${target}:3`) == 3 && game.kojo.口上开关 == 2) {
    // 反発刻印Lv3
    era.drawLine();
    await era.printAndWait(`「滚开！像你这样毫无底线的肮脏魔王，多看一眼都令人作呕！」`);
    return 1;
  } else if (era.get(`mark:${target}:2`) == 0 && game.kojo.口上开关 == 2) {
    // 屈服刻印Lv0
    era.drawLine();
    await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「站住，别再靠近了！我绝不准你再失礼相犯！」`);
    return 1;
  } else if (era.get(`mark:${target}:2`) == 1 && game.kojo.口上开关 == 2) {
    // 屈服刻印Lv1
    era.drawLine();
    await era.printAndWait(
      `「休想如愿，魔王。哪怕被困于此，${sc()}也绝不会向你摇尾乞怜。」`,
    );
    return 1;
  } else if (era.get(`mark:${target}:2`) == 2 && game.kojo.口上开关 == 2) {
    // 屈服刻印Lv2
    era.drawLine();
    if (era.get(`talent:${target}:122`)) {
      await era.printAndWait(`「唔……你今天还是打算继续那些荒唐举动吗……」`);
    } else if (
      chara(target).stronghold.已性转 &&
      ((era.get(`talent:${target}:122`) || 0) == 0)
    ) {
      // 性転換済み
      await era.printAndWait(
        `「唔……我绝不会轻易屈服于这副女体的快意……可身子怎么先热起来了……」`,
      );
    }
    return 1;
  } else if (
    era.get(`mark:${target}:2`) == 3 &&
    ((era.get(`talent:${target}:85`) || 0) == 0) &&
    ((era.get(`talent:${target}:76`) || 0) == 0) &&
    game.kojo.口上开关 == 2
  ) {
    // 屈服刻印Lv3＋愛/淫乱無し
    era.drawLine();
    if (era.get(`talent:${target}:122`)) {
      await era.printAndWait(`「我明白了……事已至此，你想如何处置都随你便吧。」`);
    } else if (
      chara(target).stronghold.已性转 &&
      ((era.get(`talent:${target}:122`) || 0) == 0)
    ) {
      // 性転換済み
      await era.printAndWait(
        `「既然再也变不回男儿身……魔王大人，那就请您教给${sc()}更多这副身躯才能体会的欢愉吧……」`,
      );
    }
    return 1;
  } else if (era.get(`talent:${target}:76`) == 1 && game.kojo.口上开关 == 2) {
    // 淫乱（ランダムで口上が変化する）
    era.drawLine();
    if (rand_n(3) == 0) {
      await era.printAndWait(
        `「魔王大人，您可算来了。${sc()}早已备妥一切，这副身子也等得焦灼了，请您尽早开始吧。」`,
      );
    } else if (rand_n(2) == 0) {
      await era.printAndWait(
        `「请问魔王大人，今日打算先从哪里调教我？无论何种吩咐，我都已做好准备。」`,
      );
    } else {
      await era.printAndWait(`「您终于到了……多等片刻，我怕是连站姿都快维持不住了。」`);
    }
    return 1;
  } else if (era.get(`talent:${target}:85`) == 1 && game.kojo.口上开关 == 2) {
    // 愛（ランダムで口上が変化する）
    era.drawLine();
    if (rand_n(3) == 0) {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「魔王大人，您来了。能再次在您身边伺候，我深感荣幸。」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「今日也请一切照魔王大人的心意来，我定会好好配合您。」`);
    } else {
      await era.printAndWait(
        `「只要是魔王大人所愿，无论想对我做什么，我都全心交付给您。」`,
      );
    }
    return 1;
  }
  return 0;
}

/**
 * EVENTEND NORMAL 档：调教结束时的口上。
 *
 * 检查：FLAG:7 <= 0 跳过、TALENT:174 != 1 跳过、角色死亡
 * （BASE:0 <= 0）跳过；此后按反抗刻印Lv3/屈服刻印Lv1以下/屈服刻印Lv2/
 * 屈服刻印Lv3（各无爱）/淫乱/爱 分档，淫乱与爱各按体力（BASE:0）高低
 * （>=500 / <=500）再分两支，魔族（314==9）与男/已性转再细分。
 */
on('EVENTEND', async () => {
  const target = era_flag.target;
  if ((era.get(`ex_talent:${target}:2`) || 0) !== 0) return 0;
  if (((era.get(`talent:${target}:220`) || 0) !== 0 || (target >= 201 && target <= 210) || target === 100) && (era.get(`ex_talent:${target}:2`) || 0) === 0) return 0;
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%

  if ((game.kojo.口上开关 || 0) <= 0) {
    return 0;
  }
  if (era.get(`talent:${target}:174`) != 1) {
    return 0;
  }

  if (era.get(`base:${target}:0`) <= 0) {
    // キャラ死亡時は口上をスキップ
    return 0;
  }

  if (era.get(`mark:${target}:3`) == 3 && ((era.get(`talent:${target}:85`) || 0) == 0)) {
    // 反発刻印Lv3+愛なし
    era.drawLine();
    await era.printAndWait(`「滚出去……！这笔屈辱，我迟早要你加倍偿还！」`);
    return 1;
  } else if (
    ((era.get(`mark:${target}:2`) || 0) <= 1) &&
    ((era.get(`talent:${target}:85`) || 0) == 0)
  ) {
    // 屈服刻印Lv1以下+愛なし
    era.drawLine();
    await era.printAndWait(`「哼……这场闹剧，总算是结束了。」`);
    return 1;
  } else if (
    era.get(`mark:${target}:2`) == 2 &&
    ((era.get(`talent:${target}:85`) || 0) == 0)
  ) {
    // 屈服刻印Lv2+愛なし
    era.drawLine();
    if (era.get(`talent:${target}:122`)) {
      await era.printAndWait(`「哈啊……总、总算结束了么……腿都快站不稳了……」`);
    } else if (
      chara(target).stronghold.已性转 &&
      ((era.get(`talent:${target}:122`) || 0) == 0)
    ) {
      // 性転換済み
      await era.printAndWait(
        `「哈啊……这副女体残留的酥麻怎么散不去……不行，${sc()}竟会留恋这种事，太荒唐了……！」`,
      );
    }
    return 1;
  } else if (
    era.get(`mark:${target}:2`) == 3 &&
    ((era.get(`talent:${target}:85`) || 0) == 0)
  ) {
    // 屈服刻印Lv3+愛なし
    era.drawLine();
    if (era.get(`talent:${target}:122`)) {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「哈啊……今天就到此为止吧，请容我喘口气……」`);
    } else if (
      chara(target).stronghold.已性转 &&
      ((era.get(`talent:${target}:122`) || 0) == 0)
    ) {
      // 性転換済み
      await era.printAndWait(`「呼啊……脑子还昏沉沉的……变成女人后的欢愉，竟会让人软成这样……」`);
    }
    return 1;
  } else if (
    era.get(`talent:${target}:76`) == 1 &&
    era.get(`base:${target}:0`) >= 500
  ) {
    // 淫乱(体力500以上)
    era.drawLine();
    if (era.get(`talent:${target}:314`) == 9) {
      // 魔族
      await era.printAndWait(
        `「这就结束了么……魔王大人，魔族之血才刚被您点热，您却半途抽身，实在叫我难熬。」`,
      );
    } else {
      await era.printAndWait(
        `「魔王大人，这就打算收手了么……我的身子分明还未尽兴，请您再多留片刻吧。」`,
      );
    }
    return 1;
  } else if (
    era.get(`talent:${target}:76`) == 1 &&
    ((era.get(`base:${target}:0`) || 0) <= 500)
  ) {
    // 淫乱(体力500未満)
    era.drawLine();
    if (era.get(`talent:${target}:314`) == 9) {
      // 魔族
      await era.printAndWait(
        `「哈啊……连魔力都快被您榨空了……${sc()}此刻满心餍足，多谢魔王大人赏赐。」`,
      );
    } else {
      await era.printAndWait(
        `「哈啊……浑身都使不上劲了……能被魔王大人如此彻底地享用，${sc()}十分满足。」`,
      );
    }
    return 1;
  } else if (
    era.get(`talent:${target}:85`) == 1 &&
    era.get(`base:${target}:0`) >= 500
  ) {
    // 愛(体力500以上)
    era.drawLine();
    if (
      era.get(`talent:${target}:314`) == 9 &&
      era.get(`talent:${target}:122`) == 1
    ) {
      // 魔族（男）
      await era.printAndWait(`「今日便到此为止么……属下明白。若魔王大人稍后还有兴致，随时传唤即可。」`);
    } else if (era.get(`talent:${target}:122`) == 1) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「已经结束了么……失礼，是我还贪恋着您留在身侧的片刻。我这就整理仪容。」`);
    } else if (era.get(`talent:${target}:314`) == 9) {
      // 魔族（已性转）
      await era.printAndWait(
        `「这就结束了么……魔族的身子还眷恋着您的怀抱，真想再多陪您片刻。」`,
      );
    } else {
      await era.printAndWait(
        `「这就结束了吗，魔王大人……虽知不该越矩，可我实在还想再多承蒙您疼爱一会儿。」`,
      );
    }
    return 1;
  } else if (
    era.get(`talent:${target}:85`) == 1 &&
    ((era.get(`base:${target}:0`) || 0) <= 500)
  ) {
    // 愛(体力500未満)
    era.drawLine();
    if (
      era.get(`talent:${target}:314`) == 9 &&
      era.get(`talent:${target}:122`) == 1
    ) {
      // 魔族（男）
      await era.printAndWait(
        `「哈啊……今日劳烦魔王大人费心了。能侍奉您至力竭，是我的本分。」`,
      );
    } else if (era.get(`talent:${target}:122`) == 1) {
      await era.printAndWait(
        `「哈啊……今日辛苦您了，魔王大人。失礼，我暂且缓一口气，随后便为您收拾妥当。」`,
      );
    } else if (era.get(`talent:${target}:314`) == 9) {
      // 魔族（已性转）
      await era.printAndWait(
        `「哈啊……承蒙您如此倾心疼爱，我甘之如饴。明日也请务必再来唤我吧。${heart(1)}」`,
      );
    } else {
      await era.printAndWait(
        `「哈啊……今日多谢魔王大人垂怜。容我先歇息片刻，待恢复气力，再继续好生伺候您。」`,
      );
    }
    return 1;
  }
  return 0;
});

/**
 * kojo_message_com_14：调教中「指令口上」入口。
 *
 * 空模板骨架（见文件头「空模板骨架」）：全篇 PRINTFORMW 均为空参数（525
 * 处，含二回目以降与检查分支），保留完整的分支状态机与 CFLAG 计数器写入
 * 集合（301-400 计数器、7 穿环位域、223 首次耻情Lv2 读档）。检查与 K10
 * 同构：口塞（TEQUIP:45 && SELECTCOM!=45）→ 失神（TFLAG:899）→ 兽奸
 * （TEQUIP:89，CALL DOG_KOJO_14——DOG 为本地函数，S3 实现后改真实调用）
 * → 死斗场（TEQUIP:55，CALL COLOSSEUM_KOJO_14——同上，S3 实现）。
 *
 * 本函数经 kojo_message_com_family 分发（key 14），S5 合入接入；分片期间
 * 直接导出供测试驱动。
 *
 * 无助手跳过的检查，助手调教时照常出声（见文件头「未实现的功能段」）。
 * 局部变量 P = 润滑 PALAM:3 + 增量 delta:3；穿环（SELECTCOM 87）处的 P
 * 是 piercing_state.p（跨指令存活的单字母变量，com87 写入）。
 *
 * @param {((n: number) => number) | undefined} [rand]
 */
async function kojo_message_com_14(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const kojo = chara(target).kojo;
  const sc = () => self_call(target);
  // 本函数各分支的**台词实参**（本次补写）里用得到的两条局部量：
  //   TGT = 对象名（%SAVESTR:TARGET% 的等价物）
  //   AM  = **对调教者的称呼**，随关系解析：只有建立了关系（爱慕 85 / 淫乱 76）
  //         才叫「魔王大人」；未建立时按 K14（男性贵公子）的顶撞口吻用「你这家伙」。
  //         与 `kojo-newplay-k14.js` 的 `addr` 同一套解析（该模块文件头 §语感）。
  const TGT = chara_callname(target);
  const AM =
    era.get(`talent:${target}:85`) === 1 || era.get(`talent:${target}:76`) === 1
      ? '魔王大人'
      : '你这家伙';

  if (era.get(`tequip:${target}:45`) && era_flag.selectcom != 45) {
    return 0;
  }

  if (game.train.失神) {
    return 0;
  }

  if (era.get(`tequip:${target}:89`) && (typeof selectcom !== "undefined" ? selectcom : era_flag.selectcom) != 89) {
    await dog_kojo_14(rand_n); // CALL DOG_KOJO_14
    return 0;
  }

  if (era.get(`tequip:${target}:55`)) {
    await colosseum_kojo_14(rand_n); // CALL COLOSSEUM_KOJO_14
    return 0;
  }

  // —— 本项目新增 play（COM136–159）的 K14 专属口上 ——
  if (await kojo_newplay_14(rand_n)) {
    return 0;
  }

  if (await kojo_thicken_14(rand_n)) return 0;

  if (era_flag.selectcom == 0) {
    if (kojo.爱抚 == 0) {
      mark_first_played();
      if (era.get(`mark:${target}:2`) >= 2) {
        await era.printAndWait(`「请把手拿开！被你触碰过的肌肤会发烫到什么地步，我自己心里有数，别再试探了！」`);
      } else {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「拿开你的手。没有主家允许便随意触碰，未免太失礼数。」`);
      }
      // CFLAG:301  = 1（变量语义：CFLAG 族，301）
      kojo.爱抚 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.爱抚 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人，请随意抚弄吧。您指尖才刚落上来，我的身子便已管不住自己迎上去了。」`);
        // CFLAG:301  = 6（变量语义：CFLAG 族，301）
        kojo.爱抚 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.爱抚 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${AM}的掌心这般温热……只要被您这样抚过，我便觉得格外安心。」`);
        // CFLAG:301  = 5（变量语义：CFLAG 族，301）
        kojo.爱抚 = 5;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.爱抚 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「别再摸了……不过是被指腹拂过，脊背竟自己发软，实在有失体统。」`);
        // CFLAG:301  = 4（变量语义：CFLAG 族，301）
        kojo.爱抚 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 2 &&
        (kojo.爱抚 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……别总挑那种敏感的地方划过去……」`);
        // CFLAG:301  = 3（变量语义：CFLAG 族，301）
        kojo.爱抚 = 3;
      } else if (
        ((era.get(`mark:${target}:2`) || 0) <= 1) &&
        (kojo.爱抚 <= 1 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「住手！别拿这种轻佻的手法在我身上乱摸，简直有辱斯文！」`);
        // CFLAG:301  = 2（变量语义：CFLAG 族，301）
        kojo.爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 1) {
    if (kojo.舔阴 == 0 && allow_legacy_resist_first(target)) {
      if (era.get(`talent:${target}:0`) == 1) {
        await era.printAndWait(`「慢、慢着！你竟用嘴去碰那里……我本是男儿，何曾受过这般荒唐的对待！」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……连我自己都不敢细看那处女体的隐秘，你偏要用舌尖去舔……太不成体统了。」`);
      }
      // CFLAG:302  = 1（变量语义：CFLAG 族，302）
      kojo.舔阴 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.舔阴 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人，那里早已湿透了……若您不嫌失礼，还请再往深处细细舔弄吧。」`);
        // CFLAG:302  = 5（变量语义：CFLAG 族，302）
        kojo.舔阴 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.舔阴 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${AM}，劳您屈尊俯身实在惶恐……那里已为您敞开，请您随心品尝，我绝不躲闪。」`);
        // CFLAG:302  = 4（变量语义：CFLAG 族，302）
        kojo.舔阴 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.舔阴 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……别再用舌尖抵着那里打转了，再这样下去，我连牙关都要咬不住了。」`);
        // CFLAG:302  = 3（变量语义：CFLAG 族，302）
        kojo.舔阴 = 3;
      } else if (kojo.舔阴 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……你分明知道那里受不得刺激，何必非要用嘴来羞辱我……」`);
        // CFLAG:302  = 2（变量语义：CFLAG 族，302）
        kojo.舔阴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 2) {
    if (kojo.肛门爱抚 == 0 && allow_legacy_resist_first(target)) {
      await era.printAndWait(`「放肆！那里绝不是供人玩弄的去处，立刻把你的手指拿开！」`);
      // CFLAG:TARGET:303  = 1（变量语义：CFLAG 族，TARGET:303）
      kojo.肛门爱抚 = 1;
      return 0;
    } else {
      // 赋值 P = PALAM:3 + UP:3
      const P = chara(target).train.润滑 + chara(target).train.润滑增量;

      if (
        era.get(`talent:${target}:76`) == 1 &&
        P >= PALAMLV[2] &&
        (kojo.肛门爱抚 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人，后穴已湿润松软，随时可以承接您。请您别客气，直接探进来吧。」`);
        // CFLAG:303  = 7（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        P < PALAMLV[2] &&
        (kojo.肛门爱抚 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……里面还有些干涩，但只要是您想要，我会尽力放松，请您慢些探入。」`);
        // CFLAG:303  = 6（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        P >= PALAMLV[2] &&
        (kojo.肛门爱抚 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${AM}指节轻缓按揉的样子，总叫我安心……里面已经松开了，请您继续吧。」`);
        // CFLAG:303  = 5（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        P < PALAMLV[2] &&
        (kojo.肛门爱抚 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人，失礼了……那里还有些发紧，请您稍微放慢些，容我适应一下。」`);
        // CFLAG:303  = 4（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 4;
      } else if (
        P >= PALAMLV[2] &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.肛门爱抚 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……手指竟顺顺当当滑进去了……别笑，我只是咬牙忍着罢了。」`);
        // CFLAG:303  = 3（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 3;
      } else if (kojo.首次耻情Lv2 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「别再拿指尖去剐蹭那里……这种不洁之处，岂容你这般戏弄！」`);
        // CFLAG:303  = 2（变量语义：CFLAG 族，303）
        kojo.肛门爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 3) {
    if (kojo.自慰 == 0 && allow_legacy_resist_first(target)) {
      await era.printAndWait(`「要我当着旁人的面自行亵玩？荒唐至极，我宁可折断手腕也不会从命！」`);
      // CFLAG:TARGET:304  = 1（变量语义：CFLAG 族，TARGET:304）
      kojo.自慰 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`talent:${target}:0`) == 1 &&
        (kojo.自慰 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人，这身子尚是初次，我却当着您的面如此放浪自渎……请您好好看清我的失态吧。」`);
        // CFLAG:304  = 9（变量语义：CFLAG 族，304）
        kojo.自慰 = 9;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:31`) >= 3 &&
        (kojo.自慰 <= 7 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「魔王大人，请您细看……我的手早已不听使唤，只顾着替您取乐了。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「哈啊……失礼了，腰肢竟自己挺了起来……请您别移开目光。」`);
        } else {
          await era.printAndWait(`「唔……被您如此专注地注视着，指尖越发停不下来了……」`);
        }
        // CFLAG:304  = 8（变量语义：CFLAG 族，304）
        kojo.自慰 = 8;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        ((era.get(`abl:${target}:31`) || 0) < 3) &&
        (kojo.自慰 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「哈啊……手势越来越急，明知失仪，却怎么也停不下来……魔王大人，求您帮帮我。」`);
        } else {
          await era.printAndWait(`「明明还不够娴熟，身子却热得发烫……让您见笑于这般丑态，实在惶恐。」`);
        }
        // CFLAG:304  = 7（变量语义：CFLAG 族，304）
        kojo.自慰 = 7;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`talent:${target}:0`) == 1 &&
        (kojo.自慰 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人……这还是头一次当着您的面做这般羞耻的事。手虽笨拙，却只愿为您一人展露。」`);
        // CFLAG:304  = 6（变量语义：CFLAG 族，304）
        kojo.自慰 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:31`) >= 3 &&
        (kojo.自慰 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「只要${AM}在眼前看着，我便会竭力做好……哪怕耳根烫得厉害，也不会停手。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「哈啊……魔王大人，手腕越动越快，实在让您见笑了……」`);
        } else {
          await era.printAndWait(`「唔……您若盯得这般仔细，我便要忍不住出声了……」`);
        }
        // CFLAG:304  = 5（变量语义：CFLAG 族，304）
        kojo.自慰 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        ((era.get(`abl:${target}:31`) || 0) < 3) &&
        (kojo.自慰 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「${AM}请稍候……我手下还生疏，可已经快要撑不住了……」`);
        } else {
          await era.printAndWait(`「唔……指尖都在发颤，竟连自己都管不住这副身子了，真是失礼……」`);
        }
        // CFLAG:304  = 4（变量语义：CFLAG 族，304）
        kojo.自慰 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        era.get(`abl:${target}:31`) >= 1 &&
        (kojo.自慰 <= 2 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「哈啊……明明满心羞耻，手却像中了邪一样停不下来……」`);
        } else {
          await era.printAndWait(`「唔……既然已经照你说的做了，就别用那种戏谑的眼神看着我。」`);
        }
        // CFLAG:304  = 3（变量语义：CFLAG 族，304）
        kojo.自慰 = 3;
      } else if (kojo.自慰 <= 1 || game.kojo.口上开关 == 2) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「休想……手才刚抬起来便觉得浑身发僵，这种丑事我做不出来。」`);
        } else {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「唔……强迫旁人做这种自轻自贱的事，你究竟有何居心……」`);
        }
        // CFLAG:304  = 2（变量语义：CFLAG 族，304）
        kojo.自慰 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 5) {
    if (kojo.胸爱抚 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「魔王大人若想触碰胸口，请尽管自便。只是我未曾习惯被这般揉弄，若有失态还请见谅。」`);
      } else {
        await era.printAndWait(`「别把手往胸口按！拿这种轻薄举动试探我，未免太低俗了。」`);
      }
      // CFLAG:TARGET:306  = 1（变量语义：CFLAG 族，TARGET:306）
      kojo.胸爱抚 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.胸爱抚 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人，请再重些揉弄吧……您指腹才一划过，胸口便已又涨又痒了。」`);
        // CFLAG:306  = 5（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.胸爱抚 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「只要${AM}喜欢，多抚弄一会儿也无妨……您掌心贴上来时，心跳都快压不住了。」`);
        // CFLAG:306  = 4（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 4;
      } else if (
        era.get(`abl:${target}:1`) >= 3 &&
        (kojo.胸爱抚 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……胸前竟自己挺立起来了。不必你出言讥讽，我自己一清二楚。」`);
        // CFLAG:306  = 3（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 3;
      } else if (kojo.胸爱抚 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「松手！别用指尖去捻胸口，这种地方岂是用来玩弄的！」`);
        // CFLAG:306  = 2（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 6) {
    if (kojo.接吻 == 0 && game.train.初吻与自我口上) {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era_flag.assiplay == 0 &&
        ((era.get(`tequip:${target}:89`) || 0) == 0) &&
        ((era.get(`tequip:${target}:90`) || 0) == 0)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「哈啊……这还是我的初吻。请魔王大人别客气，连同舌尖一并收下吧。」`);
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era_flag.assiplay == 0 &&
        ((era.get(`tequip:${target}:89`) || 0) == 0) &&
        ((era.get(`tequip:${target}:90`) || 0) == 0)
      ) {
        await era.printAndWait(`「${AM}……这是我的初吻。虽有些生涩，但能献给您，我并无半点悔意……嗯……」`);
      } else {
        await era.printAndWait(`「唔……！放开！你这家伙竟连初吻都要强抢，实在无耻！」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      kojo.接吻 = 1;
      return 0;
    } else if (kojo.接吻 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「哈啊……唇舌交缠竟如此令人晕眩。魔王大人，请再吻深些吧。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「${AM}的唇好暖……失礼了，我的呼吸都乱了分寸。」`);
      } else {
        await era.printAndWait(`「唔……！别把舌头探进来，快退开！」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      kojo.接吻 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.接吻 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哈啊……魔王大人若想在唇上留下印记，我甘愿领受。还请再多品尝片刻。」`);
        // CFLAG:307  = 5（变量语义：CFLAG 族，307）
        kojo.接吻 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.接吻 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「${AM}……请稍微放缓些，好让我能好好回应您的吻。」`);
        // CFLAG:307  = 4（变量语义：CFLAG 族，307）
        kojo.接吻 = 4;
      } else if (
        era.get(`abl:${target}:10`) >= 2 &&
        (kojo.接吻 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……唇瓣一贴上来，牙关竟不自觉松开了……真是没出息。」`);
        // CFLAG:307  = 3（变量语义：CFLAG 族，307）
        kojo.接吻 = 3;
      } else if (kojo.接吻 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……把你的嘴拿开，别拿这种轻浮事羞辱人。」`);
        // CFLAG:307  = 2（变量语义：CFLAG 族，307）
        kojo.接吻 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 7) {
    if (kojo.自己扒开 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「遵命，魔王大人。虽是初次自行展露私处，我也会好好掰开，请您细细审视。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「魔王大人要看的话……纵然羞耻得耳根发烫，我也愿亲手分开给您看。请别笑话我。」`);
      } else {
        await era.printAndWait(`「要我亲手分开私处给你看？荒谬！有辱家门的事，我绝不肯做！」`);
      }
      // CFLAG:TARGET:308  = 1（变量语义：CFLAG 族，TARGET:308）
      kojo.自己扒开 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.自己扒开 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${AM}请仔细检视。这处早已为您湿透的地方，我已亲手敞开，恭候您差遣。」`);
        // CFLAG:306  = 5（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.自己扒开 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「魔王大人，这样是否看得清楚？指尖虽还有些发紧，但为您展露，我心甘情愿。」`);
        // CFLAG:306  = 4（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 4;
      } else if (
        era.get(`abl:${target}:17`) >= 3 &&
        (kojo.自己扒开 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……已经照你说的分开了。被看得浑身发烫，你满意了吧。」`);
        // CFLAG:306  = 3（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 3;
      } else if (kojo.胸爱抚 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「别逼我……这种毫无尊严的姿势，手一碰上去便觉得难堪。」`);
        // CFLAG:306  = 2（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 2;
      }
      return 0;
    }
  }

  // 【2026-10-22】169 自己扒开后穴（AM `COMF14_Ａくぱぁさせる` 的移植指令）。
  // 结构照本文件 selectcom==7（自己扒开）那支写：首次单写 CFLAG 计数器、
  // 复述按 TALENT:76 / TALENT:85 分档；语感沿用本文件正文（男性贵公子、
  // 自称 `sc()`、呼称 `${AM}`、句首「…」、中文逗号「，」）。旁白用 `${TGT}`。
  if (era_flag.selectcom == 169) {
    if (kojo.自己扒开后穴 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「魔王大人想看后面么？明白了。我这就亲手掰开，请您尽情审视。」`);
        await era.printAndWait(`${TGT}顺从地压低腰身，指尖稳稳掰开后穴，虽有细微颤意，却毫不退缩。`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「若${AM}执意要看，${sc()}便照办。只是实在羞耻，还请您莫要取笑。」`);
        await era.printAndWait(`${TGT}垂下眼睫，将后穴缓缓掰开呈现在${AM}眼前，耳根通红，指尖却极力保持平稳。`);
      } else {
        await era.printAndWait(`「要我自己掰开后面给你看？放肆！堂堂男儿怎能行此丑态！」`);
        await era.printAndWait(`${TGT}嘴上硬撑着斥责，手却终究敌不过压迫，别过脸僵硬地掰开些许。`);
      }
      // CFLAG:TARGET:340  = 1（变量语义：CFLAG 族，TARGET:340）
      kojo.自己扒开后穴 = 1;
      return 0;
    }
    if (kojo.自己扒开后穴 <= 4 || game.kojo.口上开关 == 2) {
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「${AM}请看，这处经您调教熟软的后穴，如今已为您彻底敞开，随时等候吩咐。」`);
        await era.printAndWait(`${TGT}将后穴掰得更开，腰肢竟顺势往后轻挺了半寸。`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「${AM}，这个角度可看得清楚？我已习惯您的目光，手稳得很。」`);
        await era.printAndWait(`${TGT}双手稳稳掰开后穴，澄澈的眼眸始终专注地望着${AM}。`);
      } else {
        // 【2026-10-23 补】普通状态复述分支（R01）。语感照首次普通支：
        //   句首「…」、中文逗号「，」、自称 `sc()`、「我可是个男人」式的顶嘴。
        await era.printAndWait(
          `「又来这套……这种私密之处究竟有什么可看的，实在有辱斯文。」`,
        );
        await era.printAndWait(`${TGT}拧着眉别开脸，动作僵硬地伸手到身后，勉强掰开了一点。`);
      }
      kojo.自己扒开后穴 = 5;
    }
    return 0;
  }

  if (era_flag.selectcom == 8) {
    if (kojo.插入手指 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「哈啊……魔王大人的手指进来了。里面早已等得发痒，请您尽情往深处探吧。」`);
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        era.get(`talent:${target}:85`) == 1
      ) {
        await era.printAndWait(`「唔……魔王大人的手指竟进得如此之深……虽有些发胀，但我会听话放松的。」`);
      } else {
        await era.printAndWait(`「放肆！立刻把你的手指抽出去，别擅自往我身体里探！」`);
      }
      // CFLAG:TARGET:309  = 1（变量语义：CFLAG 族，TARGET:309）
      kojo.插入手指 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.插入手指 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「哈啊……请再搅得深些吧，魔王大人。您指腹一勾，里面便止不住地绞紧了。」`);
        // CFLAG:309  = 5（变量语义：CFLAG 族，309）
        kojo.插入手指 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.插入手指 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${AM}……请稍微放缓些，里面被您撑得满满的，我怕自己失声……」`);
        // CFLAG:309  = 4（变量语义：CFLAG 族，309）
        kojo.插入手指 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.插入手指 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……手指在里面屈伸的声音都听见了……别再往深处顶了。」`);
        // CFLAG:309  = 3（变量语义：CFLAG 族，309）
        kojo.插入手指 = 3;
      } else if (kojo.插入手指 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「抽出去！把手指往这种地方硬塞，你简直毫无礼义廉耻！」`);
        // CFLAG:309  = 2（变量语义：CFLAG 族，309）
        kojo.插入手指 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 9) {
    if (kojo.舔肛 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「哈啊……魔王大人竟屈尊用舌尖舔弄后穴……实在僭越，可那里已被您舔得发软了。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「魔王大人，不可！那里污浊，怎能劳您亲口相触……唔，请别再用舌尖抵着了……」`);
      } else {
        await era.printAndWait(`「你疯了吗？！竟用嘴去碰那种肮脏的地方，快给我退开！」`);
      }
      // CFLAG:TARGET:310  = 1（变量语义：CFLAG 族，TARGET:310）
      kojo.舔肛 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.舔肛 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「哈啊……${AM}的舌尖钻进来了……明知大不敬，可这身子却渴求您舔得更深。」`);
        // CFLAG:310  = 5（变量语义：CFLAG 族，310）
        kojo.舔肛 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.舔肛 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人……那里被您湿热地舔过，实在令我羞愧又发软……请您别太勉强自己。」`);
        // CFLAG:310  = 4（变量语义：CFLAG 族，310）
        kojo.舔肛 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.舔肛 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……湿漉漉的舌尖还在打转……随你便吧，我懒得再斥责了。」`);
        // CFLAG:310  = 3（变量语义：CFLAG 族，310）
        kojo.舔肛 = 3;
      } else if (kojo.舔肛 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「住口！别把你的舌头凑到我身后去，简直荒唐透顶！」`);
        // CFLAG:310  = 2（变量语义：CFLAG 族，310）
        kojo.舔肛 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 10) {
    if (kojo.振动宝石 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「哈啊……这枚震颤的宝石一放进来，里面便酥麻得发颤……魔王大人真是深谙折磨之道。」`);
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        era.get(`talent:${target}:85`) == 1
      ) {
        await era.printAndWait(`「唔……魔王大人，这件器物在里面嗡嗡作响，腰都快直不起来了……但我会好好忍住的。」`);
      } else {
        await era.printAndWait(`「那是什么怪东西？！休想拿这种下流器物往我身上放！」`);
      }
      // CFLAG:TARGET:311  = 1（变量语义：CFLAG 族，TARGET:311）
      kojo.振动宝石 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.振动宝石 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「哈啊……宝石在深处震得我腿根发软……魔王大人，若再调强些，我怕是要当场失仪了。」`);
        // CFLAG:311  = 5（变量语义：CFLAG 族，311）
        kojo.振动宝石 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.振动宝石 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${AM}……震动实在太密了，若能稍微放轻些，我才好稳住身姿伺候您。」`);
        // CFLAG:311  = 4（变量语义：CFLAG 族，311）
        kojo.振动宝石 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.振动宝石 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……那阵细密的颤意直往骨头里钻，再不停下我连声音都压不住了。」`);
        // CFLAG:311  = 3（变量语义：CFLAG 族，311）
        kojo.振动宝石 = 3;
      } else if (kojo.振动宝石 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「拿走！把这种震个不停的淫邪玩意儿从我身上拿开！」`);
        // CFLAG:311  = 2（变量语义：CFLAG 族，311）
        kojo.振动宝石 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 11 && era.get(`tequip:${target}:11`)) {
    if (kojo.壶虫 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) == 1) {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「哈啊……竟以活虫开启这副初次之身么……魔王大人的兴致，我定当忍颤领受。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「${AM}……这副身子尚是初次，用这种活虫实在令人胆寒……可若是您的命令，我不会躲。」`);
        } else {
          await era.printAndWait(`「活虫？！你竟想把那种恶心的东西塞进我身体里……休想！快停手！」`);
        }
      } else {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「哈啊……那活物正在里面扭动攀爬……实在太痒了，魔王大人，请您仔细瞧瞧吧。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「唔……${AM}，它在里面缓缓蠕动着……请您握住我的手，好让我稳住心神。」`);
        } else {
          await era.printAndWait(`「唔……！有活物在里面乱钻……太恶心了，立刻把它弄出去！」`);
        }
      }
      // CFLAG:312  = 1（变量语义：CFLAG 族，312）
      kojo.壶虫 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.壶虫 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哈啊……壶虫每挪动一寸，里面便又湿热几分。只要魔王大人看得尽兴，我便甘愿盛着它。」`);
        // CFLAG:312  = 5（变量语义：CFLAG 族，312）
        kojo.壶虫 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.壶虫 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${AM}，虽仍有几分异样难耐，但我已能稳住呼吸。请您放心观赏吧。」`);
        // CFLAG:312  = 4（变量语义：CFLAG 族，312）
        kojo.壶虫 = 4;
      } else if (
        era.get(`abl:${target}:2`) >= 3 &&
        (kojo.壶虫 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……活物紧贴着内壁滑动，身子竟不争气地泛起一阵酥麻……」`);
        // CFLAG:312  = 3（变量语义：CFLAG 族，312）
        kojo.壶虫 = 3;
      } else if (kojo.壶虫 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……那东西又在里面动了，快停下，别再往深处钻了！」`);
        // CFLAG:312  = 2（变量语义：CFLAG 族，312）
        kojo.壶虫 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 11 && ((era.get(`tequip:${target}:11`) || 0) == 0)) {
    if (
      era.get(`talent:${target}:76`) == 1 &&
      (kojo.壶虫着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「哈啊……一将它取出来，里面反倒空落落地发痒……魔王大人，接下来还请亲自填满我吧。」`);
      // CFLAG:372  = 3（变量语义：CFLAG 族，372）
      kojo.壶虫着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) == 1 &&
      (kojo.壶虫着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「呼……多谢${AM}亲手帮我取出，刚才劳您费心了。」`);
      // CFLAG:372  = 2（变量语义：CFLAG 族，372）
      kojo.壶虫着脱 = 2;
    } else if (kojo.壶虫着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「哈啊……总算把那恶心的活物取出来了……这种折磨，绝不能再有下一次！」`);
      // CFLAG:372  = 1（变量语义：CFLAG 族，372）
      kojo.壶虫着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 12) {
    if (kojo.振动杖 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「魔王大人，初次动用这种器具，我已将身子放软了……请按您称心的深浅推入，不必顾忌。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「竟要用这么粗的器具么……容我先缓一口气，我会尽力配合，不叫您扫兴。」`);
      } else {
        await era.printAndWait(`「住手……！拿这种粗鄙玩意往人身上塞，你到底还有没有半点分寸！」`);
      }
      // CFLAG:313  = 1（变量语义：CFLAG 族，313）
      kojo.振动杖 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.振动杖 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${AM}，请握紧杖尾再往深处送些……震得发麻的地方，全仰仗您替我按实了。」`);
        // CFLAG:313  = 5（变量语义：CFLAG 族，313）
        kojo.振动杖 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.振动杖 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……魔王大人，里面被震得发软，连站姿都快稳不住了，还请扶我一把。」`);
        // CFLAG:313  = 4（变量语义：CFLAG 族，313）
        kojo.振动杖 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.振动杖 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「慢、慢一点……再往里顶，我真的要失态叫出来了……」`);
        // CFLAG:313  = 3（变量语义：CFLAG 族，313）
        kojo.振动杖 = 3;
      } else if (kojo.振动杖 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「快拔出去！那种嗡嗡作响的东西，绝不是我该承受的屈辱！」`);
        // CFLAG:313  = 2（变量语义：CFLAG 族，313）
        kojo.振动杖 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 13 && era.get(`tequip:${target}:13`)) {
    if (kojo.肛门虫 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「要将活物放进后庭么……既然是您的兴致，我这就敞开身子承着，请放手施为。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「${AM}……让虫子钻进里面实在难堪，但我不会乱动，只求您别放得太深。」`);
      } else {
        await era.printAndWait(`「别拿那种活物碰我！往人后面塞虫子，你的教养都喂狗了吗！」`);
      }
      // CFLAG:TARGET:314  = 1（变量语义：CFLAG 族，TARGET:314）
      kojo.肛门虫 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.肛门虫 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「啊……它在深处蠕动着，搔得我骨头都酥了……魔王大人，请再多放几只进来伺候您赏玩吧。」`);
        // CFLAG:314  = 6（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 6;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.肛门虫 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……腰自己往您手边贴过去了，真是失礼……可里面痒得难耐，求您别叫它停。」`);
        // CFLAG:314  = 6（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.肛门虫 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「${AM}……它一停下，深处就空落得发痒，我实在忍得辛苦……」`);
        // CFLAG:314  = 5（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.肛门虫 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……请再让它多爬一会儿，我会咬紧牙关，不发出难听的动静。」`);
        // CFLAG:314  = 4（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.肛门虫 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「可恶……明明是男儿身，被虫子在里面搅动，身子却自己发软了……！」`);
        // CFLAG:314  = 3（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 3;
      } else if (kojo.肛门虫 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……冰凉滑腻的触须贴着内壁乱钻，真叫人浑身发毛……」`);
        // CFLAG:314  = 2（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 13 && ((era.get(`tequip:${target}:13`) || 0) == 0)) {
    if (
      era.get(`talent:${target}:76`) == 1 &&
      (kojo.肛门虫着脱 < 4 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「这么快就取出来了么……魔王大人，里面骤然空荡荡的，倒叫人心里发慌，待会儿还请再赐下吧。」`);
      // CFLAG:374  = 4（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 4;
    } else if (
      era.get(`talent:${target}:85`) == 1 &&
      (kojo.肛门虫着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「${AM}，请慢些往外引……取出来时带起的酥麻感，差点让我膝盖一软。」`);
      // CFLAG:374  = 3（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 3;
    } else if (
      era.get(`abl:${target}:3`) >= 3 &&
      (kojo.肛门虫着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「哈啊……总算弄出去了，后头一抽一抽的，连合拢都费劲……」`);
      // CFLAG:374  = 2（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 2;
    } else if (kojo.肛门虫着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「呼……拿远些，别再让我看见那种恶心的东西。」`);
      // CFLAG:374  = 1（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 17 && era.get(`tequip:${target}:17`)) {
    if (kojo.飞机杯 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「您要亲自拿着这只杯子替我纾解么……我这副身子哪敢劳动您大驾，可里面已经烫得发胀了。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「${AM}……用这种器具套上来，实在有失体统，但我既已归顺，便任由您摆布。」`);
      } else {
        await era.printAndWait(`「拿开！把男人的地方塞进这种下流玩意里，你究竟想折辱到什么地步！」`);
      }
      // CFLAG:318  = 1（变量语义：CFLAG 族，318）
      kojo.飞机杯 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.飞机杯 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……软壁绞得这样紧，魔王大人，您故意放慢手劲，是想看我忍不住求饶么……」`);
        // CFLAG:318  = 4（变量语义：CFLAG 族，318）
        kojo.飞机杯 = 4;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.飞机杯 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哈啊……套进来的那一刻差点喘出声，请别再盯着我失态的模样了。」`);
        // CFLAG:318  = 3（变量语义：CFLAG 族，318）
        kojo.飞机杯 = 3;
      } else if (kojo.飞机杯 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「${AM}，请住手！别再压着杯口上下套弄了！」`);
        // CFLAG:318  = 2（变量语义：CFLAG 族，318）
        kojo.飞机杯 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 17 && ((era.get(`tequip:${target}:17`) || 0) == 0)) {
    if (
      era.get(`talent:${target}:76`) == 1 &&
      (kojo.飞机杯着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「魔王大人，取下后还留着热意……若您还未尽兴，随时可以再套上来。」`);
      // CFLAG:378  = 3（变量语义：CFLAG 族，378）
      kojo.飞机杯着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) == 1 &&
      (kojo.飞机杯着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「呼……请把器具交给我擦拭收好吧，这种善后的事本该由随从打理。」`);
      // CFLAG:378  = 2（变量语义：CFLAG 族，378）
      kojo.飞机杯着脱 = 2;
    } else if (kojo.飞机杯着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「唔……终于拿掉了，别再拿那种东西靠近我。」`);
      // CFLAG:378  = 1（变量语义：CFLAG 族，378）
      kojo.飞机杯着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 19 && era.get(`tequip:${target}:19`)) {
    if (kojo.肛珠 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「魔王大人，一整串珠子都要收进去么……请一颗一颗慢慢推，我会把里面放松，全数吞下。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「${AM}，竟要塞进这么多颗……请容我先调整呼吸，免得失态叫您笑话。」`);
      } else {
        await era.printAndWait(`「一串珠子？你疯了吗！休想往那种地方塞这种屈辱的玩意！」`);
      }
      // CFLAG:TARGET:320  = 1（变量语义：CFLAG 族，TARGET:320）
      kojo.肛珠 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.肛珠 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「一颗、两颗……每吞进一颗，深处就热一分，请一直塞到尽头吧。」`);
        // CFLAG:320  = 7（变量语义：CFLAG 族，320）
        kojo.肛珠 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.肛珠 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……腰不自觉跟着您推入的轻重晃动，真是丢尽了体面，可我停不下来……」`);
        // CFLAG:320  = 6（变量语义：CFLAG 族，320）
        kojo.肛珠 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.肛珠 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${AM}……塞满之后连呼吸都沉甸甸的，待会儿抽出来时，请务必缓些。」`);
        // CFLAG:320  = 5（变量语义：CFLAG 族，320）
        kojo.肛珠 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.肛珠 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……抵到最深那颗时，腿根都软了，魔王大人，还请容我扶着您的肩。」`);
        // CFLAG:320  = 4（变量语义：CFLAG 族，320）
        kojo.肛珠 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.肛珠 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「明明身为男儿，后面却被塞进整串珠子还渐渐适应了……真不像话！」`);
        // CFLAG:320  = 3（变量语义：CFLAG 族，320）
        kojo.肛珠 = 3;
      } else if (kojo.肛珠 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……冰凉的圆珠在里面互相磕碰，稍微一动就胀得难受……」`);
        // CFLAG:320  = 2（变量语义：CFLAG 族，320）
        kojo.肛珠 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 19 && ((era.get(`tequip:${target}:19`) || 0) == 0)) {
    if (
      era.get(`talent:${target}:76`) == 1 &&
      (kojo.肛珠着脱 < 4 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「啊、哈啊……一颗颗扯出来时，肠壁都跟着发颤……请收好这串珠子，下次再赐给我吧。」`);
      // CFLAG:379  = 4（变量语义：CFLAG 族，379）
      kojo.肛珠着脱 = 4;
    } else if (
      era.get(`talent:${target}:85`) == 1 &&
      (kojo.肛珠着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「${AM}，请慢些拉……最后那一颗滑出去时，我差点连气都喘不匀。」`);
      // CFLAG:379  = 3（变量语义：CFLAG 族，379）
      kojo.肛珠着脱 = 3;
    } else if (
      era.get(`abl:${target}:3`) >= 3 &&
      (kojo.肛珠着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「唔……拉扯得后头又酸又烫，总算全拔出来了……」`);
      // CFLAG:379  = 2（变量语义：CFLAG 族，379）
      kojo.肛珠着脱 = 2;
    } else if (kojo.肛珠着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「呼……终于结束了，快把那串东西收起来。」`);
      // CFLAG:379  = 1（变量语义：CFLAG 族，379）
      kojo.肛珠着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 20) {
    if (kojo.正常位 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) == 1) {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「魔王大人，纵使这具女体是初次承欢，我也早做好了伺候您的觉悟……请正面看着我，贯穿进来吧。」`);
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          era.get(`abl:${target}:10`) >= 5
        ) {
          await era.printAndWait(`「${AM}……这具身子的第一次，我愿毫无保留地献给您，只是初次承受，还请您稍微轻些。」`);
        } else {
          await era.printAndWait(`「滚开！我原本可是堂堂男儿，凭什么要躺在这里被你像女人一样占有！」`);
        }
      } else {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「正面相向才好伺候得周全……请压下来吧，我会把腿分得更开些。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「唔……${AM}，您离得这样近，连我耳根发烫都瞒不过您了。」`);
        } else {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「唔……被你这样正面压着贯入，真是奇耻大辱……」`);
        }
      }
      // CFLAG:321  = 1（变量语义：CFLAG 族，321）
      kojo.正常位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.正常位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${AM}，请再往深处顶些……我正合着您的起落迎上去，这样伺候可还令您称心？」`);
        // CFLAG:321  = 6（变量语义：CFLAG 族，321）
        kojo.正常位 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.正常位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人，正面看着您的脸，身子就止不住发软……请别笑话我这副失态的模样。」`);
        // CFLAG:321  = 5（变量语义：CFLAG 族，321）
        kojo.正常位 = 5;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (kojo.正常位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……都顶到最里面了，偏偏腿一点力气也使不上，连躲都躲不开……」`);
        // CFLAG:321  = 4（变量语义：CFLAG 族，321）
        kojo.正常位 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.正常位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「别一直盯着我的脸……摆出这副狼狈样子，我自己都看不过眼。」`);
        // CFLAG:321  = 3（变量语义：CFLAG 族，321）
        kojo.正常位 = 3;
      } else if (kojo.正常位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……别压得这么死，放手！」`);
        // CFLAG:321  = 2（变量语义：CFLAG 族，321）
        kojo.正常位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 21) {
    if (kojo.背后位 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) == 1) {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「初次便要我伏低身子从背后承接么……也好，请扶稳我的腰，尽情享用吧。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「${AM}……初次就背对着您，我看不见您的神色，心里难免发慌，还请轻些。」`);
        } else {
          await era.printAndWait(`「放开我的腰！让我像牲畜一样趴着受辱，你休想得逞！」`);
        }
      } else {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「魔王大人，背对着您反倒不必端着脸面了……腰已经塌下去了，请您随意。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「唔……${AM}，从背后贴上来这样灼热，您还在我耳边吗？」`);
        } else {
          await era.printAndWait(`「连脸都不让看，就这么从后面按住……真是毫无礼数！」`);
        }
      }
      // CFLAG:322  = 1（变量语义：CFLAG 族，322）
      kojo.背后位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.背后位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「哈啊……腰被您按得死紧，里面却越顶越热……请再用力些贯穿我吧。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「啊……顶得太深了，连声音都变了调……魔王大人，请别松手，继续吧。」`);
        } else {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「请再狠些也无妨……您从背后撞进来时，我整个人都在发酥。」`);
        }
        // CFLAG:322  = 6（变量语义：CFLAG 族，322）
        kojo.背后位 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.背后位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「唔……明明看不见您的脸，腰却不听使唤地往后送，魔王大人，我实在太失礼了。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「啊……请别停下，背靠着您的胸膛，我反倒安心些。」`);
        } else {
          await era.printAndWait(`「唔……看不见您，感官全聚在深处了，每一下撞击都让我喘不过气。」`);
        }
        // CFLAG:322  = 5（变量语义：CFLAG 族，322）
        kojo.背后位 = 5;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (kojo.背后位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……腰被按成这个弧度，连头都抬不起来，腿也快撑不住了……」`);
        // CFLAG:322  = 4（变量语义：CFLAG 族，322）
        kojo.背后位 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.背后位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「背后全是你的重量……压得人喘不过气，还不快些结束！」`);
        // CFLAG:322  = 3（变量语义：CFLAG 族，322）
        kojo.背后位 = 3;
      } else if (kojo.背后位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……别按着我的背不放……」`);

        // CFLAG:322  = 2（变量语义：CFLAG 族，322）
        kojo.背后位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 22) {
    if (kojo.对面座位 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) == 1) {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「魔王大人，要我亲自坐上去承接初次么……请坐稳了，我会慢慢落下去，把您全数含紧。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「${AM}……请让我自己扶着您的肩坐下去吧，初次如此亲近，我怕手脚失措。」`);
        } else {
          await era.printAndWait(`「让我自己坐上去？你把这具原本是男儿的身子当成什么了，休想！」`);
        }
      } else {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「面对面贴着您坐下，连心跳都瞒不住了……请托住我的腰，让我好好伺候您。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「唔……${AM}，这个高度腿根发软，还请您稍微扶着我些。」`);
        } else {
          await era.printAndWait(`「别拉我的手……要坐我自己会稳住，不劳你动手动脚！」`);
        }
      }
      // CFLAG:323  = 1（变量语义：CFLAG 族，323）
      kojo.对面座位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.对面座位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「啊……坐到底了，深处被您顶得又酸又胀……魔王大人，请抱着我再往上耸一耸吧。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「哈啊……自己摇着腰讨您欢心，说出去实在有辱门风，可我就是停不下来……」`);
        } else {
          await era.printAndWait(`「贴得这样近，您每喘一口气，我里面就跟着收紧一分……」`);
        }
        // CFLAG:323  = 6（变量语义：CFLAG 族，323）
        kojo.对面座位 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.对面座位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「唔……魔王大人，顶到最深处了，让我靠在您肩头缓一口气吧。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「啊……请抱紧我，腿已经使不上劲了。」`);
        } else {
          await era.printAndWait(`「唔……明明是自己坐着，却像被您稳稳钉在怀里，半步也离不开。」`);
        }
        // CFLAG:323  = 5（变量语义：CFLAG 族，323）
        kojo.对面座位 = 5;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (kojo.对面座位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……膝盖发软撑不住了，身子不由自主地往下沉……」`);
        // CFLAG:323  = 4（变量语义：CFLAG 族，323）
        kojo.对面座位 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.对面座位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……贴得太近了，别这样抱着不放。」`);
        // CFLAG:323  = 3（变量语义：CFLAG 族，323）
        kojo.对面座位 = 3;
      } else if (kojo.对面座位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「别碰我的腰，我自己稳得住……」`);
        // CFLAG:323  = 2（变量语义：CFLAG 族，323）
        kojo.对面座位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 23) {
    if (kojo.背面座位 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) == 1) {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「魔王大人，要我背靠您怀里承接初次么……也好，请扣住我的腰，任由我慢慢吞下去吧。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「${AM}……背对着您坐下去，我看不见您的神情，只求您出声指引，免得伺候不周。」`);
        } else {
          await era.printAndWait(`「背对着坐在你腿上……！别拿这种下作姿势折辱人！」`);
        }
      } else {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「后背整个交给您靠着，连失态的表情也能藏起来……请尽情往上顶吧。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「唔……魔王大人，这个角度进得好深，容我抓紧您的手腕稳一稳。」`);
        } else {
          await era.printAndWait(`「我自己能坐稳，不必你从背后把人箍得这么紧！」`);
        }
      }
      // CFLAG:324  = 1（变量语义：CFLAG 族，324）
      kojo.背面座位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.背面座位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「哈啊……看不见您的脸，只能听着您贴在耳边的喘息，里面早就软成一滩水了……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「啊……太深了，顶得小腹都在发酸……请别停，就这样抱着我动吧。」`);
        } else {
          await era.printAndWait(`「唔……魔王大人，您的手顺着腰揉上来，我连端正坐姿都装不下去了。」`);
        }
        // CFLAG:324  = 6（变量语义：CFLAG 族，324）
        kojo.背面座位 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.背面座位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「唔……腰已经不听使唤，只能顺着您的力气起伏了。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「啊……背贴着您的胸口，热得我耳根都在发烫。」`);
        } else {
          await era.printAndWait(`「唔……虽然背对着您，可只要您一动，我就怎么也停不下来。」`);
        }
        // CFLAG:324  = 5（变量语义：CFLAG 族，324）
        kojo.背面座位 = 5;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (kojo.背面座位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……指节抓着你的膝盖都发白了，别再往上顶了……」`);
        // CFLAG:324  = 4（变量语义：CFLAG 族，324）
        kojo.背面座位 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.背面座位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……背后热得厉害，别靠这么近。」`);
        // CFLAG:324  = 3（变量语义：CFLAG 族，324）
        kojo.背面座位 = 3;
      } else if (kojo.背面座位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「……放开腰，你压得太重了。」`);
        // CFLAG:324  = 2（变量语义：CFLAG 族，324）
        kojo.背面座位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 26) {
    if (kojo.正常位肛交 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「魔王大人，您想正面要我的后庭么……我已经准备好了，请慢慢推开那里，彻底占有我吧。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「${AM}……后面还是头一回承接，实在紧涩难耐，还请您务必缓些进去。」`);
      } else {
        await era.printAndWait(`「你竟想碰那种地方……！住手，休想拿我当玩物！」`);
      }
      // CFLAG:TARGET:327  = 1（变量语义：CFLAG 族，TARGET:327）
      kojo.正常位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.正常位肛交 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「啊……进到那么深的地方了，后庭全被您填满的感觉，真是叫人上瘾……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「唔……请再往里挤深些，里面正一缩一缩地咬着您不放呢。」`);
        } else {
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「哈啊……不行了，后面被撑得又胀又热，连脚趾都蜷起来了……」`);
        }
        // CFLAG:327  = 7（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.正常位肛交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人，请别客气，尽管按着我的腿往里进吧，我受得住。」`);
        // CFLAG:327  = 6（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.正常位肛交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「唔……这个角度正好抵在最敏感的那一点，呼吸都乱了。」`);
        } else {
          await era.printAndWait(`「${AM}……请进到最深处吧，那里早就记熟您的形状了。」`);
        }
        // CFLAG:327  = 5（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.正常位肛交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人，腰际都发麻了，我正屏息配合您的起落，绝不会乱了章法。」`);
        // CFLAG:327  = 4（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.正常位肛交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……真是见鬼，明明该觉得羞耻，后面却自己松开含上去了……」`);
        // CFLAG:327  = 3（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 3;
      } else if (kojo.正常位肛交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……慢点，别这么蛮横地往里硬挤！」`);
        // CFLAG:327  = 2（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 27) {
    if (kojo.背后位肛交 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「从背后开拓后庭，您果然最懂如何让人彻底屈服……腰已塌好了，请享用吧。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「${AM}……初次用后面还要背对着您，我心里没底，请握住我的手好吗？」`);
      } else {
        await era.printAndWait(`「趴着被你从后面……！你连最后一点体面都不肯留给我吗！」`);
      }
      // CFLAG:TARGET:328  = 1（变量语义：CFLAG 族，TARGET:328）
      kojo.背后位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「啊……明明看不见您的脸，被您从背后撞进深处，还是没忍住叫出了声。」`);
        } else {
          await era.printAndWait(`「唔……魔王大人，请稍微慢一点，后庭被顶得太深，我快撑不住跪姿了。」`);
        }
        // CFLAG:328  = 5（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.背后位肛交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「腰被您按着，我只能老老实实抬高臀部迎合您了。」`);
        // CFLAG:328  = 4（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……里面全被撑开了，每顶一下都直冲头皮……」`);
        // CFLAG:328  = 3（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 3;
      } else if (kojo.背后位肛交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……痛！别那么粗鲁地往里撞！」`);
        // CFLAG:328  = 2（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 28) {
    if (kojo.对面座位肛交 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「魔王大人，要我面对面坐在您身上，亲手用后面吞进去么……遵命，这就为您吞到底。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「${AM}……正面坐着被贯入后面，实在叫我羞得无地自容，可既然您吩咐了，我便试着坐稳。」`);
      } else {
        await era.printAndWait(`「要我面对面自己把后面按下去？别开玩笑了，这种丑事我绝不做！」`);
      }
      // CFLAG:TARGET:329  = 1（变量语义：CFLAG 族，TARGET:329）
      kojo.对面座位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.对面座位肛交 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「啊……顶得太深了，连小腹里都滚烫发胀……请托着我再颠几下吧。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「唔……魔王大人，您故意往上顶着磨，我里面都快化开了，别再逗弄我了。」`);
        } else {
          await era.printAndWait(`「哈啊……腿根本撑不住，只能整个人挂在您身上，任由后面把您咬紧……」`);
        }
        // CFLAG:329  = 7（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.对面座位肛交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「请坐稳了，我自己慢慢沉下去，定会让您舒坦。」`);
        // CFLAG:329  = 6（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.对面座位肛交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……魔王大人，坐着用后面承接，深得我连腰都直不起来了。」`);
        } else {
          await era.printAndWait(`「${AM}……请坐稳，我自己掌着深浅起伏，不会乱了分寸。」`);
        }
        // CFLAG:329  = 5（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.对面座位肛交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「腰际一直在抖，我只能靠着您的肩慢慢吐气。」`);
        // CFLAG:329  = 4（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.对面座位肛交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……后头热得发慌，腿一软就自己往下吞进去了……」`);
        // CFLAG:329  = 3（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 3;
      } else if (kojo.对面座位肛交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……进得太深了，先停一下！」`);
        // CFLAG:329  = 2（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 29) {
    if (kojo.背面座位肛交 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「魔王大人，背对着坐上去用后面含住您么……请扶住我的腰，让我慢慢把您全收进去。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「${AM}……背对着用后面承接，既看不见您的脸，又难把握深浅，还请您多费心扶着。」`);
      } else {
        await era.printAndWait(`「背对着把自己按下去……！休想让我摆出这么难看的姿势！」`);
      }
      // CFLAG:TARGET:330  = 1（变量语义：CFLAG 族，TARGET:330）
      kojo.背面座位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背面座位肛交 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「啊……这个角度直直凿进最深处，连喉咙里都溢出了羞人的声音……别停。」`);
        } else {
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「唔……魔王大人，请慢些往里顶，再快我就要在您怀里彻底泄力了。」`);
        }
        // CFLAG:330  = 7（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.背面座位肛交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「背对着您正好藏住这张泛红的脸……请随心意摆弄我的腰吧。」`);
        // CFLAG:330  = 6（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背面座位肛交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「唔……魔王大人，坐着被您从下往上顶，膝盖一直打滑，只能靠在您胸口了。」`);
        } else {
          await era.printAndWait(`「${AM}……请稍微挺起腰些，我从背后自己寻准位置坐稳。」`);
        }
        // CFLAG:330  = 5（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.背面座位肛交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「腰在发抖，我只能听着您贴近耳畔的呼吸稳住心神。」`);
        // CFLAG:330  = 4（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背面座位肛交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……后庭烫得厉害，才刚抵住口子，自己就软着含上去了……」`);
        // CFLAG:330  = 3（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 3;
      } else if (kojo.背面座位肛交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……够深了，别再往下按了！」`);
        // CFLAG:330  = 2（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 30) {
    if (kojo.手淫 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「魔王大人，请交给我这双手吧……指节轻重我都记着，定会细细替您纾解出来。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「${AM}……初次用手侍奉，动作若有生疏怠慢之处，还请您随时指点。」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「唔……按规矩替你用手纾解便是，只是被你一直盯着手看，指尖难免发僵。」`);
      } else {
        await era.printAndWait(`「要我用手碰那种地方……！你别得寸进尺！」`);
      }
      // CFLAG:TARGET:331  = 1（变量语义：CFLAG 族，TARGET:331）
      kojo.手淫 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「您看，溢出来的热液把我整只手都润湿了……顺着指缝滑起来，更合您心意吧？」`);
        } else {
          await era.printAndWait(`「哈啊……光是用手替您套弄，闻着这股热味，我自己腰间都跟着发软了……」`);
        }
        // CFLAG:331  = 6（变量语义：CFLAG 族，331）
        kojo.手淫 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.手淫 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「唔……魔王大人，手心全被您弄湿了，请别一直盯着看，我会更手忙脚乱的。」`);
        } else {
          await era.printAndWait(`「掌心里的跳动越来越急了……请尽管交给我，我不会松手的。」`);
        }
        // CFLAG:331  = 5（变量语义：CFLAG 族，331）
        kojo.手淫 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「${AM}……这般轻重可还合适？请再稍候片刻，我这就加快些。」`);
        // CFLAG:331  = 4（变量语义：CFLAG 族，331）
        kojo.手淫 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……掌心烫得厉害，手上的动作不知不觉就顺着你的喘息快起来了……」`);
        // CFLAG:331  = 3（变量语义：CFLAG 族，331）
        kojo.手淫 = 3;
      } else if (kojo.手淫 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……别催，我在动了。」`);
        // CFLAG:331  = 2（变量语义：CFLAG 族，331）
        kojo.手淫 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 31) {
    const rod_mode = player_rod_mode();
    if (rod_mode === 'female') {
      if (kojo.口交_奴 == 0) {
        mark_first_played();
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「魔王大人，跪在您膝前以唇舌侍奉，正是随从的本分……请分开双腿吧，我会用舌尖仔细伺候您的秘处。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「${AM}……初次如此贴近为您舔舐，我难免紧张，若是力道不妥，请务必责罚。」`);
        } else if (era.get(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`「唔……跪着舔舐便是，头一回做这种事，若弄得不舒坦别怪我生疏。」`);
        } else {
          await era.printAndWait(`「要我跪在地上用嘴伺候你的下身？休想！我宁可挨打也不做这等贱事！」`);
        }
        kojo.口交_奴 = 1;
        return 0;
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          era.get(`abl:${target}:16`) >= 5 &&
          (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「唔嗯……舌尖探到最深处了，您正轻轻发颤呢……请再放松些。」`);
          kojo.口交_奴 = 6;
        } else if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「唔……光是嗅着这股湿热气息便几乎喘不过气，可一想到能让魔王大人快活，舌尖便停不下来。」`);
          kojo.口交_奴 = 5;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          era.get(`abl:${target}:16`) >= 5 &&
          (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.print(`「${AM}……请不必拘谨，只管把重心靠过来便是。」`);
          await era.printAndWait(`「唔嗯……唇齿间全是您的甜腻，我会替您舔舐得干干净净的。」`);
          kojo.口交_奴 = 4;
        } else if (
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.口交_奴 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.print(`「贴紧了……舌头会照着你的意思动，别按着我的后脑勺。」`);
          await era.printAndWait(`「唔……呼吸全被腿间的热意堵住了，只能任由你压着脸颊……」`);
          kojo.口交_奴 = 3;
        } else if (kojo.口交_奴 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「唔……喘不过气了，别把我的脸压这么紧！」`);
          kojo.口交_奴 = 2;
        }
        return 0;
      }
    }
    if (rod_mode === 'dildo') {
      if (kojo.口交_奴 == 0) {
        mark_first_played();
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「魔王大人，即便您腰间佩着假阳具，跪在膝前以口侍奉亦是随从本分……请送进来吧，我会用舌尖仔细伺候的。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「${AM}……初次用嘴侍奉这类器具，我难免生疏，若有不周之处，请务必责罚。」`);
        } else if (era.get(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`「唔……跪着含住这件假阳具便是，头一回应付这种道具，别怪我动作生硬。」`);
        } else {
          await era.printAndWait(`「要我跪在地上含一根假道具？休想！我宁可挨打也不受这等折辱！」`);
        }
        kojo.口交_奴 = 1;
        return 0;
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          era.get(`abl:${target}:16`) >= 5 &&
          (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「唔嗯……将整件器具含到最深处了，绑带随您腰身一并牵动着呢……请再往里送些。」`);
          kojo.口交_奴 = 6;
        } else if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「唔……这件假阳具又硬又滑，含满几乎喘不过气，可一想到能让魔王大人快活，舌尖便停不下来。」`);
          kojo.口交_奴 = 5;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          era.get(`abl:${target}:16`) >= 5 &&
          (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.print(`「${AM}……请再送深些也无妨，这器具的硬度我忍得住。」`);
          await era.printAndWait(`「唔嗯……我会把这件器具从头到尾舔舐得温热湿润的。」`);
          kojo.口交_奴 = 4;
        } else if (
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.口交_奴 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.print(`「含稳了……舌头会照着你的意思绕着道具动，别按着我的后脑勺。」`);
          await era.printAndWait(`「唔……牙关早就酸了，只能张大嘴任由你拿道具往里送……」`);
          kojo.口交_奴 = 3;
        } else if (kojo.口交_奴 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「唔……硬邦邦的呛得慌，别顶这么深！」`);
          kojo.口交_奴 = 2;
        }
        return 0;
      }
    }
    if (kojo.口交_奴 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「魔王大人，跪在您膝前以口侍奉，正是随从的本分……请放进来吧，我会用舌尖仔细伺候的。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「${AM}……初次用嘴侍奉，我难免紧张，若是牙齿不慎磕碰到了，请务必责罚。」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「唔……跪着含进去便是，头一回做这种事，若磕着了别怪我生疏。」`);
      } else {
        await era.printAndWait(`「要我跪在地上用嘴伺候你？休想！我宁可挨打也不做这等贱事！」`);
      }
      // CFLAG:TARGET:332  = 1（变量语义：CFLAG 族，TARGET:332）
      kojo.口交_奴 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「唔嗯……含到喉头最深处了，咽喉正紧紧裹着您呢……请再往里送些。」`);
        // CFLAG:332  = 6（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 6;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……光是含满整根便几乎喘不过气，可一想到能让魔王大人快活，舌尖便停不下来。」`);
        // CFLAG:332  = 5（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.print(`「${AM}……请再深些也无妨，我忍得住。」`);
        await era.printAndWait(`「唔嗯……嘴里全是您的味道，我会替您舔舐得干干净净的。」`);
        // CFLAG:332  = 4（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.口交_奴 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.print(`「含稳了……舌头会照着你的意思动，别按着我的后脑勺。」`);
        await era.printAndWait(`「唔……牙关早就咬不住了，只能张大嘴任由你往里送……」`);
        // CFLAG:332  = 3（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 3;
      } else if (kojo.口交_奴 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……呛得慌，别顶这么深！」`);
        // CFLAG:332  = 2（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 32) {
    const rod_mode = player_rod_mode();
    if (rod_mode === 'female') {
      if (kojo.乳交 == 0) {
        mark_first_played();
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「魔王大人，您想用我这双胸脯贴紧您腿间磨蹭纾解么……我这就拢紧贴上去，请您尽情俯身磨合吧。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「${AM}……这胸口本非我所愿长成，可若能借它贴着您让您舒坦些，我愿为您托起迎上去。」`);
        } else if (era.get(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「唔……头一回用胸口贴着女子私处做这种事，怎么摆姿势都觉得别扭……」`);
        } else {
          await era.printAndWait(`「要我拿这副胸口贴上去磨蹭……！别拿这具被改造的身子羞辱我！」`);
        }
        kojo.乳交 = 1;
        return 0;
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          era.get(`abl:${target}:16`) >= 5 &&
          (kojo.口交_奴 <= 5 || game.kojo.口上开关 == 2)
        ) {
          if (rand_n(2) == 0) {
            await era.printAndWait(`「哈啊……被您湿热的秘处磨得胸口发颤，请再压实些贴紧吧，我托得住。」`);
          } else {
            await era.printAndWait(`「魔王大人，滑腻的蜜液全涂在胸缝间了……这样顺滑地上下推磨，您可满意？」`);
          }
          kojo.乳交 = 6;
        } else if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.口交_奴 <= 4 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「唔……双手托着胸脯紧贴伺候，虽然羞耻得紧，可听见魔王大人喘气，心里竟生出几分欢喜。」`);
          kojo.乳交 = 5;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          era.get(`abl:${target}:16`) >= 5 &&
          (kojo.乳交 <= 3 || game.kojo.口上开关 == 2)
        ) {
          if (rand_n(2) == 0) {
            await era.printAndWait(`「${AM}……请随意磨蹭，我会一直为您托紧胸口，绝不松手。」`);
          } else {
            await era.printAndWait(`「唔……多磨一会儿也无妨，只要您舒坦，这点酸胀我忍得住。」`);
          }
          kojo.乳交 = 4;
        } else if (
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.乳交 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「唔……胸口被蹭得又湿又热，连呼吸都跟着乱了。」`);
          kojo.乳交 = 3;
        } else if (kojo.乳交 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「唔……贴紧了便是，别把腰压得这么低！」`);
          kojo.乳交 = 2;
        }
        return 0;
      }
    }
    if (rod_mode === 'dildo') {
      if (kojo.乳交 == 0) {
        mark_first_played();
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「魔王大人，您想用我这双胸脯夹住腰间的假阳具纾解么……我这就拢紧贴上去，请您尽情在中间抽动吧。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「${AM}……这胸口本非我所愿长成，可若能夹住这件器具让您舒坦些，我愿为您托起夹紧。」`);
        } else if (era.get(`abl:${target}:16`) >= 3) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「唔……头一回用胸口夹一根假阳具，怎么摆姿势都觉得别扭……」`);
        } else {
          await era.printAndWait(`「用胸口夹一根假道具……！别拿这副被改造的身子羞辱我！」`);
        }
        kojo.乳交 = 1;
        return 0;
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          era.get(`abl:${target}:16`) >= 5 &&
          (kojo.口交_奴 <= 5 || game.kojo.口上开关 == 2)
        ) {
          if (rand_n(2) == 0) {
            await era.printAndWait(`「哈啊……被这根光滑的假阳具磨得胸口发颤，请再用力些在中间推挤吧，我托得住。」`);
          } else {
            await era.printAndWait(`「魔王大人，涂了润滑液的器具在胸缝间格外顺滑……这样上下推挤，您可满意？」`);
          }
          kojo.乳交 = 6;
        } else if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.口交_奴 <= 4 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「唔……双手托着胸脯夹紧这件道具伺候，虽然羞耻得紧，可听见魔王大人喘气，心里竟生出几分欢喜。」`);
          kojo.乳交 = 5;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          era.get(`abl:${target}:16`) >= 5 &&
          (kojo.乳交 <= 3 || game.kojo.口上开关 == 2)
        ) {
          if (rand_n(2) == 0) {
            await era.printAndWait(`「${AM}……请随意抽动腰身，我会一直替您夹紧这根假阳具，绝不松手。」`);
          } else {
            await era.printAndWait(`「唔……器具虽偏硬，多磨一会儿也无妨，只要您舒坦，这点酸胀我忍得住。」`);
          }
          kojo.乳交 = 4;
        } else if (
          era.get(`abl:${target}:16`) >= 3 &&
          (kojo.乳交 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「唔……胸口被硬挺的器具磨得又烫又麻，连呼吸都跟着乱了。」`);
          kojo.乳交 = 3;
        } else if (kojo.乳交 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「唔……夹紧了，别拿这根假阳具老往我脸前凑！」`);
          kojo.乳交 = 2;
        }
        return 0;
      }
    }
    if (kojo.乳交 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「魔王大人，您想用我这双胸脯夹住纾解么……我这就拢紧贴上去，请您尽情在中间抽送吧。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「${AM}……这胸口本非我所愿长成，可若能借它让您舒坦些，我愿为您托起夹紧。」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「唔……头一回用胸口替人做这种事，怎么摆姿势都觉得别扭……」`);
      } else {
        await era.printAndWait(`「用胸口夹那种东西……！别拿这副被改造的身子羞辱我！」`);
      }
      // CFLAG:TARGET:333  = 1（变量语义：CFLAG 族，TARGET:333）
      kojo.乳交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.口交_奴 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「哈啊……被您滚烫的柱身磨得胸口发颤，请再用力些夹进去吧，我托得住。」`);
        } else {
          await era.printAndWait(`「魔王大人，滑腻的液体全涂在胸缝间了……这样顺滑地上下推挤，您可满意？」`);
        }
        // CFLAG:333  = 6（变量语义：CFLAG 族，333）
        kojo.乳交 = 6;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.口交_奴 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……双手托着胸脯夹紧伺候，虽然羞耻得紧，可听见魔王大人喘气，心里竟生出几分欢喜。」`);
        // CFLAG:333  = 5（变量语义：CFLAG 族，333）
        kojo.乳交 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.乳交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「${AM}……请随意抽送，我会一直替您夹紧，绝不松手。」`);
        } else {
          await era.printAndWait(`「唔……多磨一会儿也无妨，只要您舒坦，这点酸胀我忍得住。」`);
        }
        // CFLAG:333  = 4（变量语义：CFLAG 族，333）
        kojo.乳交 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.乳交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「唔……胸口被磨得又烫又麻，连呼吸都跟着乱了。」`);
        // CFLAG:333  = 3（变量语义：CFLAG 族，333）
        kojo.乳交 = 3;
      } else if (kojo.乳交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……夹紧了，别老往我脸前凑！」`);
        // CFLAG:333  = 2（变量语义：CFLAG 族，333）
        kojo.乳交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 33) {
    if (kojo.股间性交 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「魔王大人，想借腿间夹紧摩擦么……大腿内侧我已经润湿了，请您尽情在中间滑动吧。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「${AM}……请让我并拢双腿替您承着，动作若有生涩，还请您扶着我的腰引一引。」`);
      } else {
        await era.printAndWait(`「别把那种东西往我腿缝里塞！你把我当成什么下贱货色了！」`);
      }
      // CFLAG:TARGET:334  = 1（变量语义：CFLAG 族，TARGET:334）
      kojo.股间性交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`talent:${target}:0`) == 1 &&
        (kojo.股间性交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「就算留着初次，腿间也能将您夹得严丝合缝……请再贴紧些磨吧，连我都快受不住了。」`);
        // CFLAG:334  = 6（变量语义：CFLAG 族，334）
        kojo.股间性交 = 6;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.股间性交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哈啊……大腿内侧全被您磨得又湿又烫，魔王大人，再蹭下去，我怕是要忍不住求您直接进来了。」`);
        // CFLAG:334  = 5（变量语义：CFLAG 族，334）
        kojo.股间性交 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`talent:${target}:0`) == 1 &&
        (kojo.股间性交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${AM}……请别磨得这样急，腿根发酸了。」`);
        await era.printAndWait(`「唔……若您快忍不住了，请直接纾解在腿间吧，我替您接住。」`);
        // CFLAG:334  = 4（变量语义：CFLAG 族，334）
        kojo.股间性交 = 4;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.股间性交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「大腿内侧全是您留下的湿热痕迹。」`);
        await era.printAndWait(`「夹好了……请您安心享用，我不会松劲的。」`);
        // CFLAG:334  = 3（变量语义：CFLAG 族，334）
        kojo.股间性交 = 3;
      } else if (kojo.股间性交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……夹紧了，快些了事吧。」`);
        // CFLAG:334  = 2（变量语义：CFLAG 族，334）
        kojo.股间性交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 34) {
    if (kojo.骑乘位 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) == 1) {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「魔王大人，初次便由我跨坐上来主动伺候么……请仰躺着别动，我这就一点点坐下去含紧您。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「${AM}……初次就由我自己在上面动，实在生疏得紧，若失了分寸，还请您扶稳我的腰。」`);
        } else {
          await era.printAndWait(`「要我自己跨坐上去动……！别做梦了，我绝不自甘下贱！」`);
        }
      } else {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「由我居上伺候最是方便……请好好看着我为您起伏的模样吧。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「唔……魔王大人，自己动起腰来，连喘息都藏不住，实在叫人羞赧。」`);
        } else {
          await era.printAndWait(`「我自己来……你别乱动，免得弄伤了我。」`);
        }
      }
      // CFLAG:TARGET:335  = 1（变量语义：CFLAG 族，TARGET:335）
      kojo.骑乘位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.骑乘位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「啊……自己摇着腰把您往深处吞，这副模样真是放浪，可魔王大人，您不是最爱看我这样么……」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「唔……快慢深浅都由我来伺候，您只需仰着身子享用便好。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「哈啊……请先别急着往上顶，让我自己再坐深一寸，把您全数吞进去……」`);
        } else {
          await era.printAndWait(`「啊……腰自己晃得停不下来，连我听着这水声都脸热，可深处还是不够……」`);
        }
        // CFLAG:335  = 6（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.骑乘位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.print(`「${AM}……请看着我，我会尽力伺候周全。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「唔……魔王大人，我按着您的喘息慢慢起伏，这样可还称心？」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「请再稍候片刻，等我缓过这阵酥麻，马上再动起来。」`);
        } else {
          await era.printAndWait(`「唔……坐到底了，魔王大人，里面被您撑得满满当当的。」`);
        }
        // CFLAG:335  = 5（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 5;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (kojo.骑乘位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「${AM}……请让我自己掌着快慢，我会尽量坐稳的。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「唔……明明是自己动起来的，可里面越磨越烫，真怨不得旁人……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「哈啊……腰快撑不住了，腿根直发软……」`);
        } else {
          await era.printAndWait(`「唔……腰抖成这副样子，也只能咬着牙自己撑下去了。」`);
        }
        // CFLAG:335  = 4（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.骑乘位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.print(`「唔……咬紧牙关，绝不喊出声。」`);
        await era.printAndWait(`「哈……别、别突然往上顶……」`);
        // CFLAG:335  = 3（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 3;
      } else if (kojo.骑乘位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……我自己动就是了，手拿开！」`);
        // CFLAG:335  = 2（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 35) {
    if (kojo.全身擦洗 == 0 && allow_legacy_resist_first(target)) {
      if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「擦洗身子……？这种琐事我向来亲力亲为，不必劳你动手。」`);
      } else {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「别拿那块湿布乱蹭！我又不是三岁稚童，用不着你来擦洗！」`);
      }
      // CFLAG:TARGET:336  = 1（变量语义：CFLAG 族，TARGET:336）
      kojo.全身擦洗 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.全身擦洗 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哈啊……湿布每擦过一处，我都忍不住往您手心贴……不如让我用身子替您细细擦净吧。」`);
        // CFLAG:336  = 5（变量语义：CFLAG 族，336）
        kojo.全身擦洗 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.全身擦洗 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${AM}……多谢照拂，若您不嫌弃，请把布交给我，让我来替您擦洗肩背。」`);
        // CFLAG:336  = 4（变量语义：CFLAG 族，336）
        kojo.全身擦洗 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.全身擦洗 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……水明明是温的，可布角擦过腰侧时，偏偏叫人浑身发烫。」`);
        // CFLAG:336  = 3（变量语义：CFLAG 族，336）
        kojo.全身擦洗 = 3;
      } else if (kojo.全身擦洗 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……我自己洗惯了，被你这样从头到脚擦一遍，实在别扭得紧。」`);
        // CFLAG:336  = 2（变量语义：CFLAG 族，336）
        kojo.全身擦洗 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 36) {
    if (kojo.骑乘位肛交 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「魔王大人，要我跨坐上来，亲手用后庭含住您么……乐意效劳，这就慢慢沉下去吞没您。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「${AM}……请容我自己慢慢往下坐，后面那里紧得很，我怕一下坐深了会失态。」`);
      } else {
        await era.printAndWait(`「自己坐上去还用后面……！你的无耻简直没有底线！」`);
      }
      // CFLAG:TARGET:337  = 1（变量语义：CFLAG 族，TARGET:337）
      kojo.骑乘位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.骑乘位肛交 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「啊……全吃进去了，直直顶到腹腔深处……请扶着我的腰一起动吧。」`);
        } else {
          await era.printAndWait(`「唔……魔王大人，您一往上顶，我后面就自己绞紧了，这般失态真是让您见笑。」`);
        }
        // CFLAG:337  = 7（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.骑乘位肛交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「请安心躺着，后庭已彻底放松，由我来替您起落伺候。」`);
        // CFLAG:337  = 6（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.骑乘位肛交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「唔……魔王大人，那里早就被您调教得服服帖帖，坐下去竟顺滑得很。」`);
        } else {
          await era.printAndWait(`「${AM}……请看着我，我会自己坐稳，不让腰晃乱了。」`);
        }
        // CFLAG:337  = 5（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.骑乘位肛交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……里面全被撑开了，每动一下都热得发慌。」`);
        // CFLAG:337  = 4（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.骑乘位肛交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……总算全坐进去了，后头胀得连气都喘不匀……」`);
        // CFLAG:337  = 3（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 3;
      } else if (kojo.骑乘位肛交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……别往上顶，我自己稳住！」`);
        // CFLAG:337  = 2（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 37) {
    if (kojo.肛门侍奉 == 0 && allow_legacy_resist_first(target)) {
      if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「要我把后面主动送上去伺候……？这种事，我以前连想都没敢想过。」`);
      } else {
        await era.printAndWait(`「休想！竟要我自己把那种地方凑到你手边，简直荒唐透顶！」`);
      }
      // CFLAG:TARGET:338  = 1（变量语义：CFLAG 族，TARGET:338）
      kojo.肛门侍奉 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.肛门侍奉 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人，您指尖才刚凑近，后面就自己张合着迎上去了……请尽管往深处探吧，这里随时恭候。」`);
        // CFLAG:338  = 5（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.肛门侍奉 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.print(`「${AM}……请随您的心意探进来吧，我会乖乖撑开身子，绝不闪躲。」`);
        // CFLAG:338  = 4（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.肛门侍奉 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……那里早被你摸熟了，稍微按一按就自己发软。」`);
        // CFLAG:338  = 3（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 3;
      } else if (kojo.肛门侍奉 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……我自己摆好姿势便是，不必你再动手拉扯。」`);
        // CFLAG:338  = 2（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 40) {
    if (kojo.打屁股 == 0 && allow_legacy_resist_first(target)) {
      await era.printAndWait(`「打屁股……！你把我当成不懂规矩的顽童教训吗！住手！」`);
      // CFLAG:TARGET:341  = 1（变量语义：CFLAG 族，TARGET:341）
      kojo.打屁股 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.打屁股 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「啊……掌风落下来又辣又烫，可里面却跟着一阵发紧……若我哪里伺候不周，请再重重赏几下吧。」`);
        // CFLAG:TARGET:341  = 5（变量语义：CFLAG 族，TARGET:341）
        kojo.打屁股 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.打屁股 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「${AM}……管教是您的权利，只求稍留几分力，免得明日站立侍奉时失了仪态。」`);
        // CFLAG:TARGET:341  = 4（变量语义：CFLAG 族，TARGET:341）
        kojo.打屁股 = 4;
        return 0;
      } else if (
        era.get(`mark:${target}:0`) == 3 &&
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.打屁股 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……火辣辣的掌印留在这种地方，真是丢尽了脸面……」`);
        // CFLAG:TARGET:341  = 3（变量语义：CFLAG 族，TARGET:341）
        kojo.打屁股 = 3;
        return 0;
      } else if (kojo.打屁股 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……要打便打，我咬着牙受着，绝不会求饶。」`);
        // CFLAG:TARGET:341  = 2（变量语义：CFLAG 族，TARGET:341）
        kojo.打屁股 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 41) {
    if (kojo.鞭 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「魔王大人，连皮鞭都请出来了么……我已挺直脊背候着了，请按您的心意责罚吧。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「${AM}……若是我有失职之处，甘愿受这一鞭，绝不躲闪。」`);
      } else {
        await era.printAndWait(`「皮鞭……！你竟敢拿刑具抽打我，简直毫无底线！」`);
      }
      // CFLAG:TARGET:342  = 1（变量语义：CFLAG 族，TARGET:342）
      kojo.鞭 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.鞭 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哈啊……皮肉绽开的痛楚直钻心底，腰却不由自主迎着鞭影挺起……请再赐我一鞭吧。」`);
        // CFLAG:TARGET:342  = 9（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 9;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.鞭 <= 7 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「唔……魔王大人，下一鞭请落在同一处，那股滚烫的麻意实在让人欲罢不能。」`);
        // CFLAG:TARGET:342  = 8（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 8;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.鞭 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「每一鞭我都替您数着呢，请不必手软。」`);
        // CFLAG:TARGET:342  = 7（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 7;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.鞭 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${AM}……请容我自己把脊背挺直，挨罚也该有随从的体统。」`);
        // CFLAG:TARGET:342  = 6（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.鞭 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……魔王大人，痛归痛，可侍奉您的姿势绝不能散。」`);
        // CFLAG:TARGET:342  = 5（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.鞭 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「请再来吧……这点管教，我受得住。」`);
        // CFLAG:TARGET:342  = 4（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 4;
      } else if (
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.鞭 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……背上火辣辣的，鞭痕若能落得齐整些，倒还不算太难看……」`);
        // CFLAG:TARGET:342  = 3（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 3;
      } else if (kojo.骑乘位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……！这一鞭真狠，休想听我惨叫！」`);
        // CFLAG:TARGET:342  = 2（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 42) {
    if (kojo.针 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「魔王大人，要落针了么……请尽管扎进皮肉里吧，只要您看着，这点锐痛反倒叫人清醒发烫。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「${AM}……请告诉我落针的位置，我好屏住呼吸不动，免得惊扰了您的手法。」`);
      } else {
        await era.printAndWait(`「拿针扎人……！你到底是什么疯子，快把那东西拿开！」`);
      }
      // CFLAG:TARGET:343  = 1（变量语义：CFLAG 族，TARGET:343）
      kojo.针 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.针 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「啊……尖锐的刺痛透进皮肉，反倒激得浑身燥热发颤……请再多扎几处吧。」`);
        // CFLAG:TARGET:343  = 9（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 9;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.针 <= 7 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人，请扎在隐蔽些的地方，这样白日里伺候您时，只有我一人暗暗品着这份刺痛。」`);
        // CFLAG:TARGET:343  = 8（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 8;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.针 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……干脆利落地刺进来吧，我绝不皱一下眉头。」`);
        // CFLAG:TARGET:343  = 7（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 7;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.针 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${AM}……请慢些捻进去，我会咬紧牙关，绝不乱动分毫。」`);
        // CFLAG:TARGET:343  = 6（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.针 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……针尖挑起皮肉时出了一身冷汗，可只要魔王大人在旁看着，我便撑得住。」`);
        // CFLAG:TARGET:343  = 5（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.针 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人，请继续落下一针吧……我在心里替您数着。」`);
        // CFLAG:TARGET:343  = 4（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 4;
      } else if (
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.针 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「唔……趁着这股尖痛还没散，要扎就痛快些吧。」`);
        // CFLAG:TARGET:343  = 3（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 3;
      } else if (kojo.针 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……！别拿针尖乱挑，疼死了！」`);
        // CFLAG:TARGET:343  = 2（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 43 && era.get(`tequip:${target}:43`)) {
    if (kojo.眼罩 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「要蒙住我的双眼么……也好，黑暗里只剩您的声音和碰触，倒更能专心伺候了。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「${AM}……蒙上眼就看不见您的神色，我怕伺候不周，还请您多出声指引。」`);
      } else {
        await era.printAndWait(`「蒙眼睛干什么！连看都不让看，你又打算耍什么下作手段！」`);
      }
      // CFLAG:TARGET:344  = 1（变量语义：CFLAG 族，TARGET:344）
      kojo.眼罩 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.眼罩 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「眼前一片漆黑，反而连您指尖擦过皮肤的声响都格外清晰……魔王大人，接下来您打算碰哪里？」`);
        // CFLAG:TARGET:344  = 9（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 9;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 7 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……请靠近些出声吧，在黑暗里听着您的吩咐，身子热得更快了。」`);
        // CFLAG:TARGET:344  = 8（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 8;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.眼罩 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「看不见了，反倒把每一处酥麻都放大了十倍……魔王大人，请尽情摆弄我吧。」`);
        // CFLAG:TARGET:344  = 7（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 7;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.眼罩 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${AM}……蒙着眼心里发空，请一直同我说话好吗？」`);
        // CFLAG:TARGET:344  = 6（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……您的脚步声我都听得一清二楚，您就在我左手边，对吧？」`);
        // CFLAG:TARGET:344  = 5（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.眼罩 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人，看不见您的脸，我反倒少了些拘谨，更能安心听候差遣了。」`);
        // CFLAG:TARGET:344  = 4（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 4;
      } else if (
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……把手搭在我肩上吧，漆黑一片的，至少让我知道你在哪儿。」`);
        // CFLAG:TARGET:344  = 3（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 3;
      } else if (kojo.眼罩 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……蒙着就蒙着，别以为遮住眼睛就能让我屈服。」`);
        // CFLAG:TARGET:344  = 2（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 43 && ((era.get(`tequip:${target}:43`) || 0) == 0)) {
    if (
      era.get(`talent:${target}:76`) == 1 &&
      (kojo.眼罩着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「光线一下子涌进来，眼睛还有些发涩……刚才在黑暗里，我的模样可还合您心意？」`);
      // CFLAG:380  = 3（变量语义：CFLAG 族，380）
      kojo.眼罩着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) == 1 &&
      (kojo.眼罩着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「${AM}……摘下来总算又能看见您了，方才蒙着眼，真怕有半点失礼。」`);
      // CFLAG:380  = 2（变量语义：CFLAG 族，380）
      kojo.眼罩着脱 = 2;
    } else if (kojo.眼罩着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「唔……光好刺眼，总算肯把这破布摘掉了。」`);
      // CFLAG:380  = 1（变量语义：CFLAG 族，380）
      kojo.眼罩着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 44 && era.get(`tequip:${target}:44`)) {
    if (kojo.绳子 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「魔王大人，您亲自拿绳索绑我么……双手已并拢递上来了，请系得紧些，彻底锁住我吧。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「${AM}……双手被绑死的话，待会儿便没法扶着伺候您了，不过既是您的吩咐，我自当照办。」`);
      } else {
        await era.printAndWait(`「拿绳子绑人……！堂堂正正的本事没有，就会用这种捆绑手段吗！」`);
      }
      // CFLAG:TARGET:345  = 1（变量语义：CFLAG 族，TARGET:345）
      kojo.绳子 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.绳子 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「绳结收得这样工整利落，勒在胸腹间又紧又烫……您这手捆缚功夫，真是叫人甘心束手。」`);
        // CFLAG:TARGET:345  = 9（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 9;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.绳子 <= 7 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「哈啊……绳索越收越紧，呼吸都变浅了，偏偏小腹热得发慌……魔王大人，请再拉紧一寸吧。」`);
        // CFLAG:TARGET:345  = 8（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 8;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.绳子 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「被您绑成这样，连指尖都动弹不得，整个身子便只能彻彻底底交由魔王大人处置了。」`);
        // CFLAG:TARGET:345  = 7（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 7;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.绳子 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${AM}……胸口的绳结勒得有些喘不过气，可否劳您略微放松一格？」`);
        // CFLAG:TARGET:345  = 6（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.绳子 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……手腕被粗绳磨得发热，但我不会乱挣，免得弄散了您打的结。」`);
        // CFLAG:TARGET:345  = 5（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.绳子 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人，尽管绑着便是，只要您还没消兴，我绝不开口求您解开。」`);
        // CFLAG:TARGET:345  = 4（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 4;
      } else if (
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.绳子 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……绳子勒出的红印，怕是明日都消不下去……」`);
        // CFLAG:TARGET:345  = 3（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 3;
      } else if (kojo.绳子 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……勒得这么紧，快把绳子解开！」`);
        // CFLAG:TARGET:345  = 2（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 44 && ((era.get(`tequip:${target}:44`) || 0) == 0)) {
    if (
      era.get(`talent:${target}:76`) == 1 &&
      (kojo.绳子着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「绳索松开时，手腕还留着发麻的勒痕……方才被您牢牢缚住的滋味，我还意犹未尽呢。」`);
      // CFLAG:385  = 2（变量语义：CFLAG 族，385）
      kojo.绳子着脱 = 2;
    } else if (
      era.get(`talent:${target}:85`) == 1 &&
      (kojo.绳子着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「${AM}……请先替我解开手腕吧，待缓过这阵酸麻，我立刻起身为您收拾。」`);
      // CFLAG:385  = 2（变量语义：CFLAG 族，385）
      kojo.绳子着脱 = 2;
    } else if (kojo.绳子着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「呼……手腕都勒麻了，总算肯解开了。」`);
      // CFLAG:385  = 1（变量语义：CFLAG 族，385）
      kojo.绳子着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 45 && era.get(`tequip:${target}:45`)) {
    if (kojo.口塞 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`塞球撑开唇齿，他下颌紧绷，眼尾却泛起隐秘的绯红，唇角溢出的银丝顺着系带滑落，喉间滚出低哑的闷哼：「唔……嗯唔……」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`唇瓣被球体抵开，他垂下眼睫顺从地咬紧，耳尖发烫，只抬眸望向${AM}，喉底挤出温顺的气音：「嗯……唔嗯……」`);
      } else {
        await era.printAndWait(`牙关死死抵着塞球却徒劳无功，他脖颈青筋微凸，额角渗出薄汗，鼻腔里闷出一声压抑的怒哼：「唔……！唔咕……」`);
      }
      // CFLAG:TARGET:346  = 1（变量语义：CFLAG 族，TARGET:346）
      kojo.口塞 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.口塞 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`被撑满的唇角挂着来不及咽下的津液，他主动仰起下巴凑近，眼底盛满温顺与渴求，喉间逸出绵长发哑的闷吟：「嗯唔……唔哈……」`);
        // CFLAG:TARGET:346  = 9（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 9;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.口塞 <= 7 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}吞咽不及的唾液顺着嘴角滴落，下颌酸麻发紧，他却未偏头躲闪，只从喉底滚出湿濡的短促喘息：「唔……唔嗯……」`);
        // CFLAG:TARGET:346  = 8（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 8;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.口塞 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`塞球顶得舌根发酸，呼吸全堵在鼻腔里，他胸口急促起伏，隔着皮革系带溢出压不住的闷哼：「唔咕……嗯……」`);
        // CFLAG:TARGET:346  = 7（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 7;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.口塞 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`口中无法成言，他仍端正地抬眸直视着${AM}，任由唇角津液滑过下颌，鼻间逸出一声恭顺的低哼：「嗯……唔……」`);
        // CFLAG:TARGET:346  = 6（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.口塞 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`舌尖无处安放，只能贴着球壁发颤，他耳根红透，喉结上下滚动，以含糊的闷声应承着：「唔……嗯咕……」`);
        // CFLAG:TARGET:346  = 5（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.口塞 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`紧抿的唇被撑得合不拢，他眉心轻蹙却未曾挣动，顺从地垂下目光，喉间漏出克制的鼻音：「唔……嗯……」`);
        // CFLAG:TARGET:346  = 4（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 4;
      } else if (
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.口塞 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`系带勒在颊侧，下颌酸胀得发抖，他眼里泛起水光，徒劳地用鼻音发出短促哀鸣：「唔……唔咕……」`);
        // CFLAG:TARGET:346  = 3（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 3;
      } else if (kojo.口塞 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`牙关紧咬着塞球，粗重的呼吸从鼻孔喷出，他瞪着前方却挤不出半个清晰的字：「唔……！唔唔……」`);
        // CFLAG:TARGET:346  = 2（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 45 && ((era.get(`tequip:${target}:45`) || 0) == 0)) {
    if (
      era.get(`talent:${target}:76`) == 1 &&
      (kojo.口塞着脱 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`口塞脱离齿关，他抬手拭去唇角牵连的津液，嗓音发哑却仍端正垂首：「呼……下颌尚且发僵，失礼了。若您还想堵住，随时吩咐便是。」`);
      // CFLAG:386  = 3（变量语义：CFLAG 族，386）
      kojo.口塞着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) == 1 &&
      (kojo.口塞着脱 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「${AM}……请容我先缓完这口气。嘴角弄脏了，实在有失仪态。」`);
      // CFLAG:386  = 2（变量语义：CFLAG 族，386）
      kojo.口塞着脱 = 2;
    } else if (kojo.口塞着脱 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「咳……唔……总算拿下来了。用这种东西堵人的嘴，未免太失礼数。」`);
      // CFLAG:386  = 1（变量语义：CFLAG 族，386）
      kojo.口塞着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 46 && era.get(`tequip:${target}:46`)) {
    if (kojo.灌肠肛塞 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……居然要用这种器物灌进腹中……您可真是教我无处维持体面。既然是您的吩咐，我便试着受着……」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「${AM}……这等酷烈之物，实在有违常理……请容我先定一定神，莫要叫我当场失态。」`);
      } else {
        await era.printAndWait(`「唔……！你竟往里头灌这种东西……！快停手，这般羞辱未免太过分了！」`);
      }
      // CFLAG:TARGET:347  = 1（变量语义：CFLAG 族，TARGET:347）
      kojo.灌肠肛塞 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.灌肠肛塞 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……腹中满得发胀，连水声都听得一清二楚……您若想看我强忍的模样，我便为您多撑片刻。」`);
        // CFLAG:347  = 7（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.灌肠肛塞 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${AM}……请容我先稳住呼吸。若在这里溃散失仪，便辜负您的兴致了。」`);
        // CFLAG:347  = 6（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.灌肠肛塞 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……腹内沉甸甸地发紧，连腰脊都不敢轻动半分……请您莫要再逼得太急。」`);
        // CFLAG:347  = 5（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.灌肠肛塞 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${AM}……求您别再按压小腹了，我快守不住最后的体面了……」`);
        // CFLAG:347  = 4（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.灌肠肛塞 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……不行，快要兜不住了……至少让我撑完这一阵……」`);
        // CFLAG:347  = 3（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 3;
      } else if (kojo.灌肠肛塞 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……！腹中又冷又胀……你究竟想折腾到几时！」`);
        // CFLAG:347  = 2（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 55) {
    if (kojo.放置PLAY == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「就这么把我留在此处么……是，我明白了。在您回来之前，我会安分候着。」`);
      } else {
        await era.printAndWait(`「打算把我晾在这里？……也好，正好落个清静，我还不至于这点定力都没有。」`);
      }
      // CFLAG:356  = 1（变量语义：CFLAG 族，356）
      kojo.放置PLAY = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`palam:${target}:5`) >= PALAMLV[3] &&
        (kojo.放置PLAY <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${AM}……请早些回来。四周静得连自己的心跳都盖不住，我快要按捺不住了。」`);
        // CFLAG:356  = 4（变量语义：CFLAG 族，356）
        kojo.放置PLAY = 4;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.放置PLAY <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……您一转身离开，身上反倒烧得更厉害……这般冷落，真是折磨人。」`);
        // CFLAG:356  = 3（变量语义：CFLAG 族，356）
        kojo.放置PLAY = 3;
      } else if (kojo.放置PLAY <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「……还没回来么。罢了，不过是枯等罢了，我撑得住。」`);
        // CFLAG:356  = 2（变量语义：CFLAG 族，356）
        kojo.放置PLAY = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 56) {
    if (kojo.交谈 == 0) {
      mark_first_played();
      if (era.get(`tequip:${target}:53`)) {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「正对着镜头呢……您想听我恭顺回话，还是想把这副失态模样一并留存下来？」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「${AM}……镜头还亮着。若有要事垂询，请容我理顺气息再为您作答。」`);
        } else {
          await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「摆着那东西对着人，你还想闲谈什么？……问吧，我没什么见不得人的。」`);
        }
      } else {
        if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「您肯坐下来说话，我自当奉陪。只是眼下这身子燥得很，若有失仪处，还请见谅。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「${AM}，请坐。您若有琐事要交代，或是想听些闲话解闷，我随时恭候。」`);
        } else {
          await era.printAndWait(`「……要谈什么便直说吧。只是休想从我口中听见半句摇尾乞怜。」`);
        }
      }
      // CFLAG:357  = 1（变量语义：CFLAG 族，357）
      kojo.交谈 = 1;
      return 0;
    } else {
      if (era.get(`tequip:${target}:53`)) {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.交谈 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「只要您肯发问，哪怕对着镜头，我也知无不言。横竖早已没有秘密可守了。」`);
          // CFLAG:357  = 4（变量语义：CFLAG 族，357）
          kojo.交谈 = 4;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          (kojo.交谈 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「唔……只要您愿意听，无论录与不录，我都如实禀告。」`);
          // CFLAG:357  = 3（变量语义：CFLAG 族，357）
          kojo.交谈 = 3;
        } else if (kojo.交谈 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「${AM}，既然是在交谈，请暂且收回手……我怕自己连话都说不周全。」`);
          // CFLAG:357  = 2（变量语义：CFLAG 族，357）
          kojo.交谈 = 2;
        }
      } else {
        if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.交谈 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「您想聊什么都可以。不过只动口不动手，未免教人心里发痒。」`);
          // CFLAG:357  = 4（变量语义：CFLAG 族，357）
          kojo.交谈 = 4;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          (kojo.交谈 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「……能像这样平心静气地陪您说会儿话，倒比什么都教我安心。」`);
          // CFLAG:357  = 3（变量语义：CFLAG 族，357）
          kojo.交谈 = 3;
        } else if (kojo.交谈 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「……该说的我都说完了。若无别的事，便请自便吧。」`);
          // CFLAG:357  = 2（变量语义：CFLAG 族，357）
          kojo.交谈 = 2;
        }
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 123) {
    if (kojo.乳夹口交 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「胸前夹着这等物事，还要我含住伺候……您真是会拿捏人的要害。好，我这就张口。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「${AM}……夹子扣得太紧，扯得胸口发麻……请容我先含稳，再慢慢为您侍奉。」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「唔……胸前一阵阵发紧，连舌头都快不听使唤了……」`);
      } else {
        await era.printAndWait(`「……夹就夹着吧。既落到你手里，这点痛楚我还咬牙忍得住。」`);
      }
      // CFLAG:TARGET:360  = 1（变量语义：CFLAG 族，TARGET:360）
      kojo.乳夹口交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.乳夹口交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……乳尖每被扯动一下，喉咙便跟着收紧……您就是喜欢听这含糊的声响吧。」`);
        // CFLAG:360  = 5（变量语义：CFLAG 族，360）
        kojo.乳夹口交 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.乳夹口交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「${AM}……两处一同折腾，我实在顾不过来，请您稍微慢一些。」`);
        // CFLAG:360  = 4（变量语义：CFLAG 族，360）
        kojo.乳夹口交 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.乳夹口交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……嘴里含着，胸前又挂着夹子，这副狼狈相真是不堪入目……」`);
        // CFLAG:360  = 3（变量语义：CFLAG 族，360）
        kojo.乳夹口交 = 3;
      } else if (kojo.乳夹口交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……痛……别一边拉扯一边往里顶……」`);
        // CFLAG:360  = 2（变量语义：CFLAG 族，360）
        kojo.乳夹口交 = 2;
      }
      return 0;
    }
  }

  // 【2026-10-19 修】原先这里判的是 `selectcom == 114` —— **114 不是指令**
  //   （`DECLARED_TRAIN_IDS` / `ADVANCED_COM_IDS` 里都没有；114 是 `talent:114 爆乳` 的号）
  //   ⇒ 这一段**永远不执行**（死码），而 K14 的「口交时自慰」（**125**，高级号）因此没有口上。
  //   本段内容通篇是「嘴里含着、手上做着」（见下面 `kojo.口交时自慰` 与 CFLAG:361），
  //   与别家 K 的 125 段（如 `kojo-k0-tender.js:12183`「IF SELECTCOM == 125（口交时自慰，CFLAG:361）」）
  //   同源 ⇒ 判定为**号写错**，改为 **125**。
  if (era_flag.selectcom == 125) {
    if (kojo.口交时自慰 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「要我一边含着为您侍奉，一边自己动手……真是荒唐透顶的差事。也罢，且让您看个真切。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「${AM}……一边侍奉您一边触碰自己，实在太不成体统了……请容我先做好一头。」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「唔……手上停不下来，嘴里又含得满满当当，两头都要乱套了……」`);
      } else {
        await era.printAndWait(`「……真是恶趣味。既躲不过，我自己来便是，省得你另生花样。」`);
      }
      // CFLAG:TARGET:361  = 1（变量语义：CFLAG 族，TARGET:361）
      kojo.口交时自慰 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.口交时自慰 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「唔……底下越揉越软，嘴上却越含越紧……这副放浪模样，您可还满意？」`);
        // CFLAG:361  = 5（变量语义：CFLAG 族，361）
        kojo.口交时自慰 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.口交时自慰 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${AM}……请别催得太急，两处一同发烫，我快要分不清轻重了。」`);
        // CFLAG:361  = 4（变量语义：CFLAG 族，361）
        kojo.口交时自慰 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.口交时自慰 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……手口并用，连换气都乱了章法……实在难堪。」`);
        // CFLAG:361  = 3（变量语义：CFLAG 族，361）
        kojo.口交时自慰 = 3;
      } else if (kojo.口交时自慰 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……别盯着我的手看……！」`);
        // CFLAG:361  = 2（变量语义：CFLAG 族，361）
        kojo.口交时自慰 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 126) {
    if (kojo.手搓口交 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「双手并着唇舌一同伺候……您倒真是挑剔。放心，既然领了命，我必会叫您舒坦。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「${AM}……双手同用再加上唇舌，力道一时难拿捏……若有轻重不当，请随时提点。」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「唔……手上一动，嘴里的章法就跟着散了……真不容易应付。」`);
      } else {
        await era.printAndWait(`「……罢了，不过是动动手罢了，总好过任你胡来。」`);
      }
      // CFLAG:TARGET:362  = 1（变量语义：CFLAG 族，TARGET:362）
      kojo.手搓口交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.手搓口交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「唔……掌心搓弄出的水声连我自己都听得清楚……您觉得这样可够周全？」`);
        // CFLAG:362  = 5（变量语义：CFLAG 族，362）
        kojo.手搓口交 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.手搓口交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${AM}……请再缓一缓，手腕发酸，我怕跟不上您的步调。」`);
        // CFLAG:362  = 4（变量语义：CFLAG 族，362）
        kojo.手搓口交 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.手搓口交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……手与唇一齐忙着，脑子里都发晕了……」`);
        // CFLAG:362  = 3（变量语义：CFLAG 族，362）
        kojo.手搓口交 = 3;
      } else if (kojo.手搓口交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……手酸了，别再压着我加快……」`);
        // CFLAG:362  = 2（变量语义：CFLAG 族，362）
        kojo.手搓口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 127) {
    if (kojo.真空口交 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「要我含紧了狠狠吮吸么……您可别到时候反而受不住。我这就竭尽全力伺候您。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「${AM}……吸得这样深，实在喘不过气……请容我间隙换一口气。」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「唔……脸颊都吸得陷进去了，下颌又酸又胀……」`);
      } else {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「……横竖逃不掉，吸便吸吧，少废话。」`);
      }
      // CFLAG:TARGET:363  = 1（变量语义：CFLAG 族，TARGET:363）
      kojo.真空口交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.真空口交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……连喉咙深处都绞紧了……为您榨出最后一点，才是执事的本分吧。」`);
        // CFLAG:363  = 5（变量语义：CFLAG 族，363）
        kojo.真空口交 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.真空口交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${AM}……请准我略停半息，待我喘匀了再继续为您效劳。」`);
        // CFLAG:363  = 4（变量语义：CFLAG 族，363）
        kojo.真空口交 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.真空口交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        // CFLAG:363  = 3（变量语义：CFLAG 族，363）
        kojo.真空口交 = 3;
      } else if (kojo.真空口交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……气都快抽干了……还不肯放开么……」`);
        // CFLAG:363  = 2（变量语义：CFLAG 族，363）
        kojo.真空口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 69) {
    if (kojo.六九式 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「摆成这般彼此贴近的架势……连底下的失态都要毫无遮掩地呈给您看。好，那我便更卖力些。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「${AM}……这姿势实在过于亲密，我连头都不敢抬……请您轻些。」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「唔……上下两处同时被人触碰，真叫人无所适从……」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……罢了，脸埋在下面，至少不必与你四目相对。」`);
      }
      // CFLAG:TARGET:364  = 1（变量语义：CFLAG 族，TARGET:364）
      kojo.六九式 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.六九式 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……腰下传来的酥麻直冲头顶，连唇舌都快乱了分寸……您是故意的吧。」`);
        // CFLAG:364  = 5（变量语义：CFLAG 族，364）
        kojo.六九式 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.六九式 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${AM}……请慢些动作，若底下受不住一颤，我怕会不小心硌到您。」`);
        // CFLAG:364  = 4（变量语义：CFLAG 族，364）
        kojo.六九式 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.六九式 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……顾得上嘴里就顾不上底下，腰已经软得撑不住了……」`);
        // CFLAG:364  = 3（变量语义：CFLAG 族，364）
        kojo.六九式 = 3;
      } else if (kojo.六九式 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……别在下面乱碰……！」`);
        // CFLAG:364  = 2（变量语义：CFLAG 族，364）
        kojo.六九式 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 124) {
    if (kojo.深喉 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「竟要一口气吞到喉咙深处……真是严苛的考校。好，我松开牙关，任您长驱直入便是。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「${AM}……请别按着我的后脑强推，顶得太深会呛咳，弄脏了您就不好了。」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「唔……顶到喉口了，眼泪止不住地往外涌……」`);
      } else {
        await era.printAndWait(`「……要深便深吧，我还不至于当着你的面狼狈求饶。」`);
      }
      // CFLAG:TARGET:365  = 1（变量语义：CFLAG 族，TARGET:365）
      kojo.深喉 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.真空口交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……喉管紧紧箍住您的滋味，想必很合您的意吧……咳，我还受得住。」`);
        // CFLAG:365  = 5（变量语义：CFLAG 族，365）
        kojo.深喉 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.真空口交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${AM}……请容我自己调整仰头的角度，这样才不至于惊扰您的兴致。」`);
        // CFLAG:365  = 4（变量语义：CFLAG 族，365）
        kojo.深喉 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.真空口交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……整根都抵进喉咙里了，连咽口水都做不到……」`);
        // CFLAG:365  = 3（变量语义：CFLAG 族，365）
        kojo.深喉 = 3;
      } else if (kojo.真空口交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔咕……！太深了……喘不过气……」`);
        // CFLAG:365  = 2（变量语义：CFLAG 族，365）
        kojo.深喉 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 80) {
    if (kojo.强制口交 == 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「扣着后脑硬往里送么……这份霸道倒真像您的作风。不必顾忌我，尽管按您的心意来。」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「唔……被按着压下去时，鼻尖全贴在您的肌肤上，根本躲不开……」`);
      } else {
        await era.printAndWait(`「……哼，仗着气力硬按着人的头，算什么本事。」`);
      }
      // CFLAG:TARGET:381  = 1（变量语义：CFLAG 族，TARGET:381）
      kojo.强制口交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.强制口交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……任由您按着摆布，反倒省了我自己揣摩深浅……真是越来越不知廉耻了。」`);
        // CFLAG:381  = 5（变量语义：CFLAG 族，381）
        kojo.强制口交 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.强制口交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「${AM}……请容我的双手扶在您的膝上，免得撑不住倾倒失礼。」`);
        // CFLAG:381  = 4（变量语义：CFLAG 族，381）
        kojo.强制口交 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.强制口交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……唇齿被彻底撑开，连一句求饶都吐不出来……」`);
        // CFLAG:381  = 3（变量语义：CFLAG 族，381）
        kojo.强制口交 = 3;
      } else if (kojo.强制口交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……！放开按着后脑的手……！」`);
        // CFLAG:381  = 2（变量语义：CFLAG 族，381）
        kojo.强制口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 87) {
    const P = piercing_state.p; // 跨 CALL TRAIN_MESSAGE_B 存活的全局单字母变量 P（com87() 写入，见 piercing-state.js，K7/K10 已有先例）

    if (kojo.穿环 == 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(`「……要在旁人眼皮底下给我打孔穿环？你可真懂得如何折辱人的颜面。」`);
      } else if (era.get(`talent:${target}:76`) == 1) {
        if (chara(target).train.穿环状态 & P) {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「您想在这副身子上留下印记，我自当恭敬受领。无论钉在何处，都是您的所有物。」`);

          if (P == 1) {
            await era.printAndWait(`「唔……银针穿过乳尖时尖锐得发麻，胸口却跟着烧了起来……这印记我记住了。」`);
          } else if (P == 2) {
            await era.printAndWait(`「肚脐上缀了环……往后每一次俯身行礼，它都会贴着皮肉提醒我归属何人。」`);
          } else if (P == 4) {
            await era.printAndWait(`「连阴唇都要缀上金属……走起路来叮当作响，真是一点体面都不肯留给我呢。」`);
          } else if (P == 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(`「唔……连男儿最隐秘的要害都要穿环……您是铁了心要将我彻底锁成您的私有物了。」`);
            } else {
              await era.printAndWait(`「连那里最敏感的一点都被穿透了……每走一步都磨得发颤，您真是狠心。」`);
            }
          } else if (P == 16) {
            await era.printAndWait(`「舌尖穿了环……往后侍奉您时，金属轻磕时的滋味想必会让您格外受用。」`);
          } else if (P == 32) {
            await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「唇瓣上添了环……下回为您吻拭时，可别嫌它冰凉。」`);
          } else if (P == 64) {
            await era.printAndWait(`「${AM}……连鼻翼都留了印记，请您放心，我绝不会抬手遮掩。」`);
          }
        } else {
          await era.printAndWait(`「……取下来了么？那处空落落的，反倒教人有些不习惯了。」`);
        }
      } else if (era.get(`talent:${target}:85`) == 1) {
        if (chara(target).train.穿环状态 & P) {
          await era.printAndWait(`「既然是您的意思，这点皮肉之痛我受得住……请动手吧，我不会挣动。」`);

          if (P == 1) {
            await era.printAndWait(`「唔……针穿过乳尖的那一下确实钻心，但我咬牙忍住了，没有失态。」`);
          } else if (P == 2) {
            await era.printAndWait(`「肚脐添了环……${AM}，往后沐浴擦拭时，我会格外仔细照料这处印记。」`);
          } else if (P == 4) {
            await era.printAndWait(`「阴唇上缀了环……每迈一步都磨得生疼，却也只能牢记这是您的赏赐。」`);
          } else if (P == 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「唔……那是男儿最紧要的部位……罢了，既归了您，便请您落针稳些。」`);
            } else {
              await era.printAndWait(`「那里本就娇嫩，银针穿过去时我差点失声……请容我缓一口气。」`);
            }
          } else if (P == 16) {
            await era.printAndWait(`「舌尖穿了孔，一时连话都说不利索……若有含糊之处，还请您担待。」`);
          } else if (P == 32) {
            await era.printAndWait(`「唇瓣上的环冰冰凉凉的……下回亲吻您时，我会小心不硌着您。」`);
          } else if (P == 64) {
            await era.printAndWait(`「鼻翼上挂了这物事，一照镜子便无处遁形……也好，省得我忘了自己的身份。」`);
          }
        } else {
          await era.printAndWait(`「……多谢您体恤，取下之后果然轻松了不少。」`);
        }
      } else {
        if (chara(target).train.穿环状态 & P) {
          await era.printAndWait(`「……往人身上打孔钉环？你究竟把我当成什么玩物了！」`);

          if (P == 1) {
            await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……！针穿过胸前，疼得冷汗都下来了……休想看我求饶！」`);
          } else if (P == 2) {
            await era.printAndWait(`「肚脐上穿孔……真是粗鄙又恶劣的嗜好。」`);
          } else if (P == 4) {
            await era.printAndWait(`「连那种私密处都要钉环……你还有没有半点分寸！」`);
          } else if (P == 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(`「唔……！你竟敢往男人的要害上扎针……！疯子……！」`);
            } else {
              await era.printAndWait(`「唔……！那种地方怎么经得起针穿……快停手！」`);
            }
          } else if (P == 16) {
            await era.printAndWait(`「舌头上穿孔……你是打算连我说话的体面一并剥夺么！」`);
          } else if (P == 32) {
            await era.printAndWait(`「嘴唇都被你钉上了……真是够难看的。」`);
          } else if (P == 64) {
            await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「连鼻子上也不放过……你到底想把我折腾成什么模样。」`);
          }
        } else {
          await era.printAndWait(`「……总算肯摘下来了。留下的孔洞，真叫人厌烦。」`);
        }
      }
      // CFLAG:TARGET:348  = 1（变量语义：CFLAG 族，TARGET:348）
      kojo.穿环 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(`「……别叫旁人站在一旁盯着！要穿便穿，何必找外人来看笑话！」`);
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.穿环 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (chara(target).train.穿环状态 & P) {
          if (P == 1) {
            await era.printAndWait(`「唔……乳尖早已习惯了刺痛，针穿过去时，反而有一股热意直窜脊背。」`);
          } else if (P == 2) {
            await era.printAndWait(`「肚脐上再添一颗……您若喜欢这般点缀，我便挺直腰背任您端详。」`);
          } else if (P == 4) {
            await era.printAndWait(`「阴唇上的环碰在一起轻响……横竖这身子早就是您的，谁听见都无妨。」`);
          } else if (P == 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(`「男根上挂满金属环，倒真像您的专属禁脔了……请您随时牵扯检验。」`);
            } else {
              await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「那里再穿一环，怕是连站立都会发软……您就爱看我强撑仪态吧。」`);
            }
          } else if (P == 16) {
            await era.printAndWait(`「舌尖上的环叮当作响，待会儿用嘴伺候您时，定能添几分新鲜滋味。」`);
          } else if (P == 32) {
            await era.printAndWait(`「唇畔的银环在光下晃眼……好叫所有人都明白，这张嘴只归您差遣。」`);
          } else if (P == 64) {
            await era.printAndWait(`「${AM}，鼻翼上的环也已戴稳。这副模样，可还合您的心意？」`);
          }
        } else {
          await era.printAndWait(`「唔……您亲手替我摘下，空出的孔口发痒得紧，倒像是少了您的印记一般。」`);
        }
        // CFLAG:348  = 4（变量语义：CFLAG 族，348）
        kojo.穿环 = 4;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.穿环 <= 2 || game.kojo.口上开关 == 2)
      ) {
        if (chara(target).train.穿环状态 & P) {
          if (P == 1) {
            await era.printAndWait(`「乳尖的环戴稳了……${AM}，若您觉得位置不妥，请随时调整。」`);
          } else if (P == 2) {
            await era.printAndWait(`「肚脐上再缀一枚，我会好生擦拭养护，绝不让它生锈失仪。」`);
          } else if (P == 4) {
            await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「阴唇上这一枚……请容我先站稳，实在有些磨人。」`);
          } else if (P == 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(`「那里既是您亲手打上的印记，纵使羞耻，我也不会摘下。」`);
            } else {
              await era.printAndWait(`「针尖刺入那处时我险些软倒……多谢您扶住了我的肩。」`);
            }
          } else if (P == 16) {
            await era.printAndWait(`「舌尖多了银环，回话时难免带些异响，请您莫要见怪。」`);
          } else if (P == 32) {
            await era.printAndWait(`「唇上的环冰冷贴肤，却让我时时刻刻记着您的吩咐。」`);
          } else if (P == 64) {
            await era.printAndWait(`「鼻翼上留了环，往后再怎么低头也遮不住了……也罢，我本就是您的人。」`);
          }
        } else {
          await era.printAndWait(`「……取下来了。承蒙您照拂，伤口已无大碍。」`);
        }
        // CFLAG:348  = 3（变量语义：CFLAG 族，348）
        kojo.穿环 = 3;
      } else if (kojo.穿环 <= 1 || game.kojo.口上开关 == 2) {
        if (chara(target).train.穿环状态 & P) {
          if (P == 1) {
            await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「唔……！胸前又添了一处洞，你究竟打算钉多少个才肯罢休！」`);
          } else if (P == 2) {
            await era.printAndWait(`「肚脐上又来一下……痛得连腰都直不起来。」`);
          } else if (P == 4) {
            await era.printAndWait(`「连下身都要反复穿刺……你简直毫无底线！」`);
          } else if (P == 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(`「唔……！连男儿的根本都要遭这等罪，你到底想怎样！」`);
            } else {
              await era.printAndWait(`「针穿过去的时候我死死咬着牙关，休想听我讨饶。」`);
            }
          } else if (P == 16) {
            await era.printAndWait(`「唔……舌头肿得发麻，连斥责你都吐字不清了。」`);
          } else if (P == 32) {
            await era.printAndWait(`「嘴唇上挂着铁环，真是荒谬绝伦。」`);
          } else if (P == 64) {
            await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「连鼻子都要再穿……罢了，反正我也拦不住你。」`);
          }
        } else {
          await era.printAndWait(`「……摘便摘了。别指望我会为此谢你。」`);
        }
        // CFLAG:348  = 2（变量语义：CFLAG 族，348）
        kojo.穿环 = 2;
      }
    }
    return 0;
  }
}

/**
 * dog_kojo_14：兽奸专用口上（KOJO_MESSAGE_COM_14 的
 * TEQUIP:89 检查 CALL 的本地函数，不进 family）。
 *
 * **已补词**（独立补全工单）：SELECTCOM 0/1/5/6/9/21/27/30/31/34/37/43/56
 * 十三条分支的状态机与 CFLAG 计数器写入原样保留，155 处空
 * `printAndWait('')` 与 5 处 `print('')`（共 160 处）已逐格填上台词——
 * 15 处初始格（`kojo.X == 0`）按各格自己的判据分档，其余 145 处按六档
 * 判据（TALENT:136 → 7 / TALENT:76 → 6 / TALENT:85 → 5 / MARK:2 == 3 → 4 /
 * MARK:2 == 2 → 3 / MARK:2 <= 1 → 2）出词。曲线、自称与称呼见文件头
 * 「dog_kojo_14 已补词」一节。
 */
async function dog_kojo_14(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const kojo = chara(target).kojo;

  if (era_flag.selectcom == 0) {
    if (kojo.爱抚 == 0) {
      if (era.get(`mark:${target}:2`) >= 2) {
        await era.printAndWait(`魔王大人的手一搭上来，{T}浑身骤然绷紧，嗓音发颤：「那畜生还压在身上呢……！求您别在这个时候碰我……！」`);
      } else {
        await era.printAndWait(`{T}几乎是死死攥住了魔王大人的手腕，指节泛白，像溺水之人抓着最后的浮木，压着哽咽低声道：「……别松手。至少别让我一个人面对这些畜生。」`);
      }
      // CFLAG:301  = 1（变量语义：CFLAG 族，301）
      kojo.爱抚 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) == 1 &&
        (kojo.爱抚 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人再抚稳一些……只要您的手还落在我身上，我便能把腰撑住，专心把这场差事侍奉妥当。」`);
        // CFLAG:301  = 7（变量语义：CFLAG 族，301）
        kojo.爱抚 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.爱抚 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……请再多抚慰片刻。只要您的掌心贴着我，哪怕被畜生抵着，我也甘愿受着。」`);
        // CFLAG:301  = 6（变量语义：CFLAG 族，301）
        kojo.爱抚 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.爱抚 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人的手原来这样暖……在这等不堪的境地里，唯有您的触碰教我还能稳住心神。」`);
        // CFLAG:301  = 5（变量语义：CFLAG 族，301）
        kojo.爱抚 = 5;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.爱抚 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……别在这个时候碰我。今日这副模样，我已经够不像个人了。」`);
        // CFLAG:301  = 4（变量语义：CFLAG 族，301）
        kojo.爱抚 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 2 &&
        (kojo.爱抚 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……嗯。至少您的手，比那些畜生干净得多。」`);
        // CFLAG:301  = 3（变量语义：CFLAG 族，301）
        kojo.爱抚 = 3;
      } else if (
        ((era.get(`mark:${target}:2`) || 0) <= 1) &&
        (kojo.爱抚 <= 1 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「拿开你的手……！别在我这副狼狈相时假惺惺地触碰！」`);
        // CFLAG:301  = 2（变量语义：CFLAG 族，301）
        kojo.爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 1) {
    if (kojo.舔阴 == 0) {
      if (era.get(`talent:${target}:0`) == 1) {
        await era.printAndWait(`「那里方才才被那些${dog_ref(target, 'haughty')}糟蹋过……！快停下，别用嘴碰那种脏地方，唔……！」`);
      } else {
        await era.printAndWait(`「……头一回被这样对待，竟是在这般不堪的场合，实在教人不甘。」`);
      }
      // CFLAG:302  = 1（变量语义：CFLAG 族，302）
      kojo.舔阴 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) == 1 &&
        (kojo.舔阴 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人……那里哪怕沾过兽涎，如今也只认得您的唇舌了……${heart(1)}」`);
        // CFLAG:302  = 6（变量语义：CFLAG 族，302）
        kojo.舔阴 = 6;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.舔阴 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……好烫。可我按住了自己的膝盖，没有合拢双腿，任您品尝便是。」`);
        // CFLAG:302  = 5（变量语义：CFLAG 族，302）
        kojo.舔阴 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.舔阴 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……魔王大人，那里实在太脏了，请您莫要屈尊俯就……」`);
        // CFLAG:302  = 4（变量语义：CFLAG 族，302）
        kojo.舔阴 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.舔阴 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「……随您吧。我都这般境地了，哪里还顾得上体面。」`);
        // CFLAG:302  = 3（变量语义：CFLAG 族，302）
        kojo.舔阴 = 3;
      } else if (kojo.舔阴 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「住手……！别舔！那里脏得很，连我自己都不忍直视！」`);
        // CFLAG:302  = 2（变量语义：CFLAG 族，302）
        kojo.舔阴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 5) {
    if (kojo.胸爱抚 == 0) {
      if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「您想碰便碰吧……横竖这副身子早就是您的了，哪怕沾了兽气，也仍归您差遣……${heart(1)}」`);
      } else {
        await era.printAndWait(`「别、别碰胸口……！那儿方才才被畜生啃咬过，别碰！」`);
      }
      // CFLAG:TARGET:306  = 1（变量语义：CFLAG 族，TARGET:306）
      kojo.胸爱抚 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) == 1 &&
        (kojo.胸爱抚 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……一切都随您。今晚要如何拿捏这副身子，您只管开口便是。」`);
        // CFLAG:306  = 6（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 6;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.胸爱抚 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……胸口又麻又烫。承蒙您不嫌弃，还肯亲手抚弄我。」`);
        // CFLAG:306  = 5（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.胸爱抚 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……请别让我低头看自己的胸口。一看见，就会想起方才压在上面的畜生。」`);
        // CFLAG:306  = 4（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 4;
      } else if (
        era.get(`abl:${target}:1`) >= 3 &&
        (kojo.胸爱抚 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……请便吧。我不会躲的。」`);
        // CFLAG:306  = 3（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 3;
      } else if (kojo.胸爱抚 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「别碰那里……！够了，停手！」`);
        // CFLAG:306  = 2（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 6) {
    if (kojo.接吻 == 0 && game.train.初吻与自我口上) {
      if (era.get(`talent:${target}:136`) == 1) {
        await era.printAndWait(`{T}偏过脸避开片刻，又顺从地转回，唇边溢出低哑的叹息：「初吻本该留给最尊贵的主人，如今沾着这般狼藉，实在愧对魔王大人。」`);
      } else if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「唔……这般狼狈时候的吻，您竟也不嫌弃么……那我便仔细接住了。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「……魔王大人，请稍等片刻，我还没来得及漱口，怕污了您的唇。」`);
      } else {
        await era.printAndWait(`「唔……！放开！嘴里还留着恶心的味道，你竟下得去口！」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      kojo.接吻 = 1;
      return 0;
    } else if (kojo.接吻 == 0) {
      if (era.get(`talent:${target}:136`) == 1) {
        await era.printAndWait(`「唔……魔王大人，嘴里还混着畜生的腥气，您却吻得这样深……实在教人无地自容。」`);
      } else if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「唔……今日实在失礼，请容我先喘口气，再好好回吻您。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「唔……魔王大人，您的唇真暖……」`);
      } else {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「唔……！别碰我的嘴！」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      kojo.接吻 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) == 1 &&
        (kojo.接吻 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人，请再吻深些……用您的味道，把那些畜生留下的痕迹全都盖过去吧……${heart(1)}」`);
        // CFLAG:307  = 6（变量语义：CFLAG 族，307）
        kojo.接吻 = 6;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.接吻 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……满口都是魔王大人的味道，总算能喘过气来了……」`);
        // CFLAG:307  = 5（变量语义：CFLAG 族，307）
        kojo.接吻 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.接吻 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……请慢一些，我一时还没反应过来。」`);
        // CFLAG:307  = 4（变量语义：CFLAG 族，307）
        kojo.接吻 = 4;
      } else if (
        era.get(`abl:${target}:10`) >= 2 &&
        (kojo.接吻 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……罢了，随你吧。」`);
        // CFLAG:307  = 3（变量语义：CFLAG 族，307）
        kojo.接吻 = 3;
      } else if (kojo.接吻 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「唔……！松开……！」`);
        // CFLAG:307  = 2（变量语义：CFLAG 族，307）
        kojo.接吻 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 9) {
    if (kojo.舔肛 == 0) {
      if (era.get(`talent:${target}:136`) == 1) {
        await era.printAndWait(`「魔王大人，后穴方才刚被畜生弄脏，您竟肯俯身去舔……这份宠爱实在教我受宠若惊。」`);
      } else if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「……那种污秽之处，连我自己都避之不及，您竟当真不嫌弃么。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「……魔王大人，请别舔那儿。我这副狼狈模样，实在不配您如此屈尊。」`);
      } else {
        await era.printAndWait(`「住手……！那种地方绝不行……！」`);
      }
      // CFLAG:TARGET:310  = 1（变量语义：CFLAG 族，TARGET:310）
      kojo.舔肛 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) == 1 &&
        (kojo.舔肛 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「请您尽情享用吧……如今连那处最见不得人的地方，也彻底归属您了……${heart(1)}」`);
        // CFLAG:310  = 6（变量语义：CFLAG 族，310）
        kojo.舔肛 = 6;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.舔肛 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……这畜生舌尖的温热与记忆中截然不同，烫得我腰都软了……」`);
        // CFLAG:310  = 5（变量语义：CFLAG 族，310）
        kojo.舔肛 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.舔肛 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……请别抬眼看我。您想做什么便做，莫要让我撞见您的目光。」`);
        // CFLAG:310  = 4（变量语义：CFLAG 族，310）
        kojo.舔肛 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.舔肛 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……随你便吧。」`);
        // CFLAG:310  = 3（变量语义：CFLAG 族，310）
        kojo.舔肛 = 3;
      } else if (kojo.舔肛 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「别舔那里……！放开我！」`);
        // CFLAG:310  = 2（变量语义：CFLAG 族，310）
        kojo.舔肛 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 21) {
    if (kojo.背后位 == 0) {
      if (era.get(`talent:${target}:0`) == 1) {
        if (era.get(`talent:${target}:136`) == 1) {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「虽说这姿态形同犬马，但只要是魔王大人所求，我便伏低身子，任您从后贯入。」`);
        } else if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「唔……趴伏着承接，还要同时应付身旁的畜生……这身子竟也渐渐受得住了。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「……魔王大人，请松开按着我背脊的手。我自己能伏稳，绝不乱动。」`);
        } else {
          await era.printAndWait(`「住手……！休想让我像畜生一样趴着受辱！」`);
        }
      } else {
        if (era.get(`talent:${target}:136`) == 1) {
          await era.printAndWait(`「身后已经为您敞开了，魔王大人……请将畜生留下的印记，全数换成您的吧。」`);
        } else if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「唔……这副身子竟自己把腰塌了下去，真是彻底没救了……」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「……魔王大人，从背后也好，至少不必让您瞧见我难堪的脸色。」`);
        } else {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「不要……！别从后面压上来……！」`);
        }
      }
      // CFLAG:322  = 1（变量语义：CFLAG 族，322）
      kojo.背后位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) == 1 &&
        (kojo.背后位 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「请进吧，魔王大人……我还撑得住，这副身子任您驱策……${heart(1)}」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「魔王大人，您看，不必您动手，我自己便把腰塌低了……${heart(1)}」`);
        } else {
          await era.printAndWait(`「……请您随意。我已伏稳了身姿，绝不会扫您的兴致。」`);
        }
        // CFLAG:322  = 7（变量语义：CFLAG 族，322）
        kojo.背后位 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.背后位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「唔……魔王大人，再深一点也无妨，我受得住……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「……我这般塌腰承接，可还算合乎您的规矩？」`);
        } else {
          await era.printAndWait(`「魔王大人……请扣紧我的腰，有您扶着，我便不至于软倒。」`);
        }
        // CFLAG:322  = 6（变量语义：CFLAG 族，322）
        kojo.背后位 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.背后位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「……魔王大人，请慢些挺动，我还咬牙撑着仪态呢。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「……呼，这副身子越来越不听理智使唤了。」`);
        } else {
          await era.printAndWait(`「……魔王大人，请别停下。您一停，身旁的兽息便又涌上来了。」`);
        }
        // CFLAG:322  = 5（变量语义：CFLAG 族，322）
        kojo.背后位 = 5;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (kojo.背后位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……唔，胀得发疼。可我没有往前躲开半步。」`);
        // CFLAG:322  = 4（变量语义：CFLAG 族，322）
        kojo.背后位 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.背后位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……随你吧。我自己知道该怎么伏低身子。」`);
        // CFLAG:322  = 3（变量语义：CFLAG 族，322）
        kojo.背后位 = 3;
      } else if (kojo.背后位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「住手……！今日已经折腾得够久了……！」`);

        // CFLAG:322  = 2（变量语义：CFLAG 族，322）
        kojo.背后位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 27) {
    if (kojo.背后位肛交 == 0) {
      if (era.get(`talent:${target}:136`) == 1) {
        await era.printAndWait(`「连后穴也要在这等场合呈给您么……好，我这就松开力气，请魔王大人尽管贯入。」`);
      } else if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「……后庭本是隐秘之处，如今竟也成了伺候这畜生的器皿，真是教人无言以对。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「……魔王大人，这般从后庭贯入，实在与处置牲畜无异……可若是您的旨意，我便受着。」`);
      } else {
        await era.printAndWait(`「不要……！后头绝不行，快停下！」`);
      }
      // CFLAG:TARGET:328  = 1（变量语义：CFLAG 族，TARGET:328）
      kojo.背后位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「请尽管进来吧，魔王大人……我后庭早已为您彻底软开了……${heart(1)}」`);
        } else {
          await era.printAndWait(`「……请您随意取用。无论几回，我都为您一一记着。」`);
        }
        // CFLAG:328  = 7（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「唔……后穴被撑得满满的，它还要再往深处探么……」`);
        } else {
          await era.printAndWait(`「……魔王大人，我这般俯身抬臀，角度可还顺手？」`);
        }
        // CFLAG:328  = 6（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「……唔，顶得太深了。可我撑住双臂，没有往前挪动半分。」`);
        } else {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「……魔王大人，请徐徐推进，我还尚未习惯这般胀痛。」`);
        }
        // CFLAG:328  = 5（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.背后位肛交 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……唔，多谢您事先知会一声，好歹让我有了准备。」`);
        // CFLAG:328  = 4（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……进来吧，我咬着牙撑着呢。」`);
        // CFLAG:328  = 3（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 3;
      } else if (kojo.背后位肛交 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「住手……！别往那种地方硬挤……！」`);
        // CFLAG:328  = 2（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 30) {
    if (kojo.手淫 == 0) {
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「……魔王大人，今日便由我亲手伺候您吧。您安坐着即可，其余交给我……${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「……我指间这点侍奉的本事，原都是您亲手调教出来的。」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「……连这种事也要我动手么。罢了，我来做便是。」`);
      } else {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「凭什么……！为何连这种龌龊差事都要我亲手来做！」`);
      }
      // CFLAG:TARGET:331  = 1（变量语义：CFLAG 族，TARGET:331）
      kojo.手淫 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) == 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「这样握持的松紧，您可还称心？我会一直留神您的呼吸……${heart(1)}」`);
        } else {
          await era.printAndWait(`「魔王大人，您什么都不必操劳，全权交由我伺候便好……」`);
        }
        // CFLAG:331  = 7（变量语义：CFLAG 族，331）
        kojo.手淫 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「……唔，您还要继续么。我这双手早已熟稔您的喜好了。」`);
        } else {
          await era.printAndWait(`「……请您莫要一直盯着我的脸。被您这样看着，我指尖都要发抖了。」`);
        }
        // CFLAG:331  = 6（变量语义：CFLAG 族，331）
        kojo.手淫 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.手淫 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「……这般轻重，可还算周全？」`);
        } else {
          await era.printAndWait(`「……您若受用，我便稳住手腕再伺候久些。」`);
        }
        // CFLAG:331  = 5（变量语义：CFLAG 族，331）
        kojo.手淫 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……唔，弄脏了您的手背，实在失礼。」`);
        // CFLAG:331  = 4（变量语义：CFLAG 族，331）
        kojo.手淫 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「……嗯，我照做便是。」`);
        // CFLAG:331  = 3（变量语义：CFLAG 族，331）
        kojo.手淫 = 3;
      } else if (kojo.手淫 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「荒唐……！这种事凭什么要我替你动手！」`);
        // CFLAG:331  = 2（变量语义：CFLAG 族，331）
        kojo.手淫 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 31) {
    if (kojo.口交_奴 == 0) {
      if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`「魔王大人，这张嘴如今早已彻底驯服，只认您的味道了……${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「……请您暂且莫动，容我自己寻个不至于呛咳的角度来伺候。」`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「……唔，既要我用嘴，我便照办。虽说实在有失体面。」`);
      } else {
        await era.printAndWait(`「休想……！你竟连我的嘴都不肯放过！」`);
      }
      // CFLAG:TARGET:332  = 1（变量语义：CFLAG 族，TARGET:332）
      kojo.口交_奴 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.口交_奴 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人，请慢用……我会一直含紧伺候，直到您亲口说够了为止……${heart(1)}」`);
        // CFLAG:332  = 7（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.口交_奴 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……您还意犹未尽么。无妨，我还能再为您含上一阵。」`);
        // CFLAG:332  = 6（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 6;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.口交_奴 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「唔……魔王大人，我会尽量把唇舌伺候得更周全些。」`);
        // CFLAG:332  = 5（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.口交_奴 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.print(`「魔王大人，请莫急躁，我会自己寻着换气的空当……唔。」`);
        await era.printAndWait(`「……请赐我一口喘息的工夫，我绝不想在您面前失态呛咳。」`);
        // CFLAG:332  = 4（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.口交_奴 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.print(`「唔……咕。横竖已经落到这步田地，再计较体面也无济于事。」`);
        await era.printAndWait(`「……你放心，我咽得下去，不必再压着我的头。」`);
        // CFLAG:332  = 3（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 3;
      } else if (kojo.口交_奴 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「放开……！嘴里还沾着恶心的兽味，快拿出去！」`);
        // CFLAG:332  = 2（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 34) {
    if (kojo.骑乘位 == 0) {
      if (era.get(`talent:${target}:0`) == 1) {
        if (era.get(`talent:${target}:136`) == 1) {
          await era.printAndWait(`「要我跨坐上去主动侍奉您么……是，我这便抬腿落座，请魔王大人好生检阅。」`);
        } else if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「……唔，由我居高临下地动腰，实在太不成体统了，我连目光都不知该往哪儿落。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「……魔王大人，请扶我腰际一把，方才折腾得久了，双腿有些发软。」`);
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「不行……！别逼我坐上去，我腿上根本使不上劲！」`);
        }
      } else {
        if (era.get(`talent:${target}:136`) == 1) {
          await era.printAndWait(`「既有畜生在旁，我更该亲自坐上来把您伺候妥当……请您安卧便好。」`);
        } else if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「……唔，这般主动迎合的架势，真教我臊得抬不起头。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「……魔王大人，请别一直仰头看着我，被您盯得我连腰都塌下去了。」`);
        } else {
          await era.printAndWait(`「住手……！凭什么要我自己坐上去迎合你！」`);
        }
      }
      // CFLAG:TARGET:335  = 1（变量语义：CFLAG 族，TARGET:335）
      kojo.骑乘位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) == 1 &&
        (kojo.骑乘位 <= 6 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(3) == 0) {
          await era.printAndWait(`「今日换我来侍奉您，魔王大人……您只管躺着，深浅快慢全由我为您拿捏……${heart(1)}」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「……这样起伏可还合您的意？我的腰力，比上回稳当多了吧……${heart(1)}」`);
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「魔王大人，您什么都不必费力……这本就是执事的分内差事。」`);
        }
        // CFLAG:335  = 7（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 7;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.骑乘位 <= 5 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「魔王大人，您看，不必您催促，我自己便会摆腰迎合了……${heart(1)}」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「……我替您放缓些，好让您仔仔细细看个分明。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「唔……请您稍候半刻，我双膝发颤，还得稳住身形……」`);
        } else {
          await era.printAndWait(`「……魔王大人，我这般骑乘侍奉，可还算体面周全？」`);
        }
        // CFLAG:335  = 6（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.骑乘位 <= 4 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.print(`「……请容我徐徐起伏，腰际实在酸软得紧。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「……魔王大人，您的手托在此处，我便稳当多了……唔。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「……唔，双颊烧得厉害，请您莫要笑话我的失态。」`);
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……这般伺候，还算入得了您的眼么。」`);
        }
        // CFLAG:335  = 5（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 5;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (kojo.骑乘位 <= 3 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「……唔，腿都酸透了。可既然坐了上来，我便不会半途而废。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「……魔王大人，我快撑不住了，请您搭把手。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「……呼，腰上这点迎合的章法，全是被它折腾出来的。」`);
        } else {
          await era.printAndWait(`「……还算满意么？若不满意，我便再放慢些。」`);
        }
        // CFLAG:335  = 4（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 4;
      } else if (
        era.get(`mark:${target}:2`) == 3 &&
        (kojo.骑乘位 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.print(`「……嗯。我自己坐下去，不必你动手按着。」`);
        await era.printAndWait(`「……我明白了。你想怎样，便怎样吧。」`);
        // CFLAG:335  = 3（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 3;
      } else if (kojo.骑乘位 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「休想……！凭什么要我主动跨坐上去！」`);
        // CFLAG:335  = 2（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 37) {
    if (kojo.肛门侍奉 == 0) {
      if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「魔王大人，连后庭的侍奉也请一并交给我吧……${heart(1)}」`);
      } else {
        await era.printAndWait(`「……唔，要我自己动腰用后穴伺候么，真是前所未有的难堪。」`);
      }
      // CFLAG:TARGET:338  = 1（变量语义：CFLAG 族，TARGET:338）
      kojo.肛门侍奉 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.肛门侍奉 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「魔王大人，后庭也交由我来伺候吧……您躺着受用便好……${heart(1)}」`);
        // CFLAG:338  = 6（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 6;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.肛门侍奉 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「唔……魔王大人，这样收紧夹持，您可还受用……」`);
        // CFLAG:338  = 5（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.肛门侍奉 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.print(`「魔王大人，我会尽量放轻动作，绝不至于磕碰了您……」`);
        // CFLAG:338  = 4（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.肛门侍奉 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……唔，我照做便是。横竖这张脸面早就丢尽了。」`);
        // CFLAG:338  = 3（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 3;
      } else if (kojo.肛门侍奉 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「住手……！要我用那种地方主动伺候你，做梦！」`);
        // CFLAG:338  = 2（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom == 43 && era.get(`tequip:${target}:43`)) {
    if (kojo.眼罩 == 0) {
      if (era.get(`talent:${target}:136`) == 1) {
        await era.printAndWait(`「魔王大人，蒙住双眼也无妨……纵使漆黑一片，我单凭触碰便认得出您的手……${heart(1)}」`);
      } else if (era.get(`talent:${target}:76`) == 1) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「……唔，别一下子遮得这样严实，我连站姿都还没稳住。」`);
      } else if (era.get(`talent:${target}:85`) == 1) {
        await era.printAndWait(`「……也好。蒙上眼睛，反倒省得瞧见周遭这些不堪入目的景象。」`);
      } else {
        await era.printAndWait(`「拿开……！蒙住眼睛，连那畜生何时扑上来我都看不见了！」`);
      }
      // CFLAG:TARGET:344  = 1（变量语义：CFLAG 族，TARGET:344）
      kojo.眼罩 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) == 1 &&
        (kojo.眼罩 <= 9 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「眼前一片漆黑……魔王大人，请牵住我的一只手，我便安心了……${heart(1)}」`);
        // CFLAG:TARGET:344  = 10（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 10;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.眼罩 <= 8 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……呼，看不见倒落得清静。方才那些畜生的丑态，总算不必再盯着看了。」`);
        // CFLAG:TARGET:344  = 9（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 9;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 7 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……魔王大人，只要您还在身侧，纵然什么都看不见，我也绝不慌乱。」`);
        // CFLAG:TARGET:344  = 8（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 8;
      } else if (
        era.get(`talent:${target}:76`) == 1 &&
        (kojo.眼罩 <= 6 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……遮住也好，至少不必分辨压在身上的究竟是哪一头。」`);
        // CFLAG:TARGET:344  = 7（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 7;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.眼罩 <= 5 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……请您扶我一把，我不想在您面前失足摔倒。」`);
        // CFLAG:TARGET:344  = 6（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 6;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 4 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……唔，我在静候您的声音。您若不开口，我便不知手脚该往哪儿放。」`);
        // CFLAG:TARGET:344  = 5（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 5;
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (kojo.眼罩 <= 3 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……请您别走远。」`);
        // CFLAG:TARGET:344  = 4（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 4;
      } else if (
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 2 || game.kojo.口上开关 == 2)
      ) {
        await era.printAndWait(`「……嗯，蒙上就是了。横竖看与不看，一样狼狈。」`);
        // CFLAG:TARGET:344  = 3（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 3;
      } else if (kojo.眼罩 <= 1 || game.kojo.口上开关 == 2) {
        await era.printAndWait(`「住手……！看不见只会更难受……！」`);
        // CFLAG:TARGET:344  = 2（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 2;
      }
      return 0;
    }
  } else if (era_flag.selectcom == 43 && ((era.get(`tequip:${target}:43`) || 0) == 0)) {
    if (
      era.get(`talent:${target}:136`) == 1 &&
      (kojo.肛门侍奉 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「眼罩取下来了么……光线陡然刺眼，我反倒有些怀念方才只听您声音的黑暗了……${heart(1)}」`);
      // CFLAG:444  = 4（变量语义：CFLAG 族，444）
      kojo.兽奸眼罩 = 4;
    } else if (
      era.get(`talent:${target}:76`) == 1 &&
      (kojo.肛门侍奉 < 3 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`「……拿下来了。重见光亮，连眼前这片狼藉都躲不过去了呢。」`);
      // CFLAG:444  = 3（变量语义：CFLAG 族，444）
      kojo.兽奸眼罩 = 3;
    } else if (
      era.get(`talent:${target}:85`) == 1 &&
      (kojo.肛门侍奉 < 2 || game.kojo.口上开关 == 2)
    ) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「……唔，光线有些晃眼。多谢您替我摘下，能重新看见您，心里踏实多了。」`);
      // CFLAG:444  = 2（变量语义：CFLAG 族，444）
      kojo.兽奸眼罩 = 2;
    } else if (kojo.兽奸眼罩 < 1 || game.kojo.口上开关 == 2) {
      await era.printAndWait(`「咳……总算摘下来了！把我蒙在黑里任畜生摆布，你安的什么心！」`);
      // CFLAG:444  = 1（变量语义：CFLAG 族，444）
      kojo.兽奸眼罩 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom == 56) {
    if (kojo.交谈 == 0) {
      if (era.get(`tequip:${target}:53`)) {
        if (era.get(`talent:${target}:136`) == 1) {
          await era.printAndWait(`「魔王大人，今日也请说说外头的见闻吧……无论什么琐事，我都想听您讲……${heart(1)}」`);
        } else if (era.get(`talent:${target}:76`) == 1) {
          await era.printAndWait(`「……唯有像这样陪您说上几句话时，我才觉得自己还保着几分人的体面。」`);
        } else if (era.get(`talent:${target}:85`) == 1) {
          await era.printAndWait(`「……嗯，只要您肯开口跟我说话，这点煎熬我还撑得住。」`);
        } else {
          await era.printAndWait(`「……还有什么可谈的。落到这步田地，多说无益。」`);
        }
      }
      // CFLAG:357  = 1（变量语义：CFLAG 族，357）
      kojo.交谈 = 1;
      return 0;
    } else {
      if (era.get(`tequip:${target}:53`)) {
        if (
          era.get(`talent:${target}:136`) == 1 &&
          (kojo.交谈 <= 4 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「魔王大人，请再多说几句吧……畜生的喘息我不想听，唯有您的声音能让我静下心来……${heart(1)}」`);
          // CFLAG:357  = 5（变量语义：CFLAG 族，357）
          kojo.交谈 = 5;
        } else if (
          era.get(`talent:${target}:76`) == 1 &&
          (kojo.交谈 <= 3 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`「……嗯，您说话的时候，我还能把心神收回来几分。」`);
          // CFLAG:357  = 4（变量语义：CFLAG 族，357）
          kojo.交谈 = 4;
        } else if (
          era.get(`talent:${target}:85`) == 1 &&
          (kojo.交谈 <= 2 || game.kojo.口上开关 == 2)
        ) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……魔王大人，请您继续说下去，莫要停下来。」`);
          // CFLAG:357  = 3（变量语义：CFLAG 族，357）
          kojo.交谈 = 3;
        } else if (kojo.交谈 <= 1 || game.kojo.口上开关 == 2) {
          await era.printAndWait(`「……嗯，我听着呢。就这样吧。」`);
          // CFLAG:357  = 2（变量语义：CFLAG 族，357）
          kojo.交谈 = 2;
        }
      }
      return 0;
    }
  }

  return 0;
}

/**
 * kojo_message_palamcng_14：参数变动口上（CFLAG:221-230
 * 首次超 Lv2/绝顶/处女丧失 事件口上）。本地 P/A 变量由复核补声明（见
 * 文件头 review 清单）。空模板（1 处填空除外），保留计数器写入。
 *
 * C 类加厚（2026-10-17）：9 块台词各「1 → 4 选 1」（原文为第一选 + 3 条同腔调变体，
 * 本函数 112 条）；轴/等级/阈值/「首次」槽/置位语义一字未动（`_c-palamcng-verify.cjs` 钉住）。
 */
async function kojo_message_palamcng_14(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  // 本函数台词实参用的两条局部量（本次补写）：对象名 + 随关系解析的称呼。
  const TGT = chara_callname(target);
  const AM =
    era.get(`talent:${target}:85`) === 1 || era.get(`talent:${target}:76`) === 1
      ? '魔王大人'
      : '你这家伙';
  const kojo = chara(target).kojo;

  if (era.get(`tequip:${target}:45`)) {
    return 0;
  }

  if (game.train.失神) {
    return 0;
  }

  // 赋值 P = PALAM:3 + UP:3
  const P1 = chara(target).train.润滑 + chara(target).train.润滑增量;
  if (P1 > PALAMLV[2] && kojo.首次润滑Lv2 == 0) {
    if (era.get(`talent:${target}:85`) == 1) {
      if (era_flag.selectcom == 50) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「唔……不用再费心教导了，那里已经自己湿透了。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「明明还没来得及碰，身子倒先替我迎上去了……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「不必特意抹这些，这副身子早就记得该怎么承接您了。」`);
        } else {
          await era.printAndWait(`「真是失仪……还没等您开口，那里就先备妥了。」`);
        }
      } else {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「腿根滑得一塌糊涂……面对您，我竟连这份难堪都觉得舒坦。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「下身湿成这副模样，心里反倒松了口气……真是越来越不成体统了。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「已经湿成这样了，实在没脸再在您面前装作无动于衷。」`);
        } else {
          await era.printAndWait(`「沾得满腿都是滑腻，可只要是为您，我便不觉肮脏。」`);
        }
      }
    } else {
      if (era_flag.selectcom == 50) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「唔……那种地方怎么会自己出水……我好歹是个男人！」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「别开玩笑了，男人的身子怎么可能湿成这样……」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「下面竟然滑得发黏……这种丢人的事，我绝不会承认。」`);
        } else {
          await era.printAndWait(`「唔……不过是涂了东西罢了，才不是我自己在发情。」`);
        }
      } else {
        if (rand_n(4) == 0) {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「这算什么……我明明什么都没做，腿根就自己湿透了。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「可恶……嘴上还没松口，下面倒先替我露了怯。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「别误会，这不过是身子出了毛病，绝不是我顺从了你。」`);
        } else {
          await era.printAndWait(`「还没动真格呢，下面怎么就先应上了……真是不像话。」`);
        }
      }
    }
    // CFLAG:TARGET:221  = 1（变量语义：CFLAG 族，TARGET:221）
    kojo.首次润滑Lv2 = 1;
  }

  // 赋值 P1 = PALAM:5 + UP:5
  const P2 = chara(target).train.欲情 + chara(target).train.欲情增量;
  if (P2 > PALAMLV[2] && kojo.首次欲情Lv2 == 0) {
    if (era.get(`talent:${target}:85`) == 1) {
      if (era_flag.selectcom == 51) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「魔王大人，我身上这股燥热是谁点起来的，您最清楚不过了。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「${AM}，这把火是您亲自引燃的……我不躲，也躲不开了。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「${AM}，浑身都在发烫……这种失态的话本不该说，可我实在压不住。」`);
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「${AM}，火是您点的，只要看着您，胸口就烧得更厉害。」`);
        }
      } else {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「想要您……这两个字说出口，连我自己都觉得失了分寸。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「明明教养告诉我该克制，可嘴一张开，吐出来的全是渴求。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「想请您停手，话到唇边却变成了再靠近些……请恕我失礼。」`);
        } else {
          await era.printAndWait(`「越是压抑，血就越往小腹涌……今晚怕是守不住规矩了。」`);
        }
      }
    } else {
      if (era_flag.selectcom == 51) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「唔……下身胀得生疼，你这卑鄙家伙究竟下了什么药！」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「混账，用药物逼人发情算什么本事……我绝不会认账。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「那里硬得发痛，按着也没用……你别得意得太早。」`);
        } else {
          await era.printAndWait(`「药劲冲得头昏脑胀，可想让我向你摇尾乞怜，休想。」`);
        }
      } else {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「我这是怎么了……明明没喝药，浑身却烧得不像自己。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「荒唐……我是个堂堂男儿，怎会被这点碰触撩得心神大乱。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「这股燥热太不对劲了，绝不能让你看穿我现在的模样。」`);
        } else {
          await era.printAndWait(`「呼吸越来越烫……再这样下去，体面都要保不住了。」`);
        }
      }
    }
    // CFLAG:222  = 1（变量语义：CFLAG 族，222）
    kojo.首次欲情Lv2 = 1;
  }

  // 赋值 P2 = PALAM:8 + UP:8
  const P3 = chara(target).train.耻情 + chara(target).train.耻情增量;
  if (P3 > PALAMLV[2] && kojo.首次耻情Lv2 == 0) {
    if (era.get(`talent:${target}:85`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「被您这样细细打量，我连耳根都烧得发疼……」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「实在太难为情了……您多看一眼，我的脊背就矮下一寸。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「羞耻得几乎抬不起头，可若是您想看，我便不敢遮挡。」`);
      } else {
        await era.printAndWait(`「真是不堪入目……偏偏您一笑，我就更不知手脚该往哪儿放。」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「别用那种眼神盯着我！你连最起码的礼节都不懂吗。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「喂，把脸转过去……被人这样看着，实在成何体统。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「闭嘴，别看！我这一双手挡哪儿都不体面，全是你害的。」`);
      } else {
        await era.printAndWait(`「盯着别人狼狈的模样取乐，这就是你的做派吗……真下作。」`);
      }
    }
    // CFLAG:223  = 1（变量语义：CFLAG 族，223）
    kojo.首次耻情Lv2 = 1;
  }

  // 赋值 P3 = PALAM:10 + UP:10
  const P4 = chara(target).train.恐怖 + chara(target).train.恐怖增量;
  if (P4 > PALAMLV[2] && kojo.首次恐怖Lv2 == 0) {
    if (era.get(`talent:${target}:85`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「怕……这种丢人的字眼，我竟在您面前脱口而出了。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「魔王大人，我确实在发抖……请别笑话我这副没出息的样子。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「活了这么大，头一回连脊背都发凉，却还是不敢退后半步。」`);
      } else {
        await era.printAndWait(`「手心全是冷汗……若是您真动了怒，我大概连站都站不稳。」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「别小看人了，我怕的不是皮肉之苦，是怕自己哪天会习惯。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「疼我咬牙就能忍过去……最让人发寒的，是你那副漫不经心的样子。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「我不会向你求饶，哪怕手脚发软，骨头也得挺直了。」`);
      } else {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「听好了，我怕的不是今晚，是怕明天醒来时自己不再恨你。」`);
      }
    }
    // CFLAG:224  = 1（变量语义：CFLAG 族，224）
    kojo.首次恐怖Lv2 = 1;
  }

  if (era.get(`nowex:${target}:0`) > 0 && kojo.首次C绝顶_K14 == 0) {
    if (era.get(`talent:${target}:85`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「魔王大人，要去了……请您看着我，别移开眼。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「${AM}，实在忍不住了……这副失态的模样，全献给您。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「去了……！${AM}，请扶我一把，腰已经使不上力了……」`);
      } else {
        await era.printAndWait(`「${AM}，恕我失礼……在您手里泄出来，竟这么痛快。」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「唔……！在这种地方被弄到高潮……太屈辱了！」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「住手……！怎么可能这样就去了……我不承认！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「啊啊……！真丢人，快把刚才那一幕从脑子里忘掉！」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……！别看着我发抖的样子，滚开……！」`);
      }
    }
    // CFLAG:214  = 1（变量语义：CFLAG 族，214）
    kojo.首次C绝顶_K14 = 1;
  }

  if (era.get(`nowex:${target}:1`) > 0 && kojo.首次V绝顶 == 0) {
    if (era.get(`talent:${target}:76`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「又去了……明明是副转生来的女体，腰一软就彻底交代了。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「里面缩得停不下来，一抬腰就攀上了顶……真是越发不知廉耻。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「才刚缓过气，里面又抽着去了……这副身子彻底归您调教了。」`);
      } else {
        await era.printAndWait(`「什么体面都顾不上了，只要里面被填满，脑子就一片空白。」`);
      }
    } else if (era.get(`talent:${target}:85`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「魔王大人……里面太深了，我、我真的撑不住了……」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「${AM}……不行，小腹深处像被点着了一样……要去了！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「${AM}……请暂且停一停，再动一下我就要当场失态了……」`);
      } else {
        await era.printAndWait(`「${AM}……请恕仆从无礼，里面实在受不住了……」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「唔……！我明明本是男儿身，怎么可能从里面高潮……！」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「骗人的吧……这种多出来的器官，怎么会爽得让人发疯……！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「啊啊……！停下，快停下！我不该觉得舒服的……！」`);
      } else {
        await era.printAndWait(`「唔……！里面痉挛得停不下来……这绝不算数！」`);
      }
    }
    // CFLAG:TARGET:226  = 1（变量语义：CFLAG 族，TARGET:226）
    kojo.首次V绝顶 = 1;
  }

  if (era.get(`nowex:${target}:2`) > 0 && kojo.首次A绝顶 == 0) {
    if (era.get(`talent:${target}:76`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「连后穴都去得这么干脆……这具身子已经彻底不听我的使唤了。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「后面绞得发麻，脑子都烧糊涂了……请您尽情享用吧。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「从后面攀上顶的感觉，竟比前面还要蚀骨……真是没救了。」`);
      } else {
        await era.printAndWait(`「后穴还在抽搐，请别急着抽出去，让我再多承一会儿。」`);
      }
    } else if (era.get(`talent:${target}:85`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「魔王大人，请恕罪……连后面都守不住，在您面前出了丑。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「${AM}，恕我失仪……后穴被顶得发软，实在憋不住了。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「${AM}……那里也去了，请容我埋一会儿脸，实在没脸见人。」`);
      } else {
        await era.printAndWait(`「${AM}，真是失态……没想到后面也能为您高潮到这种地步。」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「咕……！后、后面怎么会……啊啊！」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「唔……胡闹！那种地方怎么可能让人去了……！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「咕……！太不成体统了，快从我后面滚出去……！」`);
      } else {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「唔……腰都麻了，这种屈辱绝不能算完……！」`);
      }
    }
    // CFLAG:227  = 1（变量语义：CFLAG 族，227）
    kojo.首次A绝顶 = 1;
  }

  if (era.get(`nowex:${target}:3`) > 0 && kojo.首次B绝顶 == 0) {
    if (era.get(`talent:${target}:85`) == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「胸口又麻又烫……请您手下留情，再揉下去又要去了。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「前面两点发胀得厉害，您的指尖一擦过，我就站不稳了。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「别再捏胸口了……！再这样下去，我连礼数都要忘光了。」`);
      } else {
        await era.printAndWait(`「胸口烧得难受……您若再逗弄，我就要厚着脸皮开口求饶了。」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「唔……！不过是被揉了几下胸口，我怎么会去了……！」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「住手！男人的胸口怎么可能敏感成这样……！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「啊啊……！连这里都背叛了我……真是天大的笑话！」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……！别碰了，再碰我真要疯了……！」`);
      }
    }
    // CFLAG:TARGET:228  = 1（变量语义：CFLAG 族，TARGET:228）
    kojo.首次B绝顶 = 1;
  }

  // 赋值 A = UP:11 + UP:12
  const A =
    (era.get(`delta:${target}:11`) || 0) + (era.get(`delta:${target}:12`) || 0);
  if (game.train.处女丧失 == 1 && kojo.处女丧失 == 0) {
    if (game.train.主人导致处女丧失 == 1) {
      if (
        era.get(`talent:${target}:76`) == 1 &&
        (A < 500 || game.system.反抗刻印回避 == 1)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「魔王大人，我把最要紧的第一次交出去了……请您务必收好。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「${AM}，这份清白从今往后只归您所有，请尽情享用吧。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「疼是疼了些，可只要是交给您，连这阵撕裂感都让人安心。」`);
        } else {
          await era.printAndWait(`「${AM}，这一回不是被强夺，是我心甘情愿奉上的。」`);
        }
      } else if (
        era.get(`talent:${target}:85`) == 1 &&
        (A < 500 || game.system.反抗刻印回避 == 1)
      ) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「既然是您拿走的，那我便心服口服，绝无半句怨言。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「交托给魔王大人，倒也不算辱没了我这副身子。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「您拿走了我的第一次……那往后，我也只配侍奉您一人了。」`);
        } else {
          await era.printAndWait(`「能把这份最初的自己献给您，我并不觉得委屈。」`);
        }
      } else {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「唔……！你竟敢把我的第一次夺走……这笔账我记一辈子。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「可恶……生疼得让人发抖，你满意了吗，混账东西！」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「别以为破了身就能折断我的脊梁，我绝不会饶过你。」`);
        } else {
          await era.printAndWait(`「唔……身子毁在你手里，这份耻辱我早晚要讨回来。」`);
        }
      }
    } else {
      if (era.get(`talent:${target}:76`) == 1) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「偏偏不是交在您手里……这笔糊涂账，我心里记着。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「不是您拿走的……明明这副身子早该由您先开封才对。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「被旁人抢了先，真是扫兴……不过心和身子，往后还是您的。」`);
        } else {
          await era.printAndWait(`「名字我懒得记，只是觉得对不住您的栽培。」`);
        }
      } else if (era.get(`talent:${target}:85`) == 1) {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「对不起，魔王大人……没能把完壁之身留到您面前。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「不是您……${AM}，请恕仆从无能，污了这副身子。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「偏偏是旁人夺走的……我自己都嫌这副身子不干净了。」`);
        } else {
          await era.printAndWait(`「${AM}，这份愧疚我记在心里，日后定当加倍侍奉赔罪。」`);
        }
      } else {
        if (rand_n(4) == 0) {
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「唔……竟然在这种地方不明不白地丢了清白，真是可笑。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「体面碎得一干二净……算了，连计较的力气都没了。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「第一次丢得如此荒唐，说出去怕是没人会信吧。」`);
        } else {
          await era.printAndWait(`「唔……疼得发麻，可比起疼，更让我恶心的是这份处境。」`);
        }
      }
    }
    // CFLAG:TARGET:229  = 1（变量语义：CFLAG 族，TARGET:229）
    kojo.处女丧失 = 1;
  }
}

/**
 * kojo_message_markcng_14：刻印变动口上（TFLAG:21-24 == 3
 * 时各首次 Lv3 事件）。空模板骨架。
 */
async function kojo_message_markcng_14(rand) {
  void rand;
  const target = era_flag.target;
  // 本函数台词实参用的两条局部量（本次补写）：对象名 + 随关系解析的称呼。
  const TGT = chara_callname(target);
  const AM =
    era.get(`talent:${target}:85`) === 1 || era.get(`talent:${target}:76`) === 1
      ? '魔王大人'
      : '你这家伙';
  const kojo = chara(target).kojo;

  if (era.get(`tequip:${target}:45`)) {
    return 0;
  }

  if (game.system.苦痛刻印变动 == 3 && kojo.苦痛刻印Lv3 == 0) {
    if (era.get(`talent:${target}:85`) == 1) {
      await era.printAndWait(`「剧痛已经刻进骨头里了……魔王大人，既然是您的手笔，我便受着。」`);
    } else {
      await era.printAndWait(`「疼得眼前发黑……可越是这样，我越不会在你面前求饶。」`);
    }
    // CFLAG:297  = 1（变量语义：CFLAG 族，297）
    kojo.苦痛刻印Lv3 = 1;
  }

  if (game.system.快乐刻印变动 == 3 && kojo.快乐刻印Lv3 == 0) {
    if (era.get(`talent:${target}:85`) == 1) {
      await era.printAndWait(`「连欢愉都烙在身上了……往后不必您吩咐，身子便会先一步应答。」`);
    } else {
      await era.printAndWait(`「唔……腰自己迎了上去，绝不是我的本意，快停下！」`);
    }
    // CFLAG:298  = 1（变量语义：CFLAG 族，298）
    kojo.快乐刻印Lv3 = 1;
  }

  if (game.system.屈服刻印变动 == 3 && kojo.屈服刻印Lv3 == 0) {
    if (era.get(`talent:${target}:85`) == 1) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「脊梁彻底弯下去了……魔王大人，请收下我这份臣服。」`);
    } else {
      await era.printAndWait(`「膝盖先于理智跪了下去……我明明什么都没打算认。」`);
    }
    // CFLAG:299  = 1（变量语义：CFLAG 族，299）
    kojo.屈服刻印Lv3 = 1;
  }

  if (game.system.反抗刻印变动 == 3 && kojo.反抗刻印Lv3 == 0) {
    if (era.get(`talent:${target}:85`) == 1) {
      await era.printAndWait(`「抱歉，魔王大人……哪怕心悦于您，这口气我也实在咽不下去。」`);
    } else {
      await era.printAndWait(`「心里这股倔劲还没散，只要它还在，我就还是我自己。」`);
    }
    // CFLAG:300  = 1（变量语义：CFLAG 族，300）
    kojo.反抗刻印Lv3 = 1;
  }
}

/**
 * self_kojo_k14：调教后自慰/百合/朝口交/调教后性交/夜袭/
 * 卖却/妊娠发觉/生产/育儿室/亲离/死亡/寿命 十二支（TFLAG:13 分派）。
 * Q 由调用方传入（AFTERTRAIN_MASTURBATION_CHECK 的 Q==1 助手/ Q==2 野犬 判定）。
 *
 * **已加厚（B 类 §self_kojo）**：36 处单句 → 200 处。走两条路：
 *   ① **同处多变体**：每处按本文件既有的 `rand_n` 阶梯
 *      （`rand_n(N) == 0` → … → `else`）随机挑一条，**原句留在池内第 1 位**
 *      （首臂），池大小 2–5，按该状态能说出几个不同角度定，不铺满一律五条。
 *   ② **补未覆盖的状态分支**（K5 有、本份无），全部**追加在链末**，既有分支
 *      一格不动：
 *      · 自慰支：淫乱 76 之下再分「尻穴狂 77」（K5 的最高档是 76+77）；
 *      · 百合支：爱慕 85 之下再分「快乐刻印刚变动」（刻印压下来那一下）；
 *      · 卖却支：四支各再分「种族 314==9」（魔族；本作任何角色都可经魔族化达成）；
 *      · 妊娠发觉/生产：链末追加 妊娠相手 6（怪物·触手）/ 5（野狗）/ 7（狂王）
 *        与 反抗刻印Lv3（MARK:3==3）四支（K5 同支有 5/7 与 mark:3）；
 *      · 育儿室：追加「153/154 都没有」的兜底支（原代码在此为**静默**）。
 *  置位语义、阈值、分支先后一律未动 —— 新的 77 细分两支同写 4，与原档一致。
 *
 * 独白场合没有「对方在场」，非 85 支不直呼魔王（用「他」/「您」，或根本不提）；
 * `${AM}` 只出现在 85 支（那里才解析成「魔王大人」），避免变成「你这家伙」。
 */
async function self_kojo_k14(rand, q) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const kojo = chara(target).kojo;
  let Q = q;
  // AM = 对魔王的称呼：建立了关系（爱慕 85 / 淫乱 76）才叫「魔王大人」，
  //      否则按 K14（男性贵公子）的顶撞口吻用「你这家伙」——与
  //      `kojo_message_com_14` / `kojo-newplay-k14.js` 的 `addr` 同一套解析。
  //      本函数只在 85 支用它（独白里非 85 支不直呼）。
  const AM =
    era.get(`talent:${target}:85`) === 1 || era.get(`talent:${target}:76`) === 1
      ? '魔王大人'
      : '你这家伙';

  if (game.train.初吻与自我口上 == 1) {
    if (era.get(`talent:${target}:9`) == 1) {
      if (rand_n(5) == 0) {
        await era.printAndWait(`「呵呵……手自己就伸下去了，真省心，都不用我操心了。」`);
      } else if (rand_n(4) == 0) {
        await era.printAndWait(`「是谁在喘气？哦，是我自己啊……那就随它去吧。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「不疼了，也不觉得羞耻了……原来坏透了反而轻松。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「门明明关着，我对着空墙笑什么呢……想不起来了。」`);
      } else {
        await era.printAndWait(`「跪久了想站，站着又想跪……这副身子大概真烧坏了。」`);
      }
    } else if (Q == 1) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「头一回给谁早已无所谓，剩下的，不过是照着规矩伺候罢了。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「她指腹上的薄茧蹭过皮肤，倒比记住她的脸更容易。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「换了个人碰，身子照样起了反应……真是越来越不挑了。」`);
      } else {
        await era.printAndWait(`「临走前还替我掖了被角，在这种地方讲体贴，未免多余。」`);
      }
    } else if (Q == 2) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「滚远了吧……不用睁眼，我也闻得到屋里残留的腥气。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「那畜生身上的味道，拿冷水冲了三遍都散不干净。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「畜生倒比人干脆，至少它不会一边羞辱我，一边问我叫什么。」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「它凑上来的时候，我竟没能立刻推开……这种事绝不能让外人知道。」`);
      }
    } else {
      if (
        era.get(`talent:${target}:76`) &&
        (kojo.调教后自慰 < 4 || game.kojo.口上开关 == 2)
      ) {
        if (era.get(`talent:${target}:77`) == 1) {
          if (rand_n(4) == 0) {
            await era.printAndWait(`「前面还没怎么碰，后面倒先空虚得发慌……真是越发不像话了。」`);
          } else if (rand_n(3) == 0) {
            await era.printAndWait(`「手指不知不觉就绕去了后头，那里记下的滋味，比脑子深得多。」`);
          } else if (rand_n(2) == 0) {
            await era.printAndWait(`「前头只是敷衍，真正叫人坐立难安的在后面……幸好屋里没人。」`);
          } else {
            await era.printAndWait(`「自己坐下去的时候，我死死咬住了手背，生怕漏出半点放浪的声响。」`);
          }
        } else {
          if (rand_n(5) == 0) {
            await era.printAndWait(`「方才那几回根本不够……被您调教成这样，叫我今晚怎么入睡。」`);
          } else if (rand_n(4) == 0) {
            await era.printAndWait(`「又压不住了……快些解决吧，天亮前总得养足精神伺候您。」`);
          } else if (rand_n(3) == 0) {
            await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「嘴上还端着架子，手却比谁都老实……罢了，由它去吧。」`);
          } else if (rand_n(2) == 0) {
            await era.printAndWait(`「这已经是第二回了，明明上回还发过誓绝不再犯。」`);
          } else {
            await era.printAndWait(`「还是把灯熄了吧，在亮处看自己这副模样，实在有辱斯文。」`);
          }
        }
        // CFLAG:261  = 4（变量语义：CFLAG 族，261）
        kojo.调教后自慰 = 4;
      } else if (
        era.get(`talent:${target}:85`) &&
        (kojo.调教后自慰 < 3 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(5) == 0) {
          await era.printAndWait(`「${AM}……请恕仆从僭越，容我借着您留下的余温，再慰藉一回。」`);
        } else if (rand_n(4) == 0) {
          await era.printAndWait(`「指缝里似乎还沾着您的余温，实在舍不得就这么洗掉。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「泄完后也不想起身，这样闭着眼，就权当您还在身边吧。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「脑子里全是您刚才垂眸看我的样子，手怎么也停不下来。」`);
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「请容我失礼这一回……我只是想再确认一遍，刚才不是一场梦。」`);
        }
        // CFLAG:261  = 3（变量语义：CFLAG 族，261）
        kojo.调教后自慰 = 3;
      } else if (
        era.get(`abl:${target}:31`) >= 3 &&
        (kojo.调教后自慰 < 2 || game.kojo.口上开关 == 2)
      ) {
        if (rand_n(5) == 0) {
          await era.printAndWait(`「手指探进去时，里面还滚烫湿滑，像是刚才的折腾从未停过。」`);
        } else if (rand_n(4) == 0) {
          await era.printAndWait(`「里头还热着，就像人刚走，案上的茶却还没凉透。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「黏糊糊的一片，擦了两回还是止不住地往外渗。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「不该记住的酥麻全刻在骨子里，该守住的规矩倒忘了个干净。」`);
        } else {
          await era.printAndWait(`「按住小腹慢慢揉着，竟有种想把那股热意多留片刻的念头。」`);
        }
        // CFLAG:261  = 2（变量语义：CFLAG 族，261）
        kojo.调教后自慰 = 2;
      } else if (kojo.调教后自慰 < 1 || game.kojo.口上开关 == 2) {
        if (rand_n(5) == 0) {
          await era.printAndWait(`「至少把手洗干净了再碰……这是我仅剩的一点体面。」`);
        } else if (rand_n(4) == 0) {
          await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「冷水浇在手上刺骨得紧，这样正好，能让人清醒几分。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「先净手吧……哪怕做了这种不堪的事，我也还没堕落到不讲规矩。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「这大概是最后一件由我自己做主的事了，等手伸下去，就彻底守不住了。」`);
        } else {
          await era.printAndWait(`「巾帕折好挂回原处……总得有几样规矩照旧，才不至于迷失了自己。」`);
        }
        // CFLAG:261  = 1（变量语义：CFLAG 族，261）
        kojo.调教后自慰 = 1;
      }
    }
  }

  if (game.train.初吻与自我口上 == 2) {
    if (
      era.get(`talent:${target}:76`) &&
      (kojo.百合PLAY < 5 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(5) == 0) {
        await era.printAndWait(`「和女子这样纠缠……我竟连自己该压低嗓子还是放软身段都拿不准。」`);
      } else if (rand_n(4) == 0) {
        await era.printAndWait(`「她比我熟稔得多，一个大男人反倒要人带着走，传出去真是笑话。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「她压根没把我当男人看待，也好，省得我再费神端着架子。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「她哭出来的时候，我头一个念头竟是替她抿去眼泪，别叫人听见。」`);
      } else {
        await era.printAndWait(`「下回若还要安排这种事，还请提前知会一声，好让我有个准备。」`);
      }
      // CFLAG:262  = 5（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 5;
    } else if (
      era.get(`talent:${target}:85`) &&
      (kojo.百合PLAY < 4 || game.kojo.口上开关 == 2)
    ) {
      if (game.system.快乐刻印变动 == 3) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「刻印压下来的那一刻，身子就彻底由不得自己了……真是可恨。」`);
        } else {
          await era.printAndWait(`「嘴上喊着停，腰却忍不住贴上去，请您千万别信我这副失态的模样。」`);
        }
      } else {
        if (rand_n(5) == 0) {
          await era.printAndWait(`「${AM}，您若一直在一旁看着，我实在没法专心应对她。」`);
        } else if (rand_n(4) == 0) {
          await era.printAndWait(`「您想看便看吧，左右我这副身子已经毫无秘密可言。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「劳烦把灯吹了吧，有些事在明晃晃的灯光下实在做不出来。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「她在等我开口，可我满脑子都是您，实在不知该说什么才不失礼。」`);
        } else {
          await era.printAndWait(`「您这样一言不发地瞧着，比直接责罚我还要叫人难受。」`);
        }
      }
      // CFLAG:262  = 4（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 4;
    } else if (
      era.get(`abl:${target}:33`) >= 3 &&
      (kojo.百合PLAY < 3 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(5) == 0) {
        await era.printAndWait(`「她的手比您的柔软许多，可贴在身上，我心里却空落落的。」`);
      } else if (rand_n(4) == 0) {
        await era.printAndWait(`「力道太轻了，既按不住我，也压不下心底那股焦躁。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「她凑在耳边低声劝我别怕，可我怕的究竟是什么，她并不明白。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「两人都试着去主导，到头来谁也没真正占着上风。」`);
      } else {
        await era.printAndWait(`「她低头理头发的模样很温柔，我却下意识别开了脸。」`);
      }
      // CFLAG:262  = 3（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 3;
    } else if (
      era.get(`abl:${target}:22`) >= 3 &&
      (kojo.百合PLAY < 2 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(5) == 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「被她按住腰肢的时候，我竟没有第一时间挣开。」`);
      } else if (rand_n(4) == 0) {
        await era.printAndWait(`「她的掌心覆在我背上，我忍了忍，到底没翻身把她推下去。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「不挣扎并不是顺从，只是没必要在这种事上白费力气。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「腰侧被掐出了红印，明天大概会发青，就权当记下一笔吧。」`);
      } else {
        await era.printAndWait(`「她说我连喘息都带着股拘谨劲儿……倒是看得很准。」`);
      }
      // CFLAG:262  = 2（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 2;
    } else if (kojo.百合PLAY < 1 || game.kojo.口上开关 == 2) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「两人都生疏得很，纠缠在一处实在难看。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「礼数早就丢在门外了，这样也好，省得彼此客套。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「是谁先失了分寸，我已经记不清了……这可真不像平时的我。」`);
      } else {
        await era.printAndWait(`「事后她低声说了句抱歉，其实该赔礼的人是我才对。」`);
      }
      // CFLAG:262  = 1（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 1;
    }
  }

  if (game.train.初吻与自我口上 == 3) {
    if (
      era.get(`talent:${target}:76`) == 1 &&
      (kojo.朝口交 < 3 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(5) == 0) {
        await era.printAndWait(`「天刚亮，头一件事便是跪在床前张嘴……真是越活越回去了。」`);
      } else if (rand_n(4) == 0) {
        await era.printAndWait(`「人还没完全清醒，膝盖倒先熟门熟路地弯了下去。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「只含一口就收手，这话我在心里念了三遍，可舌尖还是缠了上去。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「铜镜里那个跪姿端正的人，伺候得如此熟练，倒让我自己都觉得陌生。」`);
      } else {
        await era.printAndWait(`「还是趁天未大亮赶紧侍奉完吧，若被旁人撞见，又要多费口舌。」`);
      }
      // CFLAG:263  = 3（变量语义：CFLAG 族，263）
      kojo.朝口交 = 3;
    } else if (
      era.get(`talent:${target}:85`) &&
      (kojo.朝口交 < 3 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(5) == 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「${AM}早安。晨间侍奉已备妥，请用我这张嘴。」`);
      } else if (rand_n(4) == 0) {
        await era.printAndWait(`「请您垂眸看我一眼吧，只要您看着，不管多浓我都能尽数咽下去。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「清晨嘴里空荡荡的，反倒觉着少了点什么……真是染上怪癖了。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「说来可笑，每天早上这样跪着唤醒您，竟成了我最安心的时刻。」`);
      } else {
        await era.printAndWait(`「我已提前用清茶漱过口了，这点微末讲究，只为您一人准备。」`);
      }
      // CFLAG:263  = 3（变量语义：CFLAG 族，263）
      kojo.朝口交 = 3;
    } else if (
      era.get(`abl:${target}:16`) >= 5 &&
      (kojo.朝口交 < 2 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(5) == 0) {
        await era.printAndWait(`「嘴里还留着昨夜的腥气，我没舍得漱口，直接就过来了。」`);
      } else if (rand_n(4) == 0) {
        await era.printAndWait(`「一整晚都没刷牙，像是在刻意留住什么不肯放手的东西。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「舌根深处似乎还挂着一点余味，尝出来后，便鬼使神差地没咽。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「洗漱时忽然想起昨夜的手法，手一顿，便再也刷不下去了。」`);
      } else {
        await era.printAndWait(`「含着半口清水在盆前站了许久，吐也不是，咽也不是。」`);
      }
      // CFLAG:263  = 2（变量语义：CFLAG 族，263）
      kojo.朝口交 = 2;
    } else if (kojo.朝口交 < 1 || game.kojo.口上开关 == 2) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「刚醒来，还没来得及净口……若嫌唐突，我这就去洗。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「先让我漱口吧，这是我仅存的一点家教与规矩。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「脑子还昏沉着，不过这种屈辱的事，不清醒反倒好受些。」`);
      } else {
        await era.printAndWait(`「唇角有些破皮，是昨夜自己咬的，倒不妨碍侍奉。」`);
      }
      // CFLAG:263  = 1（变量语义：CFLAG 族，263）
      kojo.朝口交 = 1;
    }
  }

  if (game.train.初吻与自我口上 == 4) {
    if (
      era.get(`abl:${target}:2`) >= 4 &&
      (kojo.调教后性交 < 2 || game.kojo.口上开关 == 2)
    ) {
      if (rand_n(5) == 0) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「才过了一夜就又要来了……这副身子到底还剩几分清白。」`);
      } else if (rand_n(4) == 0) {
        await era.printAndWait(`「双腿合不拢并不是因为累，是那里自己还半张着，等着被填满。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「从昨夜到今晨，中间只隔了短短一觉，喘息都还没平复。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「我试着按天记账，数着数着，倒也没那么害怕了。」`);
      } else {
        await era.printAndWait(`「换床单的时候，手指一直在发抖，连角都没抻平。」`);
      }
      // CFLAG:264  = 2（变量语义：CFLAG 族，264）
      kojo.调教后性交 = 2;
    } else if (kojo.调教后性交 < 1 || game.kojo.口上开关 == 2) {
      if (rand_n(5) == 0) {
        await era.printAndWait(`「刚擦洗过身子，既然要来，那就开始吧。」`);
      } else if (rand_n(4) == 0) {
        await era.printAndWait(`「屋里灯还亮着，若不介意，请先把烛火吹熄。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「床铺我已经理平整了，落到这步田地，总得把规矩做完。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「这一回我不打算开口，也请别逼着我答话。」`);
      } else {
        await era.printAndWait(`「站着总比躺着体面些，若可以，请容我扶着墙承接。」`);
      }
      // CFLAG:264  = 1（变量语义：CFLAG 族，264）
      kojo.调教后性交 = 1;
    }
  }

  if (game.train.初吻与自我口上 == 5) {
    if (kojo.夜袭 < 1 || game.kojo.口上开关 == 2) {
      if (rand_n(5) == 0) {
        await era.printAndWait(`「深夜摸黑进来……好，我不喊人，免得惊动了外头。」`);
      } else if (rand_n(4) == 0) {
        await era.printAndWait(`「脚步放得这么轻，倒像是惯常夜行的人……进来吧。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「从前枕下总放着防身的短剑，如今摸过去，只剩一片冰凉。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「掀被子时动静轻些，隔壁还有值夜的守卫。」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「这个时辰登门，想必不是为了促膝长谈吧。」`);
      }
      // CFLAG:265  = 1（变量语义：CFLAG 族，265）
      kojo.夜袭 = 1;
    }
  }

  if (game.train.初吻与自我口上 == 6) {
    if (era.get(`talent:${target}:85`) && ((era.get(`mark:${target}:3`) || 0) < 3)) {
      if (era.get(`talent:${target}:314`) == 9) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「要把我卖给同族吗……也好，他们至少认得我这张脸。」`);
        } else {
          await era.printAndWait(`「魔族买下魔族，这笔买卖开出的价钱，倒是公道。」`);
        }
      } else {
        if (rand_n(5) == 0) {
          await era.printAndWait(`「${AM}，若您执意要将我转手，请准许我自己体面地走出这道门。」`);
        } else if (rand_n(4) == 0) {
          await era.printAndWait(`「不必差人捆绑押送，我既是您的随从，临别时的礼数自然还在。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「跨出门槛之前，请容我回头再看您一眼……就一眼。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「这一身规矩与本事都是您亲手调教出来的，买家理当清楚它的分量。」`);
        } else {
          await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「我会跟买主说清楚，并非我侍奉不周，只是缘分尽了。」`);
        }
      }
    } else if (era.get(`mark:${target}:3`) == 3) {
      if (era.get(`talent:${target}:314`) == 9) {
        if (rand_n(2) == 0) {
          await era.printAndWait(`「魔族从不替败者掉眼泪，这套道理是你亲手教我的。」`);
        } else {
          await era.printAndWait(`「同族的手比人类更冷，今日这份账，我原样记下了。」`);
        }
      } else {
        if (rand_n(4) == 0) {
          await era.printAndWait(`「卖就卖吧，反正这具身子早就被你明码标过价了。」`);
        } else if (rand_n(3) == 0) {
          await era.printAndWait(`「价钱谈妥了就别再反悔，我最厌烦市井小民般的讨价还价。」`);
        } else if (rand_n(2) == 0) {
          await era.printAndWait(`「走之前把话说清楚，不是你把我卖掉，是我自己离开这间牢笼。」`);
        } else {
          await era.printAndWait(`「你若以为换个买主就能折断我的骨头，未免太小看人了。」`);
        }
      }
    } else if (era.get(`talent:${target}:76`)) {
      if (rand_n(5) == 0) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「与其留在您身边日夜煎熬，不如去别处……这话您信吗。」`);
      } else if (rand_n(4) == 0) {
        await era.printAndWait(`「换个新主人，或许能少惦记些不该想的人，也就剩这点好处了。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「放我走，您将来总会想起我的好处……这话我只说一次。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「别处无非也是床榻与长夜，换个地方伺候罢了，我熟得很。」`);
      } else {
        await era.printAndWait(`「去了那边，至少不必每次抬眼都先看您的脸色。」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「价钱都清点好了吗？那就上路吧，不必耽搁。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「不用假惺惺地问我愿不愿意，落到这步田地，答案早就写死了。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「行囊我自己理好了，折腾这么些年，随身之物也就这么一点。」`);
      } else {
        await era.printAndWait(`「跨过门槛时脚下顿了半步，好在没人注意到。」`);
      }
    }
  }

  if (game.train.初吻与自我口上 == 11) {
    if (kojo.妊娠发觉 >= 1) {
      return 0;
    }

    if (era.get(`talent:${target}:9`) == 1) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「肚子里有东西在轻轻撞我……呵呵，管它是谁的，都一样。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「它又踢了一下，我数着呢，这是第三回了。」`);
      } else {
        await era.printAndWait(`「里头居然真有个活物……真吵，叫人清静不得。」`);
      }
    } else if (
      era.get(`talent:${target}:85`) &&
      chara(target).event.妊娠相手 == 1
    ) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「${AM}……我算过日子，腹中这个，确实是您的血脉。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「您曾说不会留下多余的牵绊，看来这一回，是您算错了。」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「我想把他留下来……请您看在往日侍奉的份上，准我这一桩。」`);
      }
    } else if (chara(target).event.妊娠相手 == 6) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「肚子里的东西根本不像寻常婴孩那样安分，整宿都在蠕动。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「不知生下来会是什么模样，只求别像那天缠上来的怪物。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「触手留下的孽种也能长成人形吗……我宁可它永远别睁眼。」`);
      } else {
        await era.printAndWait(`「我试着按了按小腹，里头竟然顶了回来，吓得我手心发凉。」`);
      }
    } else if (chara(target).event.妊娠相手 == 5) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「是那畜生的种……直到今天，我仍不敢细想这件事。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「腹中怀着狗崽子……这话我对镜念了三遍，还是觉得荒谬绝伦。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「那几条野犬连名字都没有，可里头这条命，总不能就这么算了。」`);
      } else {
        await era.printAndWait(`「我洗了无数遍身子，到头来才明白，洗不干净的东西藏在肚子里。」`);
      }
    } else if (chara(target).event.妊娠相手 == 7) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「狂王留下的种……荒唐到这种地步，连恨都找不着发泄处。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「那位大人物连名字都懒得留，我却得替他把骨肉怀在腹中。」`);
      } else {
        await era.printAndWait(`「日后他若派人来索要，我大约拦不住，这笔账先记着吧。」`);
      }
    } else if (era.get(`mark:${target}:3`) == 3) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「以为凭着肚子就能逼我低头？笑话，我偏要咬牙生下来。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「拿孩子当锁链拴我，你打错了算盘，迟早有一天我会带着他离开。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「我恨的不是肚子里这个无辜的生命，我恨的是自己竟生出几分欢喜。」`);
      } else {
        await era.printAndWait(`「不管你愿不愿意，这是我身上头一件不由你说了算的事。」`);
      }
    } else {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「居然真的怀上了……这种事，本不该落在我头上。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「男儿身怀不了孕，从前我对此深信不疑，如今倒成了天大的讽刺。」`);
      } else {
        await era.printAndWait(`「身子比理智先认了命，我还傻傻地在这儿讲什么常理。」`);
      }
    }
    // CFLAG:271  = 1（变量语义：CFLAG 族，271）
    kojo.妊娠发觉 = 1;
  }

  if (game.train.初吻与自我口上 == 12) {
    if (kojo.生产 >= 1) {
      return 0;
    }

    if (era.get(`talent:${target}:9`) == 1) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「终于生出来了……可我累得连看他一眼的力气都没了。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「哭声真响，吵得我只想拿被子捂住耳朵。」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「原来人疼到极处，是会忍不住笑出声的。」`);
      }
    } else if (
      era.get(`talent:${target}:85`) &&
      chara(target).event.妊娠相手 == 1
    ) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「${AM}，孩子平平安安落地了……请容我抱他片刻，就片刻。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「您的掌心若能贴在我背上，我这浑身的冷汗大概就能止住了。」`);
      } else {
        await era.printAndWait(`「眉眼生得真像您……这话我只敢藏在心里，不敢唐突说出口。」`);
      }
    } else if (chara(target).event.妊娠相手 == 6) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「接生的人吓得手都在抖，我躺在产榻上，反倒平静得很。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「生出来的那东西，我没让人再看第二眼。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「我亲手扯了块干净的白布裹住它，不管像什么，终究是从我身上掉下来的。」`);
      } else {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「它死死抓着我的指节，那股吸力根本不像寻常婴孩。」`);
      }
    } else if (chara(target).event.妊娠相手 == 5) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「竟是一窝……数到第三只时，我便闭上眼不再数了。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「那双眼睛跟野犬如出一辙，我别过脸，实在没勇气直视。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「埋在院墙外头吧……这话我只在心底默念了一遍。」`);
      } else {
        await era.printAndWait(`「细细的呜咽声也像极了畜生，我这辈子怕是都忘不掉。」`);
      }
    } else if (chara(target).event.妊娠相手 == 7) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「生下来了……那位狂王大概连派人过问一句的兴致都没有。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「若他将来真要抢走，我护不住，只好趁现在先藏严实些。」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「我替他起了个极不起眼的小名，越平庸，越能保平安。」`);
      }
    } else if (era.get(`mark:${target}:3`) == 3) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「生下来了……你手里多了一道把柄，却也彻底失了折服我的可能。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「别妄想拿他来换我低头，这话我今日就放在这里。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「哪怕耗干了气力，我照样能撑着床沿站起来。」`);
      } else {
        await era.printAndWait(`「这一遭鬼门关，是我自己咬碎了牙熬过来的，不欠你半分。」`);
      }
    } else {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「竟真的生下来了……以我这副底子，走完这一遭真是荒诞。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「稳婆在耳边喊了些什么我全忘了，只记得自己咬破了嘴唇。」`);
      } else {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「这是我平生最狼狈的一天，却也是最没退缩的一天。」`);
      }
    }
    // CFLAG:272  = 1（变量语义：CFLAG 族，272）
    kojo.生产 = 1;
  }

  if (game.train.初吻与自我口上 == 13) {
    if (era.get(`talent:${target}:153`)) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「把孩子安顿在这儿就好，我如今这副模样，实在不配抱他。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「明知这种地方养不好孩子，可除了托付给育儿室，我也别无他法。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「我没资格求什么优待，只求别让他在我眼前哭得上气不接下气。」`);
      } else {
        await era.printAndWait(`「我把掌心反复擦干净，伸到半空，到底还是收了回来。」`);
      }
    } else if (era.get(`talent:${target}:154`)) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「请准许我每天过来瞧上一眼……就隔着门看一眼。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「我不进屋，也不会惊动他，站在廊下看两眼便走。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「别急着赶我走，我保证守规矩，绝不擅自伸手。」`);
      } else {
        await era.printAndWait(`「今日顺手带了块麦芽糖，放在门槛上我就离开。」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「留在这儿吧，至少这里亮堂，比我那间屋子体面得多。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「屋里一共摆了十七张摇篮，偏偏就属他哭得最响亮。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「孩子还小，记不住生身之人的模样，这样反倒省心。」`);
      } else {
        await era.printAndWait(`「他攥着照看人的手指睡得正香，那只手，不是我的。」`);
      }
    }
    // CFLAG:273  = 1（变量语义：CFLAG 族，273）
    kojo.育儿室 = 1;
  }

  if (game.train.初吻与自我口上 == 14) {
    if (rand_n(5) == 0) {
      await era.printAndWait(`「连孩子都被抱走了……这间屋子里，最后一点念想也空了。」`);
    } else if (rand_n(4) == 0) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「来人带走他时，我正折着小包被，折到一半，手就僵住了。」`);
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`「空荡荡的屋子比吵闹时更冷，从前我竟从未体会过。」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「总该找点事打发时间，可呆坐了半晌，竟想不出自己还能做什么。」`);
    } else {
      await era.printAndWait(`「都走吧，不必回头……我一个人，照样能把日子过下去。」`);
    }
    // CFLAG:274  = 1（变量语义：CFLAG 族，274）
    kojo.亲离 = 1;
  }

  if (game.train.初吻与自我口上 == 999) {
    if (era.get(`talent:${target}:85`)) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「${AM}……能以您的仆从之身走到终点，我也算无憾了。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「先别替我合眼……让我再多看一会儿这盏灯，还有您的脸。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「这一回，我不再向您讨要任何恩典了……真是难得。」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「请把您的手借我一握……就当我还剩这点力气。」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「记住，我从头到尾都是个堂堂正正的男子……到死都是。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「最后一件体面事，是自己把领口扣齐……好了，可以了。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「不必拿白布替我遮脸，就让世人看个清楚，这里对我做过什么。」`);
      } else {
        await era.printAndWait(`「收起那副假惺惺的模样，这屋里没谁有资格为我落泪。」`);
      }
    }
  }

  if (game.train.初吻与自我口上 == 998) {
    if (era.get(`talent:${target}:85`)) {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「${AM}，仆从先告退一步了……往后无人照料，请务必保重仪容。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「凡人终究老得比您快，这一天，我早在多年前就做好了准备。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「您慢些来吧，我实在不愿让您瞧见我连坐都坐不稳的衰老模样。」`);
      } else {
        await era.printAndWait(`「若日后路过墓前，带一壶清茶便好，不必费心寻什么好酒。」`);
      }
    } else {
      if (rand_n(4) == 0) {
        await era.printAndWait(`「真老了啊……这副撑了一辈子的身子，总算可以歇下了。」`);
      } else if (rand_n(3) == 0) {
        await era.printAndWait(`「手抖得连茶盏都端不稳，可这最后一杯，我偏要自己端起来。」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「年轻时引以为傲的家世门第，如今连徽记都模糊了……也好，干净。」`);
      } else {
        await era.printAndWait(`「活得够久了，久到把这辈子欠下的、受过的，全都一笔勾销。」`);
      }
    }
  }

  // TFLAG:13  = 0（变量语义：TFLAG 族，13）
  game.train.初吻与自我口上 = 0;

  return 0;
}

/**
 * dungeon_ryouzyoku_k14：迷宫凌辱开场口上。空模板骨架
 * （处刑前的一言按 TALENT:0/21/22/17/31/36 等分档）。
 */
async function dungeon_ryouzyoku_k14() {
  const target = era_flag.target;
  // 本函数台词实参用的两条局部量（本次补写）：对象名 + 随关系解析的称呼。
  const TGT = chara_callname(target);
  const AM =
    era.get(`talent:${target}:85`) === 1 || era.get(`talent:${target}:76`) === 1
      ? '魔王大人'
      : '你这家伙';

  if (era.get(`talent:${target}:0`) == 1) {
    await era.printAndWait(`「可恶……难道我守了这么多年的清白，就要折在这种腌臜地方！」`);

    if (
      era.get(`talent:${target}:21`) == 1 ||
      era.get(`talent:${target}:22`) == 1
    ) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……哼，省省力气吧，我无话可说。」`);

      return 0;
    } else if (
      era.get(`talent:${target}:17`) == 1 ||
      era.get(`talent:${target}:31`) == 1 ||
      era.get(`talent:${target}:36`) == 1
    ) {
      await era.printAndWait(`「各位若只为泄欲，这副身子暂且拿去便是……只求留我一命。」`);

      if (
        era.get(`talent:${target}:106`) == 1 ||
        era.get(`exp:${target}:1`) > 0
      ) {
        await era.printAndWait(`「后面也可以用，不必非折腾前面，请诸位行个方便。」`);
      }

      if (era.get(`exp:${target}:22`) > 0) {
        await era.printAndWait(`「用嘴也行……只是千万别伤了我的脸。」`);
      }
    } else if (
      era.get(`talent:${target}:11`) == 1 ||
      era.get(`talent:${target}:12`) == 1 ||
      era.get(`talent:${target}:15`) == 1 ||
      era.get(`talent:${target}:30`) == 1 ||
      era.get(`talent:${target}:34`) == 1
    ) {
      await era.printAndWait(`「你们若妄想用这种下作手段折断我的骨头，趁早死了这条心。」`);
    } else if (
      era.get(`talent:${target}:10`) == 1 ||
      era.get(`talent:${target}:26`) == 1
    ) {
      await era.printAndWait(`「早知会有今日之辱，当初就不该孤身踏进这座迷宫……」`);
    } else {
      await era.printAndWait(`「要杀要剐给个痛快，别像野狗一样围着拖延。」`);
    }
  } else {
    await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「又轮到你们了吗……来吧，我没力气躲，也不打算躲。」`);

    if (
      era.get(`talent:${target}:21`) == 1 ||
      era.get(`talent:${target}:22`) == 1
    ) {
      await era.printAndWait(`「连叹气都懒得费神了，要做什么便快些。」`);

      return 0;
    } else if (
      era.get(`talent:${target}:17`) == 1 ||
      era.get(`talent:${target}:31`) == 1 ||
      era.get(`talent:${target}:36`) == 1
    ) {
      await era.printAndWait(`「规矩我都懂，身上哪处能用便用哪处，只要别弄出人命就行。」`);

      if (
        era.get(`talent:${target}:106`) == 1 ||
        era.get(`exp:${target}:1`) > 0
      ) {
        await era.printAndWait(`「后面我已经习惯了，比前面省事得多，各位尽可一试。」`);
      }

      if (era.get(`exp:${target}:22`) > 0) {
        await era.printAndWait(`「用嘴侍奉也可以，放心，我不会蠢到去咬人。」`);
      }
    } else if (
      era.get(`talent:${target}:11`) == 1 ||
      era.get(`talent:${target}:12`) == 1 ||
      era.get(`talent:${target}:15`) == 1 ||
      era.get(`talent:${target}:30`) == 1 ||
      era.get(`talent:${target}:34`) == 1
    ) {
      await era.printAndWait(`「想折辱我就干脆点，指望我跪地求饶，你们怕是要失望了。」`);
    } else if (
      era.get(`talent:${target}:10`) == 1 ||
      era.get(`talent:${target}:26`) == 1
    ) {
      await era.printAndWait(`「果然还是躲不过这一遭……罢了，命该如此。」`);
    } else {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「随你们便吧，这副身子反正早就没什么可护的了。」`);
    }
  }

  return 0;
}

/**
 * dungeon_ryouzyoku_after_k14：迷宫凌辱事后口上。空模板骨架。
 */
async function dungeon_ryouzyoku_after_k14() {
  const target = era_flag.target;
  // 本函数台词实参用的两条局部量（本次补写）：对象名 + 随关系解析的称呼。
  const TGT = chara_callname(target);
  const AM =
    era.get(`talent:${target}:85`) === 1 || era.get(`talent:${target}:76`) === 1
      ? '魔王大人'
      : '你这家伙';

  if (era.get(`talent:${target}:0`) == 1) {
    await era.printAndWait(`「总算守住了最要紧的地方……今夜，就当只折了些皮肉吧。」`);

    if (
      era.get(`talent:${target}:21`) == 1 ||
      era.get(`talent:${target}:22`) == 1
    ) {
      await era.printAndWait(`「……结束了就散开吧，别挡着光。」`);

      return 0;
    }

    if (era.get(`exp:${target}:1`) > 20) {
      await era.printAndWait(`「后穴被反复折腾了这么久，每一回我都咬牙数在心里。」`);
      await era.printAndWait(`「腰胯酸得几乎失去知觉，起身时腿都在打颤。」`);
    }

    if (era.get(`exp:${target}:22`) > 20) {
      await era.printAndWait(`「唇舌间全是挥之不去的腥气，回去非得连漱三遍口不可。」`);
    }

    if (era.get(`exp:${target}:20`) > 20) {
      await era.printAndWait(`「黏腻的污浊沾了满脸……总算、总算结束了……」`);
    }
  } else {
    await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「眼睛还睁着，可眼前的一切早就模糊成一片了。」`);

    if (
      era.get(`talent:${target}:21`) == 1 ||
      era.get(`talent:${target}:22`) == 1
    ) {
      await era.printAndWait(`「被轮番折腾了二十多回，我麻木地数着，数到最后竟忘了疼。」`);

      return 0;
    }

    if (era.get(`exp:${target}:0`) > 20) {
      await era.printAndWait(`「前面被彻底灌满，合都合不拢，走一步便往下淌。」`);
      await era.printAndWait(`「小腹沉甸甸的发胀，好在这黑漆漆的地方没人看清我的狼狈。」`);
    }

    if (era.get(`exp:${target}:1`) > 20) {
      await era.printAndWait(`「后面被用到直抽搐，可从头到尾，我没向他们求过一声饶。」`);
      await era.printAndWait(`「臀缝间火辣辣地疼，连坐下来歇口气都成了奢望。」`);
    }

    if (era.get(`exp:${target}:22`) > 20) {
      await era.printAndWait(`「嘴角和喉咙又酸又涩，全是被强行灌进去的浑浊味道。」`);
    }

    if (era.get(`exp:${target}:20`) > 20) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「身上到处都是洗不净的腥膻气……真叫人作呕。」`);
    }
  }

  return 0;
}

/**
 * benki_koujo_k14：肉便器行动口上。FLAG:62 十二档（0-12），
 * 仅 FLAG:63==1（常识改写）与野外露出配信（FLAG:62==9）部分档位填了
 * 台词，其余空模板。A = 肉便器对象（era_flag.target）。
 */
async function benki_koujo_k14(rand) {
  void rand;
  const a = era_flag.target;
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%（A）
  const sc = () => self_call(a); // ${sc()}

  if (game.train.肉便器行动 == 0) {
    if (game.dungeon.肉便器常识改写 == 1) {
      await era.printAndWait(`「贵客莅临，请随意使用我这张嘴。照顾好每一位客人，本就是分内职责。」`);
    } else if (
      era.get(`talent:${target}:122`) &&
      game.dungeon.肉便器常识改写 == 1
    ) {
      await era.printAndWait(`「虽是男儿身，既然身负侍奉之责，自然该跪稳伺候妥帖，请不必拘束。」`);
    } else if (era.get(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「请站稳了，舌面我已经放平……论起口中侍奉，我绝不会让客人失望。」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「魔王大人，既然这是您的吩咐，我便照规矩伺候妥帖，只是心里总归只念着您。」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「嘴里已经润好了，不必客气，直接按着我的头深进便是。」`);
    } else {
      await era.printAndWait(`「唔……让我给陌生人做这种事，实在有辱门风……快些结束吧。」`);
    }
  } else if (game.train.肉便器行动 == 1) {
    if (game.dungeon.肉便器常识改写 == 1) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「双腿已经分开备妥，请客官自便。这套流程，我闭着眼也能做周全。」`);
    } else if (
      era.get(`talent:${target}:122`) &&
      game.dungeon.肉便器常识改写 == 1
    ) {
      await era.printAndWait(`「身为男儿却要像器物般任人摆布，既已定为常理，我便端正承受，请用吧。」`);
    } else if (era.get(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「请尽量往深处来吧，我这副身子早就调教得足够顺手，绝不扫兴。」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「魔王大人……虽是按您的规矩接客，可每一下我都盼着来人是您。」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「我已经自己松开腿、做好准备了，不必费心迁就，直接进来就好。」`);
    } else {
      await era.printAndWait(`「别、别这样粗鲁地掰开腿……真是毫无教养的家伙！」`);
    }
  } else if (game.train.肉便器行动 == 2) {
    if (game.dungeon.肉便器常识改写 == 1) {
      await era.printAndWait(`「连后穴也是接待贵客的本分，早已没什么好脸红的了，请进吧。」`);
    } else if (
      era.get(`talent:${target}:122`) &&
      game.dungeon.肉便器常识改写 == 1
    ) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「身为男子，后面本就是最常派上用场的地方。我已经放松好了，请客官慢用。」`);
    } else if (era.get(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「请扶稳我的腰，后面已经彻底软开了，哪怕用力顶进来也受得住。」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「魔王大人，后穴本该只留给您一人……可既是您的命令，我定会忍到最后。」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「后面我自己懂得调整呼吸，不会夹痛客人，请安心享用吧。」`);
    } else {
      await era.printAndWait(`「唔……连后面都要让人糟蹋……快点弄完滚开！」`);
    }
  } else if (game.train.肉便器行动 == 3) {
    if (game.dungeon.肉便器常识改写 == 1) {
      await era.printAndWait(`「已经跪伏妥当了，既然连畜生也算贵客，我自当以礼相待。」`);
    } else if (era.get(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「哪怕对手是畜生，身子竟也跟着发烫……这副骨头真是彻底烂透了。」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「魔王大人，只要您还肯看我一眼，哪怕让我跪在这里伺候畜生我也认了。」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「趴稳了腰就省力得多……反正这副身子早就分不清人畜了。」`);
    } else {
      await era.printAndWait(`「放开我！让野兽碰一个堂堂男儿……你们简直疯了！」`);
    }
  } else if (game.train.肉便器行动 == 4) {
    if (game.dungeon.肉便器常识改写 == 1) {
      await era.printAndWait(`「镜头对准这边即可。把这副身子公之于众，也是我理应尽到的本分。」`);
    } else if (era.get(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「镜头正对着这里呢，那就把腿再分大些，省得浪费了这番兴致。」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「魔王大人，收录妥当了吗？若能为您添几分兴致，我这番出丑便算值得。」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「光线照得挺亮，请把镜头再推近些吧，我懂得怎样摆姿势才够清楚。」`);
    } else {
      await era.printAndWait(`「这种不堪入目的姿态竟然还要留影……真是奇耻大辱。」`);
    }
  } else if (game.train.肉便器行动 == 5) {
    if (game.dungeon.肉便器常识改写 == 1) {
      await era.printAndWait(`「当众用手纾解也是日常礼数的一环，请诸位不必见外，随意观看便是。」`);
    } else if (
      era.get(`talent:${target}:122`) &&
      game.dungeon.肉便器常识改写 == 1
    ) {
      await era.printAndWait(`「虽是男人的手活，既然各位想看，我自然会做得端正利落，绝不敷衍。」`);
    } else if (era.get(`talent:${a}:76`) == 1) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「手上的快慢我心里有数……越是被人盯着，这股热劲就越压不住。」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「魔王大人，这副手势全按您平日教的来做，请您过目。」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「掌心已经滑透了，该在哪里停顿、哪里加重，我闭着眼都记得。」`);
    } else {
      await era.printAndWait(`「唔……别这么直勾勾地盯着我的手，实在叫人难堪……」`);
    }
  } else if (game.train.肉便器行动 == 6) {
    if (game.dungeon.肉便器常识改写 == 1) {
      await era.print(`「请各位告知想看的姿态，只要在礼数之内，我都会一一配合。」`);
    } else if (
      era.get(`talent:${target}:122`) &&
      game.dungeon.肉便器常识改写 == 1
    ) {
      await era.printAndWait(`「身为男儿却供人赏玩，既已是寻常规矩，请诸位看个仔细吧。」`);
    } else if (era.get(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「眼神都往这儿聚过来了……哼，看吧，我这副身子绝不会让各位白跑一趟。」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「魔王大人，只要您允许，无论在多少人面前展示，我都不会躲闪。」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「既然是给人看的活计，姿态总得摆得舒展些，才不失体统。」`);
    } else {
      await era.printAndWait(`「别盯着我的脸看……这副模样实在太丢人了。」`);
    }
  } else if (game.train.肉便器行动 == 7) {
    if (game.dungeon.肉便器常识改写 == 1) {
      await era.printAndWait(`「当着诸位的面亲手慰藉自己，是每日定例，失礼之处还请海涵。」`);
    } else if (
      era.get(`talent:${target}:122`) &&
      game.dungeon.肉便器常识改写 == 1
    ) {
      await era.printAndWait(`「虽是男体，既然各位赏脸观看，我定会亲手做到高潮，绝不半途而废。」`);
    } else if (era.get(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「想看我失态就多等片刻吧，有这么多双眼睛瞧着，手上反倒更起劲了。」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「魔王大人不在眼前，手上总觉缺了点劲道……真是越发离不开您了。」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「两下轻揉、一下深按，收尾的时机我自己拿捏得住，请诸位静候。」`);
    } else {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「啧……被这么多人围着看自己做这种事，手都僵得动不了……」`);
    }
  } else if (game.train.肉便器行动 == 9) {
    if (game.dungeon.肉便器常识改写 == 1) {
      await era.printAndWait(`「诸位观众日安，在下是曾为冒险者的${target_name}。」`);
      await era.printAndWait(
        `「${sc()}虽败于魔王大人麾下，身心皆受尽调教，但身为名门子弟的礼数绝不敢忘。」`,
      );
      await era.printAndWait(
        `「今日奉命于此，特向各位毫无保留地展示${sc()}最真实、未加遮掩的模样。」`,
      );
      await era.printAndWait(
        `「虽说欣赏男子的身躯或许略显唐突，但${sc()}定会竭尽所能周全侍奉，还请诸位仔细过目。」`,
      );
    } else if (
      era.get(`talent:${target}:122`) &&
      game.dungeon.肉便器常识改写 == 1
    ) {
      await era.printAndWait(`「诸位观众日安，在下是曾为冒险者的${target_name}。」`);
      await era.printAndWait(
        `「${sc()}虽败于魔王大人麾下，身心皆受尽调教，但身为名门子弟的礼数绝不敢忘。」`,
      );
      await era.printAndWait(
        `${maybe_opener('breath', target, 0.15)}「今日奉命于此，特向各位毫无保留地展示${sc()}最真实、未加遮掩的模样。」`,
      );
      await era.printAndWait(
        `「虽说欣赏男子的身躯或许略显唐突，但${sc()}定会竭尽所能周全侍奉，还请诸位仔细过目。」`,
      );
    } else if (era.get(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「想看便看个够，别指望我还得赔笑，我与诸位可没那么深的交情。」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「${sc()}这副身子归根结底只属于魔王大人，各位隔远些瞧瞧也就罢了。」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「台上的规矩我都懂，既然登了台，自当让诸位看个尽兴。」`);
    } else {
      await era.printAndWait(`「光天化日站在这里任人品头论足，我竟连躲都懒得躲了……真是堕落。」`);
    }
  } else if (game.train.肉便器行动 == 12) {
    if (game.dungeon.肉便器常识改写 == 1) {
      await era.printAndWait(`「原以为只需敞开胸口，既然连下面也要一并展示，那便遵照规矩来吧。」`);
    } else if (
      era.get(`talent:${target}:122`) &&
      game.dungeon.肉便器常识改写 == 1
    ) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「男儿之身站在这高台上原也无妨，既然规矩如此，请各位随意打量。」`);
    } else if (era.get(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「越是人多，心里越发躁动……反正这副身子早就不是什么秘密了。」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「原只想把最隐秘的模样留给魔王大人一人，可既是您的安排，我便照办。」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「既然落成每日分内之事，总得把姿态端正些，才算对得起这身教养。」`);
    } else {
      await era.printAndWait(`「罢了……羞辱受得多了，站在这里反倒觉不出什么波澜了。」`);
    }
  }

  return 0;
}

/**
 * dungeon_victory_k14：迷宫战斗胜利口上。填了台词；按
 * TALENT 分档（無関心/反抗的/臆病等）决胜台词 + 血量判定。A = 参战角色
 * （era_flag.target）。
 */
async function dungeon_victory_k14(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const a = era_flag.target;
  const target = era_flag.target;

  await era.printAndWait(`「胜负已分。剑我擦净了，不必旁人代劳。」`);

  if (
    era.get(`talent:${target}:21`) == 1 ||
    era.get(`talent:${target}:22`) == 1
  ) {
    await era.printAndWait(`「……不过如此，结束了。」`);

    return 0;
  } else if (
    era.get(`talent:${target}:11`) == 1 ||
    era.get(`talent:${target}:12`) == 1 ||
    era.get(`talent:${target}:15`) == 1 ||
    era.get(`talent:${target}:30`) == 1 ||
    era.get(`talent:${target}:34`) == 1
  ) {
    if (rand_n(3) == 0) {
      await era.printAndWait(`「真是污秽不堪的对手。」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「区区邪祟，根本用不着动用全力。」`);
    } else {
      await era.printAndWait(`「清理干净了，继续前进吧。」`);
    }
  } else if (
    era.get(`talent:${target}:10`) == 1 ||
    era.get(`talent:${target}:26`) == 1
  ) {
    await era.printAndWait(`「魔物的攻势竟强横到这种地步……方才险些没能架住。」`);

    return 0;
  } else {
    if (rand_n(3) == 0) {
      await era.printAndWait(`「剑锋所指，理当如此！」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「名门剑术，绝不会折在这种地方。」`);
    } else {
      await era.printAndWait(`「怎么可能败给这些不净之物！」`);
    }
  }

  if (
    (era.get(`base:${a}:0`) * 100) / ((era.get(`maxbase:${a}:0`) || 0) < 50) ||
    (era.get(`base:${a}:1`) * 100) / ((era.get(`maxbase:${a}:1`) || 0) < 50)
  ) {
    await era.printAndWait(`（呼吸都乱了……这迷宫里的家伙，果然棘手得很。）`);
  } else {
    await era.printAndWait(`「既然敢拦路，便做好被斩于剑下的觉悟吧。」`);
  }

  return 0;
}

/**
 * dungeon_attack_k14：迷宫战斗攻击口上。填了台词；按
 * CFLAG:1 侵攻中分档 + TALENT 性格分档。
 */
async function dungeon_attack_k14(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;

  if (chara(target).invasion.状态 == 2) {
    if (
      era.get(`talent:${target}:21`) == 1 ||
      era.get(`talent:${target}:22`) == 1
    ) {
      await era.printAndWait(`「……出手了，接招吧。」`);

      return 0;
    } else if (
      era.get(`talent:${target}:11`) == 1 ||
      era.get(`talent:${target}:12`) == 1 ||
      era.get(`talent:${target}:15`) == 1 ||
      era.get(`talent:${target}:30`) == 1 ||
      era.get(`talent:${target}:34`) == 1
    ) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「休得放肆，怪物！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「不净之辈，退下！」`);
      } else {
        await era.printAndWait(`「碍事的家伙，就此退场吧！」`);
      }
    } else if (
      era.get(`talent:${target}:10`) == 1 ||
      era.get(`talent:${target}:26`) == 1
    ) {
      await era.printAndWait(`「啧，又是这些纠缠不清的魔物……」`);

      return 0;
    } else {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「这一剑，绝不留情！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「岂能在此退缩，看剑！」`);
      } else {
        await era.printAndWait(`「以光明之名，斩断此邪！」`);
      }
    }
  } else {
    if (
      era.get(`talent:${target}:21`) == 1 ||
      era.get(`talent:${target}:22`) == 1
    ) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「失礼了……接下来，可要认真了。」`);

      return 0;
    } else if (
      era.get(`talent:${target}:11`) == 1 ||
      era.get(`talent:${target}:12`) == 1 ||
      era.get(`talent:${target}:15`) == 1 ||
      era.get(`talent:${target}:30`) == 1 ||
      era.get(`talent:${target}:34`) == 1
    ) {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「这股奔涌的魔力……原来握在手里是这般滋味！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「真是令人着迷的力量，连出剑都轻快了许多。」`);
      } else {
        await era.printAndWait(`「竟然能强到如此境地……难怪从前的剑术显得那样单薄。」`);
      }
    } else if (
      era.get(`talent:${target}:10`) == 1 ||
      era.get(`talent:${target}:26`) == 1
    ) {
      await era.printAndWait(`「唔……魔力又在顺着经脉往外溢了，压都压不住。」`);

      return 0;
    } else {
      if (rand_n(3) == 0) {
        await era.printAndWait(`「既是闯入者，便在此化作尘埃吧！」`);
      } else if (rand_n(2) == 0) {
        await era.printAndWait(`「领教一下这份深沉的暗影吧。」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「沉入暗夜之中吧，不必再挣扎了。」`);
      }
    }
  }

  return 0;
}

/**
 * colosseum_kojo_14：死斗场专用口上（KOJO_MESSAGE_COM_14
 * 的 TEQUIP:55 检查 CALL 的本地函数，不进 family）。SELECTCOM 55/56 分支，
 * 空模板骨架。
 */
async function colosseum_kojo_14(rand) {
  void rand;
  const target = era_flag.target;
  // D 类加厚（ntr / colosseum / benki）：同处变体池的随机源，原句固定在池内第 1 支
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  // 本函数台词实参用的两条局部量（本次补写）：对象名 + 随关系解析的称呼。
  const TGT = chara_callname(target);
  const AM =
    era.get(`talent:${target}:85`) === 1 || era.get(`talent:${target}:76`) === 1
      ? '魔王大人'
      : '你这家伙';

  if (era_flag.selectcom == 55 || era_flag.selectcom == 200) {
    if (era.get(`base:${target}:1`) <= 0) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「还没倒下呢……只要还能喘气，我就还站得住。」`);
      } else {
        await era.printAndWait(`「膝盖发软又如何，只要脊背没弯，便算不得输。」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「来吧，死斗场上的看客，等的无非就是见血的戏码。」`);
      } else {
        await era.printAndWait(`「请出招吧，既已踏上这片沙地，这点代价我付得起。」`);
      }
    }
    return 0;
  }

  if (era_flag.selectcom == 56 || (era_flag.selectcom >= 201 && era_flag.selectcom <= 207)) {
    if (era.get(`base:${target}:1`) <= 0) {
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「别盯着我这副狼狈相，也别把今日的惨状记在账上。」`);
        } else {
          await era.printAndWait(`「请转过脸去……连站都快站不稳的样子，实在有失体统。」`);
        }
      } else {
        if (rand_n(2) === 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「扶着石壁歇一口气就行，退场的路，我自己走得完。」`);
        } else {
          await era.printAndWait(`「不必劳驾搀扶，走得慢些罢了，还不至于爬着出去。」`);
        }
      }
    } else {
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「胜负已定……手拿开，这点伤还用不着人扶。」`);
        } else {
          await era.printAndWait(`「赢下来了。请退后一步，我还能体面地走下场。」`);
        }
      } else {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「这场算我赢了，把我的衣裳递过来吧。」`);
        } else {
          await era.printAndWait(`「尘埃落定了……劳烦把外套拿来，披上才像话。」`);
        }
      }
    }
    return 0;
  }

  if (era_flag.selectcom == 31) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「四周全是看客，叫我在众目睽睽之下张嘴，实在太难堪了。」`);
      } else {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「那么多人盯着呢……至少让我把嘴闭紧些吧。」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「爱看便看个够吧，反正我这张脸早就在场子里丢尽了。」`);
      } else {
        await era.printAndWait(`「四面八方都是哄笑声……罢了，早就不指望留什么颜面了。」`);
      }
    }
    return 0;
  }

  if (era_flag.selectcom == 5) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「住手，别在这种大庭广众之下动手动脚。」`);
      } else {
        await era.printAndWait(`「纵使要折辱我，也请换个僻静处，这里实在太不成体统。」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「随便吧，看台上的庸人眼里，左右只瞧得见你的动作。」`);
      } else {
        await era.printAndWait(`「要碰就快些，反正这沙地上早就没人在意我的意愿了。」`);
      }
    }
    return 0;
  }

  if (era_flag.selectcom == 21) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「别让他们看见我后面……算我求你，至少遮一遮。」`);
      } else {
        await era.printAndWait(`「当众把后穴露给看客，实在太下作了……换个朝向吧。」`);
      }
    } else if (game.train.死斗场敌种 == 206) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「对手是那条恶犬吗……好，就当是场躲不开的噩梦。」`);
      } else {
        await era.printAndWait(`「放条畜生上场羞辱我……行，我就咬着牙受着。」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「从后面来倒也好，至少我背对着看台，不必直视那些丑恶的嘴脸。」`);
      } else {
        await era.printAndWait(`「背过身去总比迎面受辱体面些，快点开始吧。」`);
      }
    }
    return 0;
  }

  if (era_flag.selectcom == 27) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(`「别让他们瞧见我像牲口一样趴在沙地上的样子……」`);
    } else if (game.train.死斗场敌种 == 206) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「连畜生都敢踩到我头上了吗……哼，真是好一场闹剧。」`);
    } else {
      await era.printAndWait(`「趴下便趴下，石板冰凉，倒正好让我清醒些。」`);
    }
    return 0;
  }

  if (era_flag.selectcom == 51) {
    await era.printAndWait(`「终于散场了……把高台的火把熄了吧，太刺眼。」`);
    return 0;
  }

  return 0;
}

/**
 * ntr_koujo_k14：NTR 再捕获口上。P 由调用方传入（1-7 =
 * NTR 场景编号，20 = 特殊），按 CFLAG:650-657 记录场景已演。空模板骨架。
 * 首行 `SIF CFLAG:650 == 0 → CFLAG:650 = 1`（NTR 总标志开启）。
 */
async function ntr_koujo_k14(rand, P) {
  void rand;
  const target = era_flag.target;
  // D 类加厚（ntr / colosseum / benki）：同处变体池的随机源，原句固定在池内第 1 支
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  // 本函数台词实参用的两条局部量（本次补写）：对象名 + 随关系解析的称呼。
  const TGT = chara_callname(target);
  const AM =
    era.get(`talent:${target}:85`) === 1 || era.get(`talent:${target}:76`) === 1
      ? '魔王大人'
      : '你这家伙';
  const kojo = chara(target).kojo;

  if (kojo.NTR再捕获 == 0) {
    // CFLAG:650  = 1（变量语义：CFLAG 族，650）
    kojo.NTR再捕获 = 1;
  }

  if (P == 1) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「${AM}，实在愧对您的恩情……我的第一次，终究被外人夺走了。」`);
      } else {
        await era.printAndWait(`「${AM}，是我无能……没能替您守住这份清白。」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「拿去便是，反正这副身子早就由不得我自己做主了。」`);
      } else {
        await era.printAndWait(`「清白没了便没了吧，落到这步田地，也没什么值得死守的了。」`);
      }
    }
    // CFLAG:651  = 1（变量语义：CFLAG 族，651）
    kojo.NTR_651 = 1;
  } else if (P == 2) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「${AM}，连后穴也被狂王强行破开了……我已无颜再立于您身侧。」`);
      } else {
        await era.printAndWait(`「${AM}，后面也失守了……如今前后都脏得不成样子。」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「后面被粗暴地拓开了……疼得我连腰杆都挺不直。」`);
      } else {
        await era.printAndWait(`「步子都迈不稳了，那种蛮横的力气，真是野蛮透顶。」`);
      }
    }
    // CFLAG:652  = 1（变量语义：CFLAG 族，652）
    kojo.NTR_652 = 1;
  } else if (P == 3) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「${AM}，我竟沦落成了狂王牵在手里的家畜……请您千万别移开眼。」`);
      } else {
        await era.printAndWait(`「${AM}，脖子上套着别人的牵绳，这副不堪的模样，您还肯看吗。」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「当家畜便当家畜吧，左右这世道里也没人会替我撑腰。」`);
      } else {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「牵着走倒也省事，反正从踏进这里起，我便没能自己选过路。」`);
      }
    }
    // CFLAG:653  = 1（变量语义：CFLAG 族，653）
    kojo.NTR_653 = 1;
  } else if (P == 4) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「${AM}，请看看我小腹里被外人灌满的狼狈模样……真是罪该万死。」`);
      } else {
        await era.printAndWait(`「${AM}，浑浊的东西正顺着腿根往下流……您还愿意要这样脏的我吗。」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「滚烫的东西全射进来了……怀不怀上，我连挣扎的力气都没了。」`);
      } else {
        await era.printAndWait(`「里面被彻底灌满，可我除了闭上眼，什么也做不了。」`);
      }
    }
    // CFLAG:654  = 1（变量语义：CFLAG 族，654）
    kojo.NTR_654 = 1;
  } else if (P == 5) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「狂王大人的手段……竟让人如此难以抗拒……！」`);
      } else {
        await era.printAndWait(`「狂王大人太强横了……唔，我怎么会对着他吐出这种混账话。」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「好厉害……我竟然对着那个暴徒脱口而出这种赞叹。」`);
      } else {
        await era.printAndWait(`「连脑子都被撞散了……我怎么会说出这么没骨气的话。」`);
      }
    }
    // CFLAG:655  = 1（变量语义：CFLAG 族，655）
    kojo.NTR_655 = 1;
  } else if (P == 6) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「才刚缓过气，竟然还要被唤去再承一回……」`);
      } else {
        await era.printAndWait(`「听见传唤时，我的脚竟先于理智迈了出去……真是无药可救。」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「再来一回又如何，我咬碎了牙也不会喊出一声求饶。」`);
      } else {
        await era.printAndWait(`「无论折腾几次都一样，想听我哭嚎讨饶，趁早死心。」`);
      }
    }
    // CFLAG:656  = 1（变量语义：CFLAG 族，656）
    kojo.NTR_656 = 1;
  } else if (P == 7) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「从今往后，请容我竭尽全力侍奉在您左右……」`);
      } else {
        await era.printAndWait(`「请让我专心侍奉您吧，除了这身执事般的本分，我已一无所有。」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「要我侍奉吗……好，我照做就是，反正我也只剩这点用处。」`);
      } else {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「侍奉便侍奉吧，左右这副身子早就被折磨得只懂顺从了。」`);
      }
    }
    // CFLAG:657  = 1（变量语义：CFLAG 族，657）
    kojo.NTR_657 = 1;
  } else if (P == 20) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      await era.printAndWait(`「${AM}，全身上下每一寸都被旁人玷污过了……实在无颜面对您。」`);
    } else {
      await era.printAndWait(`「浑身上下早就被用遍了，还有什么好大惊小怪的。」`);
    }
  }

  return 0;
}

/**
 * exucution_koujo_k14：公开处刑（斩首系）口上。TFLAG:16
 * 分档，空模板骨架。
 */
async function exucution_koujo_k14(rand) {
  void rand;
  const target = era_flag.target;
  // 本函数台词实参用的两条局部量（本次补写）：对象名 + 随关系解析的称呼。
  const TGT = chara_callname(target);
  const AM =
    era.get(`talent:${target}:85`) === 1 || era.get(`talent:${target}:76`) === 1
      ? '魔王大人'
      : '你这家伙';
  // 处刑三档各补两层：A 同处多变体（原句固定第 1 支）；B 关系追加。原句未动。
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const mark2 = era.get(`mark:${target}:2`) || 0;

  if (game.event.犬射精或处刑口上 == 2) {
    // A：斩首
    if (rand_n(4) == 0) {
      await era.printAndWait(`「要行斩首之刑了吗……行刑前，请容我把领口理端正。」`);
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`「明白了。临终之前，还请给片刻时间整理仪容。」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「不必拿绳索捆绑，走上断头台的路，我自己迈得过去。」`);
    } else {
      await era.printAndWait(`「请落刀吧，我睁着眼，绝不躲闪。」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「${AM}，承蒙往日照拂，仆从就此拜别。」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「${AM}，这副身子生前死后皆归您处置，请干脆些，不必留情。」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「我心服口服，请动手吧。」`);
    } else {
      await era.printAndWait(`「${AM}，今日这笔血账，我带到地下也记着。」`);
    }
  } else if (game.event.犬射精或处刑口上 == 5) {
    // A：士兵化
    if (rand_n(4) == 0) {
      await era.printAndWait(`「明白了……既要编入麾下，我跪听号令便是。」`);
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`「既要改作兵卒，规矩与军令还请宣示明白。」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`「若是改造心智，恳请至少替我留下一分清明与判断。」`);
    } else {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「改造之后究竟会变成何等模样……临前请容我问这一句。」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「${AM}，我这条性命本就归您所有，化作利刃护您周全亦是本分。」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「${AM}，这副身子早就是您的囊中之物，随您改造成什么我都认。」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「谨遵号令，往后我绝不多问半句。」`);
    } else {
      await era.printAndWait(`「${AM}，纵使你抹去我的意志，我也绝不心服。」`);
    }
  } else if (game.event.犬射精或处刑口上 == 6) {
    // A：示众
    if (rand_n(4) == 0) {
      await era.printAndWait(`「我不会闭眼，更不会低头，就睁着眼看清台下每一张脸。」`);
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`「请诸位仔细瞧着吧，哪怕身陷囹圄，这张脸也还算端正。」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「站在高台上供人围观，倒也未见得有多狼狈。」`);
    } else {
      await era.printAndWait(`「在座各位，不妨牢牢记清我今日的模样。」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「${AM}，只要您还在台下看着，我便不觉孤单。」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「${AM}，被这么多人注视着，胸口反倒发烫……请恕仆从失态。」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「随众人品头论足吧，我不再遮掩半分。」`);
    } else {
      await era.printAndWait(`「${AM}，今日这份当众折辱，若有机会，我必加倍奉还。」`);
    }
  } else if (game.event.犬射精或处刑口上 == 7) {
    // A：消去记忆后释放
    if (rand_n(4) == 0) {
      await era.printAndWait(`「记住，我堂堂男儿立于世间，临别最后一句便只说这个。」`);
    } else if (rand_n(3) == 0) {
      await era.printAndWait(`「抹去记忆么……连带在这里受过的一切，一并勾销吗。」`);
    } else if (rand_n(2) == 0) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「那样也好，往后余生，便不必再记起这座阴暗的城池。」`);
    } else {
      await era.printAndWait(`「要抹便抹吧，我绝不会开口哀求。」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「${AM}，纵使记忆归零，来日若在人海重逢，我大约仍会认出您。」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「脑子忘了，可这副身子怕是还记着您的触碰……请便吧。」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「都忘干净也好，我已经无话可说了。」`);
    } else {
      await era.printAndWait(`「${AM}，你给我记牢了，这笔孽债是你先起头的。」`);
    }
  }
}

/**
 * museum_koujo_k14：博物馆（陈列）口上。TFLAG:500 分档，
 * 空模板骨架。
 */
async function museum_koujo_k14(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  // 本函数台词实参用的两条局部量：对象名 + 随关系解析的称呼。
  const TGT = chara_callname(target);
  const AM =
    era.get(`talent:${target}:85`) === 1 || era.get(`talent:${target}:76`) === 1
      ? '魔王大人'
      : '你这家伙';

  if (game.event.博物馆口上 == 0) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「化作石像……？你竟连我这副皮囊都要永远锁在陈列室里！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「也好，${AM}……把我留在展台上，这样你就再也别想把我从记忆里抹掉。」`);
    } else {
      await era.printAndWait(`「一尊冰冷的石雕，确实比活生生的我听话得多吧。」`);
    }
  } else if (game.event.博物馆口上 == 1) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「放开我……！这间屋子里难道就没有一个活人听得见吗！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「动手时别让我看见那把刀，否则到死我都会记着它的寒光。」`);
    } else {
      await era.printAndWait(`「把我制成标本挂在墙上，好让你每日路过时都能看上一眼么。」`);
    }
  } else if (game.event.博物馆口上 == 2) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「唔……滚烫的蜡封住了喉咙，连声音都发不出来了……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「趁着蜡液还没凉透，把我的神情塑成你满意的模样吧。」`);
    } else {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「彻底凝住了……往后这张端正的脸，便永远归你收藏了。」`);
    }
  } else if (game.event.博物馆口上 == 3) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「摆出如此羞人的姿态，亏你还懂得替我留下一块遮羞布。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「这副姿势是你亲手定下的……记好了，哪怕成了人偶，我的脊背也是直的。」`);
    } else {
      await era.printAndWait(`「就这样一动不动地站着，这不正是你最满意的模样么。」`);
    }
  } else if (game.event.博物馆口上 == 4) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「连四肢关节都被拆改重装……真是个不折不扣的疯子。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「换成任人摆弄的球体关节，是想让我连反抗的架势都摆不出来吧。」`);
    } else {
      await era.printAndWait(`「既然能拧成任何角度，那便随你折腾，我绝不吭一声。」`);
    }
  } else if (game.event.博物馆口上 == 5) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「被铸在展台上的时候，这双眼竟还得死死睁着。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「冷硬的金属……倒与你赐予我的冰冷下场相称得很。」`);
    } else {
      await era.printAndWait(`「尽管敲击听响吧，金属会替我记住每一次叩击的回音。」`);
    }
  } else if (game.event.博物馆口上 == 6) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「围观的看客越来越多了……可惜脖颈冻僵，连偏过头都做不到。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「隔着这层厚冰，我反倒能把台下每一张好奇的脸瞧得清清楚楚。」`);
    } else {
      await era.printAndWait(`「冻到骨缝里生疼……也好，至少这份痛感还证明我活着。」`);
    }
  } else if (game.event.博物馆口上 == 7) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「众人隔着玻璃指指点点，我静静数着，把每一张脸都刻在心里。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「雕琢成璀璨的宝石……原来在你眼里，我终究还值这个价码。」`);
    } else {
      await era.printAndWait(`「打磨得如此耀眼，那我眉宇间这股挥之不去的郁气，想必也照得很清楚吧。」`);
    }
  } else if (game.event.博物馆口上 == 8) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「连屈辱感都在日复一日地变淡……这才是最叫人脊背发寒的事。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「改造成一张供人落座的椅子……请便吧，我早已学会了不作声。」`);
    } else {
      await era.printAndWait(`「每天换着不同的人压在我背上，我只记重量，懒得再记名字。」`);
    }
  } else if (game.event.博物馆口上 == 9) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「好，我便端端正正地站着，反正也早就被封在画框里动弹不得。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「请画得狼狈些吧，若是画得太过俊雅，我便真成了你最得意的藏品。」`);
    } else {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「高高挂在长廊壁上，往后你每次出门，我都会在这里注视着你。」`);
    }
  }
}

/**
 * banishment_koujo_k14：流放口上。TFLAG:510 分档，空模板骨架。
 */
async function banishment_koujo_k14(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  // 本函数台词实参用的两条局部量（补写）：对象名 + 随关系解析的称呼。
  const TGT = chara_callname(target);
  const AM =
    era.get(`talent:${target}:85`) === 1 || era.get(`talent:${target}:76`) === 1
      ? '魔王大人'
      : '你这家伙';
  const sc = () => self_call(target);

  // 【D 批】流放口上：76 淫乱 / 85 爱慕 / 兜底 三档，各档内 2-3 支变体，
  // 原句固定在兜底支的第一支。腔调不变：男性武士的敬语、句首「…」、绝不失态。
  // 称呼走本函数已有的 ${AM}（魔王大人 / 你这家伙）。

  if (game.event.流放口上 == 0) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「流放么……那也无妨。无论走到天涯海角，${sc()}这副身子早就烙满${AM}的印记了。」`);
      } else {
        await era.printAndWait(`「赶我离开可以，但请准许${sc()}在每个深夜里，仍念着${AM}的名字。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「流放……？${AM}，您当真决定不再留仆从在身边侍奉了吗。」`);
      } else {
        await era.printAndWait(`「既出自${AM}的决断，${sc()}不敢违逆，只是心里实在放不下您。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「流放么？正好，我早就不想再多看这座城池一眼。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「佩剑留在案上了，既是逐客，自然带不出城门。」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「这身衣裳还是你当初赏的，临走前，需要脱下来还给你吗？」`);
      }
    }
    await era.printAndWait(`${TGT}说完便垂下眼帘，指节在袖口里攥得泛白。`);
  } else if (game.event.流放口上 == 1) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「行囊极简，我只带走${AM}亲手赐予的那一件物件。」`);
      } else {
        await era.printAndWait(`「身外之物不多，唯独心里揣着的那份执念，怎么也收拾不干净。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「请容${sc()}慢慢理齐行装，这一迈出门，恐怕就再无归期了。」`);
      } else {
        await era.printAndWait(`「${AM}，这件外衣沾着城里的旧尘，能否恩准${sc()}带在身边做个念想。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「容我简单收拾一下，只带一件外衣便够了。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「这枚徽章物归原主，从此两不相欠。」`);
      } else {
        await era.printAndWait(`「抽屉里都是些无关紧要的零碎，不必留恋，统统丢下吧。」`);
      }
    }
    await era.printAndWait(`他将外衣叠得方方正正，反复抚平褶皱，这才放进包袱里。`);
    await era.printAndWait(`屋子里静悄悄的，只听得见布料摩挲的细碎声响。`);
  } else if (game.event.流放口上 == 2) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「别让路人瞧见${sc()}的脸……${sc()}实在怕自己当众失态落泪。」`);
      } else {
        await era.printAndWait(`「请准许${sc()}低着头走完这段长街，算我最后求您一回。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「${AM}会来送行吗……不来也好，免得我迈不动步子。」`);
      } else {
        await era.printAndWait(`「若${AM}立在城楼上目送，${sc()}怕是三步就要回一次头。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「走出城门时，请别让街上的百姓围观我的脸。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「把兜帽递给${sc()}吧，我不想惹来无谓的指点。」`);
      } else {
        await era.printAndWait(`「市井百姓的窃窃私语，有时比刀锋更伤人。」`);
      }
    }
    await era.printAndWait(`他将兜帽檐压得很低，只露出一截线条冷硬的下颌。`);
    await era.printAndWait(`城门洞里的青石板透着寒气，他步履平稳地往前走，未曾停顿。`);
  } else if (game.event.流放口上 == 3) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「${sc()}启程了，绝不回头……但这一生，都会记着${AM}掌心的暖意。」`);
      } else {
        await era.printAndWait(`「不能回头，只要一回头，就再也狠不下心离开了。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「我走了……若此刻${AM}肯唤我一声，我立刻停步留下。」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「挺直脊背离开，不回头，这是我能为自己保留的最后体面。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「就此别过，往后各自珍重，不必再见。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「告辞了。」`);
      } else {
        await era.printAndWait(`「门，请关上吧。」`);
      }
    }
    await era.printAndWait(`他行至门外，脚步略微一顿，终究还是没有回首。`);
    await era.printAndWait(`厚重的木门在身后轻轻合拢，隔断了满室微光。`);
  } else if (game.event.流放口上 == 4) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「回到故土么……那${sc()}便带着这副彻底属于您的身子一起回去。」`);
      } else {
        await era.printAndWait(`「${AM}日后若还想起了我，尽管去那座村落寻来，${sc()}夜里不落锁。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「退回到成为勇者之前……那时的${sc()}，还不曾遇见${AM}。」`);
      } else {
        await era.printAndWait(`「若回去就得当这一生从未见过${AM}……恕${sc()}实在做不到。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「回到从前么……也好，${sc()}便权当这几个月的遭遇是场荒唐大梦。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「村口那棵老树底下，${sc()}当年还埋着一把旧剑。」`);
      } else {
        await era.printAndWait(`「好，这一回${sc()}走得干脆些，不再拖泥带水。」`);
      }
    }
    await era.printAndWait(`他将手掌贴在门框上，静静停了片刻，才推门迈出。`);
    await era.printAndWait(`门外依旧是来时的旧路，一草一木都不曾改变。`);
  }
}

/**
 * public_exucution_koujo_k14：公开处刑口上。TFLAG:520 分档，
 * 空模板骨架。
 */
async function public_exucution_koujo_k14(rand) {
  void rand;
  const target = era_flag.target;
  // 本函数台词实参用的两条局部量（本次补写）：对象名 + 随关系解析的称呼。
  const TGT = chara_callname(target);
  const AM =
    era.get(`talent:${target}:85`) === 1 || era.get(`talent:${target}:76`) === 1
      ? '魔王大人'
      : '你这家伙';

  if (game.event.公开处刑口上 == 0) {
    await era.printAndWait(`「连赴死都要拉出来当众示众……你们究竟把人的尊严置于何地！」`);
  } else if (game.event.公开处刑口上 == 1) {
    await era.printAndWait(`「有人能……算了，落到这步田地，早已没人会来救我了。」`);
  } else if (game.event.公开处刑口上 == 2) {
    await era.printAndWait(`「台下诸位看好了，直到咽下最后一口气，我也绝不会向恶徒低头。」`);
  }
}

/**
 * grotesque_koujo_k14：猎奇处刑口上。TFLAG:530 分档，空模板骨架。
 */
async function grotesque_koujo_k14(rand) {
  void rand;

  if (game.event.猎奇处刑口上 == 0) {
    await era.printAndWait('');
  } else if (game.event.猎奇处刑口上 == 1) {
    await era.printAndWait('');
  } else if (game.event.猎奇处刑口上 == 2) {
    await era.printAndWait('');
  } else if (game.event.猎奇处刑口上 == 3) {
    await era.printAndWait('');
  } else if (game.event.猎奇处刑口上 == 4) {
    await era.printAndWait('');
  } else if (game.event.猎奇处刑口上 == 5) {
    await era.printAndWait('');
  } else if (game.event.猎奇处刑口上 == 6) {
    await era.printAndWait('');
  }
}

/**
 * enterenemy_koujo_k14：勇者来袭时的迎击口上（ENTER_ENEMY
 * 调用）。按 TALENT 性格分档，台词已填。
 */
async function enterenemy_koujo_k14(rand) {
  void rand;
  const a = era_flag.target;

  if (era.get(`talent:${a}:21`) == 1 || era.get(`talent:${a}:22`) == 1) {
    await era.printAndWait(`「魔王……总算见到你了。」`);
  } else if (
    era.get(`talent:${a}:11`) == 1 ||
    era.get(`talent:${a}:12`) == 1 ||
    era.get(`talent:${a}:15`) == 1 ||
    era.get(`talent:${a}:30`) == 1 ||
    era.get(`talent:${a}:34`) == 1
  ) {
    await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「魔王！你犯下的罪孽，绝不可饶恕！」`);
  } else if (era.get(`talent:${a}:10`) == 1 || era.get(`talent:${a}:26`) == 1) {
    await era.printAndWait(`「作恶多端的魔王……今日便由我来讨个公道。」`);
  } else {
    await era.printAndWait(`「久闻魔王威名，请容我以手中之剑讨教一番！」`);
  }
}

/**
 * gohoubi_request_koujo_k14：迎击战果奖赏请求口上。按
 * CFLAG:A:504（要求奖赏）分档，台词已填（%SAVESTR:A% → chara_callname(a)）。
 */
async function gohoubi_request_koujo_k14(rand) {
  void rand;
  const a = era_flag.target;

  if (chara(a).stronghold.要求奖赏 == 0) {
    await era.printAndWait(`${chara_callname(a)}克制地行了一礼，提出希望以钱财作为此次战功的酬劳。`);
  } else if (
    chara(a).stronghold.要求奖赏 == 1 ||
    chara(a).stronghold.要求奖赏 == 2 ||
    chara(a).stronghold.要求奖赏 == 3
  ) {
    // 同一行输出：无后缀 PRINTFORM/PRINT 连续
    // 不换行，末行 PRINTFORMW 才收行。兽名三档的条件提到
    // 语句外当取值、文本留在输出语句里（一条输出语句对应一整行台词，#625）
    const beast_word =
      chara(a).stronghold.要求奖赏 == 1
        ? '狗'
        : chara(a).stronghold.要求奖赏 == 2
          ? '猪'
          : '马';
    await era.printAndWait(
      `${chara_callname(a)}垂下眼帘，低声提出想与` + beast_word + `交合作为奖赏。`,
    );
  } else if (chara(a).stronghold.要求奖赏 == 4) {
    await era.printAndWait(
      `${chara_callname(a)}耳根泛红，拘谨地提出归来后想与你接吻作为奖赏。`,
    );
  } else if (chara(a).stronghold.要求奖赏 == 5) {
    await era.printAndWait(`${chara_callname(a)}深吸一口气，压低声音提出想与你欢好作为战功奖赏。`);
  } else if (chara(a).stronghold.要求奖赏 == 6) {
    await era.printAndWait(`${chara_callname(a)}轻轻低头，克制地提出想讨要精液作为奖赏。`);
  } else if (chara(a).stronghold.要求奖赏 == 7) {
    await era.printAndWait(`${chara_callname(a)}抿紧嘴唇，低声提出想参与一场纵情放浪的宴席作为奖赏。`);
  } else if (chara(a).stronghold.要求奖赏 == 8) {
    await era.printAndWait(`${chara_callname(a)}垂眸敛息，提出希望获准饮用圣水作为奖赏。`);
  } else if (chara(a).stronghold.要求奖赏 == 9) {
    await era.printAndWait(`${chara_callname(a)}轻声请示，提出希望获准去狩猎童贞作为战功奖赏。`);
  }
}

/**
 * gohoubi_after_koujo_k14：战果奖赏口上（TARGET = A 后按
 * GET_KOJO_NUM 分派）。源直接读 TFLAG:18（choice 由调用方传入但不使用——
 * K14 与 K10 不同，源在函数体内读 TFLAG:18）。空模板骨架。
 */
async function gohoubi_after_koujo_k14(rand, cid, choice) {
  void rand;
  void cid;
  void choice;
  const a = era_flag.target;
  const target = a;
  // 本函数台词实参用的两条局部量（本次补写）：对象名 + 随关系解析的称呼。
  const TGT = chara_callname(target);
  const AM =
    era.get(`talent:${target}:85`) === 1 || era.get(`talent:${target}:76`) === 1
      ? '魔王大人'
      : '你这家伙';

  if (game.dungeon.足交射精或处遇口上 == 0) {
    await era.printAndWait(`「是，谨遵吩咐。」`);
    return 0;
  } else if (game.dungeon.足交射精或处遇口上 == 1) {
    await era.printAndWait(`「这枚勋章分量不轻……多谢赏赐，我会妥善佩戴。」`);
    return 0;
  } else if (game.dungeon.足交射精或处遇口上 == 2) {
    if (chara(a).stronghold.要求奖赏 == 0) {
      await era.printAndWait(`「这袋酬金足够妥帖，正好够我托人往家里寄封平安信。」`);
    } else if (chara(a).stronghold.要求奖赏 == 1) {
      if (era.get(`talent:${a}:0`) == 1) {
        await era.printAndWait(`「头一回竟然交代给了野犬……我把脸深埋在臂弯里，实在无地自容。」`);
      } else {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「用后面伺候畜生也无所谓了，反正清白早就荡然无存。」`);
      }
    } else if (chara(a).stronghold.要求奖赏 == 2) {
      if (era.get(`talent:${a}:0`) == 1) {
        await era.printAndWait(`「连猪猡都要承接……好，这股令人作呕的腥臊气，我记住了。」`);
      } else {
        await era.printAndWait(`「是猪是狗都一样，只要别在显眼处留下难看的印子便好。」`);
      }
    } else if (chara(a).stronghold.要求奖赏 == 3) {
      if (era.get(`talent:${a}:0`) == 1) {
        await era.printAndWait(`「骏马的尺寸未免太骇人了……硬撑进去，真的会把人撕开的。」`);
      } else {
        await era.printAndWait(`「骑术我自幼便精通，却从未想过，有朝一日会以这种方式反过来承受。」`);
      }
    } else if (chara(a).stronghold.要求奖赏 == 4) {
      await era.printAndWait(`「仅仅是一个吻……可对如今的我而言，这份恩典比黄金还要贵重。」`);
    } else if (chara(a).stronghold.要求奖赏 == 5) {
      if (era.get(`abl:${a}:2`) > era.get(`abl:${a}:3`)) {
        await era.printAndWait(`「力道比平日沉了许多……看来您今日格外想好好管教仆从。」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「深处被彻底填满了……这便是今夜赐予我最妥帖的奖赏。」`);
      }
    } else if (chara(a).stronghold.要求奖赏 == 6) {
      await era.printAndWait(`「承蒙赏赐，一滴未漏，全数咽下去了。」`);
    } else if (chara(a).stronghold.要求奖赏 == 7) {
      if (era.get(`talent:${a}:0`) == 1) {
        await era.printAndWait(`「既是一场盛宴，我自当守好规矩，奉陪诸位直至天明。」`);
      } else {
        await era.printAndWait(`「群欢也罢，人影晃得眼花，早就分不清谁是谁了。」`);
      }
    } else if (chara(a).stronghold.要求奖赏 == 8) {
      await era.printAndWait(`「谨遵赏赐，悉数饮尽了……多谢款待。」`);
    } else if (chara(a).stronghold.要求奖赏 == 9) {
      if (era.get(`abl:${a}:2`) > era.get(`abl:${a}:3`)) {
        await era.printAndWait(`「要我亲手交出男儿最珍视的那份青涩么……好，我应下了。」`);
      } else {
        await era.printAndWait(`「改用后面也无妨，反正那里早就彻底归您所有了。」`);
      }
    }
  }
}

/**
 * osioski_koujo_k14：迎击失败惩罚口上。直接读 TFLAG:18
 * 分档（choice 传入不使用）。空模板骨架。
 */
async function osioski_koujo_k14(rand, cid, choice) {
  void rand;
  void cid;
  void choice;
  const a = era_flag.target;
  const target = a;
  // 本函数台词实参用的两条局部量（本次补写）：对象名 + 随关系解析的称呼。
  const TGT = chara_callname(target);
  const AM =
    era.get(`talent:${target}:85`) === 1 || era.get(`talent:${target}:76`) === 1
      ? '魔王大人'
      : '你这家伙';

  if (game.dungeon.足交射精或处遇口上 == 0) {
    await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「请、请暂且息怒……在下知错，还望留我一条性命。」`);
  } else if (game.dungeon.足交射精或处遇口上 == 1) {
    if (era.get(`abl:${a}:21`) >= 3) {
      await era.printAndWait(`「唔……电流窜过脊背时，我死死咬着舌尖才没失态喊出声。」`);
    } else {
      await era.printAndWait(`「呜啊啊……！停手，太痛了……！我知错了，饶了我吧！」`);
    }
  } else if (game.dungeon.足交射精或处遇口上 == 2) {
    if (era.get(`abl:${a}:17`) >= 4) {
      await era.printAndWait(`「不过是当众受人围观罢了，这点场面我早就习以为常。」`);
    } else {
      await era.printAndWait(`「唔……别这么直勾勾地看着我！手、手根本停不下来……」`);
    }
  } else if (game.dungeon.足交射精或处遇口上 == 3) {
    if (era.get(`abl:${a}:17`) >= 6) {
      await era.printAndWait(`「尽管看个够吧，我这张脸早就没什么体面可丢了。」`);
    } else {
      await era.printAndWait(`「呜……别笑了！求你们别用那种眼光嘲笑我……」`);
    }
  } else if (game.dungeon.足交射精或处遇口上 == 4) {
    if (era.get(`abl:${a}:21`) >= 3) {
      await era.printAndWait(`「请再来几下吧，最好打在显眼处，好让我长长记性。」`);
    } else {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「实在万分抱歉！下回出战，我定当拼死取胜！」`);
    }
  } else if (game.dungeon.足交射精或处遇口上 == 5) {
    if (era.get(`talent:${a}:88`) == 1 || era.get(`talent:${a}:76`) == 1) {
      await era.printAndWait(`「多谢赐予……一滴也没有浪费，全咽下去了。」`);
    } else {
      await era.printAndWait(`「唔……这股刺鼻的气味太难闻了，简直要让人窒息……」`);
    }
  } else if (game.dungeon.足交射精或处遇口上 == 6) {
    await era.print(`「打扫盥洗室么……总比跪在人前受辱要体面些。」`);
  } else if (game.dungeon.足交射精或处遇口上 == 7) {
    await era.print(`「是我平日疏于锻炼才致败北，这点苦头理当受着。」`);
  } else if (game.dungeon.足交射精或处遇口上 == 8) {
    await era.printAndWait(`「药劲涌上来之后，浑身发软，连怨恨的力气都被抽空了。」`);
  } else if (game.dungeon.足交射精或处遇口上 == 9) {
    await era.printAndWait(`「惩罚总算结束了……请容我暂且歇息片刻。」`);
  }
}

/**
 * gobi_koujo_k14：语尾口上（PRINTFORM 输出行尾语气词）。
 * ARG:0 分档：1 得意/2 愤怒/3 悲伤/4 害羞/5 狼狈，其余（含 0）随机三选。
 */
function gobi_koujo_k14(arg, rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));

  if (arg == 1) {
    return `便是。`;
  } else if (arg == 2) {
    return `啊！`;
  } else if (arg == 3) {
    return `罢……`;
  } else if (arg == 4) {
    return `罢了……`;
  } else if (arg == 5) {
    return `真是……`;
  } else {
    if (rand_n(3) == 0) {
      return `便是。`;
    } else if (rand_n(2) == 0) {
      return `吧。`;
    } else {
      return `罢了。`;
    }
  }
}

// —— 家族注册（key 14；随 main-loop require 生效）——
kojo_message_com_family.register(14, kojo_message_com_14);
// 收尾钩子：`APPEND` 添笔落在正文**之后**（见 `kojo-k14-thicken.js` 的
// `kojo_append_after_14` 与 `kojo-k19-thicken.js` 的同款分工）。
kojo_append_after_family.register(14, kojo_append_after_14);
self_kojo_family.register(14, self_kojo_k14);
kojo_message_palamcng_family.register(14, kojo_message_palamcng_14);
kojo_message_markcng_family.register(14, kojo_message_markcng_14);
gohoubi_after_koujo_family.register(14, (cid, choice) =>
  gohoubi_after_koujo_k14(undefined, cid, choice),
);
osioski_koujo_family.register(14, (cid, choice) =>
  osioski_koujo_k14(undefined, cid, choice),
);
gohoubi_request_koujo_family.register(14, () => gohoubi_request_koujo_k14());
ryouzyoku_kojo_family.register(14, dungeon_ryouzyoku_k14);
ryouzyoku_after_kojo_family.register(14, dungeon_ryouzyoku_after_k14);
gobi_koujo_family.register(14, gobi_koujo_k14);
benki_koujo_family.register(14, benki_koujo_k14);
enterenemy_koujo_family.register(14, enterenemy_koujo_k14);
dungeon_victory_family.register(14, dungeon_victory_k14);
dungeon_attack_family.register(14, dungeon_attack_k14);
ntr_koujo_family.register(14, ntr_koujo_k14);
exucution_koujo_family.register(14, exucution_koujo_k14);
museum_koujo_family.register(14, museum_koujo_k14);
banishment_koujo_family.register(14, banishment_koujo_k14);
public_exucution_koujo_family.register(14, public_exucution_koujo_k14);
grotesque_koujo_family.register(14, grotesque_koujo_k14);

module.exports = {
  k14_kojo2,
  kojo_message_com_14,
  dog_kojo_14,
  kojo_message_palamcng_14,
  kojo_message_markcng_14,
  self_kojo_k14,
  dungeon_ryouzyoku_k14,
  dungeon_ryouzyoku_after_k14,
  benki_koujo_k14,
  dungeon_victory_k14,
  dungeon_attack_k14,
  colosseum_kojo_14,
  ntr_koujo_k14,
  exucution_koujo_k14,
  museum_koujo_k14,
  banishment_koujo_k14,
  public_exucution_koujo_k14,
  grotesque_koujo_k14,
  enterenemy_koujo_k14,
  gohoubi_request_koujo_k14,
  gohoubi_after_koujo_k14,
  osioski_koujo_k14,
  gobi_koujo_k14,
};
