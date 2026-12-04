/**
 * @file 角色变量的train域门面（tools/gen-facade.js）。
 *
 * 形状：chara(cid).train.<字段>。生成区勿手改；手写区重生成不碰。
 */

const era = require('#/era-electron');

// GENERATED START —— tools/gen-facade.js 自 ownership + yml 列名 + tools/facade-names.js 生成，勿手改
class TrainFacade {
  constructor(cid) {
    this.cid = cid;
  }

  // —— cflag ——
  /**
   * 灌肠经验（cflag:cid:4）
   * CFLAG:4 浣腸経験（1=経験済み、2=ビデオ撮影済み）
   * @returns {number}
   */
  get 灌肠经验() {
    return era.get(`cflag:${this.cid}:4`) || 0;
  }
  /**
   * @param {number} v
   */
  set 灌肠经验(v) {
    era.set(`cflag:${this.cid}:4`, v);
  }

  /**
   * 公开自慰经验（cflag:cid:3）
   * CFLAG:3 公開オナニーの経験
   * @returns {number}
   */
  get 公开自慰经验() {
    return era.get(`cflag:${this.cid}:3`) || 0;
  }
  /**
   * @param {number} v
   */
  set 公开自慰经验(v) {
    era.set(`cflag:${this.cid}:3`, v);
  }

  /**
   * 野外露出经验（cflag:cid:5）
   * CFLAG:5 野外露出経験
   * @returns {number}
   */
  get 野外露出经验() {
    return era.get(`cflag:${this.cid}:5`) || 0;
  }
  /**
   * @param {number} v
   */
  set 野外露出经验(v) {
    era.set(`cflag:${this.cid}:5`, v);
  }

  /**
   * 穿环状态（cflag:cid:7）
   * CFLAG:7 = ピアスの装着状況（&1:乳首 &2:ヘソ &4:ラビア &8:クリトリス &16:舌 &32:唇 &64:鼻）
   * @returns {number}
   */
  get 穿环状态() {
    return era.get(`cflag:${this.cid}:7`) || 0;
  }
  /**
   * @param {number} v
   */
  set 穿环状态(v) {
    era.set(`cflag:${this.cid}:7`, v);
  }

  /**
   * 初体验对象（cflag:cid:15）
   * CFLAG:15 初体験の相手のキャラ番号＋１（101 壺ワーム、102 触手生物、103 野良犬、104 モンスター、105 狂王）
   * @returns {number}
   */
  get 初体验对象() {
    return era.get(`cflag:${this.cid}:15`) || 0;
  }
  /**
   * @param {number} v
   */
  set 初体验对象(v) {
    era.set(`cflag:${this.cid}:15`, v);
  }

  /**
   * 初吻对象（cflag:cid:16）
   * CFLAG:16 ファーストキスの相手のキャラ番号＋１（未経験は -1 初期化）
   * @returns {number}
   */
  get 初吻对象() {
    return era.get(`cflag:${this.cid}:16`) || 0;
  }
  /**
   * @param {number} v
   */
  set 初吻对象(v) {
    era.set(`cflag:${this.cid}:16`, v);
  }

  /**
   * 媚药禁断症状（cflag:cid:32）
   * CFLAG:32 媚薬中毒の禁断症状判定
   * @returns {number}
   */
  get 媚药禁断症状() {
    return era.get(`cflag:${this.cid}:32`) || 0;
  }
  /**
   * @param {number} v
   */
  set 媚药禁断症状(v) {
    era.set(`cflag:${this.cid}:32`, v);
  }

  /**
   * 着衣状态（cflag:cid:40）
   * CFLAG:40 = 着衣の状態
   * @returns {number}
   */
  get 着衣状态() {
    return era.get(`cflag:${this.cid}:40`) || 0;
  }
  /**
   * @param {number} v
   */
  set 着衣状态(v) {
    era.set(`cflag:${this.cid}:40`, v);
  }

  /**
   * 上衣类型（cflag:cid:41）
   * CFLAG:41 上着のタイプ（类型名见 ere/page/page-clothtype.js 的 clothtype_text）
   * @returns {number}
   */
  get 上衣类型() {
    return era.get(`cflag:${this.cid}:41`) || 0;
  }
  /**
   * @param {number} v
   */
  set 上衣类型(v) {
    era.set(`cflag:${this.cid}:41`, v);
  }

  /**
   * 内裤状态（cflag:cid:43）
   * CFLAG:43 パンツの状態（-3:破り取られている -2:汚物まみれ -1:没収 0:通常 1以上:洗濯中）
   * @returns {number}
   */
  get 内裤状态() {
    return era.get(`cflag:${this.cid}:43`) || 0;
  }
  /**
   * @param {number} v
   */
  set 内裤状态(v) {
    era.set(`cflag:${this.cid}:43`, v);
  }

  /**
   * 上衣上状态（cflag:cid:45）
   * CFLAG:45 上着上の状態（-3 破り取られている -2 汚物まみれ -1 没収 0 通常 1以上 洗濯中）
   * @returns {number}
   */
  get 上衣上状态() {
    return era.get(`cflag:${this.cid}:45`) || 0;
  }
  /**
   * @param {number} v
   */
  set 上衣上状态(v) {
    era.set(`cflag:${this.cid}:45`, v);
  }

