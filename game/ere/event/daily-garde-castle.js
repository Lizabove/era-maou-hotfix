/**
 * @file 嘉德（cid 33 / K903）魔王城专属 3 选 1 日常剧场（6 幕）。
 *
 * 挂载于 `event/daily-scenes.js` 晨间日常分发器。
 * 持久化键：`portcflag:33:嘉德·城务日常进度`（id 68，bit 0..5）、
 *           `portcflag:33:嘉德·城务日常冷却日`（id 69）。
 * 在城门控：仅在 33 嘉德已入队且 cflag:33:1 === 0（在城待机）时触发。
 */
'use strict';

const era = require('#/era-electron');
const era_flag = require('#/era-utils/era-flag');
const { with_style, adapt_female_maou_string } = require('#/utils/text-style');
const { register } = require('#/event/daily-scenes');
const { can_trigger_castle_daily, apply_daily_favor } = require('#/event/daily-intimacy-gate');

const CID = 33;
const MASK_KEY = 'portcflag:33:嘉德·城务日常进度';
const LAST_DAY_KEY = 'portcflag:33:嘉德·城务日常冷却日';
const PTJ_ACTIVE_KEY = `cflag:${CID}:1710`;

const JUEL_NAMES = {
  4: '恭顺宝珠',
  5: '欲情宝珠',
  6: '屈服宝珠',
  7: '习得宝珠',
  8: '耻情宝珠',
};

const EXP_NAMES = {
  21: '侍奉快乐经验',
  23: '爱情经验',
};

