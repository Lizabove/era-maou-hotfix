'use strict';
/**
 * @file 口上开场氛围短句池（S1 降频与三视角变体模块）
 *
 * 设计目标：
 *   1. 替代旧版在 45 个 kojo 文件中机械重复 3.4 万次的「三段式 AI 环境前缀」；
 *   2. 每个类别（`breath` / `lashes` / `cheek` / `shoulder` / `profile` / `gaze`）提供 8 个短句变体（合计 48 句），
 *      只保留简短朴素的物理动作与体感镜头，不替角色做心理总结，不抢台词的戏；
 *   3. 动态读取 `ctx`（或当前 `era_flag.target`）的发色、肤色、体型与翅膀/尾巴特征，
 *      严禁硬编码「白皙」「纯白」等易与角色设定冲突的形容词；
 *   4. `maybe_opener(kind, ctx, p = 0.05)` 内部统一将生效概率封顶为 `OPENER_MAX_P`（5%），
 *      即使调用方显式传入 `0.15` 也自动降频，并内置按类别 `lastIdx` 反连续重复机制。
 */

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');

/** 全局开场前缀生效概率上限（从旧版 15% 压至 5%，避免高频垫话干扰角色语感） */
const OPENER_MAX_P = 0.05;

const HAIR_MAP = {
  1: '金色',
  2: '栗色',
  3: '乌黑',
  4: '红色',
  5: '银色',
  6: '蓝色',
  7: '绿色',
  8: '紫色',
  9: '银白',
  10: '暗金',
  11: '粉红',
  12: '亚麻',
  13: '水蓝',
  14: '薰衣草紫',
  15: '酒红',
  16: '翠绿',
};

/**
 * 提取角色外貌上下文（若外部未显式传入 ctx 则自动从 era 表读取）
 * @param {object|number} [ctxOrCid]
 */
function resolve_ctx(ctxOrCid) {
  if (ctxOrCid && typeof ctxOrCid === 'object') {
    return {
      // 与 resolve_ctx 的数字分支保持一致：取不到发色时返回空串，
      // 否则模板「散落的${c.hair}发丝」会拼出「散落的散落发丝」这类冗余叠词。
      hair: ctxOrCid.hair || '',
      skin: ctxOrCid.skin || '温热',
      stature: ctxOrCid.stature || '身姿',
      hasWings: Boolean(ctxOrCid.hasWings),
      hasTail: Boolean(ctxOrCid.hasTail),
      // -1 = 调用方未指定变体序号 → 交给 opener() 随机取；否则 4517 处接线永远只会落地第 0 句
      idx: ctxOrCid.idx === undefined || ctxOrCid.idx === null ? -1 : Number(ctxOrCid.idx),
    };
  }
  const cid = typeof ctxOrCid === 'number' && ctxOrCid > 0 ? ctxOrCid : (era_flag.target || 0);
  const hairCode = cid > 0 ? Number(era.get(`talent:${cid}:300`) || 0) : 0;
  // 取不到发色时返回空串：模板里已自带「发丝 / 发梢 / 鬓发」，
  // 若这里填「鬓边」会出现「鬓边鬓发」「散落的鬓边发丝」这类叠词。
  const hair = HAIR_MAP[hairCode] || '';
  let skin = '温热';
  if (cid > 0) {
    if (era.get(`talent:${cid}:253`)) skin = '小麦色';
    else if (era.get(`talent:${cid}:255`)) skin = '柔腻';
    else if (era.get(`talent:${cid}:244`)) skin = '魔魅';
  }
  const stature = cid > 0 && era.get(`talent:${cid}:100`) ? '娇小的身躯' : '肩背';
  const race = cid > 0 ? Number(era.get(`talent:${cid}:314`) || 0) : 0;
  const hasWings = cid > 0 && (Boolean(era.get(`talent:${cid}:245`)) || [5, 6, 8].includes(race));
  const hasTail = cid > 0 && (Boolean(era.get(`talent:${cid}:246`)) || race === 5);
  // idx = -1 表示「未指定」：随机挑变体（否则三视角变体全是死码）
  return { hair, skin, stature, hasWings, hasTail, idx: -1 };
}