  /**
   * 上衣下状态（cflag:cid:46）
   * CFLAG:46 上着下の状態（-3 破り取られている -2 汚物まみれ -1 没収 0 通常 1以上 洗濯中）
   * @returns {number}
   */
  get 上衣下状态() {
    return era.get(`cflag:${this.cid}:46`) || 0;
  }
  /**
   * @param {number} v
   */
  set 上衣下状态(v) {
    era.set(`cflag:${this.cid}:46`, v);
  }

  /**
   * 特别服装状态（cflag:cid:47）
   * CFLAG:47 特別コスチュームの状態（同上の符号约定）
   * @returns {number}
   */
  get 特别服装状态() {
    return era.get(`cflag:${this.cid}:47`) || 0;
  }
  /**
   * @param {number} v
   */
  set 特别服装状态(v) {
    era.set(`cflag:${this.cid}:47`, v);
  }

  /**
   * 内裤穿着期间（cflag:cid:48）
   * CFLAG:48 現在のパンツを穿き続けている期間
   * @returns {number}
   */
  get 内裤穿着期间() {
    return era.get(`cflag:${this.cid}:48`) || 0;
  }
  /**
   * @param {number} v
   */
  set 内裤穿着期间(v) {
    era.set(`cflag:${this.cid}:48`, v);
  }

  /**
   * 逆强暴（cflag:cid:61）
   * CFLAG:61 = 逆レイプ
   * @returns {number}
   */
  get 逆强暴() {
    return era.get(`cflag:${this.cid}:61`) || 0;
  }
  /**
   * @param {number} v
   */
  set 逆强暴(v) {
    era.set(`cflag:${this.cid}:61`, v);
  }

  /**
   * 蓄积润滑（cflag:cid:81）
   * CFLAG:81 = 蓄積潤滑
   * @returns {number}
   */
  get 蓄积润滑() {
    return era.get(`cflag:${this.cid}:81`) || 0;
  }
  /**
   * @param {number} v
   */
  set 蓄积润滑(v) {
    era.set(`cflag:${this.cid}:81`, v);
  }

  /**
   * 蓄积欲情（cflag:cid:82）
   * CFLAG:82 = 蓄積欲情
   * @returns {number}
   */
  get 蓄积欲情() {
    return era.get(`cflag:${this.cid}:82`) || 0;
  }
  /**
   * @param {number} v
   */
  set 蓄积欲情(v) {
    era.set(`cflag:${this.cid}:82`, v);
  }

  /**
   * 异常妊娠部位（cflag:cid:113）
   * CFLAG:113 = 异常妊娠部位
   * @returns {number}
   */
  get 异常妊娠部位() {
    return era.get(`cflag:${this.cid}:113`) || 0;
  }
  /**
   * @param {number} v
   */
  set 异常妊娠部位(v) {
    era.set(`cflag:${this.cid}:113`, v);
  }

  /**
   * 录像时间（cflag:cid:491）
   * CFLAG:491 撮影時間
   * @returns {number}
   */
  get 录像时间() {
    return era.get(`cflag:${this.cid}:491`) || 0;
  }
  /**
   * @param {number} v
   */
  set 录像时间(v) {
    era.set(`cflag:${this.cid}:491`, v);
  }

  /**
   * 水晶球充能次数（cflag:cid:499）
   * CFLAG:499 水晶球充能回数
   * @returns {number}
   */
  get 水晶球充能次数() {
    return era.get(`cflag:${this.cid}:499`) || 0;
  }
  /**
   * @param {number} v
   */
  set 水晶球充能次数(v) {
    era.set(`cflag:${this.cid}:499`, v);
  }

  /**
   * 自动调教（cflag:cid:666）
   * CFLAG:666 = 自動調教
   * @returns {number}
   */
  get 自动调教() {
    return era.get(`cflag:${this.cid}:666`) || 0;
  }
  /**
   * @param {number} v
   */
  set 自动调教(v) {
    era.set(`cflag:${this.cid}:666`, v);
  }

  // —— cstr ——
  /**
   * 初体验对象名（cstr:cid:3）
   * CSTR:(ARG:1):3 = %SAVESTR:(ARG:0)%
   * @returns {string}
   */
  get 初体验对象名() {
    return era.get(`cstr:${this.cid}:3`) || '';
  }
  /**
   * @param {string} v
   */
  set 初体验对象名(v) {
    era.set(`cstr:${this.cid}:3`, v);
  }

  /**
   * 初吻对象名（cstr:cid:4）
   * CSTR:TARGET:4 = %SAVESTR:ASSI%
   * @returns {string}
   */
  get 初吻对象名() {
    return era.get(`cstr:${this.cid}:4`) || '';
  }
  /**
   * @param {string} v
   */
  set 初吻对象名(v) {
    era.set(`cstr:${this.cid}:4`, v);
  }

  // —— tequip ——
  /**
   * 淋浴中（tequip:cid:18）
   * TEQUIP:18 シャワー使用中
   * @returns {number}
   */
  get 淋浴中() {
    return era.get(`tequip:${this.cid}:18`) || 0;
  }
  /**
   * @param {number} v
   */
  set 淋浴中(v) {
    era.set(`tequip:${this.cid}:18`, v);
  }