function grant_garde_rewards(rewards = {}) {
  const parts = [];
  const max_abl = Math.max(
    era.get(`abl:${CID}:10`) || 0,
    era.get(`abl:${CID}:11`) || 0,
  );
  const scale =
    max_abl <= 1 ? 0.25 : max_abl === 2 ? 0.45 : max_abl === 3 ? 0.65 : max_abl === 4 ? 0.85 : 1.0;

  if (rewards.juels) {
    for (const [jid, raw] of Object.entries(rewards.juels)) {
      const val = Math.max(10, Math.round(raw * scale));
      era.add(`juel:${CID}:${jid}`, val);
      parts.push(`${JUEL_NAMES[jid] || `宝珠#${jid}`} +${val}`);
    }
  }
  if (rewards.exps) {
    for (const [eid, val] of Object.entries(rewards.exps)) {
      era.add(`exp:${CID}:${eid}`, val);
      parts.push(`${EXP_NAMES[eid] || `经验#${eid}`} +${val}`);
    }
  }
  if (rewards.favor) {
    const favRes = apply_daily_favor(CID, rewards.favor);
    if (favRes.applied > 0) {
      parts.push(`好感度 +${favRes.applied}${favRes.capped ? '（已达未陷落日常上限）' : ''}`);
    } else if (favRes.capped) {
      parts.push('好感度已达日常上限（需亲手调教继续深化）');
    }
  }
  if (parts.length > 0) {
    era.print(`（${parts.join('，')}）`);
  }
}

const SCENES = [
  {
    "bit": 0,
    "title": "水镜理羽与阴潮石壁",
    "slot": "afternoon",
    "requireFallen": false,
    "intro": [
      "午后一线微光从高台窗沿切进偏殿。嘉德坐在水镜前，一边重编散开的鱼骨辫，一边嫌弃地抖落羽翼上蹭到的阴潮墙灰。",
      "「魔城这破石壁又湿又脏，沾得本宫的绒毛全黏在一起了。」",
      "木门被推开一道缝，她立刻炸毛，哗啦收紧双翼跳下窗台：「谁准你不敲门就闯进来的！下等生物连这点礼数都不懂？」",
      "动作太急，收拢的羽根擦过你抬起来挡门的手背。她整个人骤然定住，猛抖了一下。"
    ],
    "choices": [
      {
        "label": "冷看三息，顺手把门重新带上",
        "title": "不搭理她的虚张声势，直接晾她在屋里",
        "lines": [
          "你站门边淡淡看了她三息，没吐一个字，反手把木门带回半掩。",
          "「喂！站住！本宫刚才只是被穿堂风激了一下，才不是因为碰到了你这蛆虫！」",
          "门缝里立刻传来气急败坏的跺脚声，双翼却悄悄松了下来。"
        ],
        "rewards": {"juels":{"4":45,"7":25},"favor":6}
      },
      {
        "label": "径直上前，指腹顺着羽根捏了一把",
        "title": "精准拿捏天使最禁不起碰的死穴",
        "lines": [
          "你没退反进，探手直接捏住她那根翘起的羽根往下轻捋。",
          "「住、住手！谁准你拿脏手碰本宫翅膀的？快拿开！」",
          "嘴上骂得凶，她却不敢乱挣怕扯坏绒毛，只能僵着肩任你摆弄。指腹一蹭过根部凹陷，她嗓音当场断拍。",
          "「唔……混蛋魔王，理顺了就撒手！再乱摸本宫真要发火了！」",
          "等你松手，她抱着合拢的双翼退到水镜边，脸红透了却再没骂出半个脏字。"
        ],
        "rewards": {"juels":{"5":45,"8":30},"favor":8}
      },
      {
        "label": "丢块干布在窗台，冷声说「嫌脏自己擦」",
        "title": "冷处理她的抱怨，只丢去一块抹布",
        "lines": [
          "你从门边木架抽了块干麻布丢上窗沿：「嫌石壁潮，自己擦。」",
          "「哈？！居然叫天界下任主神拿破布擦墙？你这蛆虫脑子进水了吗！」",
          "她气呼呼把麻布抓起来又不敢真扔，偷瞄你一眼，哼了一声别过脸：「……下次进偏殿记得在门外候着。本宫心情好，自然赏你进来回话。」"
        ],
        "rewards": {"juels":{"6":45,"8":35},"favor":9}
      }
    ]
  },
  {
    "bit": 1,
    "title": "藏书室挑刺与星辉圣光",
    "slot": "afternoon",
    "requireFallen": false,
    "intro": [
      "藏书室弥漫着旧羊皮纸和干草药气味。嘉德用两根手指嫌弃地捏起一册魔导抄本，翻了两页便啪地扣回桌面。",
      "「魔族典籍就这副德行？回路绕三圈才聚起一点光，连天界学徒的入门笔记都比这体面。」",
      "见你走过来，她下巴一扬，指尖凌空勾出一道繁复光纹。清澈耀眼的圣光骤然绽开，细碎星环绕着她旋转，把昏暗书架照得通亮。",
      "法阵刚收，她立刻背手装出漫不经心的架势，眼角余光却直勾勾往你脸上瞟。"
    ],
    "choices": [
      {
        "label": "只吐两字「太亮」，转身翻下一排书",
        "title": "冷场拆台，精准戳爆她的爱表现心气",
        "lines": [
          "「太亮，晃眼。」你淡淡吐出四个字，转身去看另一排旧档。",
          "嘉德脸上得意瞬间凝固，三步冲到书架前叉腰拦路：「晃、晃眼？！你拿天界高阶圣光术当油灯看？！」",
          "她气不过，干脆双手结印叠出三重星图，光芒把整间藏书室照得白亮：「睁大眼睛看清楚！这叫星辉祈愿阵，威力高出你那破书十倍！现在服气没有？」",
          "「行，照明够用。」你顺手翻开一页典籍，把她气得羽尖直炸。"
        ],
        "rewards": {"juels":{"4":50,"7":25},"favor":8}
      },
      {
        "label": "简短赞一句「控魔极细」",
        "title": "干脆认可法术精度，看她尾巴翘上天",
        "lines": [
          "你扫过光屑散尽的半空：「魔力损耗极低，控得很细。」",
          "嘉德眼睛瞬间发亮，强压着得意哼了一声：「算你这魔王还有点眼力见♪ 这连本宫三成实力都没拿出来呢。」",
          "她顺手弹出一缕微光绕着你指尖转了两圈：「既然识货，看腻了粗陋魔导书，偶尔来请教本宫也不是不行哦♪」"
        ],
        "rewards": {"juels":{"6":40,"8":30},"favor":7}
      },
      {
        "label": "扣住她手腕，命她把法门画下来",
        "title": "不跟她客套，直接要她交出引流诀窍",
        "lines": [
          "你探手扣住她还没放下的手腕，把炭笔和羊皮纸推过去：「把引流法门画出来。」",
          "腕骨被攥住的一瞬，她指尖残余光点哗啦散开：「喂！请教就请教，抓着本宫手腕干嘛！」",
          "她抽了两下没挣脱，耳廓发红地嘀咕起来：「魔族体质本来就跟圣光犯冲……也就看在你态度不算太差的份上，本宫勉为其难给你讲讲最基础的引流好了。」",
          "说着她拿另一只手指尖点在你掌心划起纹路，浑然忘了手腕还死死扣在你手里。"
        ],
        "rewards": {"juels":{"5":40,"7":45},"favor":9}
      }
    ]
  },
  {
    "bit": 2,
    "title": "回廊堵路与酸溜溜的盘问",
    "slot": "afternoon",
    "requireFallen": false,
    "intro": [
      "刚推开西侧偏厅走出石廊，嘉德就双手抱胸堵在廊口，分明蹲守了许久。",
      "她目光上下扫了一圈，死死钉在你领口附近，鼻尖几不可察地抽了一下。",
      "「站住。这半个月你往东塔和女仆长房里跑了几趟，心里没数吗？」",
      "「别自作多情，本宫才不在乎你这魔王去哪儿鬼混。只是走廊风大，别把那些凡俗庸脂的怪味带到本宫面前熏人！」"
    ],
    "choices": [
      {
        "label": "不解释，径直绕开她往前走",
        "title": "故意无视她的挑衅，直接点爆嫉妒雷区",
        "lines": [
          "你连步子都没停，面无表情地绕过她径直往主殿方向走。",
          "背后瞬间炸起一声尖锐质问：「喂！你居然敢无视本宫？！」",
          "嘉德羽翼气得炸开，快步冲上来一把拽住你胳膊：「你是不是又要去找别的女人？明明本宫都在这里站半天了，今晚不许往别处跑！」",
          "话喊出口她才察觉太露骨，脸涨得通红却死死拽着你不撒手。"
        ],
        "rewards": {"juels":{"4":50,"7":25},"favor":7}
      },
      {
        "label": "冷声反问「本王去哪儿轮得到贡品过问？」",
        "title": "铁面压迫，敲打她越界的盘问",
        "lines": [
          "你停步垂眸看着她：「本王去哪儿，轮得到贡品查账？」",
          "嘉德气势一矮，随即又仰起下巴死撑：「谁、谁查你账了！本宫是怕你整天不务正业，耽误魔城运转罢了。」",
          "她别过脸哼了一声，声音低了半截：「既然只是巡查，有闲工夫往冷清偏厅钻，倒不如多来本宫殿里报到。」"
        ],
        "rewards": {"juels":{"5":40,"8":45},"favor":8}
      },
      {
        "label": "扯住手腕拽进偏厅，冷命「闭嘴坐着」",
        "title": "懒得在走廊扯皮，直接拖进屋里管教",
        "lines": [
          "你懒得在廊口听她酸溜溜地数落，直接扯住手腕把人拖进身旁空偏厅，反手扣上门。",
          "「放手！谁稀罕跟你单独待着，真是个听不懂人话的麻烦家伙……」",
          "她嘴上骂着，却顺着你的力气在矮榻边坐下。见你没再提往别处走的事，她偏头轻哼一声，羽尖悄悄收拢回来。",
          "「……既然你这么闲，就乖乖坐在这里听本宫训话吧。」"
        ],
        "rewards": {"juels":{"4":45,"5":40},"exps":{"23":1},"favor":9}
      }
    ]
  },
  {
    "bit": 3,
    "title": "私处封印与绕开结界的较劲",
    "slot": "afternoon",
    "requireFallen": false,
    "requireSealed": true,
    "intro": [
      "午后偏殿安静无声。嘉德倚在窗边高脚椅旁，见你走近，故意仰起下巴晃了晃脚尖。",
      "「区区地下城的下等蛆虫，又拿那种眼神看本宫？可惜呀，天界赐下的神圣封印还牢牢护着呢♪」",
      "她仗着小腹结界未解，笃定你拿她没办法，满脸虚张声势的得意。",
      "你一句话没回，上前一步扣住她腰侧拉到身前，另一手绕开结界径直探向她背后的敏感羽根重重一揉。",
      "嚣张的嘲讽瞬间卡碎成发颤的抽气，她双腿骤然发软，只能死死抓紧你肩头才没滑下去。"
    ],
    "choices": [
      {
        "label": "捏两下便撒手，留她扶椅喘气",
        "title": "见好就收，冷眼看她嘴硬逃跑",
        "lines": [
          "你只揉了两下便干脆撒手退开，冷眼看她扶着椅背急促喘气。",
          "「卑鄙的混蛋魔王！搞偷袭根本不算数！」她按住发麻的腰窝狠狠瞪你一眼，踩着发软的步子转身就逃。",
          "「下次再敢乱碰本宫，定要你好看！」"
        ],
        "rewards": {"juels":{"6":45,"8":45},"favor":7}
      },
      {
        "label": "贴耳冷声点破「羽根和后面可没封」",
        "title": "戳碎她的护身符幻想，逼她彻底破防",
        "lines": [
          "你扣死她的腰不让躲，贴着她发烫的耳廓冷声开口：「封印只护得住前面。翅膀根部和后面，可一点防备都没有。」",
          "嘉德呼吸猛地一窒，眼底那点得意瞬间碎得干干净净：「胡、胡说八道！下等生物别想拿那种下流把戏吓唬本宫！」",
          "腰窝和羽根同时传来的酸麻正一波波往上窜，她腿软得几乎挂在你身上，连推开你的力气都散了个空。"
        ],
        "rewards": {"juels":{"5":60,"6":50,"8":40},"favor":8}
      },
      {
        "label": "顺着腰窝继续往敏感处磨蹭",
        "title": "不给喘息机会，逼毒舌天使软声讨饶",
        "lines": [
          "你没有松手，指腹顺着她紧绷的腰线一路滑向羽根深处，慢条斯理地反复按揉。",
          "嘉德浑身像过电般猛抖，五指死死揪紧你肩头：「停手！本宫才没有腿软……别往那里打转啊，混蛋……」",
          "越是咬牙嘴硬，她贴在你怀里的身子就抖得越凶，眼尾很快逼出一层薄泪。",
          "直到你停手，她已经软得直喘，骂人的声气全散成了含糊发颤的讨饶。"
        ],
        "rewards": {"juels":{"5":55,"6":60},"exps":{"21":1},"favor":9}
      }
    ]
  },
  {
    "bit": 4,
    "title": "妒火炸毛后的本宫赏赐",
    "slot": "night",
    "requireFallen": true,
    "intro": [
      "夜色刚沉，书房厚重的木门便被从内侧啪嗒反锁。",
      "嘉德背抵门板，脸颊涨得通红却仍死仰着下巴，一双金眸瞪得圆亮。",
      "「别装傻！下午在回廊里，本宫亲眼看见你跟别人聊了整整半盏茶！」",
      "她快步冲到案前，一把抽走你手里公文拍在桌上，端着高高在上的神明架子宣布道：「既然魔王大人这么容易分心，今晚哪儿都不准去。」",
      "「本宫亲自赏你一场忘不掉的侍奉，省得你眼睛总往那些庸脂俗粉身上飘♪」",
      "话音刚落，她便急切地挤进你身前，双臂勾住你脖颈，发烫的唇瓣笨拙又强硬地贴了上来。"
    ],
    "choices": [
      {
        "label": "偏头避开半寸，冷声逼她先承认吃醋",
        "title": "不立刻顺着她，逼傲娇主神亲口认账",
        "lines": [
          "你偏头错开半寸，指尖挑起她下巴冷声发问：「吃醋了？」",
          "嘉德顿时像被踩到尾巴般倒抽一口气，气急败坏拿额头顶了顶你肩窝：「谁会吃那些人的醋！本宫可是天界下任主神！」",
          "话喊到一半她自己先泄了气，眼眶浮起倔强水雾，拽着你的手按回心口：「好吧好吧，本宫就是吃醋了！行了吧混蛋魔王！快把吻还给本宫♡」",
          "你低头吻下去的瞬间，怀里人立刻满足地发出一声轻颤，毫不客气地回吻着索取你的纵容。"
        ],
        "rewards": {"juels":{"4":60,"5":45},"exps":{"23":3},"favor":12}
      },
      {
        "label": "直接把公文扫开，将人按上书案",
        "title": "顺势反客为主，把书房彻底变成调教场",
        "lines": [
          "你反手把案上卷宗推到一旁，扣死她腰肢直接将人抱上宽大书案，指腹顺势压进她最怕痒的腰窝。",
          "「喂！这可是批公文的书案，魔王大人也太不知羞耻了……等等，手别往腰窝和羽根那边按！」",
          "嘴上惊呼抗议，她双腿却诚实地勾住你的腰。四感全敏的身子不过三两下便彻底发软，她仰起脖颈急喘，仍红着眼死撑邀功。",
          "「别得意太早……本宫只是怕你累着才勉为其难赏赐你的。既然进了本宫的领地，今晚就乖乖沉溺在这里吧♡」"
        ],
        "rewards": {"juels":{"4":50,"5":55,"8":45},"exps":{"21":1,"23":2},"favor":11}
      },
      {
        "label": "收臂把她按紧，简短一句「今晚只留这儿」",
        "title": "干脆拍板，直接接下她的独占欲",
        "lines": [
          "你收紧双臂将她按进怀里深吻下去，松唇时只留一句：「今晚不走。」",
          "方才还气势汹汹训话的主神候补瞬间塌软下来，双腿发虚地挂在你身上：「算魔王大人还识相！既然亲口发了誓，今晚一寸都不准想别人。」",
          "她主动踮脚重新迎上你的唇，尾音带着藏不住的得意与娇气：「不管本宫怎么黏着你，今晚都不准推开哦♪」"
        ],
        "rewards": {"juels":{"5":70,"6":45,"8":40},"exps":{"21":2,"23":2},"favor":12}
      }
    ]
  },
  {
    "bit": 5,
    "title": "高台窗沿的展翼炫技夜",
    "slot": "night",
    "requireFallen": true,
    "intro": [
      "深夜偏殿只留一盏暗灯，高台窗沿敞着半扇，夜风夹着走廊远处的巡逻脚步声吹进来。",
      "嘉德偏偏挑了离窗最近的那张矮榻，反手掩门后在微光下彻底展开敏感双翼，大步走来跨坐到你膝上。",
      "「魔王大人，窗外就是主廊呢♪ 放心，全城也就只有本宫，才敢在这种地方把这副极品身子毫无保留地亮给你看。」",
      "她刻意挺起敏感胸口蹭过你胸前，双翼半拢，骄傲地居高临下邀功。",
      "「睁大眼睛看清楚吧，主人。城里那些庸脂俗粉，哪有本宫这么敏感、浑身每一寸都能立刻为你化开？」",
      "嘴上端着艳后架子，她跨坐的腿根却早已湿热发颤，眼底烧着渴望被夸奖又快要溃散的迷离。"
    ],
    "choices": [
      {
        "label": "把她抵上窗沿石台，同时扣死羽根与后腰",
        "title": "顺着她的露出癖好加码，直击双重死穴",
        "lines": [
          "你扣住她后腰干脆把人半抵向高台窗沿，双手同时探出，一手捏死敏感羽根，另一手重重按进她紧绷的腰窝。",
          "「等、等等！窗还开着呢，你怎么趁本宫炫技时同时捏羽根和腰窝？！快撒手啊混蛋魔王！」",
          "威胁才喊出一半便碎成带哭腔的喘息。四感全敏的身子在夜风与双重刺激下瞬间溃败，跨坐的腰肢瘫软发抖，双翼痉挛着扫过窗沿。",
          "「不行了……羽根麻得脑子发白，下面快喷出来了……外头要听见了啦！可本宫才没有输，只是这副身子太听主人的话而已♡」",
          "骄傲架子碎得一干二净，她红着眼趴回你肩头，哑着嗓子哀求你快吻住她、堵住那压不住的甜腻叫声。"
        ],
        "rewards": {"juels":{"4":55,"5":80},"exps":{"21":3,"23":2},"favor":12}
      },
      {
        "label": "冷淡评一句「比前几日卖力了些」",
        "title": "精准戳中好胜虚荣，看她加倍炫技",
        "lines": [
          "你托住她发软的腰肢迎合起伏，贴近她耳侧只淡声评了一句：「比前几日卖力。全城第一。」",
          "这话精准戳爆她的虚荣心，嘉德眼底瞬间亮得惊人，扬起下巴发出带颤的得意轻笑，摆腰愈发花哨卖力。",
          "「哼哼，算魔王大人有眼光♪ 既然亲口承认全城无人能及本宫，本宫就再加把劲，让你彻底迷死在这副身子里！」",
          "话音未落，四感齐发的快意便顺着腿根轰然炸开，她炫技的动作骤然乱了章法，双翼剧烈发抖。",
          "「太深了……本宫明明在伺候主人，怎么自己先化得坐不住了……快吻住本宫，再说一遍你最喜欢本宫♡」"
        ],
        "rewards": {"juels":{"5":85,"6":65,"8":60},"exps":{"21":2},"favor":11}
      },
      {
        "label": "翻转身位，直接把她压进展开的羽翼间",
        "title": "夺回主导权，堵住她所有炫耀的嘴",
        "lines": [
          "你懒得再听她邀功，扣住后颈猛地翻转身位，干脆利落将人压进铺开的敏感双翼之间。",
          "「喂、说好今晚由本宫主导的，魔王大人犯规！」",
          "深吻瞬间堵回所有辩解。双翼颤抖着向上收拢将你严实裹紧，四感齐发之下，她十指死死扣进你肩背泣声求饶。",
          "「太猛了主人……本宫要化掉了……快承认吧，全城只有本宫能让你这么失控，今晚把本宫彻底占满吧♡」"
        ],
        "rewards": {"juels":{"5":85,"6":55,"8":50},"exps":{"21":2,"23":3},"favor":12}
      }
    ]
  }
];

async function run_daily_garde_castle(rand = (n) => Math.floor(Math.random() * n), slot = null) {
  if (!era.getAddedCharacters().includes(CID)) return false;
  if ((era.get(`cflag:${CID}:1`) || 0) !== 0) return false;
  if (!can_trigger_castle_daily(CID)) return false;
  if ((era.get(PTJ_ACTIVE_KEY) || 0) !== 0) return false;
  if ((era.get(`cflag:${CID}:1802`) || 0) >= 1 || (era.get(`cflag:${CID}:9392`) || 0) > 0) return false;
  if ((era.get(`cflag:${CID}:9343`) || 0) === 1) return false;

  const day = era_flag.day_count || 1;
  const last_day = era.get(LAST_DAY_KEY) || 0;
  if (last_day > 0 && day - last_day < 2) return false;

  const mask = era.get(MASK_KEY) || 0;
  const is_fallen =
    (era.get(`talent:${CID}:85`) || 0) === 1 ||
    (era.get(`talent:${CID}:76`) || 0) === 1;
  const is_sealed = (era.get(`talent:${CID}:273`) || 0) === 1;

  const pool = SCENES.filter((s) => {
    if (slot && (s.slot || 'afternoon') !== slot) return false;
    if ((mask & (1 << s.bit)) !== 0) return false;
    if (s.requireFallen && !is_fallen) return false;
    if (s.requireSealed && !is_sealed) return false;
    return true;
  });

  if (pool.length === 0) return false;
  if (rand(100) >= 65) return false;

  const scene = pool[rand(pool.length)];
  era.set(MASK_KEY, mask | (1 << scene.bit));
  era.set(LAST_DAY_KEY, day);

  await with_style('narrative', async () => {
    era.drawLine();
    era.print(`【魔王城日常 / ${scene.title}】`);
    for (const line of scene.intro) {
      era.print(adapt_female_maou_string(line));
    }
    era.print('');
    let choice = 1;
    for (;;) {
      for (let i = 0; i < scene.choices.length; i += 1) {
        const c = scene.choices[i];
        era.printButton(c.label, i + 1, { title: c.title });
      }
      const inp = await era.input();
      if (inp === 1 || inp === 2 || inp === 3) {
        choice = inp;
        break;
      }
      era.print('（请输入有效的选项序号 1 / 2 / 3）');
    }
    era.drawLine();
    const picked = scene.choices[choice - 1];
    for (const line of picked.lines) {
      era.print(adapt_female_maou_string(line));
    }
    grant_garde_rewards(picked.rewards);
    await era.waitAnyKey();
  });
  return true;
}

register('嘉德城务日常(午)', (rand) => run_daily_garde_castle(rand, 'afternoon'), { slot: 'afternoon', interactive: true, priority: 70, group: 'castle', key: '嘉德城务日常', focusCid: CID });
register('嘉德城务日常(夜)', (rand) => run_daily_garde_castle(rand, 'night'), { slot: 'night', interactive: true, priority: 55, group: 'castle', key: '嘉德城务日常', focusCid: CID });

module.exports = { SCENES, run_daily_garde_castle, grant_garde_rewards };