const POOL = {
  breath: [
    (c) => `她长长呼出一口气，${c.stature}跟着松了下来。`,
    (c) => `呼吸声就在耳边，她下意识屏住了气。`,
    (c) => `凑得太近，呼出的热气拂动了她的${c.hair}发梢。`,
    (c) => `热气扫过颈侧，她缩了一下脖子。`,
    (c) => `她张了张嘴，呼吸已经比刚才急了不少。`,
    (c) => `胸口一起一伏，换气声在安静的屋里格外清楚。`,
    (c) => `低头看去，她${c.skin}的颈侧正随着喘息起伏。`,
    (c) => `${c.hasWings ? '背后的双翼随呼吸轻晃，' : ''}她暗暗吸了口气。`,
  ],
  lashes: [
    (c) => `她垂下眼帘，没再抬头。`,
    (c) => `被近距离盯着看，她目光躲开了。`,
    (c) => `从上方看下去，垂落的眼睫和${c.hair}鬓发几乎贴在一起。`,
    (c) => `她把视线偏到了旁边。`,
    (c) => `眼睫动了一下，她还是把目光移开了。`,
    (c) => `被看得太紧，她干脆合上了眼。`,
    (c) => `灯光下，低垂的眼睫在脸颊上落下一道浅影。`,
    (c) => `她半合着眼，眼角已经沾了点水光。`,
  ],
  cheek: [
    (c) => `她偏过脸，耳根到颈侧慢慢红了一片。`,
    (c) => `脸颊发烫，连带着呼吸也热了起来。`,
    (c) => `凑近了看，她${c.skin}的脸颊已经泛起红晕。`,
    (c) => `${c.hasTail ? '身后的尾尖不自觉蜷起来，' : ''}发烫的脸颊擦过鬓发。`,
    (c) => `她抬手背蹭了蹭发烫的脸。`,
    (c) => `热意一路烧到了耳垂。`,
    (c) => `拨开${c.hair}鬓发，能看见耳廓边已经红透了。`,
    (c) => `脸上的红晕一路漫到了${c.skin}的锁骨边。`,
  ],
  shoulder: [
    (c) => `她收紧${c.stature}，手指往掌心攥拢。`,
    (c) => `被按住肩头，她声音低了下去。`,
    (c) => `顺着垂落的${c.hair}发丝看去，她的肩线正在发抖。`,
    (c) => `${c.hasWings ? '背后的双翼收拢了些，' : ''}她缩了缩肩膀。`,
    (c) => `她十指攥紧，${c.stature}绷得笔直。`,
    (c) => `掌心贴在肩头，她整条手臂都有些发软。`,
    (c) => `凑近看，发颤的${c.stature}上贴着几缕${c.hair}发梢。`,
    (c) => `${c.hasTail ? '身后的尾尖晃了晃，' : ''}紧绷的肩膀慢慢松了下来。`,
  ],
  profile: [
    (c) => `她侧过头，几缕${c.hair}发丝顺着耳廓滑下来。`,
    (c) => `人刚凑近侧脸，她喉咙动了一下。`,
    (c) => `凑在侧脸旁，连她蹙眉的小动作都看得一清二楚。`,
    (c) => `她抿了抿嘴角，把脸转开了些。`,
    (c) => `她把头往旁边偏了偏，${c.hair}鬓发垂落到颊边。`,
    (c) => `余光扫到逼近的身影，她咽了口唾沫。`,
    (c) => `从侧面看，她${c.skin}的下颌线绷得有点紧。`,
    (c) => `${c.hasWings ? '背后的双翼抖了一下，' : ''}她侧过身，露出一截发红的脖颈。`,
  ],
  gaze: [
    (c) => `她抬起头，视线正正撞在一起。`,
    (c) => `被正面盯着看，她后背一下子僵住了。`,
    (c) => `凑得太近，她眼里映出的人影清清楚楚。`,
    (c) => `她吸了口气，迎上了投过来的目光。`,
    (c) => `停顿了两秒，她还是抬头看了过来。`,
    (c) => `四目相对，她耳根很快红了。`,
    (c) => `顺着她抬起的视线看去，眼底已经湿润了。`,
    (c) => `她隔着${c.hair}刘海望过来，没移开眼。`,
  ],
};

/** 按类别记录上一次随机命中的变体下标，防止连续两次打印同一句 */
const lastIdx = {
  breath: -1,
  lashes: -1,
  cheek: -1,
  shoulder: -1,
  profile: -1,
  gaze: -1,
};

/**
 * 生成指定类型的开场短句
 * @param {'breath'|'lashes'|'cheek'|'shoulder'|'profile'|'gaze'} kind
 * @param {object|number} [ctx]
 * @returns {string}
 */
function opener(kind = 'breath', ctx = null) {
  const k = POOL[kind] ? kind : 'breath';
  const list = POOL[k];
  const c = resolve_ctx(ctx);
  let pickIdx;
  if (typeof c.idx === 'number' && c.idx >= 0) {
    pickIdx = c.idx % list.length;
  } else {
    const prev = lastIdx[k];
    if (list.length > 1 && prev >= 0 && prev < list.length) {
      const offset = 1 + Math.floor(Math.random() * (list.length - 1));
      pickIdx = (prev + offset) % list.length;
    } else {
      pickIdx = Math.floor(Math.random() * list.length);
    }
  }
  lastIdx[k] = pickIdx;
  return list[pickIdx](c);
}

/**
 * 按概率返回开场短句（全局上限封顶 5%，95% 以上直接进入角色对白）
 * @param {'breath'|'lashes'|'cheek'|'shoulder'|'profile'|'gaze'} kind
 * @param {object|number} [ctx]
 * @param {number} [p=0.05]
 * @returns {string}
 */
function maybe_opener(kind = 'breath', ctx = null, p = OPENER_MAX_P) {
  const numP = Number(p);
  const effectiveP = Number.isFinite(numP) ? Math.min(Math.max(numP, 0), OPENER_MAX_P) : OPENER_MAX_P;
  if (ctx && typeof ctx === 'object' && ctx.lazy) {
    return `{OPENER:${kind}:${effectiveP}}`;
  }
  if (Math.random() >= effectiveP) return '';
  return opener(kind, ctx);
}

module.exports = {
  POOL,
  OPENER_MAX_P,
  resolve_ctx,
  opener,
  maybe_opener,
};