  /**
   * 媚药效果（tequip:cid:21）
   * TEQUIP:21 しあわせ草
   * @returns {number}
   */
  get 媚药效果() {
    return era.get(`tequip:${this.cid}:21`) || 0;
  }
  /**
   * @param {number} v
   */
  set 媚药效果(v) {
    era.set(`tequip:${this.cid}:21`, v);
  }

  /**
   * 助手避孕套（tequip:cid:36）
   * TEQUIP:36 助手がコンドーム装着（属主 train：source-check 的 event 跨域写走本门面，#461）
   * @returns {number}
   */
  get 助手避孕套() {
    return era.get(`tequip:${this.cid}:36`) || 0;
  }
  /**
   * @param {number} v
   */
  set 助手避孕套(v) {
    era.set(`tequip:${this.cid}:36`, v);
  }

  /**
   * 对象避孕套（tequip:cid:37）
   * TEQUIP:37 調教対象がコンドーム装着（属主 train：source-check 的 system 跨域清零）
   * @returns {number}
   */
  get 对象避孕套() {
    return era.get(`tequip:${this.cid}:37`) || 0;
  }
  /**
   * @param {number} v
   */
  set 对象避孕套(v) {
    era.set(`tequip:${this.cid}:37`, v);
  }

  /**
   * 口塞（tequip:cid:45）
   * TEQUIP:45 ボールギャグ装着
   * @returns {number}
   */
  get 口塞() {
    return era.get(`tequip:${this.cid}:45`) || 0;
  }
  /**
   * @param {number} v
   */
  set 口塞(v) {
    era.set(`tequip:${this.cid}:45`, v);
  }

  /**
   * 录像摄影（tequip:cid:53）
   * TEQUIP:53 ビデオ撮影
   * @returns {number}
   */
  get 录像摄影() {
    return era.get(`tequip:${this.cid}:53`) || 0;
  }
  /**
   * @param {number} v
   */
  set 录像摄影(v) {
    era.set(`tequip:${this.cid}:53`, v);
  }

  /**
   * 野外PLAY（tequip:cid:54）
   * TEQUIP:54 野外プレイ
   * @returns {number}
   */
  get 野外PLAY() {
    return era.get(`tequip:${this.cid}:54`) || 0;
  }
  /**
   * @param {number} v
   */
  set 野外PLAY(v) {
    era.set(`tequip:${this.cid}:54`, v);
  }

  /**
   * 死斗场（tequip:cid:55）
   * TEQUIP:55 コロシアム
   * @returns {number}
   */
  get 死斗场() {
    return era.get(`tequip:${this.cid}:55`) || 0;
  }
  /**
   * @param {number} v
   */
  set 死斗场(v) {
    era.set(`tequip:${this.cid}:55`, v);
  }

  /**
   * 羞耻PLAY（tequip:cid:57）
   * TEQUIP:57 羞恥プレイ
   * @returns {number}
   */
  get 羞耻PLAY() {
    return era.get(`tequip:${this.cid}:57`) || 0;
  }
  /**
   * @param {number} v
   */
  set 羞耻PLAY(v) {
    era.set(`tequip:${this.cid}:57`, v);
  }

  /**
   * 浴室PLAY（tequip:cid:58）
   * TEQUIP:58 お風呂場プレイ
   * @returns {number}
   */
  get 浴室PLAY() {
    return era.get(`tequip:${this.cid}:58`) || 0;
  }
  /**
   * @param {number} v
   */
  set 浴室PLAY(v) {
    era.set(`tequip:${this.cid}:58`, v);
  }

  /**
   * 新妻PLAY（tequip:cid:59）
   * TEQUIP:59 新妻プレイ
   * @returns {number}
   */
  get 新妻PLAY() {
    return era.get(`tequip:${this.cid}:59`) || 0;
  }
  /**
   * @param {number} v
   */
  set 新妻PLAY(v) {
    era.set(`tequip:${this.cid}:59`, v);
  }

  /**
   * 兽奸（tequip:cid:89）
   * TEQUIP:89 獣姦プレイ
   * @returns {number}
   */
  get 兽奸() {
    return era.get(`tequip:${this.cid}:89`) || 0;
  }
  /**
   * @param {number} v
   */
  set 兽奸(v) {
    era.set(`tequip:${this.cid}:89`, v);
  }

  /**
   * 触手（tequip:cid:90）
   * TEQUIP:90 触手調教
   * @returns {number}
   */
  get 触手() {
    return era.get(`tequip:${this.cid}:90`) || 0;
  }
  /**
   * @param {number} v
   */
  set 触手(v) {
    era.set(`tequip:${this.cid}:90`, v);
  }

  // —— base ——
  /**
   * 射精槽（base:cid:2）
   * @returns {number}
   */
  get 射精槽() {
    return era.get(`base:${this.cid}:2`) || 0;
  }
  /**
   * @param {number} v
   */
  set 射精槽(v) {
    era.set(`base:${this.cid}:2`, v);
  }

  /**
   * 母乳槽（base:cid:3）
   * @returns {number}
   */
  get 母乳槽() {
    return era.get(`base:${this.cid}:3`) || 0;
  }
  /**
   * @param {number} v
   */
  set 母乳槽(v) {
    era.set(`base:${this.cid}:3`, v);
  }

  /**
   * 触手射精槽（base:cid:4）
   * @returns {number}
   */
  get 触手射精槽() {
    return era.get(`base:${this.cid}:4`) || 0;
  }
  /**
   * @param {number} v
   */
  set 触手射精槽(v) {
    era.set(`base:${this.cid}:4`, v);
  }

  // —— talent ——
  /**
   * 童贞（talent:cid:1）
   * @returns {number}
   */
  get 童贞() {
    return era.get(`talent:${this.cid}:1`) || 0;
  }
  /**
   * @param {number} v
   */
  set 童贞(v) {
    era.set(`talent:${this.cid}:1`, v);
  }

  /**
   * 未熟（talent:cid:135）
   * @returns {number}
   */
  get 未熟() {
    return era.get(`talent:${this.cid}:135`) || 0;
  }
  /**
   * @param {number} v
   */
  set 未熟(v) {
    era.set(`talent:${this.cid}:135`, v);
  }

  // —— source ——
  /**
   * 阴核快感（source:cid:0）
   * @returns {number}
   */
  get 阴核快感() {
    return era.get(`source:${this.cid}:0`) || 0;
  }
  /**
   * @param {number} v
   */
  set 阴核快感(v) {
    era.set(`source:${this.cid}:0`, v);
  }

  /**
   * 私处快感（source:cid:1）
   * @returns {number}
   */
  get 私处快感() {
    return era.get(`source:${this.cid}:1`) || 0;
  }
  /**
   * @param {number} v
   */
  set 私处快感(v) {
    era.set(`source:${this.cid}:1`, v);
  }

  /**
   * 肛门快感（source:cid:2）
   * @returns {number}
   */
  get 肛门快感() {
    return era.get(`source:${this.cid}:2`) || 0;
  }
  /**
   * @param {number} v
   */
  set 肛门快感(v) {
    era.set(`source:${this.cid}:2`, v);
  }

  /**
   * 情爱（source:cid:3）
   * @returns {number}
   */
  get 情爱() {
    return era.get(`source:${this.cid}:3`) || 0;
  }
  /**
   * @param {number} v
   */
  set 情爱(v) {
    era.set(`source:${this.cid}:3`, v);
  }

  /**
   * 性行为（source:cid:4）
   * @returns {number}
   */
  get 性行为() {
    return era.get(`source:${this.cid}:4`) || 0;
  }
  /**
   * @param {number} v
   */
  set 性行为(v) {
    era.set(`source:${this.cid}:4`, v);
  }

  /**
   * 达成感（source:cid:5）
   * @returns {number}
   */
  get 达成感() {
    return era.get(`source:${this.cid}:5`) || 0;
  }
  /**
   * @param {number} v
   */
  set 达成感(v) {
    era.set(`source:${this.cid}:5`, v);
  }

  /**
   * 疼痛（source:cid:6）
   * @returns {number}
   */
  get 疼痛() {
    return era.get(`source:${this.cid}:6`) || 0;
  }
  /**
   * @param {number} v
   */
  set 疼痛(v) {
    era.set(`source:${this.cid}:6`, v);
  }

  /**
   * 成瘾追加（source:cid:7）
   * @returns {number}
   */
  get 成瘾追加() {
    return era.get(`source:${this.cid}:7`) || 0;
  }
  /**
   * @param {number} v
   */
  set 成瘾追加(v) {
    era.set(`source:${this.cid}:7`, v);
  }

  /**
   * 不洁（source:cid:8）
   * @returns {number}
   */
  get 不洁() {
    return era.get(`source:${this.cid}:8`) || 0;
  }
  /**
   * @param {number} v
   */
  set 不洁(v) {
    era.set(`source:${this.cid}:8`, v);
  }

  /**
   * 液体追加（source:cid:10）
   * @returns {number}
   */
  get 液体追加() {
    return era.get(`source:${this.cid}:10`) || 0;
  }
  /**
   * @param {number} v
   */
  set 液体追加(v) {
    era.set(`source:${this.cid}:10`, v);
  }

  /**
   * 欲情追加（source:cid:11）
   * @returns {number}
   */
  get 欲情追加() {
    return era.get(`source:${this.cid}:11`) || 0;
  }
  /**
   * @param {number} v
   */
  set 欲情追加(v) {
    era.set(`source:${this.cid}:11`, v);
  }

  /**
   * 露出（source:cid:12）
   * @returns {number}
   */
  get 露出() {
    return era.get(`source:${this.cid}:12`) || 0;
  }
  /**
   * @param {number} v
   */
  set 露出(v) {
    era.set(`source:${this.cid}:12`, v);
  }

  /**
   * 屈从（source:cid:13）
   * @returns {number}
   */
  get 屈从() {
    return era.get(`source:${this.cid}:13`) || 0;
  }
  /**
   * @param {number} v
   */
  set 屈从(v) {
    era.set(`source:${this.cid}:13`, v);
  }

  /**
   * 逃离（source:cid:14）
   * @returns {number}
   */
  get 逃离() {
    return era.get(`source:${this.cid}:14`) || 0;
  }
  /**
   * @param {number} v
   */
  set 逃离(v) {
    era.set(`source:${this.cid}:14`, v);
  }

  /**
   * 反感追加（source:cid:15）
   * @returns {number}
   */
  get 反感追加() {
    return era.get(`source:${this.cid}:15`) || 0;
  }
  /**
   * @param {number} v
   */
  set 反感追加(v) {
    era.set(`source:${this.cid}:15`, v);
  }

  /**
   * 恭顺追加（source:cid:16）
   * @returns {number}
   */
  get 恭顺追加() {
    return era.get(`source:${this.cid}:16`) || 0;
  }
  /**
   * @param {number} v
   */
  set 恭顺追加(v) {
    era.set(`source:${this.cid}:16`, v);
  }

  /**
   * 乳房快感（source:cid:17）
   * @returns {number}
   */
  get 乳房快感() {
    return era.get(`source:${this.cid}:17`) || 0;
  }
  /**
   * @param {number} v
   */
  set 乳房快感(v) {
    era.set(`source:${this.cid}:17`, v);
  }

  /**
   * 局部快感（source:cid:18）
   * @returns {number}
   */
  get 局部快感() {
    return era.get(`source:${this.cid}:18`) || 0;
  }
  /**
   * @param {number} v
   */
  set 局部快感(v) {
    era.set(`source:${this.cid}:18`, v);
  }

  /**
   * 口部快感（source:cid:21）
   * @returns {number}
   */
  get 口部快感() {
    return era.get(`source:${this.cid}:21`) || 0;
  }
  /**
   * @param {number} v
   */
  set 口部快感(v) {
    era.set(`source:${this.cid}:21`, v);
  }

  // —— abl ——
  /**
   * 局部感觉（abl:cid:4）
   * @returns {number}
   */
  get 局部感觉() {
    return era.get(`abl:${this.cid}:4`) || 0;
  }
  /**
   * @param {number} v
   */
  set 局部感觉(v) {
    era.set(`abl:${this.cid}:4`, v);
  }

  /**
   * 口部感觉（abl:cid:6）
   * @returns {number}
   */
  get 口部感觉() {
    return era.get(`abl:${this.cid}:6`) || 0;
  }
  /**
   * @param {number} v
   */
  set 口部感觉(v) {
    era.set(`abl:${this.cid}:6`, v);
  }

  /**
   * 侍奉技术（abl:cid:13）
   * @returns {number}
   */
  get 侍奉技术() {
    return era.get(`abl:${this.cid}:13`) || 0;
  }
  /**
   * @param {number} v
   */
  set 侍奉技术(v) {
    era.set(`abl:${this.cid}:13`, v);
  }

  /**
   * 性交技术（abl:cid:14）
   * @returns {number}
   */
  get 性交技术() {
    return era.get(`abl:${this.cid}:14`) || 0;
  }
  /**
   * @param {number} v
   */
  set 性交技术(v) {
    era.set(`abl:${this.cid}:14`, v);
  }

  /**
   * 话术（abl:cid:15）
   * @returns {number}
   */
  get 话术() {
    return era.get(`abl:${this.cid}:15`) || 0;
  }
  /**
   * @param {number} v
   */
  set 话术(v) {
    era.set(`abl:${this.cid}:15`, v);
  }

  /**
   * 抖S气质（abl:cid:20）
   * @returns {number}
   */
  get 抖S气质() {
    return era.get(`abl:${this.cid}:20`) || 0;
  }
  /**
   * @param {number} v
   */
  set 抖S气质(v) {
    era.set(`abl:${this.cid}:20`, v);
  }

  /**
   * 性交中毒（abl:cid:30）
   * @returns {number}
   */
  get 性交中毒() {
    return era.get(`abl:${this.cid}:30`) || 0;
  }
  /**
   * @param {number} v
   */
  set 性交中毒(v) {
    era.set(`abl:${this.cid}:30`, v);
  }

  /**
   * 自慰中毒（abl:cid:31）
   * @returns {number}
   */
  get 自慰中毒() {
    return era.get(`abl:${this.cid}:31`) || 0;
  }
  /**
   * @param {number} v
   */
  set 自慰中毒(v) {
    era.set(`abl:${this.cid}:31`, v);
  }

  /**
   * 精液中毒（abl:cid:32）
   * @returns {number}
   */
  get 精液中毒() {
    return era.get(`abl:${this.cid}:32`) || 0;
  }
  /**
   * @param {number} v
   */
  set 精液中毒(v) {
    era.set(`abl:${this.cid}:32`, v);
  }

  /**
   * 百合中毒（abl:cid:33）
   * @returns {number}
   */
  get 百合中毒() {
    return era.get(`abl:${this.cid}:33`) || 0;
  }
  /**
   * @param {number} v
   */
  set 百合中毒(v) {
    era.set(`abl:${this.cid}:33`, v);
  }

  /**
   * 卖淫中毒（abl:cid:37）
   * @returns {number}
   */
  get 卖淫中毒() {
    return era.get(`abl:${this.cid}:37`) || 0;
  }
  /**
   * @param {number} v
   */
  set 卖淫中毒(v) {
    era.set(`abl:${this.cid}:37`, v);
  }

  /**
   * 兽奸中毒（abl:cid:39）
   * @returns {number}
   */
  get 兽奸中毒() {
    return era.get(`abl:${this.cid}:39`) || 0;
  }
  /**
   * @param {number} v
   */
  set 兽奸中毒(v) {
    era.set(`abl:${this.cid}:39`, v);
  }

  /**
   * 局部中毒（abl:cid:40）
   * @returns {number}
   */
  get 局部中毒() {
    return era.get(`abl:${this.cid}:40`) || 0;
  }
  /**
   * @param {number} v
   */
  set 局部中毒(v) {
    era.set(`abl:${this.cid}:40`, v);
  }

  // —— palam ——
  /**
   * 润滑（palam:cid:3）
   * @returns {number}
   */
  get 润滑() {
    return era.get(`palam:${this.cid}:3`) || 0;
  }
  /**
   * @param {number} v
   */
  set 润滑(v) {
    era.set(`palam:${this.cid}:3`, v);
  }

  /**
   * 欲情（palam:cid:5）
   * @returns {number}
   */
  get 欲情() {
    return era.get(`palam:${this.cid}:5`) || 0;
  }
  /**
   * @param {number} v
   */
  set 欲情(v) {
    era.set(`palam:${this.cid}:5`, v);
  }

  /**
   * 不快（palam:cid:12）
   * @returns {number}
   */
  get 不快() {
    return era.get(`palam:${this.cid}:12`) || 0;
  }
  /**
   * @param {number} v
   */
  set 不快(v) {
    era.set(`palam:${this.cid}:12`, v);
  }

  // —— mark ——
  /**
   * 异界综合征（mark:cid:10）
   * @returns {number}
   */
  get 异界综合征() {
    return era.get(`mark:${this.cid}:10`) || 0;
  }
  /**
   * @param {number} v
   */
  set 异界综合征(v) {
    era.set(`mark:${this.cid}:10`, v);
  }

  // —— exp ——
  /**
   * 射精经验（exp:cid:3）
   * @returns {number}
   */
  get 射精经验() {
    return era.get(`exp:${this.cid}:3`) || 0;
  }
  /**
   * @param {number} v
   */
  set 射精经验(v) {
    era.set(`exp:${this.cid}:3`, v);
  }

  /**
   * 爱情经验（exp:cid:23）
   * @returns {number}
   */
  get 爱情经验() {
    return era.get(`exp:${this.cid}:23`) || 0;
  }
  /**
   * @param {number} v
   */
  set 爱情经验(v) {
    era.set(`exp:${this.cid}:23`, v);
  }

  /**
   * 乳房经验（exp:cid:35）
   * @returns {number}
   */
  get 乳房经验() {
    return era.get(`exp:${this.cid}:35`) || 0;
  }
  /**
   * @param {number} v
   */
  set 乳房经验(v) {
    era.set(`exp:${this.cid}:35`, v);
  }

  /**
   * 百合经验（exp:cid:40）
   * @returns {number}
   */
  get 百合经验() {
    return era.get(`exp:${this.cid}:40`) || 0;
  }
  /**
   * @param {number} v
   */
  set 百合经验(v) {
    era.set(`exp:${this.cid}:40`, v);
  }

  /**
   * 断背经验（exp:cid:41）
   * @returns {number}
   */
  get 断背经验() {
    return era.get(`exp:${this.cid}:41`) || 0;
  }
  /**
   * @param {number} v
   */
  set 断背经验(v) {
    era.set(`exp:${this.cid}:41`, v);
  }

  /**
   * 紧缚经验（exp:cid:51）
   * @returns {number}
   */
  get 紧缚经验() {
    return era.get(`exp:${this.cid}:51`) || 0;
  }
  /**
   * @param {number} v
   */
  set 紧缚经验(v) {
    era.set(`exp:${this.cid}:51`, v);
  }

  /**
   * 喷奶经验（exp:cid:54）
   * @returns {number}
   */
  get 喷奶经验() {
    return era.get(`exp:${this.cid}:54`) || 0;
  }
  /**
   * @param {number} v
   */
  set 喷奶经验(v) {
    era.set(`exp:${this.cid}:54`, v);
  }

  /**
   * 调教失神经验（exp:cid:65）
   * @returns {number}
   */
  get 调教失神经验() {
    return era.get(`exp:${this.cid}:65`) || 0;
  }
  /**
   * @param {number} v
   */
  set 调教失神经验(v) {
    era.set(`exp:${this.cid}:65`, v);
  }

  /**
   * 拍摄经验（exp:cid:70）
   * @returns {number}
   */
  get 拍摄经验() {
    return era.get(`exp:${this.cid}:70`) || 0;
  }
  /**
   * @param {number} v
   */
  set 拍摄经验(v) {
    era.set(`exp:${this.cid}:70`, v);
  }

  /**
   * 歌唱经验（exp:cid:71）
   * @returns {number}
   */
  get 歌唱经验() {
    return era.get(`exp:${this.cid}:71`) || 0;
  }
  /**
   * @param {number} v
   */
  set 歌唱经验(v) {
    era.set(`exp:${this.cid}:71`, v);
  }

  /**
   * 舞蹈经验（exp:cid:72）
   * @returns {number}
   */
  get 舞蹈经验() {
    return era.get(`exp:${this.cid}:72`) || 0;
  }
  /**
   * @param {number} v
   */
  set 舞蹈经验(v) {
    era.set(`exp:${this.cid}:72`, v);
  }

  /**
   * 斗技胜利经验（exp:cid:76）
   * @returns {number}
   */
  get 斗技胜利经验() {
    return era.get(`exp:${this.cid}:76`) || 0;
  }
  /**
   * @param {number} v
   */
  set 斗技胜利经验(v) {
    era.set(`exp:${this.cid}:76`, v);
  }

  /**
   * 异界经验（exp:cid:99）
   * @returns {number}
   */
  get 异界经验() {
    return era.get(`exp:${this.cid}:99`) || 0;
  }
  /**
   * @param {number} v
   */
  set 异界经验(v) {
    era.set(`exp:${this.cid}:99`, v);
  }

  // —— stain ——
  /**
   * 阴茎污渍（stain:cid:2）
   * STAIN:2 = ペニス
   * @returns {number}
   */
  get 阴茎污渍() {
    return era.get(`stain:${this.cid}:2`) || 0;
  }
  /**
   * @param {number} v
   */
  set 阴茎污渍(v) {
    era.set(`stain:${this.cid}:2`, v);
  }

  /**
   * 阴道污渍（stain:cid:3）
   * STAIN:3 = ヴァギナ
   * @returns {number}
   */
  get 阴道污渍() {
    return era.get(`stain:${this.cid}:3`) || 0;
  }
  /**
   * @param {number} v
   */
  set 阴道污渍(v) {
    era.set(`stain:${this.cid}:3`, v);
  }

  /**
   * 胸部污渍（stain:cid:5）
   * STAIN:5 = 胸
   * @returns {number}
   */
  get 胸部污渍() {
    return era.get(`stain:${this.cid}:5`) || 0;
  }
  /**
   * @param {number} v
   */
  set 胸部污渍(v) {
    era.set(`stain:${this.cid}:5`, v);
  }

  // —— delta ——
  /**
   * 阴核增量（delta:cid:0）
   * UP:0（UP/DOWN→delta，CONTEXT.md 变量族）
   * @returns {number}
   */
  get 阴核增量() {
    return era.get(`delta:${this.cid}:0`) || 0;
  }
  /**
   * @param {number} v
   */
  set 阴核增量(v) {
    era.set(`delta:${this.cid}:0`, v);
  }

  /**
   * 私处增量（delta:cid:1）
   * UP:1（UP/DOWN→delta，CONTEXT.md 变量族）
   * @returns {number}
   */
  get 私处增量() {
    return era.get(`delta:${this.cid}:1`) || 0;
  }
  /**
   * @param {number} v
   */
  set 私处增量(v) {
    era.set(`delta:${this.cid}:1`, v);
  }

  /**
   * 肛门增量（delta:cid:2）
   * UP:2（UP/DOWN→delta，CONTEXT.md 变量族）
   * @returns {number}
   */
  get 肛门增量() {
    return era.get(`delta:${this.cid}:2`) || 0;
  }
  /**
   * @param {number} v
   */
  set 肛门增量(v) {
    era.set(`delta:${this.cid}:2`, v);
  }

  /**
   * 润滑增量（delta:cid:3）
   * UP:3（UP/DOWN→delta，CONTEXT.md 变量族）
   * @returns {number}
   */
  get 润滑增量() {
    return era.get(`delta:${this.cid}:3`) || 0;
  }
  /**
   * @param {number} v
   */
  set 润滑增量(v) {
    era.set(`delta:${this.cid}:3`, v);
  }

  /**
   * 恭顺增量（delta:cid:4）
   * UP:4（UP/DOWN→delta，CONTEXT.md 变量族）
   * @returns {number}
   */
  get 恭顺增量() {
    return era.get(`delta:${this.cid}:4`) || 0;
  }
  /**
   * @param {number} v
   */
  set 恭顺增量(v) {
    era.set(`delta:${this.cid}:4`, v);
  }

  /**
   * 欲情增量（delta:cid:5）
   * UP:5（UP/DOWN→delta，CONTEXT.md 变量族）
   * @returns {number}
   */
  get 欲情增量() {
    return era.get(`delta:${this.cid}:5`) || 0;
  }
  /**
   * @param {number} v
   */
  set 欲情增量(v) {
    era.set(`delta:${this.cid}:5`, v);
  }

  /**
   * 屈服增量（delta:cid:6）
   * UP:6（UP/DOWN→delta，CONTEXT.md 变量族）
   * @returns {number}
   */
  get 屈服增量() {
    return era.get(`delta:${this.cid}:6`) || 0;
  }
  /**
   * @param {number} v
   */
  set 屈服增量(v) {
    era.set(`delta:${this.cid}:6`, v);
  }

  /**
   * 习得增量（delta:cid:7）
   * UP:7（UP/DOWN→delta，CONTEXT.md 变量族）
   * @returns {number}
   */
  get 习得增量() {
    return era.get(`delta:${this.cid}:7`) || 0;
  }
  /**
   * @param {number} v
   */
  set 习得增量(v) {
    era.set(`delta:${this.cid}:7`, v);
  }

  /**
   * 耻情增量（delta:cid:8）
   * UP:8（UP/DOWN→delta，CONTEXT.md 变量族）
   * @returns {number}
   */
  get 耻情增量() {
    return era.get(`delta:${this.cid}:8`) || 0;
  }
  /**
   * @param {number} v
   */
  set 耻情增量(v) {
    era.set(`delta:${this.cid}:8`, v);
  }

  /**
   * 苦痛增量（delta:cid:9）
   * UP:9（UP/DOWN→delta，CONTEXT.md 变量族）
   * @returns {number}
   */
  get 苦痛增量() {
    return era.get(`delta:${this.cid}:9`) || 0;
  }
  /**
   * @param {number} v
   */
  set 苦痛增量(v) {
    era.set(`delta:${this.cid}:9`, v);
  }

  /**
   * 恐怖增量（delta:cid:10）
   * UP:10（UP/DOWN→delta，CONTEXT.md 变量族）
   * @returns {number}
   */
  get 恐怖增量() {
    return era.get(`delta:${this.cid}:10`) || 0;
  }
  /**
   * @param {number} v
   */
  set 恐怖增量(v) {
    era.set(`delta:${this.cid}:10`, v);
  }

  /**
   * 反感增量（delta:cid:11）
   * UP:11（UP/DOWN→delta，CONTEXT.md 变量族）
   * @returns {number}
   */
  get 反感增量() {
    return era.get(`delta:${this.cid}:11`) || 0;
  }
  /**
   * @param {number} v
   */
  set 反感增量(v) {
    era.set(`delta:${this.cid}:11`, v);
  }

  /**
   * 不快增量（delta:cid:12）
   * UP:12（UP/DOWN→delta，CONTEXT.md 变量族）
   * @returns {number}
   */
  get 不快增量() {
    return era.get(`delta:${this.cid}:12`) || 0;
  }
  /**
   * @param {number} v
   */
  set 不快增量(v) {
    era.set(`delta:${this.cid}:12`, v);
  }

  /**
   * 抑郁增量（delta:cid:13）
   * UP:13（UP/DOWN→delta，CONTEXT.md 变量族）
   * @returns {number}
   */
  get 抑郁增量() {
    return era.get(`delta:${this.cid}:13`) || 0;
  }
  /**
   * @param {number} v
   */
  set 抑郁增量(v) {
    era.set(`delta:${this.cid}:13`, v);
  }

  /**
   * 乳房增量（delta:cid:14）
   * UP:14（UP/DOWN→delta，CONTEXT.md 变量族）
   * @returns {number}
   */
  get 乳房增量() {
    return era.get(`delta:${this.cid}:14`) || 0;
  }
  /**
   * @param {number} v
   */
  set 乳房增量(v) {
    era.set(`delta:${this.cid}:14`, v);
  }

  /**
   * 局部增量（delta:cid:15）
   * UP:15（UP/DOWN→delta，CONTEXT.md 变量族）
   * @returns {number}
   */
  get 局部增量() {
    return era.get(`delta:${this.cid}:15`) || 0;
  }
  /**
   * @param {number} v
   */
  set 局部增量(v) {
    era.set(`delta:${this.cid}:15`, v);
  }

  /**
   * 口部增量（delta:cid:17）
   * @returns {number}
   */
  get 口部增量() {
    return era.get(`delta:${this.cid}:17`) || 0;
  }
  /**
   * @param {number} v
   */
  set 口部增量(v) {
    era.set(`delta:${this.cid}:17`, v);
  }

  // —— deltabase ——
  /**
   * 体力损耗（deltabase:cid:0）
   * LOSEBASE:0（LOSEBASE→deltabase 存负值，CONTEXT.md 变量族）
   * @returns {number}
   */
  get 体力损耗() {
    return era.get(`deltabase:${this.cid}:0`) || 0;
  }
  /**
   * @param {number} v
   */
  set 体力损耗(v) {
    era.set(`deltabase:${this.cid}:0`, v);
  }

  /**
   * 气力损耗（deltabase:cid:1）
   * LOSEBASE:1（LOSEBASE→deltabase 存负值，CONTEXT.md 变量族）
   * @returns {number}
   */
  get 气力损耗() {
    return era.get(`deltabase:${this.cid}:1`) || 0;
  }
  /**
   * @param {number} v
   */
  set 气力损耗(v) {
    era.set(`deltabase:${this.cid}:1`, v);
  }
}
// GENERATED END

// —— 手写区（重新生成不会触碰）——
/**
 * 耻情（palam:cid:8 ↔ PALAM:8）。
 * 生成器不发射本项：ownership/palam-ownership.yml 只有 3/5/12 的测量事实，
 * 8/10 无写入记录（实际写点在 source_check_up_* 一族的 UP:8 一侧，
 * palam 表由引擎在回合末结算），故 ownership 侧无下标可切。口上要读
 * 「当前值 + 增量」的当前值一侧（K14 贵公子 PALAMCNG：P = PALAM:8 + UP:8，#493）。
 */
Object.defineProperty(TrainFacade.prototype, '耻情', {
  get() {
    return era.get(`palam:${this.cid}:8`) || 0;
  },
  set(v) {
    era.set(`palam:${this.cid}:8`, v);
  },
});

/** 恐怖（palam:cid:10 ↔ PALAM:10）；手写理由同 耻情（P = PALAM:10 + UP:10）。 */
Object.defineProperty(TrainFacade.prototype, '恐怖', {
  get() {
    return era.get(`palam:${this.cid}:10`) || 0;
  },
  set(v) {
    era.set(`palam:${this.cid}:10`, v);
  },
});

module.exports = TrainFacade;
