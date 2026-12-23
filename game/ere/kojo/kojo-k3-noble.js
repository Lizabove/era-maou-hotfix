const { maybe_opener } = require('#/kojo/openers');
const { is_assiplay, player_rod_mode, target_is_male } = require('#/kojo/player-anatomy');
const { dog_ref } = require('#/kojo/dog-ref');
const target = { lazy: true };
/**
 * @file 高貴性格口上 K3：指令口上（issue #46 首批切片 + issue #234 全量复核）。
 *
 * == 状态机（CFLAG:301，注释「コマンド実行時のセリフ CFLAG 301～400
 *    を使用」） ==
 *
 * 二回目以降按「淫乱(76) → 爱慕(85) → 屈服刻印Lv3 → 屈服Lv2＆快乐Lv3 →
 * それ以外(MARK:2 <= 1)」的顺序取首个命中；每支的门槛除素质/刻印外还有
 * CFLAG:301 上限，**FLAG:7 == 2（默认）时上限被旁路**，同支每次都出声；
 * FLAG:7 == 1 时逐阶段推进、每阶段只出一次声（K3 用百位数分阶段：6xx/5xx/
 * 4xx/3xx/2xx，一支内再用个位数计数，追記者注释：
 * 「百の桁は大別、一の桁が回数」）。推进到阶段末尾后停在随机三选一。
 *
 * 舔阴（CFLAG:302）同构但阈值是个位数：初回 → 1；二回目以降按「淫乱 →
 * 爱慕 → 屈服刻印Lv3 → それ以外」取首个命中，写入 5/4/3/2。
 *
 * 肛门爱抚（CFLAG:303）按润滑（PALAM:3 + UP:3 对 PALAMLV:2）再分档：初回
 * → 1；二回目以降按「淫乱+润滑Lv2以上/未満 → 爱慕+润滑Lv2以上/未満 →
 * 润滑Lv2以上＋A感覚Lv3以上 → それ以外（读 CFLAG:223）」写入 7/6/5/4/3/2。
 *
 * 自慰（CFLAG:304）初回 → 1；二回目以降按「淫乱+处女 → 淫乱+自慰中毒Lv3
 * 以上/未満 → 爱慕+处女 → 爱慕+自慰中毒Lv3以上/未満 → 屈服Lv3+自慰中毒
 * Lv1以上 → それ以外」写入 9/8/7/6/5/4/3/2；壶虫/肛门虫（TEQUIP:11/13）
 * 在淫乱/爱慕的自慰中毒支上另出按摩器台词。
 *
 * 胸爱抚（CFLAG:306）初回按母乳体质 / 乳头环+抖M气质Lv3 / 爱＆淫乱 /
 * それ以外分档后推进到 1；二次以后母乳与非母乳各走「淫乱 → 爱慕 →
 * B感覚Lv3 → それ以外」，写入 5/4/3/2。
 *
 * 接吻（CFLAG:307）分三段：初吻（TFLAG:13，种族 314 / 恋人 317 / 侵攻
 * FLAG:81 分档）与调教首次均推进到 1；二次以后按「淫乱 → 爱慕 → 顺从
 * Lv2 → それ以外」写入 5/4/3/2。
 *
 * SELL_MATURO_K0 成熟出售真身已随 #338 接通。死斗场 / 兽奸 / PALAMCNG /
 * MARKCNG / 其余 SELECTCOM 与
 * 非调教入口均已随 #234 实现。
 */

const era = require('#/era-electron');
const text_style = require('#/utils/text-style');
const { sell_maturo_k0 } = require('#/system/stronghold/sell-maturo');
const { on, TIER } = require('#/system/event/registry');
const era_flag = require('#/era-utils/era-flag');
const { PALAMLV } = require('#/era-utils/palam-level');
const {
  kojo_append_after_family,
  kojo_message_com_family,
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
  heart,
  black_heart,
  self_call,
  self_call_first,
  allow_legacy_resist_first,
  mark_first_played,
  has_body_gap,
} = require('#/kojo/kojo-text');
// 本项目新增 play（COM136–159）的 K3（高贵）专属口上。见该模块文件头。
const { kojo_newplay_3 } = require('#/kojo/kojo-newplay-k3');
const {
  kojo_thicken_3,
  kojo_append_after_3,
} = require('#/kojo/kojo-k3-thicken');
const { chara } = require('#/facade/chara');
const { game } = require('#/facade/game');
const { chara_callname, chara_name } = require('#/utils/callname-utils');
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
    game.kojo.口上存在_3 = 1; // FLAG:103 = 1（K3 口上存在标志）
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
    game.kojo.口上存在_3 = 0;
  },
  TIER.LATER,
);

/**
 * kojo_message_com_3：七道跳过判定 + 爱抚分支。
 *
 * @param {(n: number) => number} [rand] RAND:N 随机源（[0, n) 整数；缺省
 *   均匀随机，测试注入定值序，分支序恒为 RAND:3 后 RAND:2）
 * @returns {Promise<number>} 0（RETURN 0；TRYCALLFORM 不读返回值）
 */

// === Wave 3A: 女魔王三态体格分流表（female / dildo；penis 保持原分支不变） ===
const ROD_CFLAG_SLOT_K3 = {
  30: 331, 31: 332, 32: 333, 33: 334,
  69: 364, 80: 381,
  123: 360, 124: 365, 125: 361, 126: 362, 127: 363,
};

const ROD_BRANCH_K3 = {
  "31": {
    "female": {
      "first": {
        "lewd": [
          "「主人，无论我用唇舌如何侍奉您这处湿软秘处，您都不会怪罪吧？请容我细细享用♡」",
          "{T}优雅地俯下身，温润舌尖轻巧拨开{P}湿润的花唇，细致地舔去蜜液。"
        ],
        "love": [
          "「虽说实在令人羞赧，但{T}定会用唇舌妥帖侍奉大人最娇嫩之处的♡」",
          "{T}眉眼柔和，双唇轻吻花核，端庄而专注地开始侍奉。"
        ],
        "warm": [
          "「是、是的……我会依言用唇舌为您侍奉……唔，请容我放慢动作。」",
          "{T}轻叹一声压下羞意，低首伸出舌尖轻触湿软褶皱。"
        ],
        "resist": [
          "「竟敢命我屈尊俯首，用唇舌去侍奉另一名女子的私密之处……你的傲慢也该有个限度！」",
          "{T}微抬下颌强撑仪态，泛红的耳垂却难掩动摇，终究僵硬地凑近轻舔。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「请放心，我会用唇舌将您每一寸娇嫩都细细侍奉周全的♡大人这般轻颤，实在教人沉醉。」",
            "{T}抛却所有矜持，唇舌娴熟而大胆地吮吸花核。"
          ],
          [
            "「蜜液清甜得令人爱不释口呢♡请容我再贴近些，为您彻底舔舐干净吧。」"
          ]
        ],
        "love": [
          [
            "「只要能让大人舒心，跪在您腿间献上唇舌便是我莫大的荣幸♡」"
          ]
        ],
        "warm": [
          [
            "「舌尖轻扫此处时，您呼吸明显急促了……我便照这分寸继续为您侍奉。」"
          ]
        ],
        "resist": [
          [
            "「实在有失体统……别按着我的发髻，我自己知晓轻重。」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「连腰间穿戴的假阳具也要我以唇舌伺候吗？呵呵，大人真是别出心裁，请您享用♡」",
          "{T}欣然启唇含住光滑假具，舌面细致地将其涂满温润津液，牵动腰间绑带。"
        ],
        "love": [
          "「假具冰凉坚硬，先容{T}以双唇为您含暖吧♡底座传过去的轻颤，您可觉得舒畅？」",
          "{T}仪态端方地俯身，轻柔地吞吐起光滑的假阳具。"
        ],
        "warm": [
          "「要我含住这根穿戴假具吗……虽说冰凉硌口，我会尽力配合大人的。」",
          "{T}微蹙秀眉，小心地启唇裹住假具顶端轻舔。"
        ],
        "resist": [
          "「让我堂堂之躯对着一根冰凉假物启唇侍奉……这种屈辱实在太过分了！」",
          "{T}咬紧银牙，极其不情愿地伸出舌尖轻触光滑圆头。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯……唇舌裹紧假具往外轻拉，大人的腰肢便跟着轻颤呢♡请尽管交给{T}来侍奉。」",
            "{T}眼波流转，娴熟地吞吐着光滑假具，令底座反复压紧{P}秘处。"
          ],
          [
            "「整根假具都被唇舌润得水亮透滑了♡大人这副满足神情，实在赏心悦目。」"
          ]
        ],
        "love": [
          [
            "「假具已被双唇捂得温润了呢♡只要大人欣喜，我便如此继续侍奉下去。」"
          ]
        ],
        "warm": [
          [
            "「顺着光滑表面来回舔舐，底座传过去的轻重可还合您心意？」"
          ]
        ],
        "resist": [
          [
            "「硬邦邦的假物塞在口中实在难堪，请您稳住腰身，莫要胡乱顶撞。」"
          ]
        ]
      }
    }
  },
  "80": {
    "female": {
      "first": {
        "lewd": [
          "「按住我的后脑令我将脸深埋进秘处吗？主人这般强势的模样，反倒教人心折呢♡」",
          "{T}顺从地任由{P}扣住发丝，优雅张口，将温热唇舌深贴在湿软花唇之上。"
        ],
        "love": [
          "「大人无需如此急切，只要您开口，{T}随时愿为您俯首献上唇舌♡」",
          "{T}毫不慌乱地迎合压迫，细致而虔诚地舔舐着花核。"
        ],
        "warm": [
          "「唔……按得太紧，几乎难以换气了……我会尽心侍奉，请稍松几分力道。」",
          "{T}扶住{P}大腿稳住仪态，乖顺地探舌轻舔。"
        ],
        "resist": [
          "「唔！竟敢如此粗鲁地按着我的头往那种地方压……放肆！快松手！」",
          "{T}被强行按紧在腿间，端庄神色顿时崩乱，憋得双颊绯红。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡整张脸都沾满大人的蜜液了……再按重些也无妨，我乐意承接您的任性♡」",
            "{T}闭目沉醉，迎着压迫将舌尖送向湿润深处。"
          ]
        ],
        "love": [
          [
            "「唔……听见大人压抑不住的轻喘，即便呼吸急促也满心欢喜♡」"
          ]
        ],
        "warm": [
          [
            "「咳……压迫感着实重了些，不过只要您满意，我尚能坚持。」"
          ]
        ],
        "resist": [
          [
            "「唔呜……简直毫无礼数！至少留出换气的余地！」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「扣住我的发丝将假阳具送入咽喉深处吗？主人今日的兴致真是高昂，请尽情享用吧♡」",
          "{T}眼波潋滟，从容放松喉口，迎受着强硬顶入的光滑假具。"
        ],
        "love": [
          "「唔……硬质假具顶得颇深，可既然是大人所求，{T}定会妥善接住♡」",
          "{T}轻扶{P}腰侧，忍住酸涩乖顺地配合深浅抽送。"
        ],
        "warm": [
          "「唔咳……假具太硬了，一下子顶进这么深实在容易呛到，请稍缓片刻。」",
          "{T}眼尾沁出晶莹水光，仍强撑端庄没有推开。"
        ],
        "resist": [
          "「唔！咳……抓着我的头发拿一根冰凉假物硬捅，你的粗暴真是令人发指！」",
          "{T}用力扣紧{P}手腕，被强硬抽送顶得眼眶通红。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡假具直抵喉口，连泪水都被逼出来了……主人尽管按着我的头动腰吧♡」",
            "{T}纵容地敞开喉咙，津液滑落唇角，神态却依旧高雅而迷醉。"
          ]
        ],
        "love": [
          [
            "「唔……虽说咽喉微微发酸，可望见大人沉醉的神情，便觉一切皆值♡」"
          ]
        ],
        "warm": [
          [
            "「咳嗯……我已摸清换气的空隙，请莫要每次都直撞最底。」"
          ]
        ],
        "resist": [
          [
            "「唔呜……嘴角都快磨红了，仗着一根假具便如此欺辱于我！」"
          ]
        ]
      }
    }
  },
  "124": {
    "female": {
      "first": {
        "lewd": [
          "「要我将舌尖探入大人最隐秘的深处吗？请安心放松腿根，一切交予{T}便是♡」",
          "{T}双手稳托{P}臀瓣，双唇紧贴花唇，竭力将舌尖送入湿热深处细细搅动。"
        ],
        "love": [
          "「连女子最深沉的秘地都肯托付于我，{T}定会以最温柔的唇舌回报大人♡」",
          "{T}满怀敬爱地贴紧秘处，深入而细致地舔弄每一寸柔软。"
        ],
        "warm": [
          "「要舔到如此深处么……请容我先深吸一口气，若换气仓促还请见谅。」",
          "{T}微红着脸埋首腿间，试探着将舌尖往深处探进。"
        ],
        "resist": [
          "「把我的脸压得如此之深，连呼吸都成奢望……松手，太失体统了！」",
          "{T}双颊滚烫，被紧按在腿间只得艰难伸舌应付。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡大人的深处又软又暖，紧紧缠着我的舌尖呢……请再多放松些♡」",
            "{T}彻底沉醉其间，舌尖灵巧钻探，引得{P}双腿微颤。"
          ]
        ],
        "love": [
          [
            "「能以唇舌触碰大人最隐秘的深处，心中满是难以言喻的甜意♡」"
          ]
        ],
        "warm": [
          [
            "「唔……深处收缩得这般紧致，看来大人已颇为受用。」"
          ]
        ],
        "resist": [
          [
            "「咳……脸几乎要埋进去了，请莫要一直用力下压。」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「要我将整根假阳具一口气吞至喉咙深处吗？请看好了，主人♡」",
          "{T}从容放松下颌，将光滑坚硬的假具一寸寸吞入咽喉，直至鼻尖轻抵绑带。"
        ],
        "love": [
          "「假具冰凉坚硬，吞入深处确有几分难耐，但为了大人，{T}愿全数承接♡」",
          "{T}眼含水光却神色坚定，稳稳含下整根假具。"
        ],
        "warm": [
          "「将整根假具含进咽喉么……实在太硬了，请慢些让我适应。」",
          "{T}蹙紧眉心，小心翼翼地一点点咽下冰凉假物。"
        ],
        "resist": [
          "「唔咳！如此坚硬的假阳具岂能全数吞入喉中……快往外退开！」",
          "{T}干呕一声，眼尾泛红地抵住{P}腰侧。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡整根假具都乖乖纳进喉中了呢……鼻尖贴着大人的绑带，真是亲密无间♡」",
            "{T}眨着湿润眼眸，任由喉壁紧裹光滑假具缓缓收放。"
          ]
        ],
        "love": [
          [
            "「咳嗯……已逐渐习惯这份深度了，只要大人轻抚我的发丝，便不觉辛苦♡」"
          ]
        ],
        "warm": [
          [
            "「唔……咽喉深处压得极满，请稍停半拍让我换气。」"
          ]
        ],
        "resist": [
          [
            "「咳咳……硬质假具顶得咽喉隐隐作痛，请节制些。」"
          ]
        ]
      }
    }
  },
  "125": {
    "female": {
      "first": {
        "lewd": [
          "「一边以唇舌侍奉大人秘处，一边亲手抚慰自己吗？不瞒您说，我早已湿得不成样子了♡」",
          "{T}优雅地舔吻着{P}花唇，纤手早已探入自己腿间轻柔揉弄。"
        ],
        "love": [
          "「听闻大人轻喘，我这边也按捺不住燥热了……请容我一边侍奉您一边自我安抚♡」",
          "{T}眼波含情地仰望{P}，舌尖勤快服侍的同时，指尖在自己秘处缓缓滑动。"
        ],
        "warm": [
          "「竟要当着您的面亲手触碰自己……实在有违礼教，可手指却停不下来了。」",
          "{T}羞红着脸一边轻舔{P}秘处，一边怯怯安抚自己。"
        ],
        "resist": [
          "「侍奉你尚且不够，竟还命我当众自抚取悦于你……简直无耻之极！」",
          "{T}羞愤地抿紧双唇，手指僵硬地探向自己腿间。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡舔舐着大人的花核，我自己的指尖也越揉越快……请与我一同沉沦吧♡」",
            "{T}呼吸渐急，唇舌与手指同步提速，仪态尽化作迷醉。"
          ]
        ],
        "love": [
          [
            "「能与大人同时感受这份甜美的颤栗，再羞人我也甘之如饴♡」"
          ]
        ],
        "warm": [
          [
            "「啊……自己一触碰敏感处，舌尖便险些失了准头……失礼了，我立刻继续。」"
          ]
        ],
        "resist": [
          [
            "「唔……请别一直盯着我下面的手看，实在难堪。」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「口中含着大人的假阳具，手还要在自己腿间自慰吗？呵呵，我早就湿透了呢♡」",
          "{T}红唇含住假具顶端细吮，修长手指滑入自己腿间轻快揉搓。"
        ],
        "love": [
          "「含着大人的假具时满心充实，手便情不自禁探到下面去了♡请好好看着{T}吧。」",
          "{T}眼波流转地吞吐光滑假具，另一手顺从地抚慰着自己。"
        ],
        "warm": [
          "「一边舔舐假具一边自我安抚……实在教人难以兼顾端庄。」",
          "{T}红着脸含住假具，手下生涩地揉捏着自己敏感处。"
        ],
        "resist": [
          "「口中塞着假物，还要我自抚下面供你观赏……你当真毫无分寸！」",
          "{T}满面薄怒，只得含着假具僵硬地动起手指。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「唔嗯♡假具越含越顺滑，我下面也越揉越湿润了……大人看得可还尽兴♡」",
            "{T}边吞吐假具边轻吟，腿间传出细碎水声。"
          ]
        ],
        "love": [
          [
            "「只要大人欢喜，如此含着假具自我安慰给您看，倒也别有一番甜蜜♡」"
          ]
        ],
        "warm": [
          [
            "「唔……手上稍一用力，险些没含稳假具……我放缓些步调便是。」"
          ]
        ],
        "resist": [
          [
            "「请移开视线……含着假物自抚已是莫大屈辱。」"
          ]
        ]
      }
    }
  },
  "126": {
    "female": {
      "first": {
        "lewd": [
          "「指尖与唇舌齐上阵侍奉大人秘处吗？放心，每一寸娇嫩我都不会遗漏♡」",
          "{T}以指腹轻柔拨开花唇揉捻，温润舌尖同时缠上花核轻舔。"
        ],
        "love": [
          "「手口并用地服侍大人，只要您觉得舒畅，要我如何侍奉皆可♡」",
          "{T}眉眼温顺，手指轻压与双唇吮吸配合得优雅娴熟。"
        ],
        "warm": [
          "「手与嘴一同侍奉么……好，我会把指力放轻，绝不弄疼您。」",
          "{T}小心伸手轻揉，同时低首用舌尖轻扫。"
        ],
        "resist": [
          "「单用唇舌还不够，竟还要我用手一并揉弄……你真是得寸进尺。」",
          "{T}轻叹一声，手指与舌尖略显僵硬地凑了上去。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「指腹揉开褶皱，舌尖顺势一挑♡大人腰肢软下来的模样，真是迷人极了。」",
            "{T}含笑加快手口配合，蜜液沾湿了唇角与指尖。"
          ]
        ],
        "love": [
          [
            "「掌心与唇间尽是大人的温润……请安心放松，交由{T}照料便是♡」"
          ]
        ],
        "warm": [
          [
            "「手与舌一轻一重配合着，您觉得这般力道可还妥帖？」"
          ]
        ],
        "resist": [
          [
            "「唔……双手都沾湿了，如此侍奉总该令你满意了吧。」"
          ]
        ]
      }
    },
    "dildo": {
      "first": {
        "lewd": [
          "「纤手握住假阳具根部套弄，红唇再含住圆润顶端舔吮吗？且看{T}的手艺♡」",
          "{T}玉手轻拢假具下半段上下滑动，红唇顺势包裹前端细细舔吻。"
        ],
        "love": [
          "「手口并用伺候这根假具，底座传给大人的酥麻必定更胜一筹吧♡」",
          "{T}温婉地握紧假具晃动，舌尖沿着圆头耐心地画圈。"
        ],
        "warm": [
          "「一手稳住假具，口中再舔前端……如此倒比单用唇舌省力些。」",
          "{T}稳稳扶住假具根部推拉，低首用舌面润湿圆头。"
        ],
        "resist": [
          "「对着一根冰凉假具还要手口并用……罢了，早些了事也好。」",
          "{T}微蹙秀眉，握住光滑假具勉强低首舔舐。"
        ]
      },
      "repeat": {
        "lewd": [
          [
            "「掌心顺着假具下按，双唇再紧含圆头往外一吮♡大人的绑带都在跟着轻颤呢。」",
            "{T}手口衔接行云流水，把光滑假具侍奉得水亮滑腻。"
          ]
        ],
        "love": [
          [
            "「如此手口并用地服侍着，大人双颊都泛起薄红了呢♡我再多侍奉片刻。」"
          ]
        ],
        "warm": [
          [
            "「稳住底座缓缓滑动，听见您呼吸变急了呢。」"
          ]
        ],
        "resist": [
          [
            "「唔……手腕发酸，假具又滑腻难握，请莫要再催促了。」"
          ]
        ]
      }
    }
  }
};

async function speak_rod_branch_K3(com, rod, target, target_name, player_name, rand_n, mark_first_played) {
  const entry = ROD_BRANCH_K3[com] && ROD_BRANCH_K3[com][rod];
  if (!entry) return 0;
  const slot = ROD_CFLAG_SLOT_K3[com];
  const state = (era.get(`cflag:${target}:${slot}`) || 0);
  const lewd = (era.get(`talent:${target}:76`) || 0) === 1;
  const love = (era.get(`talent:${target}:85`) || 0) === 1;
  const serve = (era.get(`abl:${target}:16`) || 0);
  const mark2 = (era.get(`mark:${target}:2`) || 0);
  const tierKey = lewd ? 'lewd' : love ? 'love' : (serve >= 3 || mark2 >= 2) ? 'warm' : 'resist';
  const tierNum = lewd ? 5 : love ? 4 : (serve >= 3 || mark2 >= 2) ? 3 : 2;
  const fmt = (s) => s.replace(/\{T\}/g, target_name).replace(/\{P\}/g, player_name);
  if (state === 0) {
    if (typeof mark_first_played === 'function') mark_first_played();
    const lines = entry.first[tierKey] || entry.first.resist;
    for (const line of lines) {
      await era.printAndWait(fmt(line));
    }
    era.set(`cflag:${target}:${slot}`, 1);
    return 0;
  }
  if (state < tierNum || (era.get('flag:7') || 0) === 2) {
    const pool = entry.repeat[tierKey] || entry.repeat.resist;
    const chosen = Array.isArray(pool[0]) ? pool[rand_n(pool.length)] : pool;
    for (const line of chosen) {
      await era.printAndWait(fmt(line));
    }
    era.set(`cflag:${target}:${slot}`, tierNum);
  }
  return 0;
}

async function kojo_message_com_3(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const player = era_flag.player;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const player_name = chara_callname(player); // %SAVESTR:PLAYER%
  const master_name = chara_name(0); // %NAME:MASTER%（MASTER 恒角色 0）
  const sc = () => self_call(target); // %SELF_CALL(TARGET)%
  const scf = () => self_call_first(target); // %SELF_CALL_FIRST(TARGET)%
  const kojo = chara(target).kojo;

  // 死斗场中は専用口上
  if (era.get(`tequip:${target}:55`)) {
    await colosseum_kojo_3(rand_n);
    return 0;
  }
  // 助手が調教した時に口上をスキップする
  // 【2026-10-19 放行 COM47】拘束衣「穿上」路径的门要助手在场
  // （`com-sm.js:1819-1837`：`assiplay !== 0 && assi >= 1`），若在此一律早退，
  // 本函数 47 分支的「刚穿上」一支永远够不着。只对 47 放行，其余指令照旧静默。
  // （同款热修参 `kojo-k4-stoic.js:568-572`。）
  // 【2026-10-20 放行 COM60/65/66/68/71】这五条由**助手本人**执行：它们的 able
  // 全部要求 `player === assi`（`com-assistant.js` 的 able60:780 / able65:923 /
  // able66:943 / able68:958 / able71:1013）⇒ 执行时 ASSIPLAY **恒为 1**，
  // 若在此一律早退，`kojo_newplay_3` 给它们写的专属口上永远够不着。
  // 正文**没有**这五条的 `selectcom` 分支（全文件 0 处），且 `kojo_newplay_3`
  // 命中即 `return 1` ⇒ 放行不会让正文再出一遍。
  if (
    era_flag.assi > 0 &&
    era_flag.assiplay &&
    era_flag.selectcom !== 47 &&
    era_flag.selectcom !== 60 &&
    era_flag.selectcom !== 65 &&
    era_flag.selectcom !== 66 &&
    era_flag.selectcom !== 68 &&
    era_flag.selectcom !== 71
  ) {
    return 0;
  }
  // 口塞着用時（SELECTCOM == 45 自己说话不算）
  if (era.get(`tequip:${target}:45`) && era_flag.selectcom !== 45) {
    return 0;
  }
  // 失神時（TFLAG:899），跨域读属主 train 的一维门面
  if (game.train.失神) {
    return 0;
  }
  // 兽奸PLAY中は専用口上
  if (era.get(`tequip:${target}:89`) && (typeof selectcom !== "undefined" ? selectcom : era_flag.selectcom) != 89) {
    await dog_kojo_3(rand_n);
    return 0;
  }
  // 崩坏した場合（TALENT:9）
  if (era.get(`talent:${target}:9`) === 1) {
    return 0;
  }
  // 触手調教中（TEQUIP:90）
  // 【放行触手系 101-109】照 K4 的热修同款（`kojo-k4-stoic.js:568-570`）：
  // 触手系只在 TEQUIP:90 生效时才点得到（`com-tentacle.js` 的 able101-109 全判
  // `tequip:90`），若在此一律早退，正文里的 102-109 分支永远够不着。
  // 【2026-10-20 放行 COM100】召唤/解除触手本体会置/清 `tequip:90`
  // （`com-tentacle.js:267-289` 的 `com100`）⇒ **召唤成功那一次** `tequip:90`
  // 已经置位，若这里从 101 才放行，`kojo_newplay_3` 里 COM100 那支
  // （台词写的是「缠上脚踝的触手」＝刚召唤）永远够不着。
  // 100 在正文**无** `selectcom` 分支（全文件 0 处）⇒ 放行不会重复出词。
  if (
    era.get(`tequip:${target}:90`) &&
    !((era_flag.selectcom >= 100 && era_flag.selectcom <= 109) || era_flag.selectcom == 208)
  ) {
    return 0;
  }

  // IF SELECTCOM == 0（爱抚）。其余指令分支随各自指令票

  // ， 本项目新增 play（COM136–159）的 K3 专属口上 ，
  // 在头部检查之后、各指令分支之前。命中即出词并返回；不命中流程继续。
  if (await kojo_newplay_3(rand_n)) {
    return 0;
  }

  // ， 原版指令的口上加厚层（K3 正文与 newplay 均未覆盖的指令；命中即接管），
  if (await kojo_thicken_3(rand_n)) {
    return 0;
  }

  if (era_flag.selectcom === 0) {
    const mark = (i) => era.get(`mark:${target}:${i}`) || 0;

    // 初めて（CFLAG:301 == 0）
    if (kojo.爱抚 === 0 && allow_legacy_resist_first(target)) {
      // 屈服刻印Lv2以上
      if (mark(2) >= 2) {
        await era.printAndWait(
          `${maybe_opener('gaze', target, 0.15)}「若定要如此……还请动作轻缓些。唔……别这样贴着腰侧滑动。」`,
        );
      } else {
        await era.printAndWait('「请立刻收回手。这般逾矩的碰触，实在有失分寸。」');
      }
      kojo.爱抚 = 1;
      return 0;
    }

    // 二回目以降
    // 淫乱（TALENT:76）
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.爱抚 <= 599 || game.kojo.口上开关 === 2)
    ) {
      // ;;ランダムで口上が変化する
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `「主人，还请再往里揉按些，不必顾忌我的失态。${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}从容地分开双膝，牵着${player_name}的腕口引向腿心深处。`,
        );
        await era.printAndWait(
          `「${sc()}这副身子只要被您这样细细拨弄，便燥热得坐立难安了。${heart(3)}」`,
        );
        await era.printAndWait(
          `${target_name}放低腰肢，迎着${player_name}掌心的抚摩轻缓起伏。`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          '「主人，劳烦您的指尖往此处多停片刻……便是稍微重些也无妨。」',
        );
        era.print(
          `${player_name}刚一落手，${target_name}便主动敞开双腿，顺势将腰臀向上送去。`,
        ); // PRINTFORML
        await era.printAndWait(
          `指腹刚掠过湿润的秘处，${target_name}便因期盼而绷紧腰腹，呼吸也随之急促起来。`,
        );
        await era.printAndWait(
          `「${heart(1)} 真是失礼了……可主人的手指，实在叫人难以把持。${heart(3)}」`,
        );
      } else {
        await era.printAndWait(
          '「请再重些，再急些也无妨……唔，别让我空等着。」',
        );
        era.print(
          `${target_name}早已顾不上往日的端方仪态，敞开腿心，全身心地迎合着${player_name}的指掌。`,
        ); // PRINTFORML
        await era.printAndWait(
          `${target_name}只顾追逐指尖带来的欢愉，压抑不住的轻喘随着掌心游走忽高忽低。`,
        );
        await era.printAndWait(
          `「请尽情摆布${sc()}这副不知检点的身子吧，便是弄得再失态，我也甘愿受着。」`,
        );
      }
      kojo.爱抚 = 600;
    } else if (
      // 爱慕（TALENT:85）
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.爱抚 <= 499 || game.kojo.口上开关 === 2)
    ) {
      // ;;ランダムで口上が変化する
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `「${player_name}的手这般温和……倒叫我有些不敢松懈了。」`,
        );
        await era.printAndWait(
          `${target_name}每被${master_name}的掌心拂过，便从喉间逸出几声轻柔的叹息。`,
        );
        await era.printAndWait(
          `「我心悦您这般待我……只是再这样抚弄下去，${sc()}便真要失了分寸了。」`,
        );
        await era.printAndWait(
          `${target_name}原本克制的低哼渐渐转急，耳尖也染上一层绯红。`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `「${player_name}，请照您心意抚摸便好，不必拘谨。」`,
        );
        era.print(
          `${target_name}为了便于${player_name}落手而轻缓分开双腿，将肩背依偎过去。`,
        ); // PRINTFORML
        era.print('她似乎想将这份亲近感受得更真切些，'); // PRINTFORML
        await era.printAndWait(
          `每当${player_name}的掌心移到一处，那处肌肤便悄然迎上去贴紧。`,
        );
        await era.printAndWait(
          `「${target_name}的身子，如今只需被${player_name}大人轻轻一碰，便觉满心欢喜了。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「${player_name}大人的手……最叫人贪恋，也最教人无从抗拒。${heart(1)}」`,
        );
        era.print(
          `${target_name}将素手覆在${player_name}手背上，借着对方的掌心缓缓摩挲自己的身子。`,
        ); // PRINTFORML
        await era.printAndWait(
          `她一面轻按着${player_name}的手往敏感处探去，一面用指腹细细描摹对方的手背。`,
        );
        await era.printAndWait(
          `「这双手既令${sc()}倾心折服，又教会这副身子何为贪欢。」`,
        );
        await era.printAndWait(
          `「${sc()}愿全权托付于您……只要由这双手牵引，无论去往何处都无怨无悔。${heart(1)}」`,
        );
      }
      kojo.爱抚 = 500;
    } else if (
      // 屈服刻印Lv3（百位 4xx 阶段，个位数推进）
      mark(2) === 3 &&
      (kojo.爱抚 <= 399 || game.kojo.口上开关 === 2)
    ) {
      // ;;追記者／回数で口上が進む
      if (kojo.爱抚 <= 400) {
        // ;;快乐刻印Lv3
        if (mark(1) === 3) {
          await era.printAndWait(
            `「${scf()}……${sc()}的身子已经浑身发软了，实在提不起半分气力推拒。」`,
          );
          era.print(
            `${target_name}低声认了输，喘息着将重心卸入那双游走不休的手掌之中。`,
          ); // PRINTFORML
          await era.printAndWait(
            `${player_name}稍一加重指间动作，${target_name}果然不再闪躲，仰起颈子逸出清越的娇吟。`,
          );
          await era.printAndWait(
            `「别这样反复揉按……唔，${sc()}真的要守不住仪态了！」`,
          );
        } else {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「奇怪……分明该避开的，怎会偏偏觉得这般受用。」`,
          );
        }
        kojo.爱抚 = 401;
      } else if (kojo.爱抚 === 401) {
        // ;;快乐刻印Lv3
        if (mark(1) === 3) {
          await era.printAndWait(
            '「您为何偏要这般不疾不徐地抚摸……唔，倒比粗暴些更教人难熬。」',
          );
          era.print(
            `不轻不重的挑逗接连落下，${target_name}周身很快沁出一层细密薄汗。`,
          ); // PRINTFORML
          await era.printAndWait(
            '腿心悄然渗出清液，指尖稍一拨弄，便搅出几声羞人的水响。',
          );
          await era.printAndWait(
            `「请别弄出那种声响……${sc()}实在羞愧得无地自容了。」`,
          );
        } else {
          await era.printAndWait(
            '「若是这般轻缓的抚触，我便不再挣扎了……自然，旁的过分举动还是免了吧。」',
          );
          era.print(
            `在温和的安抚下，${target_name}轻合双目，紧绷的肩线也随之垂落下来。`,
          ); // PRINTFORML
          await era.printAndWait('她伴着低浅的喘息，神情恍惚地轻声叮嘱。');
          await era.printAndWait(
            `「还请尽量温柔些……${sc()}其实也怕疼的。唔，别突然捏那里。」`,
          );
        }
        kojo.爱抚 = 402;
      } else if (kojo.爱抚 === 402) {
        await era.printAndWait(
          '「唔！怎的忽然加快了……请先打声招呼！」',
        );
        era.print(
          `趁着${target_name}刚适应方才的轻缓而卸下戒备，指尖的动作骤然急促起来。`,
        ); // PRINTFORML
        await era.printAndWait(
          `被突如其来的快意席卷，${target_name}眼中的冷意早已散尽，湿润着眼眶向${player_name}靠了过去。`,
        );
        await era.printAndWait(
          `「您的手……把${sc()}弄得这样狼狈，连声音都压不住了……${player_name}，慢些。」`,
        );
        kojo.爱抚 = 403;
      } else {
        // ;;ランダムで口上が変化する
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「被您这样细细抚弄着……${sc()}、${sc()}实在快撑不住了。」`,
          ); // （%SELF_CALL(TARGET, 1)% 与 %SELF_CALL(TARGET)% 同值）
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「唔……那里太敏锐了，再揉下去${sc()}便要失声了。」`,
          );
        } else {
          await era.printAndWait(
            '「就是那处……请别停手，唔，实在舒服得紧。」',
          );
        }
      }
    } else if (
      // 屈服刻印Lv2＆快乐刻印Lv3（百位 3xx 阶段）
      mark(2) === 2 &&
      mark(1) === 3 &&
      (kojo.爱抚 <= 299 || game.kojo.口上开关 === 2)
    ) {
      // ;;追記者／回数で口上が進む
      if (kojo.爱抚 <= 300) {
        await era.printAndWait(
          '「不行……不能再任由您这样碰下去，我快忍耐不住了。」',
        );
        era.print(
          `指尖不过在秘处边缘轻轻一搔，${target_name}整个人便剧烈一颤。`,
        ); // PRINTFORML
        await era.printAndWait(
          '身体深处铭记的欢愉被轻易勾起，她紧咬的唇缝间终究漏出清亮的吟声。',
        );
        await era.printAndWait(
          '「请住手……这般撩拨，我实在克制不住声音了。」',
        );
        kojo.爱抚 = 301;
      } else if (kojo.爱抚 === 301) {
        await era.printAndWait(
          '「请手下留情……唔！求您暂且停一停，再抚下去我就要失态了。」',
        );
        era.print(
          `${target_name}无力地扭开腰肢，试图躲开${player_name}紧追不舍的掌心。`,
        ); // PRINTFORML
        await era.printAndWait(
          `可温存的抚慰很快抽干了她的力气，反倒令她身不由己地贴回了${player_name}手边。`,
        );
        await era.printAndWait(
          `「别忽然变换手法……再这样下去，${sc()}真要……唔，此处实在受不住。」`,
        );
        kojo.爱抚 = 302;
      } else if (kojo.爱抚 === 302) {
        await era.printAndWait(
          '「到此为止吧……我真的快压抑不住了，唔。」',
        );
        era.print(
          `先前的排斥早已淡去，${target_name}像是习惯了这般亲密，顺势将身子交给了游走的双手。`,
        ); // PRINTFORML
        await era.printAndWait(
          '她绷紧的大腿不时抽动，却毫无推拒之意，只是顺着快意从唇边泄出绵软的轻喘。',
        );
        await era.printAndWait(
          `「再这样继续下去……${sc()}、${scf()}，${sc()}真的要顾不上体面了。」`,
        );
        kojo.爱抚 = 303;
      } else {
        // ;;ランダムで口上が変化する
        if (rand_n(3) === 0) {
          await era.printAndWait(
            '「必须忍住……唔，不可发出那种失礼的声音。」',
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            '「分明是被当成玩物摆弄，我的身子怎会如此不争气……唔！」',
          );
        } else {
          await era.printAndWait(
            '「请别再碰那处了……再弄下去，我连站都站不稳了。」',
          );
        }
      }
    } else if (
      // それ以外（百位 2xx 阶段；典型样本在此）
      mark(2) <= 1 &&
      (kojo.爱抚 <= 1 || game.kojo.口上开关 === 2)
    ) {
      // ;;追記者／回数で口上が進む
      if (kojo.爱抚 <= 200) {
        // ;;快乐刻印Lv3 分档
        if (mark(1) === 3) {
          await era.printAndWait(
            '「分明该觉得厌恶才对……怎会这般荒唐！」',
          );
          era.print(
            `${target_name}声音里满是惊疑与窘迫，可身子却忠实地顺着指尖起落。`,
          ); // PRINTFORML
          await era.printAndWait(
            `腰肢像是听从${player_name}手指的牵引般，克制不住地轻缓摆动。`,
          );
          await era.printAndWait(
            '「住手……唔！这般令人不齿的举动，我绝不认可。」',
          );
        } else {
          await era.printAndWait('「实在令人不快……请不要再随意碰触我了。」');
        }
        kojo.爱抚 = 201;
      } else if (kojo.爱抚 === 201) {
        // ;;快乐刻印Lv3
        if (mark(1) === 3) {
          await era.printAndWait(
            '「请收回手……唔！别再往敏感的地方按了！」',
          );
        } else {
          await era.printAndWait(
            '「我方才不是说了请勿碰触吗……唔，请听人把话说完！」',
          );
        }
        era.print(`${target_name}合上双眼，绷直脊背，默默忍受着皮肤上的撩拨。`); // PRINTFORML
        await era.printAndWait(
          `${player_name}指腹轻轻掠过${target_name}紧闭的眼睑边缘，她顿觉脊背发麻，短促地惊呼一声。`,
        );
        await era.printAndWait('「你……连眼角也要轻薄吗！」');
        kojo.爱抚 = 202;
      } else if (kojo.爱抚 === 202) {
        // ;;快乐刻印Lv3
        if (mark(1) === 3) {
          await era.printAndWait(
            '「够了……唔！请立刻住手，别再得寸进尺！」',
          );
          era.print(
            `尽管唇齿间满是回绝之词，${target_name}的眼眶却已被快意熏得水光潋滟。`,
          ); // PRINTFORML
          await era.printAndWait(
            `指尖每每落下，${target_name}的话音便戛然而止，肩背轻颤，呼吸愈发紊乱。`,
          );
        } else {
          await era.printAndWait(
            '「够了……唔，请适可而止吧！」',
          );
          era.print(`${target_name}眼底的冷淡与厌弃并未退去。`); // PRINTFORML
          await era.printAndWait(
            '可她终究未能完全压住那股磨人的刺激，紧抿的唇角仍漏出一声颤音。',
          );
        }
        await era.printAndWait(
          '「究竟为何……唔，这种下作的折辱，快停下来。」',
        );
        kojo.爱抚 = 203;
      } else {
        // ;;ランダムで口上が変化する，样本记录
        if (rand_n(3) === 0) {
          await era.printAndWait('「请住手……别再继续这等失礼的行径了。」');
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「${target_name}明明恨不得取你性命……唔，为何你的手偏偏这般轻柔？」`,
          ); // 与样本比对（test/kojo-k3-noble.test.js）
        } else {
          await era.printAndWait(
            '「不是早已警告过你住手了么……唔，别再碰了。」',
          );
        }
      }
    }
    return 0;
  }

  // IF SELECTCOM == 1（舔阴 CFLAG:302）
  if (era_flag.selectcom === 1) {
    const mark = (i) => era.get(`mark:${target}:${i}`) || 0;

    // 初めて（CFLAG:302 == 0）
    if (kojo.舔阴 === 0 && allow_legacy_resist_first(target)) {
      // 处女分档
      if (era.get(`talent:${target}:0`) === 1) {
        await era.printAndWait(
          '「那、那处岂是用嘴唇碰触的地方……实在污秽失仪，请立刻抬头！」',
        );
      } else {
        await era.printAndWait('「怎敢用舌尖……唔！快离开那里，太不像话了！」');
      }
      kojo.舔阴 = 1;
      return 0;
    }

    // 二回目以降
    // 淫乱（TALENT:76）
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.舔阴 <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「主人，请再用舌尖细细舔舐深处吧${heart(1)}，不必顾惜我的失态。${heart(3)}」`,
      );
      await era.printAndWait(
        `${target_name}纤手轻按住${player_name}的后脑，顺着舔吮的走势缓缓摇晃腰臀。`,
      );
      await era.printAndWait(
        `「请再多品尝些${target_name}流出的蜜液吧，把我这副不知廉耻的身子舔得浑身发软才好。${heart(3)}」`,
      );
      kojo.舔阴 = 5;
    } else if (
      // 爱慕（TALENT:85）
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.舔阴 <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        '「那处分明那样私密羞人……您怎还这般细致地侍奉，唔，实在教人抬不起头。」',
      );
      await era.printAndWait(
        `${target_name}纵使耳根红得发烫，仍温顺地敞开膝头，承接${player_name}的亲吻。`,
      );
      await era.printAndWait(
        `「唔！慢些……腰肢都快被您舔得悬空了。${heart(1)}」`,
      );
      kojo.舔阴 = 4;
    } else if (
      // 屈服刻印Lv3
      mark(2) === 3 &&
      (kojo.舔阴 <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        '「既要如此……还请轻缓些舔舐，唔，别突然吮吸那里。」',
      );
      kojo.舔阴 = 3;
    } else if (kojo.舔阴 <= 1 || game.kojo.口上开关 === 2) {
      // それ以外（屈服刻印Lv3未満）
      await era.printAndWait(
        '「请立刻停下！用嘴去碰那种隐秘之处，未免太不成体统……唔！」',
      );
      kojo.舔阴 = 2;
    }
    return 0;
  }

  // IF SELECTCOM == 2（肛门爱抚 CFLAG:303）
  if (era_flag.selectcom === 2) {
    const train = chara(target).train;
    const p = train.润滑 + train.润滑增量; // P = PALAM:3 + UP:3

    // 初めて（CFLAG:303 == 0）
    if (kojo.肛门爱抚 === 0) {
      mark_first_played();
      const k3_m3 = era.get(`mark:${target}:3`) || 0;
      const k3_m2 = era.get(`mark:${target}:2`) || 0;
      const k3_married =
        (era.get(`cflag:${target}:609`) || 0) !== 0 ||
        (era.get(`talent:${target}:157`) || 0) !== 0;
      if (era.get(`talent:${target}:76`) === 1 && k3_m3 < 2) {
        await era.printAndWait(
          `「前面早已被您伺候得如此妥帖，如今总算轮到身后这处尚未启封的禁地了吗？请便吧，我倒要亲自领教您的手段。♡」`,
        );
        await era.printAndWait(
          `${target_name}眉眼含笑，端庄的仪态里透出几分坦荡的邀约，顺势轻缓塌下腰身。`,
        );
      } else if ((era.get(`talent:${target}:85`) === 1 || k3_married) && k3_m3 < 2) {
        await era.printAndWait(
          `「真是拿您没有办法……明明别处早已悉数交予您，竟连我从未示人的身后也要亲自试探吗？那里可是头一回。」`,
        );
        await era.printAndWait(
          `${target_name}耳尖悄悄染上绯红，仍维持着端庄从容的语调，指尖却反过来轻扣住你的手背。`,
        );
        await era.printAndWait(
          `「若换作旁人，这等失礼之举断不可饶恕。可既然是您，我便破例准您慢些来，切莫弄疼了我。♡」`,
        );
      } else if (k3_m2 >= 2 && k3_m3 < 2) {
        await era.printAndWait(
          `「你的手未免放肆得过头了……身后那种私密之处岂容随手触碰……慢些，莫要失了分寸。」`,
        );
        await era.printAndWait(
          `${target_name}口中仍在维护体面，紧绷的肩背却在轻柔的安抚下松弛了半分，终究没有推开你的手。`,
        );
      } else if (has_body_gap(target, 2)) {
        await era.printAndWait(
          `「别处已被你纠缠得失了往日从容，如今竟连我从未设防的身后也要染指吗……这般得寸进尺，实在有失礼数！」`,
        );
        await era.printAndWait(
          `${target_name}原本便因先前的撩拨而双颊发烫，指尖一触及生涩的后庭，端正的脊背顿时绷得笔直。`,
        );
      } else {
        await era.printAndWait('「慢着！身后那处绝不可触碰，请立刻挪开手！」');
      }
      kojo.肛门爱抚 = 1;
      return 0;
    }

    // 二回目以降
    // 淫乱+润滑Lv2以上
    if (
      era.get(`talent:${target}:76`) === 1 &&
      p >= PALAMLV[2] &&
      (kojo.肛门爱抚 <= 6 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `${maybe_opener('breath', target, 0.15)}「${heart(1)} 唔……主人的手指在后庭里勾弄得这般娴熟，实在教人把持不住。${heart(1)}${heart(3)}」`,
      );
      await era.printAndWait(
        `${target_name}每当被微曲的指节刮过内壁，便从喉间逸出愉悦而绵长的娇喘。`,
      );
      await era.printAndWait(
        `「后庭早已湿润得不成样子了${heart(1)}，还请主人再往深处探一探。${heart(3)}」`,
      );
      kojo.肛门爱抚 = 7;
    } else if (
      // 淫乱+润滑Lv2未満
      era.get(`talent:${target}:76`) === 1 &&
      p < PALAMLV[2] &&
      (kojo.肛门爱抚 <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「${heart(1)}${'\u3000'}指尖撑开后庭时的涩意……唔，反倒叫人浑身发颤。${heart(1)}${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}的后庭虽尚未充分湿润，随着手指反复进出，紧致的褶皱却愈发顺从地迎入深处。`,
      );
      await era.printAndWait(
        `「唔……还请主人再往里抽送些${heart(1)}${'\u3000'}我很快便能为您敞开了。${heart(3)}」`,
      );
      kojo.肛门爱抚 = 6;
    } else if (
      // 爱慕+润滑Lv2以上
      era.get(`talent:${target}:85`) === 1 &&
      p >= PALAMLV[2] &&
      (kojo.肛门爱抚 <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        '「身后这处……原本绝不是用来承接手指的地方，您真是胡闹。」',
      );
      await era.printAndWait(
        `虽是这般嗔怪，${target_name}却毫无抗拒之意，放松腰臀接纳了${player_name}的指节。`,
      );
      await era.printAndWait(
        `「别笑话我……我并非因${player_name}大人的手指探入后庭才……唔，请轻些。」`,
      );
      kojo.肛门爱抚 = 5;
    } else if (
      // 爱慕+润滑Lv2未満
      era.get(`talent:${target}:85`) === 1 &&
      p < PALAMLV[2] &&
      (kojo.肛门爱抚 <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait('「那里还紧涩得很，还请您动作更轻缓些。」');
      await era.printAndWait(
        `「正是如此……慢慢来，倒也觉得颇为熨帖。${heart(1)}」`,
      );
      kojo.肛门爱抚 = 4;
    } else if (
      // 润滑Lv2以上＋A感覚Lv3以上
      p >= PALAMLV[2] &&
      chara(target).system.肛门感觉 >= 3 &&
      (kojo.肛门爱抚 <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `${target_name}的后庭被手指探入，整个人登时绷紧并轻颤起来。`,
      );
      await era.printAndWait('「别误会……那种污秽之处，我绝不可能生出快意。」');
      await era.printAndWait(`「唔……可您的指腹别总蹭着里面打转。${heart(1)}」`);
      kojo.肛门爱抚 = 3;
    } else if (kojo.肛门爱抚 <= 1 || game.kojo.口上开关 === 2) {
      // それ以外（爱無し、润滑Lv2未満、A感覚Lv3未満）
      await era.printAndWait(
        '「请立刻住手！那种地方无论怎么摆弄都只剩难堪与胀痛……唔！」',
      );
      kojo.肛门爱抚 = 2;
    }
    return 0;
  }

  // IF SELECTCOM == 3（自慰 CFLAG:304）
  if (era_flag.selectcom === 3) {
    const mark = (i) => era.get(`mark:${target}:${i}`) || 0;
    const train = chara(target).train;

    // 初めて（CFLAG:304 == 0）
    if (kojo.自慰 === 0 && allow_legacy_resist_first(target)) {
      await era.printAndWait(
        '「竟要我在众目睽睽之下亲手抚弄自己……如此折辱，实在令人发指。」',
      );
      kojo.自慰 = 1;
      return 0;
    }

    // 二回目以降
    // 淫乱＋处女
    if (
      era.get(`talent:${target}:76`) === 1 &&
      era.get(`talent:${target}:0`) === 1 &&
      (kojo.自慰 <= 8 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `${maybe_opener('gaze', target, 0.15)}「${heart(1)}${'\u3000'}您真是……待人刻薄得像位戏弄人心的恶魔呢。${heart(1)}」`,
      );
      await era.printAndWait(
        `「${sc()}的身心早已被您调教得这般不知检点，您却偏偏留着我最紧要的那一层不肯取走。${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}缓缓抬起腰肢，当着${master_name}的面以纤指轻轻分开湿润的花唇。`,
      );
      await era.printAndWait(`「您瞧，这处处子之身至今仍完好地为您留着呢。${heart(1)}」`);
      await era.printAndWait(
        `「恳请您大发慈悲${heart(1)}，快用${master_name}大人滚烫的男根，彻底贯穿${sc()}这副渴望难耐的身子吧。${heart(5)}」`,
      );
      await era.printAndWait(
        `${target_name}缓缓摆动腰臀，在${master_name}的注视下忘情地抚慰着自己。`,
      );
      kojo.自慰 = 9;
    } else if (
      // 淫乱＋自慰中毒Lv3以上
      era.get(`talent:${target}:76`) === 1 &&
      train.自慰中毒 >= 3 &&
      (kojo.自慰 <= 7 || game.kojo.口上开关 === 2)
    ) {
      // 壶虫or肛门虫
      if (era.get(`tequip:${target}:11`) || era.get(`tequip:${target}:13`)) {
        await era.printAndWait(
          `「唔……借着这东西在体内震颤着自我抚慰，实在美妙得教人发晕。${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}双眸迷离，唇角溢出一线银丝，手指却丝毫未停。`);
      } else if (rand_n(3) === 0) {
        await era.printAndWait(`「主人，请您垂目细看吧。${heart(1)}」`);
        await era.printAndWait(
          `「花径深处早已湿透了${heart(1)}，此刻正由我自己的指尖一寸寸探入其中呢。${heart(1)}」`,
        );
        await era.printAndWait(
          `「恕我失礼……这双手一旦动起来，便再也停不住了。${heart(3)}」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `「这般销魂蚀骨的滋味……从前竟无人告知过${target_name}。${heart(1)}」`,
        );
        await era.printAndWait(
          `${maybe_opener('shoulder', target, 0.15)}「您看，腿心已经完全敞开了${heart(1)}，只要将指节深深送入其中……${heart(1)}」`,
        );
        await era.printAndWait(
          `「再顺势轻轻揉捻顶端的花核……唔，实在快活得要喘不过气了。${heart(1)}」`,
        );
        await era.printAndWait(
          `「世人为何要将这等欢愉视作禁忌呢，真是可惜呀。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「请您责罚……仅凭自己的手指便能这般快活，实在有负主人的栽培。${heart(1)}」`,
        );
        await era.printAndWait(
          `「可我实在克制不住${heart(1)}，一旦尝过这般滋味，这双手便再也闲不下来了。${heart(1)}」`,
        );
        await era.printAndWait(
          `「哪怕没有主人的吩咐，我也常常背着人整日抚弄自己，真是失礼至极。${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}连平日深藏的私密癖好也一并吐露了出来。`,
        );
      }
      kojo.自慰 = 8;
    } else if (
      // 淫乱＋自慰中毒Lv3未満
      era.get(`talent:${target}:76`) === 1 &&
      train.自慰中毒 < 3 &&
      (kojo.自慰 <= 6 || game.kojo.口上开关 === 2)
    ) {
      // 壶虫or肛门虫
      if (era.get(`tequip:${target}:11`) || era.get(`tequip:${target}:13`)) {
        await era.printAndWait(
          `「唔……里面搅动得太厉害了，我快要坐不稳了。${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}无暇拭去唇角津液，彻底沉浸在体内异物与指尖并行的快意之中。`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `「失礼了……可我的手指早已不听使唤，自己便往深处探去了。${heart(1)}」`,
        );
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「若是此刻填在里面的不是指尖，而是主人炽热的身躯${heart(1)}${'\u3000'}想来必定会更加畅快吧。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「虽说亲手抚慰也颇为受用，可我真正渴求的，终究是主人您呀。${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}一面加快指下动作，一面毫不避讳地将灼热视线落在对方股间。`,
        );
      }
      kojo.自慰 = 7;
    } else if (
      // 爱＋处女
      era.get(`talent:${target}:85`) === 1 &&
      era.get(`talent:${target}:0`) === 1 &&
      (kojo.自慰 <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「唔……在您面前做这种事，实在羞人得很。${heart(1)}」`);
      await era.printAndWait(
        `${target_name}每每以指腹轻抚湿润的花唇，便会难抑地逸出一声娇吟。`,
      );
      await era.printAndWait(
        `「若是大人再这般只看不动，${target_name}可要亲手把这层薄翳捅破了哦。${heart(1)}」`,
      );
      await era.printAndWait(`${target_name}话音未落便掩唇轻笑，作势将指尖往幽深处探了探。`);
      await era.printAndWait(
        `「${heart(1)} 放心吧，不过是同您打趣罢了……唔，此处实在敏感。${heart(1)}」`,
      );
      kojo.自慰 = 6;
    } else if (
      // 爱＋自慰中毒Lv3以上
      era.get(`talent:${target}:85`) === 1 &&
      train.自慰中毒 >= 3 &&
      (kojo.自慰 <= 4 || game.kojo.口上开关 === 2)
    ) {
      // 壶虫or肛门虫
      if (era.get(`tequip:${target}:11`) || era.get(`tequip:${target}:13`)) {
        await era.printAndWait(`「借着器物自我安抚……唔，竟教人如此难以自拔。${heart(1)}」`);
        await era.printAndWait(
          `${target_name}唇角溢出些许津液，全然沉醉在体内的蠕动与自慰之中。`,
        );
      } else if (rand_n(3) === 0) {
        await era.printAndWait(
          `「我原知这般行径有违妇德……实在不该如此放纵。${heart(1)}」`,
        );
        await era.printAndWait(
          `「可既然是魔王大人的吩咐，我便只能恭敬从命了……唔，慢不下来了。${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}嘴上虽寻了诸多体面借口，指尖的动作却越发忘情。`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `「还请您莫要移开视线……请好好瞧着${sc()}这副为您失态的模样吧。${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}每次将纤指没入湿软处，便带出黏腻的水声，清液接连不断滴落在地面上。`,
        );
      } else {
        await era.printAndWait(
          `「再这样抚弄下去，我恐怕再也回不到从前端庄守礼的模样了。${heart(1)}」`,
        );
        await era.printAndWait(
          `「实在停不住手了${heart(1)}……主人，请您一直看着我，莫要转眼。」`,
        );
      }
      kojo.自慰 = 5;
    } else if (
      // 爱＋自慰中毒Lv3未満
      era.get(`talent:${target}:85`) === 1 &&
      train.自慰中毒 < 3 &&
      (kojo.自慰 <= 3 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「${heart(1)}${'\u3000'}将这等私密之处展露在心上人眼前，原以为会无地自容……」`,
        );
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「不曾想被您注视着竟会这般心悸……请再多瞧瞧${sc()}抚慰自己的样子吧。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「奉您的命亲手安抚自己，竟比独处时更教人脸红心跳。${heart(1)}」`,
        );
        await era.printAndWait(
          `「主人${heart(1)}，等我看够了……还请您亲自来疼惜${sc()}吧。${heart(1)}」`,
        );
      }
      kojo.自慰 = 4;
    } else if (
      // 屈服刻印Lv3+自慰中毒Lv1以上
      mark(2) === 3 &&
      train.自慰中毒 >= 1 &&
      (kojo.自慰 <= 2 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          '「明知这般有失体统……可我的手指，怎会偏偏停不下来。唔！」',
        );
      } else {
        await era.printAndWait('「明白了……再往深处探些便是。唔，别催得太急。」');
        await era.printAndWait(
          `${target_name}依着${master_name}的指示轻揉秘处，一点点将敏感的身躯推向更深的境地。`,
        );
      }
      kojo.自慰 = 3;
    } else if (kojo.自慰 <= 1 || game.kojo.口上开关 === 2) {
      // それ以外（爱無し、自慰中毒Lv1未満）
      if (rand_n(2) === 0) {
        await era.printAndWait(
          '「这般下作的差事，绝不可能令我有半分快意……唔！」',
        );
      } else {
        await era.printAndWait(
          `「竟逼着${target_name}当众做这等丑事……今日之辱，我必铭记于心。唔！」`,
        );
      }
      kojo.自慰 = 2;
    }
    return 0;
  }

  // IF SELECTCOM == 5（胸爱抚 CFLAG:306）
  if (era_flag.selectcom === 5) {
    const train = chara(target).train;
    const system = chara(target).system;
    const milk =
      era.get(`talent:${target}:130`) === 1 &&
      train.欲情 > PALAMLV[3] &&
      (era.get(`tequip:${target}:16`) || 0) === 0 &&
      (era.get(`tequip:${target}:15`) || 0) === 0;

    // 初めて（CFLAG:306 == 0）
    if (kojo.胸爱抚 === 0) {
      mark_first_played();
      if (milk) {
        // 母乳体质
        if (
          era.get(`talent:${target}:85`) === 1 &&
          era.get(`talent:${target}:76`) === 1
        ) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「慢些揉……乳汁已经止不住地溢出来了！${heart(1)}」`);
        } else {
          await era.printAndWait('「怎会如此……母乳竟涌出这许多，实在失仪。」');
        }
      } else if (
        // 乳头ピアス+抖M气质Lv3
        chara(target).train.穿环状态 & 1 &&
        system.抖M气质 >= 3
      ) {
        era.print(`「${heart(1)} 您扯着胸前的银环这般用力揉捏……${heart(1)}」`); // PRINTFORML
        await era.printAndWait(`「痛意里混着发麻的快意，实在教人受不住。${heart(1)}」`);
        if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `${target_name}像是展示珍贵的定情信物般，带着几分矜持的得意轻轻晃动胸前的乳环。`,
          );
        }
      } else if (
        // 愛＆淫乱
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`talent:${target}:76`) === 1
      ) {
        await era.printAndWait('「唔……还请您再多揉弄胸口片刻，不必客气。」');
        await era.printAndWait(
          `「只需被${master_name}大人的掌心覆上来，我浑身便软得提不起劲了。${heart(1)}」`,
        );
      } else {
        await era.printAndWait('「请手下留情，莫要捏得这般生疼。」');
      }
      kojo.胸爱抚 = 1;
      return 0;
    }

    // 二回目以降
    if (milk) {
      // 母乳体质
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.胸爱抚 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人，还请再多品尝些我的乳汁吧。${heart(1)}」`);
        await era.printAndWait(
          `「单是被您这般含吮着胸口，我便快要站立不住了。${heart(1)}」`,
        );
        kojo.胸爱抚 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.胸爱抚 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「不必客气，请再多喝些吧……${sc()}最珍视的大人。${heart(1)}」`,
        );
        await era.printAndWait(
          `「${sc()}所涌出的一切……唔，全都是专属于大人您的。${heart(1)}」`,
        );
        kojo.胸爱抚 = 4;
      } else if (
        system.乳房感觉 >= 3 &&
        (kojo.胸爱抚 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「请您高抬贵手，饶过${sc()}吧！」`);
        await era.printAndWait(
          `「再这样不停吮吸乳汁……${sc()}、${sc()}真的要昏过去了！」`,
        );
        kojo.胸爱抚 = 3;
      } else if (kojo.胸爱抚 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          '「请住口……至少莫要吮出那样羞人的声响！」',
        );
        kojo.胸爱抚 = 2;
      }
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.胸爱抚 <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「胸口又酸又胀，实在教人浑身发软。${heart(1)}」`);
      await era.printAndWait(
        `「主人，请尽管随心所欲地揉弄吧，不必顾惜。${heart(1)}」`,
      );
      kojo.胸爱抚 = 5;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.胸爱抚 <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        '「无妨的……您就算揉得再重些，我也承受得住。唔，那里很敏感。」',
      );
      await era.printAndWait(
        `「若是您喜欢这样，便请再多亲近些吧，我绝不推拒。${heart(1)}」`,
      );
      kojo.胸爱抚 = 4;
    } else if (
      system.乳房感觉 >= 3 &&
      (kojo.胸爱抚 <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait('「胸口怎会变得这般敏锐……实在太不像话了。」');
      await era.printAndWait('「请别总揪着尖端不放……唔！」');
      kojo.胸爱抚 = 3;
    } else if (kojo.胸爱抚 <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait('「请把手挪开……别再这样肆意揉弄胸口了！」');
      kojo.胸爱抚 = 2;
    }
    return 0;
  }

  // IF SELECTCOM == 6（接吻 CFLAG:307）
  if (era_flag.selectcom === 6) {
    const system = chara(target).system;
    const first_kiss = game.train.初吻与自我口上;
    const assiplay = era_flag.assiplay;
    const no_beast_tentacle =
      (era.get(`tequip:${target}:89`) || 0) === 0 &&
      (era.get(`tequip:${target}:90`) || 0) === 0;

    // 初吻（CFLAG:307 == 0 && TFLAG:13）
    if (kojo.接吻 === 0 && first_kiss) {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        assiplay === 0 &&
        no_beast_tentacle
      ) {
        // 淫乱かつ主人
        if (era.get(`talent:${target}:314`) === 7) {
          // 高贵ダークエルフ
          await era.printAndWait(
            `${master_name}托起${target_name}的下颌将她的脸转向自己，不容分说地封住了双唇。`,
          );
          await era.printAndWait(
            `「唔……您夺得这样急切，倒教我连呼吸都忘了。${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}双颊绯红，闭目沉醉在与${master_name}唇齿交缠的亲吻之中。`,
          );
          await era.printAndWait(
            `「真是美妙……${sc()}的初吻能献给主人您，实乃无上荣幸。${heart(3)}」`,
          );
        } else if (era.get(`talent:${target}:317`) === 4) {
          // 故郷に恋人がいる場合
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「${heart(1)} 唔……请再探深些，别急着退开。${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}伸臂环住${master_name}的颈项，主动迎上舌尖热情纠缠。`,
          );
          await era.printAndWait(
            `「不曾想接吻竟能如此销魂……还请主人再多赐予我片刻。${heart(3)}」`,
          );
          await era.printAndWait(
            `${target_name}全然迷失在与${master_name}的深吻里，远在故乡的恋人早已被抛诸脑后。`,
          );
        } else {
          await era.printAndWait(
            `「${heart(1)} 唔……主人的舌尖如此炽热，实在令人晕眩。${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}伸臂环住${master_name}的颈项，主动迎上舌尖热情纠缠。`,
          );
          await era.printAndWait(
            `「不曾想接吻竟能如此销魂……还请主人再多赐予我片刻。${heart(3)}」`,
          );
        }
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        assiplay === 0 &&
        no_beast_tentacle
      ) {
        // 爱かつ主人
        if (era.get(`talent:${target}:314`) === 1) {
          // 高贵エルフ
          await era.printAndWait(
            `「请稍候……${sc()}尚未做好准备……唔！」`,
          );
          await era.printAndWait(
            `趁着${target_name}还在局促分神，${master_name}将她揽入怀中，顺势吻上了双唇。`,
          );
          await era.printAndWait(
            '「呼……您怎么这般不讲道理，连口气的工夫都不肯留。」',
          );
          await era.printAndWait(
            '「真是拿大人您毫无办法……既然已经吻过了，那……唔！」',
          );
          await era.printAndWait(
            `${master_name}再度俯身，将这位爱念叨的精灵姑娘尚未说完的话语尽数封入唇间。`,
          );
        } else if (era.get(`talent:${target}:317`) === 4) {
          // 故郷に恋人がいる場合
          await era.printAndWait(`「请您记好，这可是${sc()}珍藏至今的初吻呢。」`);
          await era.printAndWait(
            `「别那样促狭地笑我……在您面前，不论是第二回还是第三回，我都当成初吻一般珍视。${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}唇角含笑，主动仰首与${master_name}接连轻啄起来。`,
          );
        } else {
          await era.printAndWait('「劳烦您……可否再吻我一次？」');
          await era.printAndWait(
            `「${target_name}想把大人您的唇瓣，真真切切地记在心里。」`,
          );
          await era.printAndWait(
            `${target_name}展颜浅笑，再度温柔地与${master_name}唇瓣相贴。`,
          );
        }
      } else if (
        era.get(`talent:${target}:317`) === 4 &&
        game.system.人间界侵攻度 >= 5000
      ) {
        // 故郷に恋人がいる場合、なおかつ侵攻度が５０００を越えている場合
        await era.printAndWait('「只要我献上这一吻……您当真会信守承诺，放那个人一条生路吧？」');
        await era.printAndWait(
          `${target_name}将自己的初吻与故乡恋人的性命放在心头权衡片刻，终究闭目向${master_name}仰起唇瓣。`,
        );
        await era.printAndWait('「这般……总该足够了吧。」');
        await era.printAndWait(
          `「怎能如此卑劣……竟还要${scf()}、${sc()}自己主动凑上去……唔。」`,
        );
        await era.printAndWait(
          `${target_name}肩头轻颤，咬牙压下屈辱，亲自探身吻上了${master_name}。`,
        );
      } else if (has_body_gap(target, 6)) {
        await era.printAndWait(
          `「请立刻松手！身子虽已被你冒犯至此，可我珍藏至今的初吻绝不容你这般轻佻夺走！」`,
        );
        await era.printAndWait(
          `${target_name}眉目含霜地抬手抵在你胸前，指尖却因先前的摆弄而失了几分气力，终究没能及时将你推开。`,
        );
      } else {
        await era.printAndWait(`「${sc()}珍藏至今的初吻，竟被你这般强行夺去……」`);
      }
      kojo.接吻 = 1;
      return 0;
    }

    // （調教では）初めて
    if (kojo.接吻 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「唔……您的吻实在教人沉醉，连指尖都在发麻。${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}面颊滚烫，全然沉溺在与${master_name}的深吻之中。`,
        );
        await era.printAndWait(
          `「${sc()}的双唇早已独属于主人……还请您更加贪婪地索取吧。${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「与心仪之人唇齿相依，竟会这般令人心安又欢喜。」`,
        );
        await era.printAndWait('「若您不嫌烦……请再多吻我几回吧。」');
      } else {
        await era.printAndWait('「不过是强行亲吻罢了，休想凭此折辱我的心志！」');
      }
      kojo.接吻 = 1;
      return 0;
    }

    // 二回目以降
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.接吻 <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「唔……唇舌纠缠得这般紧密，实在快活得教人眩晕。${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}双颊通红，忘情地迎合着${master_name}的吻。`,
      );
      await era.printAndWait(
        `「${sc()}的双唇随时恭候主人垂怜……请别客气，再吻得深些吧。${heart(1)}」`,
      );
      kojo.接吻 = 5;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.接吻 <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        '「被您这样吻着，思绪都变得轻飘飘的，什么也想不起来了。」',
      );
      await era.printAndWait(
        `「光是接吻便能如此甜蜜，真是不可思议呢。${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}似呓语般柔声低喃，眼底满是化不开的眷恋。`,
      );
      kojo.接吻 = 4;
    } else if (
      system.顺从 >= 2 &&
      (kojo.接吻 <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        '「明白了……只要亲吻便好吧。唔……您还要继续么？」',
      );
      await era.printAndWait('「真是拿您没办法……那便再容您多吻片刻吧。」');
      kojo.接吻 = 3;
    } else if (kojo.接吻 <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait('「这种敷衍又轻慢的强吻，请别再继续了。」');
      kojo.接吻 = 2;
    }
    return 0;
  }

  let p = 0;

  if (era_flag.selectcom === 7) {
    if (kojo.自己扒开 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「${sc()}最隐秘的深处……此刻全都被主人一览无余了呢。${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「要我亲手分开这里供大人细看……这般羞人的举动，实在令人难为情。」`,
        );
      } else {
        await era.printAndWait(
          `「请别再逼我了……实在张不开更大了。唔……${sc()}明白了，我照做便是。」`,
        );
      }
      // CFLAG:TARGET:308  = 1（变量语义：CFLAG 族，TARGET:308）
      kojo.自己扒开 = 1;
      return 0;
    } else if (era.get(`tequip:${target}:53`) === 1) {
      if (
        ((era.get(`talent:${target}:76`) || 0) === 0) &&
        ((era.get(`talent:${target}:85`) || 0) === 0)
      ) {
        if (era.get(`abl:${target}:17`) >= 5) {
          await era.printAndWait(
            `「真奇怪……明明是如此有辱斯文的举动，为何心口反倒跳得这般厉害。」`,
          );
          await era.printAndWait(
            `${target_name}摆出一副迫于命令无可奈何的端庄模样，目光一触及眼前的水晶球，身躯却止不住地轻颤起来。`,
          );
          await era.printAndWait(
            `「一想到正有无数双眼睛透过镜面窥视着……身子便止不住地发烫。${heart(1)} 唔，实在太羞耻了。${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`「竟要对着这枚水晶球做出如此失仪之举……请别再羞辱我了。」`);
          await era.printAndWait(
            `${target_name}不甘地紧咬下唇，终究还是颤抖着指尖，朝眼前的水晶球缓缓分开了秘处。`,
          );
        }
      } else {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「谨遵吩咐。${heart(1)} ${target_name}这就照主人的意思，让诸位看客好好大饱眼福吧。」`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「虽说实在羞愧难当，但既然是${master_name}的意愿，我便照办。」`,
          );
        }

        if (
          era.get(`talent:${target}:0`) === 1 &&
          era.get(`talent:${target}:136`) === 1 &&
          era.get(`talent:${target}:271`) === 1
        ) {
          era.print(
            `「诸位看客，可都瞧清楚了？这便是${sc()}……这具不知廉耻的${target_name}仍守着完璧的秘处。`,
          );
          era.print(
            `${'\u3000'}至今尚未被男人的炽热贯穿，却只因渴盼魔王大人赐下欢愉，`,
          );
          era.print(
            `${'\u3000'}便整日像这般不知检点地渗着蜜液、湿润不堪。`,
          );
        } else if (
          era.get(`talent:${target}:0`) === 1 &&
          era.get(`talent:${target}:271`) === 1
        ) {
          era.print(
            `「诸位看客，可都瞧清楚了？这便是${sc()}、${target_name}至今完好的处子之身。`,
          );
          era.print(
            `${'\u3000'}明明尚未经由人事，却因忘不了魔王大人赐予的欢愉，终日如此湿润难耐。`,
          );
        } else if (era.get(`talent:${target}:0`) === 1) {
          era.print(
            `「诸位看客，可都瞧清楚了？这便是${sc()}、${target_name}尚且完好的处子秘处。`,
          );
        } else if (
          era.get(`talent:${target}:136`) === 1 &&
          era.get(`talent:${target}:271`) === 1
        ) {
          era.print(
            `「诸位看客，可都瞧清楚了？这便是${sc()}这具不知廉耻的${target_name}的秘处。`,
          );
          era.print(
            `${'\u3000'}就像您所见到的这般，终日不知羞耻地溢满春水，只知一味贪欢。`,
          );
        } else if (era.get(`talent:${target}:136`) === 1) {
          era.print(
            `「诸位看客，可都瞧清楚了？这便是${sc()}这具甘作贱婢的${target_name}的秘处。`,
          );
        } else if (era.get(`talent:${target}:271`) === 1) {
          era.print(
            `「诸位看客，可都瞧清楚了？${sc()}、${target_name}的腿心如今总是如此湿润。`,
          );
          era.print(
            `${'\u3000'}究其缘由，全因魔王大人日夜将欢愉刻入了${sc()}的骨血之中。`,
          );
        } else {
          era.print(
            `「诸位看客，可都瞧清楚了？这便是${sc()}、${target_name}最隐秘的地方。`,
          );
        }

        if (era.get(`talent:${target}:89`) === 1) {
          era.print(
            `${'\u3000'}仅仅是想到正被人注视，这处不知检点的地方便会止不住地泛潮。`,
          );
          era.print(
            `${'\u3000'}何况不必在众人面前，单是魔王大人的目光落下来，我便早已湿透了。`,
          );
        }

        if (
          era.get(`talent:${target}:78`) === 1 &&
          ((era.get(`talent:${target}:0`) || 0) === 0)
        ) {
          era.print(`${'\u3000'}虽说魔王大人已教会${sc()}沉醉于胸口的欢愉，`);
          era.print(
            `${'\u3000'}可腿心这一处同样贪恋您的疼惜，无论轻怜还是重弄我都甘之如饴。${heart(1)}`,
          );
        } else if (
          era.get(`talent:${target}:78`) === 1 &&
          era.get(`talent:${target}:0`) === 1
        ) {
          era.print(
            `${'\u3000'}魔王大人既已将${sc()}的胸口调教得无比敏锐，`,
          );
          era.print(
            `${'\u3000'}倒叫我颇为挂心，日后若轮到这尚未开垦的深处侍奉，不知能否合魔王大人的心意。`,
          );
        }

        if (
          era.get(`talent:${target}:75`) === 1 &&
          ((era.get(`talent:${target}:0`) || 0) === 0)
        ) {
          era.print(
            `${'\u3000'}经受了魔王大人无数次贯穿，我如今已彻底离不得男女欢爱了。`,
          );
        } else if (
          era.get(`talent:${target}:75`) === 1 &&
          era.get(`talent:${target}:0`) === 1
        ) {
          era.print(`${'\u3000'}只盼魔王大人能早日亲近此处，如今里头早已酥痒难耐。`);
        }

        if (era.get(`talent:${target}:74`) === 1) {
          era.print(
            `${'\u3000'}无论何时何地，身子总因渴求欢愉而发痒，稍不留神手指便会自己探下去。`,
          );
          era.print(`${'\u3000'}正如眼下这般……唔，实在难以克制。`);
        }

        if (
          era.get(`talent:${target}:88`) === 1 &&
          ((era.get(`talent:${target}:0`) || 0) === 0)
        ) {
          era.print(
            `${'\u3000'}不论遭受多么粗暴的对待，哪怕是刻骨的痛楚，${sc()}这里也只会欣喜地溢出泪水。`,
          );
        } else if (
          era.get(`talent:${target}:88`) === 1 &&
          era.get(`talent:${target}:0`) === 1
        ) {
          era.print(
            `${'\u3000'}不论是皮鞭抽打还是针刺之痛，${sc()}的秘处都会欢欣地涌出清液。`,
          );
        }

        if (
          era.get(`talent:${target}:77`) === 1 &&
          era.get(`tequip:${target}:13`)
        ) {
          era.print(
            `${'\u3000'}不仅前面如此，${sc()}的身后也同样不堪。您瞧，此刻那只活物仍在后庭里精神得很。`,
          );

          if (era.get(`talent:${target}:0`) === 1) {
            era.print(
              `${'\u3000'}全因魔王大人平日专宠后庭，才将那里开发得如此不知羞耻。`,
            );
            era.print(
              `${'\u3000'}那处早已不只是供人侍奉的所在，连${sc()}自己也屡屡因快意而神思恍惚。${heart(1)}`,
            );
          } else {
            era.print(
              `${'\u3000'}无论身前还是身后，我这副身躯的每一寸，都已被魔王大人彻彻底底地驯服了。${heart(1)}`,
            );
          }
        } else if (era.get(`talent:${target}:77`) === 1) {
          era.print(
            `${'\u3000'}不止前面，${sc()}的身后也同样敏锐。全赖魔王大人悉心调教，${sc()}的后庭……`,
          );

          if (era.get(`talent:${target}:0`) === 1) {
            era.print(
              `${'\u3000'}早已化作专司侍奉的去处，连${sc()}自己也被撩拨得异常敏感呢。${heart(1)}`,
            );
          } else {
            era.print(
              `${'\u3000'}连同身前一般，这副身子的每一处都已被魔王大人细细疼爱并驯服了。${heart(1)}`,
            );
          }
        }
        // 同一行输出：无后缀 PRINTFORM 五段 SIF 后缀连续不换行，
        // 末行 PRINTFORML 才收行（#600）。五条 SIF 的条件提到语句外当条件、
        // 文本留在输出语句里
        const devoted = era.get(`talent:${target}:85`) === 1; // 爱慕
        const lewd = era.get(`talent:${target}:76`) === 1; // 淫乱
        const female_dog = era.get(`talent:${target}:136`) === 1; // 牝犬
        const greedy = era.get(`talent:${target}:271`) === 1; // 时常发情
        const virgin = era.get(`talent:${target}:0`) === 1; // 处女
        era.print(
          `${'\u3000'}只要魔王大人一声令下，${sc()}定会在此处……用这处` +
            (devoted ? '魔王大人专属的' : '') +
            (lewd ? '淫靡' : '') +
            (female_dog ? '卑贱' : '') +
            (greedy ? '贪欢' : '') +
            (virgin ? '处子' : '') +
            `秘处，为今日观看的诸位侍奉也未尝不可。`,
        );
        era.print(
          `${'\u3000'}自然，不论对方是流落荒野的贫民，还是浑身尘垢的亚人……`,
        );

        if (
          era.get(`talent:${target}:82`) === 1 &&
          era.get(`abl:${target}:39`) >= 5
        ) {
          era.print(
            `${'\u3000'}话虽如此，一想到要被魔王大人以外的男子拥抱，我仍觉脊背发寒，倒还不如顺从畜生来得干脆。`,
          );
          era.print(
            `${'\u3000'}即便如此，只要是魔王大人的旨意，${sc()}也定会由衷欣喜地领命。`,
          );
        } else if (era.get(`talent:${target}:82`) === 1) {
          era.print(
            `${'\u3000'}话虽如此，一想到要被魔王大人以外的男子拥抱，我仍觉阵阵寒意。`,
          );
          era.print(
            `${'\u3000'}即便如此，只要是魔王大人的旨意，${sc()}也定会由衷欣喜地领命。`,
          );
        }
        await era.printAndWait(
          `${'\u3000'}当然，诸位若未能向魔王大人献上绝对的忠诚，这番美事便与你们无缘了，不是么？」`,
        );
      }
    } else if (
      kojo.自己扒开 <= 99 &&
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1)
    ) {
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「谨遵吩咐，请主人过目吧。${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「虽说实在羞赧，可既然${master_name}想看，我便为您敞开。」`,
        );
      }

      if (
        era.get(`talent:${target}:0`) === 1 &&
        era.get(`talent:${target}:136`) === 1 &&
        era.get(`talent:${target}:271`) === 1
      ) {
        era.print(`「您瞧着可还合意？盼着魔王大人将之贯穿，`);
        era.print(
          `${'\u3000'}这处不知检点的处子秘处，早已如此湿润不堪地为您敞开了。${heart(1)}`,
        );
      } else if (
        era.get(`talent:${target}:0`) === 1 &&
        era.get(`talent:${target}:271`) === 1
      ) {
        era.print(
          `「您觉得如何？正如眼下所见，此处仍为您留着完璧之身，只盼魔王大人早日亲临，`,
        );
        era.print(
          `${'\u3000'}蜜液早已渗得这般丰沛，实在快要等候不及了。${heart(1)}`,
        );
      } else if (era.get(`talent:${target}:0`) === 1) {
        era.print(`「您觉得如何？正如所见，此处至今仍是清白之身。`);
        era.print(
          `${'\u3000'}只因期盼着魔王大人来贯穿，花唇竟忍不住轻轻颤动呢。${heart(1)}`,
        );
      } else if (
        era.get(`talent:${target}:136`) === 1 &&
        era.get(`talent:${target}:271`) === 1
      ) {
        era.print(
          `「您瞧着可还合意？这副不知廉耻的身子整日湿润黏腻，只等您随时取用。`,
        );
      } else if (era.get(`talent:${target}:136`) === 1) {
        era.print(
          `「请您随意鉴赏吧，若不嫌弃这副甘作贱婢的身躯，尽可随心处置。`,
        );
      } else if (era.get(`talent:${target}:271`) === 1) {
        era.print(
          `「请您随意鉴赏吧，这处终日泛潮发烫的秘处，随时恭候您垂怜。`,
        );
      } else if (era.get(`talent:${target}:89`) === 1) {
        era.print(
          `「单是被您凝视便会湿透的${sc()}……连同这份羞耻，也一并托付给您了。`,
        );
      } else {
        era.print(
          `「请您随意细看吧，${sc()}的身与心，原本便全都是魔王大人的所有物。`,
        );
      }

      if (
        era.get(`talent:${target}:78`) === 1 &&
        ((era.get(`talent:${target}:0`) || 0) === 0)
      ) {
        era.print(`${'\u3000'}不止胸口，也请把腿心这一处疼爱得彻底忘乎所以吧。`);
      } else if (
        era.get(`talent:${target}:78`) === 1 &&
        era.get(`talent:${target}:0`) === 1
      ) {
        era.print(`${'\u3000'}单是抚弄胸口早已教人意犹未尽，也请您好好开发此处吧。`);
      }

      if (
        era.get(`talent:${target}:75`) === 1 &&
        ((era.get(`talent:${target}:0`) || 0) === 0)
      ) {
        era.print(
          `${'\u3000'}别只是站在那里看呀，您就算立刻激烈地占有我也无妨……请快些吧。`,
        );
      } else if (
        era.get(`talent:${target}:75`) === 1 &&
        era.get(`talent:${target}:0`) === 1
      ) {
        era.print(
          `${'\u3000'}别只是端详了，我多想在这里真切感受魔王大人……请教会${sc()}何为彻骨的欢爱吧。`,
        );
      }

      if (era.get(`talent:${target}:74`) === 1) {
        era.print(`${'\u3000'}唔……光是这样敞开着，手指便痒得想立刻抚弄自己。`);
      }

      if (era.get(`talent:${target}:88`) === 1) {
        era.print(
          `${'\u3000'}不论您下手多么严苛粗暴都无妨，纵是狂风骤雨般的责罚，${sc()}也能品出甜头。`,
        );
      }
      if (era.get(`tequip:${target}:11`) || era.get(`tequip:${target}:13`)) {
        era.print(`${'\u3000'}区区这种异物根本无法填满我，实在远远不够。`);
      }

      if (era.get(`talent:${target}:77`) === 1) {
        era.print(
          `${'\u3000'}若是前面不便，后庭也随时为您敞开着……还请怜惜${sc()}吧。`,
        );
      }

      if (era.get(`talent:${target}:76`) === 1) {
        era.print(`${'\u3000'}请用主人滚烫而粗硕的男根将我贯穿吧。${heart(1)}`);
        await era.printAndWait(
          `${'\u3000'}恳请您大发慈悲，狠狠抵入这副身躯的最深处。${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        era.print(
          `${'\u3000'}请用${master_name}炽热的身躯彻底占有我吧。${heart(1)}`,
        );
        await era.printAndWait(
          `${'\u3000'}请将${sc()}拥入怀中，把最深处也填满吧。${heart(1)}」`,
        );
      }
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.自己扒开 <= 104 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人，您看够了么？${heart(1)}」`);
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「若实在按捺不住，便请直接将${sc()}压在身下吧……便是弄到昏厥也无妨。${heart(3)}」`,
        );
        await era.printAndWait(
          `${target_name}眼波流转，神色妩媚而坦荡地向${master_name}发出邀约。`,
        );
        // CFLAG:306  = 105（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 105;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.自己扒开 <= 103 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「要在心上人眼前亲手展露如此私密之处，实在令人面红耳赤。」`,
        );
        await era.printAndWait(
          `「虽说羞怯得紧，我仍会尽力为您敞开的${heart(1)}……请您细看吧。${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}双颊绯红，纤指轻缓地分开了腿心秘处。`);
        // CFLAG:306  = 104（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 104;
      } else if (
        era.get(`abl:${target}:17`) >= 3 &&
        (kojo.自己扒开 <= 102 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「真是荒唐……如此有失体统的事，为何我反倒觉得心慌意乱。」`,
        );
        await era.printAndWait(
          `「一察觉到正被人直勾勾地凝视，小腹便止不住地发烫……唔。${heart(1)}${heart(1)}」`,
        );
        // CFLAG:306  = 103（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 103;
      } else if (kojo.胸爱抚 <= 101 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「这般模样……您总该满意了吧？」`);
        await era.printAndWait(`「既然非看不可，那便请看个痛快，看完了还请早些收手！」`);
        // CFLAG:306  = 102（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 102;
      }
      return 0;
    }
  }

  // 【2026-10-22】169 自己扒开后穴（AM `COMF14_Ａくぱぁさせる` 的移植指令）
  // 槽位 CFLAG:340，访问器见 `facade/chara-kojo.js` 的 自己扒开后穴。
  // 语感按本文件既有台词（7 自己扒开 / 9 舔肛 支）：自称 `${sc()}`、称「主人」/
  // 「${master_name}大人」、句尾「…来的」「…的事情」，心形只用 `${heart(1)}`。
  if (era_flag.selectcom === 169) {
    if (kojo.自己扒开后穴 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「连身后这处也要亲眼端详吗……主人可真是挑剔。那便请您细看吧。${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}轻缓塌下腰肢，用微颤的指尖将紧致的后庭缓缓撑开，露出了内里粉嫩的褶皱。`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「亲手掰开身后那种地方……实在羞人得很。可既然${master_name}大人想看，${sc()}便照做。」`,
        );
        await era.printAndWait(
          `${target_name}双颊泛红，犹豫片刻后，终究以指尖轻缓拉开了后庭。`,
        );
      } else if (has_body_gap(target, 169)) {
        await era.printAndWait(
          `「前面已被你肆意端详也就罢了，如今连从未见光的后庭也要我亲手分开示人吗……未免太不顾及我的体面了！」`,
        );
        await era.printAndWait(
          `${target_name}耳根烧得通红，修长的指尖在臀瓣边犹豫再三，终究咬着牙勉强撑开了一线。`,
        );
      } else {
        await era.printAndWait(
          `「不可……要${sc()}亲手做这等不堪之事，未免太折辱人了。请别这样直视过来。」`,
        );
        await era.printAndWait(
          `${target_name}口中虽极力回绝，终究还是迫于命令，手指发颤地撑开了后庭。`,
        );
      }
      // CFLAG:TARGET:340  = 1（变量语义：CFLAG 族，TARGET:340）
      kojo.自己扒开后穴 = 1;
      return 0;
    }
    if (kojo.自己扒开后穴 <= 4 || game.kojo.口上开关 === 2) {
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「又想端详身后了吗……主人还真是偏爱此处呢。${heart(1)}」`);
        await era.printAndWait(`「那便请您不必拘束，尽管看个够吧。${heart(1)}」`);
        await era.printAndWait(
          `${target_name}娴熟地将后庭向两侧充分撑开，顺势将腰臀往眼前送近了些。`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「这样……可还合${master_name}大人的心意？」`);
        await era.printAndWait(
          `${target_name}羞赧地垂下眼帘，却仍端端正正地撑开后庭，任你仔细端详。`,
        );
      } else {
        // 【2026-10-23 补】普通状态（既非淫乱也非爱慕）的**复述**分支 ，
        //   原文只有前两支，普通状态重复执行时一句都不出（`口上缺口与问题待审.md` R01）。
        //   语感照本文件 169 首次的普通支：自称 `${sc()}`、屈辱感、句尾「…来的」。
        await era.printAndWait(
          `「又要我做这等羞耻之事……您真是存心刁难。罢了，既是${master_name}大人的吩咐……」`,
        );
        await era.printAndWait(
          `${target_name}轻咬下唇别开视线，强忍难堪将后庭一点点分开。`,
        );
      }
      // CFLAG:TARGET:340  = 5（变量语义：CFLAG 族，TARGET:340）
      kojo.自己扒开后穴 = 5;
    }
    return 0;
  }

  if (era_flag.selectcom === 8) {
    if (kojo.插入手指 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「${heart(1)} 主人的手指探入${sc()}深处时，里头便不由自主地收紧了呢。${heart(1)}」`,
        );
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        era.get(`talent:${target}:85`) === 1
      ) {
        await era.printAndWait(
          `「无妨的，${sc()}承受得住，请照大人心意来吧……唔，碰到了最敏锐的那一处。」`,
        );
      } else {
        await era.printAndWait(
          `「住手……别将手指探得那样深，实在太放肆了！」`,
        );
      }
      // CFLAG:TARGET:309  = 1（变量语义：CFLAG 族，TARGET:309）
      kojo.插入手指 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.插入手指 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「${heart(1)} 唔${heart(1)}，还请主人加快指间抽送，莫要停在半途。${heart(1)}」`,
        );
        await era.printAndWait(
          `「请用您灵巧的手指，把${sc()}这副不知餍足的深处彻底搅弄一番吧。${heart(3)}」`,
        );
        // CFLAG:309  = 5（变量语义：CFLAG 族，309）
        kojo.插入手指 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`mark:${target}:2`) === 3 &&
        (kojo.插入手指 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('gaze', target, 0.15)}「${heart(1)} 您的指腹抵在那一处，实在教人酥麻难当。${heart(1)}」`,
        );
        await era.printAndWait(
          `「不必太过顾忌……请再重些勾弄${sc()}的深处也无妨，唔。」`,
        );
        // CFLAG:309  = 4（变量语义：CFLAG 族，309）
        kojo.插入手指 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (kojo.插入手指 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「要我把腰抬得再高些……您未免太为难人了。」`);
        await era.printAndWait(
          `「并非我觉得受用……只是您指节勾得太急，我实在稳不住身形！」`,
        );
        // CFLAG:309  = 3（变量语义：CFLAG 族，309）
        kojo.插入手指 = 3;
      } else if (kojo.插入手指 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「手指在里头这般粗暴地进出……请立刻停下！」`);
        // CFLAG:309  = 2（变量语义：CFLAG 族，309）
        kojo.插入手指 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 9) {
    if (kojo.舔肛 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「主人，您竟肯屈尊俯身亲吻此处……${heart(1)}」`);
        await era.printAndWait(
          `「明知身后这处不够洁净，被您舔舐着却偏偏酥麻难耐，实在令人羞惭。${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「这万万使不得……怎能劳烦您用嘴唇去碰那种污秽之处！」`);
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「唔，实在太痒了……请别再往里探舌尖了。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「你竟连那种污秽之处都要下口……莫非是失心疯了不成！」`,
        );
      }
      // CFLAG:TARGET:310  = 1（变量语义：CFLAG 族，TARGET:310）
      kojo.舔肛 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.舔肛 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「请再往后庭深处探些……唔，劳烦主人用舌尖彻底侵犯此处吧。」`,
        );
        await era.printAndWait(
          `「身后被舔舐得这般湿滑酥软，单是如此便快教人晕头转向了。${heart(5)}」`,
        );
        // CFLAG:310  = 5（变量语义：CFLAG 族，310）
        kojo.舔肛 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.舔肛 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「您这般专注地舔舐那里……${sc()}只觉得整条脊背都在发麻。」`,
        );
        await era.printAndWait(
          `「唔……若是您喜欢，便再往深处探一探也无妨。」`,
        );
        // CFLAG:310  = 4（变量语义：CFLAG 族，310）
        kojo.舔肛 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (kojo.舔肛 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「请住口……别再继续舔那种地方了！」`,
        );
        await era.printAndWait(`「再这样下去，我连那处都要变得不像自己了……」`);
        // CFLAG:310  = 3（变量语义：CFLAG 族，310）
        kojo.舔肛 = 3;
      } else if (kojo.舔肛 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「请立刻退开！我早已说过绝不许碰那里！」`);
        // CFLAG:310  = 2（变量语义：CFLAG 族，310）
        kojo.舔肛 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 10) {
    if (kojo.振动宝石 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「唔！这枚细密震颤的宝石……抵在敏感处竟这般销魂。${heart(1)}」`,
        );
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        era.get(`talent:${target}:85`) === 1
      ) {
        await era.printAndWait(
          `「我撑得住……请再按紧些也无妨，便把${sc()}当作您的玩物细细摆弄吧。」`,
        );
      } else {
        await era.printAndWait(
          `「这是何种古怪器物……请立刻拿开，别往那里按压！」`,
        );
      }
      // CFLAG:TARGET:311  = 1（变量语义：CFLAG 族，TARGET:311）
      kojo.振动宝石 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.振动宝石 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「请再把宝石往${sc()}的花核压紧些，不必顾忌我的失态。${heart(1)}」`,
        );
        await era.printAndWait(
          `「麻意一阵紧似一阵地涌上来${heart(1)}……我快要攀上顶峰了。${heart(1)}」`,
        );
        // CFLAG:311  = 5（变量语义：CFLAG 族，311）
        kojo.振动宝石 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`mark:${target}:2`) === 3 &&
        (kojo.振动宝石 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔${heart(1)}${'\u3000'}呼……您怎的偏偏在这紧要关头停手了？」`,
        );
        await era.printAndWait(
          `「还请继续吧……任凭您将${sc()}的身子当成器物般戏弄，我都甘愿领受。${heart(1)}」`,
        );
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「花核被震得又麻又软……实在教人受用得很。${heart(3)}」`,
        );
        // CFLAG:311  = 4（变量语义：CFLAG 族，311）
        kojo.振动宝石 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (kojo.振动宝石 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「明明打定主意要躲开，腰肢却偏偏不受使唤地迎了上去……」`,
        );
        await era.printAndWait(
          `「我明白了……${sc()}会尽量忍耐住的，唔！」`,
        );
        // CFLAG:311  = 3（变量语义：CFLAG 族，311）
        kojo.振动宝石 = 3;
      } else if (kojo.振动宝石 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「区区一枚只会发颤的器物……休想叫我屈服！唔，别再按了！」`,
        );
        // CFLAG:311  = 2（变量语义：CFLAG 族，311）
        kojo.振动宝石 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 11 && era.get(`tequip:${target}:11`)) {
    if (kojo.壶虫 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「您竟打算用这般丑陋的活物，来取走${sc()}珍藏至今的清白之身么？${heart(1)}」`,
          );
          await era.printAndWait(
            `「倘若这便是主人最合心意的赏赐，那我便恭敬受领了。」`,
          );
          await era.printAndWait(
            `「所以还请……唔！怎么连句叮嘱都未说完便硬塞进来！」`,
          );
          await era.printAndWait(
            `${master_name}未等${target_name}把话说完，便径直将壶虫强行推入了她紧致的幽处。`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「唯独这件事请您三思……求您别用那种东西夺走我的初次！」`,
          );
          await era.printAndWait(
            `${master_name}并未心软，径直将壶虫狠狠送入了${target_name}体内深处。`,
          );
          await era.printAndWait(
            `「明明是特意留给您的……为何偏偏要交给这等丑物来玷污。」`,
          );
          await era.printAndWait(
            `清白之身惨遭丑陋蠕虫破去的${target_name}失神地仰起头，眼角只管无声滚落泪珠。`,
          );
        } else {
          await era.printAndWait(
            `「${sc()}珍重至今的初次……竟被这种令人作呕的魔虫给毁了！」`,
          );
        }
      } else {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「唔！竟一下子便钻进了最深处……满腹都是滑腻的蠕动感。${heart(1)}」`,
          );
          await era.printAndWait(
            `壶虫没入深处后，${target_name}的腰腹便随其扭动而止不住地轻颤。`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「竟将这种活物放进体内……唔，请让它停下来，别在里头乱钻！」`,
          );
          await era.printAndWait(
            `不安分的壶虫在${target_name}湿暖的深处肆意扭动翻滚着。`,
          );
        } else {
          await era.printAndWait(
            `「快把它取出来！太恶心了……别让那东西在我体内乱爬！」`,
          );
        }
      }
      // CFLAG:312  = 1（变量语义：CFLAG 族，312）
      kojo.壶虫 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.壶虫 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「那只魔虫此刻正在${sc()}深处卖力地扭动呢……唔，实在令人发软。${heart(1)}」`,
        );
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「它的前端正一下下顶着最娇嫩的花心${heart(1)}……恕我快要撑不住了。${heart(1)}」`,
        );
        await era.printAndWait(
          `壶虫一路顶入深处，${target_name}仰起修长的颈项，逸出满足而绵长的低吟。`,
        );
        // CFLAG:312  = 5（变量语义：CFLAG 族，312）
        kojo.壶虫 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.壶虫 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「说句僭越的话……比起这种冰凉的魔虫，我自然更盼着由大人您亲自来填满我。」`,
        );
        await era.printAndWait(
          `「唔……别让它在里头胡乱翻腾了，魔王大人真是存心捉弄我。${heart(1)}」`,
        );
        // CFLAG:312  = 4（变量语义：CFLAG 族，312）
        kojo.壶虫 = 4;
      } else if (
        era.get(`abl:${target}:2`) >= 3 &&
        (kojo.壶虫 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「竟被这等卑劣的魔虫在体内肆意亵玩……${sc()}实在羞愤难当。」`,
        );
        await era.printAndWait(
          `「别误会……我绝非因此感到快活，只是它磨得太急了！${heart(1)}」`,
        );
        await era.printAndWait(
          `每当壶虫在幽径内剧烈扭动，${target_name}紧抿的唇角便会漏出压抑不住的轻喘。`,
        );
        // CFLAG:312  = 3（变量语义：CFLAG 族，312）
        kojo.壶虫 = 3;
      } else if (kojo.壶虫 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「请住手！别再纵容这东西折腾${sc()}的身体了，快让它停下来！」`,
        );
        // CFLAG:312  = 2（变量语义：CFLAG 族，312）
        kojo.壶虫 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 11 &&
    ((era.get(`tequip:${target}:11`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.壶虫着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「拔出来以后，里头竟被撑得这般空落落的呢。${heart(1)}」`,
      );
      await era.printAndWait(`「不知主人下回，又打算赐予何种东西来填满此处呢？」`);
      // CFLAG:372  = 3（变量语义：CFLAG 族，372）
      kojo.壶虫着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.壶虫着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「突然抽离出去，深处反倒觉得空虚寂寞起来了……」`);
      await era.printAndWait(`「您定会亲自替补进来安抚我的，对吧？${heart(1)}」`);
      // CFLAG:372  = 2（变量语义：CFLAG 族，372）
      kojo.壶虫着脱 = 2;
    } else if (kojo.壶虫着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「总算取出来了……呼，请容我平复片刻。」`);
      // CFLAG:372  = 1（变量语义：CFLAG 族，372）
      kojo.壶虫着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 12) {
    if (kojo.振动杖 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「请等一下……莫非您打算将那根震动不止的魔杖，直接探入${sc()}的身子？果然如此呢。」`,
        );
        await era.printAndWait(
          `「唔……这股直透小腹的麻意，着实厉害得很。${heart(1)}」`,
        );
        await era.printAndWait(
          `「慢些！突然调得这般剧烈，我连双膝都要并拢不住了！」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「唔！还请高抬贵手，莫要用这等奇巧器物来戏弄${sc()}吧。」`,
        );
        await era.printAndWait(
          `${player_name}先将振动之杖轻轻抵在${target_name}的胸口与腿侧，饶有兴味地欣赏她的反应。`,
        );
        await era.printAndWait(`「单是隔着肌肤便已麻得受不住了……请停下吧。」`);
        await era.printAndWait(
          `话音未落，振动之杖便径直探入${target_name}湿润的秘处，骤然剧烈震颤起来。`,
        );
        await era.printAndWait(
          `「不行！里头震得太厉害了……求您先关掉它！」`,
        );
      } else {
        await era.printAndWait(
          `「别再往里按压了！这种震动实在令人难以忍受！」`,
        );
      }
      // CFLAG:313  = 1（变量语义：CFLAG 族，313）
      kojo.振动杖 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.振动杖 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……魔杖刚一贴上来，腿心便已发软了。${heart(1)}」`);
        await era.printAndWait(
          `「果然，${sc()}这副身子唯有经受如此强烈的震颤${heart(1)}，才觉畅快淋漓。${heart(1)}${heart(1)}」`,
        );
        await era.printAndWait(
          `「快意一波接一波涌上来${heart(3)}……还请主人再重些欺负${sc()}吧。${heart(5)}」`,
        );
        // CFLAG:313  = 5（变量语义：CFLAG 族，313）
        kojo.振动杖 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.振动杖 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「请别这样反复折腾${sc()}了……唔，震得骨头都在发酥。」`,
        );
        await era.printAndWait(
          `${target_name}纤细的身躯在振动之杖带起的狂潮下难以自控地轻颤。`,
        );
        await era.printAndWait(
          `「${heart(1)} 实在受不住了……再这样下去，我真要彻底失态了。${heart(3)}」`,
        );
        // CFLAG:313  = 4（变量语义：CFLAG 族，313）
        kojo.振动杖 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (kojo.振动杖 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「恳请您手下留情……再这样震下去，${sc()}真的快支撑不住了。${heart(1)}」`,
        );
        await era.printAndWait(
          `「求您停手吧……这股震动实在太磨人了。${heart(1)}」`,
        );
        // CFLAG:313  = 3（变量语义：CFLAG 族，313）
        kojo.振动杖 = 3;
      } else if (kojo.振动杖 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「请放过${sc()}吧……把那东西死死按在那里，神智都要被震乱了！」`,
        );
        // CFLAG:313  = 2（变量语义：CFLAG 族，313）
        kojo.振动杖 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 13 && era.get(`tequip:${target}:13`)) {
    if (kojo.肛门虫 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「后庭正被冰凉滑腻的活物一点点撑开呢。${heart(1)}」`);
        await era.printAndWait(
          `「还请让这只乖巧的小东西，好好伺候${sc()}贪欢的后庭吧。${heart(3)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「${sc()}的身后正被一点点撑开……唔，这种饱胀感实在太羞人了。」`,
        );
        await era.printAndWait(
          `「请您怜惜些，莫要这般折腾那处。」`,
        );
      } else {
        await era.printAndWait(
          `「住手！身后怎么会有异物钻进来……这种古怪的胀痛，快拿出去！」`,
        );
      }
      // CFLAG:TARGET:314  = 1（变量语义：CFLAG 族，TARGET:314）
      kojo.肛门虫 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.肛门虫 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔！后庭深处被它顶得又酸又麻，实在妙不可言。${heart(5)}」`);
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「它在里头蜿蜒钻动着……每蹭过一处褶皱，便教人浑身过电般发颤。${heart(1)}」`,
        );
        await era.printAndWait(
          `「竟沉溺在卑劣魔虫对后庭的掘弄里……${sc()}的脑海早已一片空白了。${heart(3)}」`,
        );
        // CFLAG:314  = 7（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.肛门虫 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……整只魔虫都彻底没入后庭深处了呢。${heart(1)}」`,
        );
        await era.printAndWait(
          `「它在肠壁里欢快地扭动翻滚着，实在教人坐立难安。${heart(1)}」`,
        );
        await era.printAndWait(
          `「主人，${sc()}快要承受不住了……身后那里正止不住地发抖！」`,
        );
        // CFLAG:314  = 6（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.肛门虫 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「请别这样盯着看……魔王大人，把视线移开吧。」`,
        );
        await era.printAndWait(
          `「若是让您瞧见连身后那种不洁之处都如此贪欢，${sc()}当真要羞愧得无地自容了。」`,
        );
        await era.printAndWait(
          `钻入${target_name}后庭深处的肛门虫正变幻着姿态，在内壁间细密蠕动。`,
        );
        await era.printAndWait(
          `「唔……别再往里钻了，身后那里快变得不像话了！」`,
        );
        // CFLAG:314  = 5（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.肛门虫 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「魔虫正在身后深处缓缓蠕动……唔，异物感清晰得教人心慌。」`,
        );
        await era.printAndWait(
          `潜伏在${target_name}后庭深处的肛门虫正肆意曲张着身躯。`,
        );
        await era.printAndWait(
          `「怎会如此……连这种地方竟也泛起了快意。${heart(1)}」`,
        );
        // CFLAG:314  = 4（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.肛门虫 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……身后那等污秽之处，竟会生出如此鲜明的酥麻感。」`,
        );
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「这定是魔王施下的某种邪术……否则${sc()}绝不可能变成这副模样。」`,
        );
        await era.printAndWait(
          `「请快让它停下！再这样掘弄下去，我实在撑不住了！」`,
        );
        // CFLAG:314  = 3（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 3;
      } else if (kojo.肛门虫 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「如此卑劣的折辱……我绝不会饶恕你！唔！」`,
        );
        await era.printAndWait(
          `深藏在${target_name}体内的肛门虫欢快地扭动着，肆意亵渎她的后庭。`,
        );
        // CFLAG:314  = 2（变量语义：CFLAG 族，314）
        kojo.肛门虫 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 13 &&
    ((era.get(`tequip:${target}:13`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.肛门虫着脱 < 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「唔……这就取出来了吗？${heart(1)}」`);
      await era.printAndWait(`${target_name}轻蹙眉尖，泄出一声不满的叹息。`);
      await era.printAndWait(
        `「${sc()}的后庭……一下子空落落的，教人怎么静得下心呢。${heart(1)}」`,
      );
      // CFLAG:374  = 4（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 4;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.肛门虫着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「身后那处……竟会生出这般陌生的舒畅，实在有失体统……」`);
      // CFLAG:374  = 3（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 3;
    } else if (
      era.get(`abl:${target}:3`) >= 3 &&
      (kojo.肛门虫着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「唔……方才那样，其实还算……请再继续些吧。」`);
      // CFLAG:374  = 2（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 2;
    } else if (kojo.肛门虫着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「好、好生难受……总算结束了。」`);
      // CFLAG:374  = 1（变量语义：CFLAG 族，374）
      kojo.肛门虫着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 14 && era.get(`tequip:${target}:14`)) {
    if (kojo.阴蒂夹 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「竟用这等器具夹住最敏感的地方，教人连站都站不稳了呢。${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${maybe_opener('gaze', target, 0.15)}「不、不行……那里被吸得太紧了，唔……请轻一些！」`,
        );
      } else {
        await era.printAndWait(
          `「以为凭这等器物就能令${sc()}屈服吗……唔！吸、吸得太紧了，快拿开！」`,
        );
      }
      // CFLAG:315  = 1（变量语义：CFLAG 族，315）
      kojo.阴蒂夹 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.阴蒂夹 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「这般细密的震颤夹在前端，叫人怎么维持仪态呢。${heart(1)}」`,
        );
        await era.printAndWait(
          `「既然戴上了，便请您更尽兴地欺负这处不知廉耻的地方吧。${heart(1)}」`,
        );
        // CFLAG:315  = 4（变量语义：CFLAG 族，315）
        kojo.阴蒂夹 = 4;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.阴蒂夹 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「大人……那里被吸住不放，连喘口气的空隙都没有了。」`,
        );
        await era.printAndWait(`「思绪全乱了……请别这样盯着我失态的模样。」`);
        // CFLAG:315  = 3（变量语义：CFLAG 族，315）
        kojo.阴蒂夹 = 3;
      } else if (kojo.阴蒂夹 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不、不行……这震动太过了，快停下来……」`);
        // CFLAG:315  = 2（变量语义：CFLAG 族，315）
        kojo.阴蒂夹 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 14 &&
    ((era.get(`tequip:${target}:14`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.阴蒂夹着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「这就取下来了吗？${sc()}还远未尽兴呢，接下来请用主人的手来抚慰吧。${heart(1)}」`,
      );
      // CFLAG:375  = 3（变量语义：CFLAG 族，375）
      kojo.阴蒂夹着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.阴蒂夹着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「唔……${sc()}的腿都软了，怕是站不稳了呢。」`);
      // CFLAG:375  = 2（变量语义：CFLAG 族，375）
      kojo.阴蒂夹着脱 = 2;
    } else if (kojo.阴蒂夹着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「……总算拿掉了。请容我平复片刻。」`);
      // CFLAG:375  = 1（变量语义：CFLAG 族，375）
      kojo.阴蒂夹着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 15 && era.get(`tequip:${target}:15`)) {
    if (kojo.乳头夹 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「胸前这两处早就在盼着主人的管教了，请不必手下留情。${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「大人，胸口那处实在受不住这般挟弄……请手下留情吧。${heart(1)}」`);
      } else {
        await era.printAndWait(`「请住手！这等器具怎能夹在那种地方！」`);
        await era.printAndWait(`「胸、胸前都发胀发烫了……快拿开！」`);
      }
      // CFLAG:316  = 1（变量语义：CFLAG 族，316）
      kojo.乳头夹 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.乳头夹 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「请把胸前夹得更紧些吧，主人的这份偏爱，${sc()}甘之如饴。${heart(1)}」`);
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「唔……胸口又麻又胀，教人舒畅得快要说不出话了呢。${heart(1)}」`);
        // CFLAG:316  = 4（变量语义：CFLAG 族，316）
        kojo.乳头夹 = 4;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.乳头夹 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「大人……请别再这样欺负胸前了，连呼吸都跟不上了。${heart(1)}」`);
        await era.printAndWait(
          `「胸口一抽一抽地发紧……唔，实在撑不住了。${heart(1)}」`,
        );
        // CFLAG:316  = 3（变量语义：CFLAG 族，316）
        kojo.乳头夹 = 3;
      } else if (kojo.乳头夹 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「明明说了不可以……唔、连衣襟都顾不上了，快停下！」`);
        // CFLAG:316  = 2（变量语义：CFLAG 族，316）
        kojo.乳头夹 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 15 &&
    ((era.get(`tequip:${target}:15`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.乳头夹着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「您看，胸前都被您夹得红肿挺立，真是不成体统呢。${heart(1)}」`,
      );
      // CFLAG:376  = 3（变量语义：CFLAG 族，376）
      kojo.乳头夹着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.乳头夹着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「取下来之后，胸口反倒发空发痒，真教人难为情。」`);
      // CFLAG:376  = 2（变量语义：CFLAG 族，376）
      kojo.乳头夹着脱 = 2;
    } else if (kojo.乳头夹着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「胸前火辣辣的……方才的感觉还没散去。」`);
      // CFLAG:376  = 1（变量语义：CFLAG 族，376）
      kojo.乳头夹着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 16 && era.get(`tequip:${target}:16`)) {
    if (kojo.榨乳器 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「竟涌出这么多乳汁……连我自己都觉得有失仪态呢。${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}胸前的乳汁接连不断地涌出，转眼间便盛满了奶罐。`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「怎么会流出这么多……在大人面前这般模样，实在难为情呢。${heart(1)}」`,
        );
        await era.printAndWait(
          `浓白的乳汁自${target_name}胸前缓缓渗出，一点点蓄进了奶罐。`,
        );
      } else {
        await era.printAndWait(
          `「请住手……这本该是留给孩儿的，怎能用这等器具强行抽取！」`,
        );
        await era.printAndWait(
          `乳汁顺着管口自${target_name}胸前渗出，缓缓流入了奶罐。`,
        );
      }
      // CFLAG:317  = 1（变量语义：CFLAG 族，317）
      kojo.榨乳器 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.榨乳器 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「被抽空胸口竟会这般舒畅……若是为了主人，往后怀胎多少次都无妨呢。${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}双颊泛红，胸前的乳汁源源不断地涌入罐中，很快便积了满满一瓶。`,
        );
        // CFLAG:317  = 4（变量语义：CFLAG 族，317）
        kojo.榨乳器 = 4;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.榨乳器 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「大人……又涌出好多，胸口麻酥酥的，实在忍耐不住了。${heart(1)}」`,
        );
        await era.printAndWait(
          `浓厚的乳汁从${target_name}胸前不断渗出，渐渐盛满了玻璃罐。`,
        );
        // CFLAG:317  = 3（变量语义：CFLAG 族，317）
        kojo.榨乳器 = 3;
      } else if (kojo.榨乳器 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「不要再抽了……这是留给孩子的，请您保留起码的体面！」`,
        );
        await era.printAndWait(
          `${target_name}咬紧下唇，任由乳汁一点点被抽进奶罐里。`,
        );
        // CFLAG:317  = 2（变量语义：CFLAG 族，317）
        kojo.榨乳器 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 16 &&
    ((era.get(`tequip:${target}:16`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.榨乳器着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「只尝一口便好……能请您赏赐${target_name}一点吗？」`,
      );
      // CFLAG:377  = 3（变量语义：CFLAG 族，377）
      kojo.榨乳器着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.榨乳器着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「若大人不嫌弃，哪怕只品尝一口也无妨，请您试试吧。」`,
      );
      // CFLAG:377  = 2（变量语义：CFLAG 族，377）
      kojo.榨乳器着脱 = 2;
    } else if (kojo.榨乳器着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「……竟被抽出了这么多，实在令人难堪。」`);
      // CFLAG:377  = 1（变量语义：CFLAG 族，377）
      kojo.榨乳器着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 19 && era.get(`tequip:${target}:19`)) {
    if (kojo.肛珠 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「唔……一粒接一粒滑进去了呢。${heart(1)}」`);
        await era.printAndWait(`「圆珠抵着深处缓缓推进，教人浑身都发麻了呢。${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「大人又要折腾身后这处了吗……唔，请慢一些。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「那种地方怎能塞进这种东西……住手，太失礼了！」`,
        );
      }
      // CFLAG:TARGET:320  = 1（变量语义：CFLAG 族，TARGET:320）
      kojo.肛珠 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.肛珠 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……又添了一颗进来呢。${heart(1)}」`);
        await era.printAndWait(`「后庭里已经吞进了这么多颗圆珠，沉甸甸的呢。${heart(1)}」`);
        await era.printAndWait(
          `「它们在里面轻轻滚动着……${heart(1)}，${sc()}的腰都要直不起来了呢。${heart(1)}」`,
        );
        // CFLAG:320  = 7（变量语义：CFLAG 族，320）
        kojo.肛珠 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.肛珠 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「圆珠一颗颗滑进去，后庭胀得满满当当的呢。${heart(1)}」`);
        await era.printAndWait(
          `「每动一下便在里头轻碾着，实在教人受不住呢。${heart(1)}」`,
        );
        // CFLAG:320  = 6（变量语义：CFLAG 族，320）
        kojo.肛珠 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.肛珠 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「身后这处被摆弄成这样，竟还觉得欢喜，真不像话呢。」`);
        await era.printAndWait(
          `「魔王大人，即便${target_name}早已沉溺于这般失态的嗜好，也请容我继续留在您身旁吧。${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}轻晃着露出体外的拉珠末端，向${master_name}投去温顺而讨好的目光。`,
        );
        // CFLAG:320  = 5（变量语义：CFLAG 族，320）
        kojo.肛珠 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.肛珠 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「大人又要欺负身后了吗……唔，请动作轻缓些。${heart(1)}」`,
        );
        await era.printAndWait(`「大人真是坏心眼……这般摆弄身后，叫人怎么站得住呢。」`);
        // CFLAG:320  = 4（变量语义：CFLAG 族，320）
        kojo.肛珠 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.肛珠 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……怎么会这样，小腹深处一抽一抽地发紧……」`,
        );
        // CFLAG:320  = 3（变量语义：CFLAG 族，320）
        kojo.肛珠 = 3;
      } else if (kojo.肛珠 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「好胀、好难受……腹中沉甸甸的，快取出来……」`);
        // CFLAG:320  = 2（变量语义：CFLAG 族，320）
        kojo.肛珠 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 19 &&
    ((era.get(`tequip:${target}:19`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.肛珠着脱 < 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「唔……拉珠抽出来时，后庭都跟着外翻发酸了呢。${heart(3)}」`);
      // CFLAG:379  = 4（变量语义：CFLAG 族，379）
      kojo.肛珠着脱 = 4;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.肛珠着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「若大人还不尽兴，请再多怜爱身后这处吧。${heart(1)}」`,
      );
      // CFLAG:379  = 3（变量语义：CFLAG 族，379）
      kojo.肛珠着脱 = 3;
    } else if (
      era.get(`abl:${target}:3`) >= 3 &&
      (kojo.肛珠着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「唔……不行，身后被这般反复摩擦，快要撑不住了……」`,
      );
      // CFLAG:379  = 2（变量语义：CFLAG 族，379）
      kojo.肛珠着脱 = 2;
    } else if (kojo.肛珠着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「……总算取出来了。请容我缓一缓……」`);
      // CFLAG:379  = 1（变量语义：CFLAG 族，379）
      kojo.肛珠着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 20) {
    if (kojo.正常位 === 0) {
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:76`) === 1) {
          if (era.get(`talent:${target}:314`) === 7) {
            await era.printAndWait(
              `「主人，万分感谢您肯亲自贯穿这具堕落精灵的处子之身，${sc()}不胜荣幸。${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}眼角滑落泪珠，却主动伸臂环住了${player_name}的脖颈。`,
            );
            await era.printAndWait(
              `「唔……明明是头一回，${sc()}却立刻因主人的贯入而欢愉起来，真是失态呢。${heart(1)}」`,
            );
            await era.printAndWait(
              `「主人那里滚烫得惊人……只是刚探入深处，思绪便全乱了呢。${heart(3)}」`,
            );
            await era.printAndWait(
              `「${heart(1)}请就这样留在深处，为这具不知廉耻的身子刻下主人的印记吧。」`,
            );
            await era.printAndWait(
              `${target_name}像是唯恐${player_name}抽身离去一般，用双腿紧紧缠住了${player_name}的腰际。`,
            );
          } else {
            if (era.get(`talent:${target}:317`) === 4) {
              await era.printAndWait(
                `「终于……终于能以这具身子迎接主人了呢。${heart(1)}」`,
              );
              await era.printAndWait(
                `「真是满心欢喜……若您能更早些占有${target_name}，那便再好不过了。${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}强忍着破瓜的刺痛，语调依旧柔顺而笃定。`,
              );
              await era.printAndWait(
                `「请不必顾忌，再猛烈些占有我吧，${heart(1)}让${target_name}彻彻底底归属于主人。${heart(3)}」`,
              );
              await era.printAndWait(
                `${target_name}的脑海里，已再也浮现不出故乡恋人的模样。`,
              );
            } else {
              await era.printAndWait(
                `「唔……终于等到主人赐予这一刻了呢。${heart(1)}」`,
              );
              await era.printAndWait(
                `「主人，${target_name}这具初次承欢的身子，滋味可还合您心意？」`,
              );
              await era.printAndWait(
                `「${sc()}才刚接纳您，身子便已经颤得快要攀上顶峰了呢。${heart(3)}」`,
              );
              await era.printAndWait(
                `${target_name}虽在暗自忍耐着初次撕裂的痛楚，眉眼间却尽是甘愿。`,
              );
            }
          }
        } else if (era.get(`talent:${target}:85`) === 1) {
          if (era.get(`talent:${target}:314`) === 1) {
            await era.printAndWait(
              `「能与魔王大人如此相拥结合……唔，实在教人既羞赧又安心。${heart(1)}」`,
            );
            await era.printAndWait(
              `${maybe_opener('cheek', target, 0.15)}「${sc()}不要紧的……请大人随自己的心意行动便是，唔……」`,
            );
            await era.printAndWait(
              `${target_name}眼眶噙泪、强忍着痛楚，却仍用力抱紧了${player_name}。`,
            );
            await era.printAndWait(
              `「这点痛楚算不得什么……请快些让${scf()}、让${sc()}真正成为大人您的人吧。${heart(3)}」`,
            );
            await era.printAndWait(
              `${target_name}修长的双耳红得透亮，闭目将自己完全托付给了${player_name}。`,
            );
          } else {
            if (era.get(`talent:${target}:317`) === 4) {
              await era.printAndWait(
                `「好深……唔，能清清楚楚感受到大人您就在${sc()}体内。${heart(1)}」`,
              );
              await era.printAndWait(
                `${player_name}贯穿了${target_name}的处子之身，痛楚令她无意识地在${player_name}背上抓出几道红痕。`,
              );
              await era.printAndWait(
                `「${heart(1)}唔……${heart(1)}里头又胀又烫，连话都快说不连贯了呢。${heart(1)}」`,
              );
              await era.printAndWait(
                `「如此一来，${sc()}便是大人您的人了……往后绝不离开您半步，请再深一些吧。${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}心头掠过某个旧人的影子，转眼便消散得无影无踪。`,
              );
            } else {
              await era.printAndWait(`「唔……请进吧，大人。${heart(1)}」`);
              await era.printAndWait(
                `「${scf()}、${sc()}撑得住的……请不必客气，像平日那般占有${sc()}便是……唔！」`,
              );
              await era.printAndWait(
                `${player_name}毫不迟疑地挺身而入，径直破开了${target_name}的初夜。`,
              );
              await era.printAndWait(
                `「这样……${sc()}便彻底归属大人您了呢。${heart(1)}」`,
              );
            }
          }
        } else {
          if (era.get(`talent:${target}:317`) === 4) {
            await era.printAndWait(
              `「请住手……${sc()}还有重要的人在等我，不可以夺走我的清白……唔！」`,
            );
            await era.printAndWait(
              `${player_name}无视了${target_name}的哀求，径直夺去了她的处子之身。`,
            );
            await era.printAndWait(
              `「已经……再无颜面去见那个人了……呜……」`,
            );
            await era.printAndWait(
              `听着${target_name}压抑的啜泣，${player_name}依旧没有停下动作。`,
            );
          } else {
            await era.printAndWait(
              `「那东西……真的顶进${sc()}体内了……」`,
            );
            await era.printAndWait(
              `「请、请先停一下……还太疼了，不要突然动起来……唔！」`,
            );
          }
        }
      } else {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「请更用力地贯穿${sc()}的深处吧，主人。${heart(1)}」`,
          );
          await era.printAndWait(`「果然，像这样正面被填满，才最教人安心呢。${heart(3)}」`);
          await era.printAndWait(
            `${target_name}主动环抱住${player_name}，从唇间漏出轻软的喘息。`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「像这样与大人正面相拥……心里踏实又欢喜呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「大人，忽然这般急切的话……唔，身子快跟不上了。${heart(1)}」`,
          );
        } else if (has_body_gap(target, 20)) {
          await era.printAndWait(
            `「外围早已被你撩拨得失了分寸，如今正面相向、直抵此处，我仍不会任你肆意轻慢……请克制些！」`,
          );
          await era.printAndWait(
            `${target_name}强撑着端庄神色直视你的双眼，微颤的腰肢却早已泄露出双腿的发软。`,
          );
        } else {
          await era.printAndWait(
            `「男人皆是这般行事的吗……唔，请适可而止。」`,
          );
        }
      }
      // CFLAG:321  = 1（变量语义：CFLAG 族，321）
      kojo.正常位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.正常位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「请不必怜惜，再深、再重地占有我吧。${heart(1)}」`);
          await era.printAndWait(
            `「就这样尽数倾泻在最深处吧……请带${sc()}一同攀上顶峰。${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}接连发出沉醉的低喘，平日里端庄自持的神态已荡然无存。`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「唔……正面交欢竟这般美妙，${heart(1)}请您再多疼爱深处一些吧。${heart(1)}」`,
          );
          await era.printAndWait(
            `「请把您的种子赐予我吧，${heart(1)}好想被滚烫的白浊灌满……请全部留给${sc()}吧。${heart(1)}」`,
          );
          await era.printAndWait(`${target_name}彻底卸下矜持，顺着顶弄不断发出柔媚的吟哦。`);
        } else {
          await era.printAndWait(`「好舒畅……连指尖都在发麻呢。${heart(1)}」`);
          await era.printAndWait(`「能与主人如此紧密契合，真是无上的欢愉呢。${heart(3)}」`);
          await era.printAndWait(
            `动情至深的${target_name}探出舌尖，轻柔地舔过${player_name}的脸颊。`,
          );
          await era.printAndWait(
            `「${heart(1)}请往${sc()}的深处，${heart(1)}尽情播下您的种子吧，${heart(1)}一滴也别留。${heart(1)}」`,
          );
        }
        // CFLAG:321  = 6（变量语义：CFLAG 族，321）
        kojo.正常位 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.正常位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `${target_name}双臂紧紧环住${player_name}，顺着体内的充实感低声娇喘。`,
          );
          await era.printAndWait(
            `「心悦您……真的很心悦大人您，${heart(1)}所以，请再热烈些疼爱${sc()}吧。${heart(1)}」`,
          );
          await era.printAndWait(
            `「就是那里……好舒畅，请让${sc()}这具身子更彻底地属于${player_name}大人吧。${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「竟然顶得这样深……唔，连小腹都在跟着发颤呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「${sc()}的里头，怕是早已牢牢记住大人您的形状了呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `${player_name}每次挺身撞击最深处，${target_name}都会从唇畔溢出一声细软的轻吟。`,
          );
        } else {
          await era.printAndWait(
            `「${player_name}大人……可以再抱紧一些吗？」`,
          );
          await era.printAndWait(
            `「只要这样贴在大人怀里，心里便又暖又满……唔，实在太舒畅了。${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}伸出双臂温柔地回抱住${player_name}，神情舒展地低声呻吟。`,
          );
        }
        // CFLAG:321  = 5（变量语义：CFLAG 族，321）
        kojo.正常位 = 5;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (kojo.正常位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……还要将双腿张得更开吗……实在太难为情了！」`,
        );
        await era.printAndWait(
          `「太深了……顶到最里头了，请慢一些！」`,
        );
        await era.printAndWait(`${target_name}紧咬下唇，仍止不住从喉间溢出零碎的呻吟。`);
        // CFLAG:321  = 4（变量语义：CFLAG 族，321）
        kojo.正常位 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (kojo.正常位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「竟要我把腿张开成这样……唔，太失礼了！」`,
        );
        await era.printAndWait(`「不行……再这般顶下去，我真的会撑不住的……」`);
        // CFLAG:321  = 3（变量语义：CFLAG 族，321）
        kojo.正常位 = 3;
      } else if (kojo.正常位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「若你再敢放肆下去……我绝不会轻饶于你。」`,
        );
        // CFLAG:321  = 2（变量语义：CFLAG 族，321）
        kojo.正常位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 21) {
    if (kojo.背后位 === 0) {
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:76`) === 1) {
          if (era.get(`talent:${target}:314`) === 7) {
            await era.printAndWait(
              `${target_name}主动伏低上身、高高抬起腰臀，向${player_name}发出无声的邀约。`,
            );
            await era.printAndWait(
              `「请吧，主人……请尽情品尝这名堕落精灵的处子之身吧。${heart(3)}」`,
            );
            await era.printAndWait(
              `「这具渴望您已久的身子，早已做好了沉坠的准备……请快些占有我吧。${heart(1)}」`,
            );
            await era.printAndWait(`「虽说从背后被贯穿实在有失体统，但主人的赏赐，我悉数领受了呢。${heart(1)}」`);
            await era.printAndWait(
              `${maybe_opener('shoulder', target, 0.15)}「拜、拜托了……一直保持这个姿势不动，实在教人羞窘难当。」`,
            );
            await era.printAndWait(
              `见${target_name}因被晾着而眼眶泛红，兴致大起的${player_name}一把扣住她的腰际，毫不迟疑地挺身贯入。`,
            );
            await era.printAndWait(
              `「唔！竟、竟如此突然……${heart(1)}太深了，连腰都塌下去了呢。${heart(5)}」`,
            );
          } else {
            if (era.get(`talent:${target}:317`) === 4) {
              await era.printAndWait(
                `${target_name}用双手轻轻分开身后，主动向${player_name}展露隐秘之处。`,
              );
              await era.printAndWait(
                `「主人可看清了？${sc()}这层尚未破开的薄障，正是为了等待您亲手刺穿而留存至今的呢。${heart(1)}」`,
              );
              await era.printAndWait(
                `「连旧日情人都未曾触碰过的${sc()}的花穴，此刻正一抽一抽地盼着主人临幸呢。${heart(1)}请快些吧。${heart(1)}」`,
              );
              await era.printAndWait(
                `听着${target_name}大胆的邀约，${player_name}扣紧她的腰身，毫不留情地挺身蹂躏起来。`,
              );
              await era.printAndWait(
                `「主人的……${heart(1)}滚烫地抵进来了，${heart(1)}直直撞进最深处了呢，${heart(1)}唔……实在太满太胀了。${heart(5)}」`,
              );
              await era.printAndWait(
                `${target_name}心底彻底没了故乡恋人的位置。`,
              );
            } else {
              await era.printAndWait(
                `${target_name}反手分开臀瓣，顺从地将自己呈现在${player_name}眼前。`,
              );
              await era.printAndWait(
                `「主人可看清了？${sc()}这层处子之障，正是为了等待您亲手贯穿而留下的呢。${heart(1)}」`,
              );
              await era.printAndWait(
                `「请、请别凑那么近细看……${scf()}、${sc()}光是承受您的视线，便快要站不稳了呢。${heart(1)}」`,
              );
              await era.printAndWait(
                `见${target_name}单是被注视便颤抖不已，${player_name}兴致盎然地扣住她的腰肢，径直挺身没入。`,
              );
              await era.printAndWait(
                `「唔……进来了！${heart(1)}竟直接顶到最深处了，${heart(1)}连呼吸都要停住了呢。${heart(5)}」`,
              );
            }
          }
        } else if (era.get(`talent:${target}:85`) === 1) {
          if (era.get(`talent:${target}:314`) === 1) {
            await era.printAndWait(
              `「大人想从背后占有${sc()}吗？${heart(1)}」`,
            );
            await era.printAndWait(
              `「我明白了……无论何种姿态，${sc()}都愿成为大人您的人。${heart(3)}」`,
            );
            await era.printAndWait(
              `${player_name}扣住${target_name}纤细的腰身，径直挺腰贯入深处。`,
            );
            await era.printAndWait(
              `「进来了……${sc()}终于真真正正成了魔王大人的人……唔！」`,
            );
            await era.printAndWait(
              `${target_name}修长的双耳轻轻颤动，唇间漏出既痛且喜的低喘。`,
            );
          } else {
            if (era.get(`talent:${target}:317`) === 4) {
              await era.printAndWait(
                `「如此羞人的姿态，我从未在那个人面前展露过呢。${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}眉眼含羞，却仍顺从地轻晃腰臀，迎向${player_name}。`,
              );
              await era.printAndWait(
                `「这副模样往后也只给大人看……请您亲手收下${scf()}、收下${sc()}的贞洁吧。${heart(1)}」`,
              );
              await era.printAndWait(
                `${player_name}刚一扣住腰际，${target_name}便逸出一声期盼已久的甜软轻吟。`,
              );
              await era.printAndWait(
                `「是的……${heart(1)}这是让${sc()}真正归属于大人您的重要仪式呢。${heart(1)}」`,
              );
              await era.printAndWait(
                `「${heart(1)}好烫……${heart(1)}直直抵进深处了，唔，请再抱紧我些。${heart(1)}」`,
              );
            } else {
              await era.printAndWait(
                `「用这般失礼的姿势……实在太难为情了呢。」`,
              );
              await era.printAndWait(
                `${target_name}嘴上虽说着羞窘，腰身却已顺从地向后迎合。`,
              );
              await era.printAndWait(
                `「请快些吧……请把${sc()}变成大人您的人！」`,
              );
              await era.printAndWait(
                `腰际刚被${player_name}扣住，${target_name}便轻喘出声，静静等候着占有。`,
              );
              era.print('');
              await era.printAndWait(
                `「顶到最深处了……唔，好烫、好胀，浑身都在发颤！」`,
              );
            }
          }
        } else {
          if (era.get(`talent:${target}:317`) === 4) {
            await era.printAndWait(
              `「请手下留情……${sc()}还有心上人，绝不能在这里失身……唔，住手！」`,
            );
            await era.printAndWait(
              `${player_name}将${target_name}按倒在榻，从背后毫不留情地夺走了她的初夜。`,
            );
            await era.printAndWait(
              `「怎么会……怎么会变成这样……唔！」`,
            );
            await era.printAndWait(
              `${player_name}听着${target_name}压抑的哭声，动作丝毫未停。`,
            );
          } else {
            await era.printAndWait(
              `「这般伏低身子的姿态……实在太过屈辱，快放开我！」`,
            );
            await era.printAndWait(
              `「${scf()}、${sc()}……这明明是我的第一次……」`,
            );
            await era.printAndWait(
              `${player_name}按住${target_name}的肩背将她压低，毫不留情地挺腰抽送起来。`,
            );
          }
        }
      } else {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「请快些进来吧，主人，${sc()}已经等不及了呢。${heart(1)}」`);
          await era.printAndWait(
            `「哪怕像豢养的爱宠那般从背后占有${target_name}，也无妨呢。${heart(3)}」`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「大人就这般偏爱从背后观赏吗？」`);
          await era.printAndWait(
            `「既然是大人所愿，请吧……就这样从后面占有我便是。${heart(1)}」`,
          );
        } else if (has_body_gap(target, 21)) {
          await era.printAndWait(
            `「别处已被你折腾得浑身无力，如今还要按着我从背后强行进入吗……如此失礼的姿态，实在令人难堪！」`,
          );
          await era.printAndWait(
            `${target_name}伏低身子竭力稳住声线，双手攥紧身下软垫，仍难掩腿根止不住的轻颤。`,
          );
        } else {
          await era.printAndWait(
            `「像畜生一样从背后强行侵犯……何等粗鄙失礼！唔……」`,
          );
          await era.printAndWait(
            `${player_name}按低${target_name}的肩背，毫不留情地扣着腰肢冲撞起来。`,
          );
        }
      }
      // CFLAG:322  = 1（变量语义：CFLAG 族，322）
      kojo.背后位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.背后位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (era.get(`tequip:${target}:44`) === 1) {
          if (rand_n(2) === 0) {
            await era.printAndWait(
              `「双手被缚住反倒更添几分躁动呢……请尽情惩戒${target_name}这具贪欢的身子吧。${heart(1)}」`,
            );
          } else {
            await era.printAndWait(
              `${maybe_opener('breath', target, 0.15)}「${target_name}最欢喜被束缚着任由主人占有……欢喜得连话都快说不周全了呢。${heart(1)}」`,
            );
          }
          if (rand_n(3) === 0) {
            await era.printAndWait(`「请、请再粗暴些也无妨，主人。${heart(1)}」`);
          } else if (rand_n(2) === 0) {
            await era.printAndWait(
              `「${heart(1)}就是这般深重地撞击……实在教人欲罢不能呢。${heart(3)}」`,
            );
          } else {
            await era.printAndWait(
              `「${sc()}早已甘愿沦为专供主人泄欲的玩物了，请尽情享用吧。${heart(3)}」`,
            );
          }
        } else {
          if (rand_n(3) === 0) {
            await era.printAndWait(
              `「抛开一切礼数、如野兽般从背后交合，竟这般痛快呢。${heart(1)}」`,
            );
            await era.printAndWait(`「请再重些……请更深地贯入那里吧。${heart(3)}」`);
            await era.printAndWait(
              `${target_name}随着撞击连连娇喘，往日谨守礼数的端庄模样早已不见踪影。`,
            );
          } else if (rand_n(2) === 0) {
            await era.printAndWait(
              `「${heart(1)}能这样被主人从背后肆意占有，真是满心欢喜呢。${heart(1)}」`,
            );
            await era.printAndWait(
              `「每当被您这般贯入，${sc()}便觉得自己生来便是为了承接主人的宠爱呢。${heart(1)}」`,
            );
          } else {
            await era.printAndWait(
              `${maybe_opener('breath', target, 0.15)}「请不必客气，尽情享用${target_name}这具失了矜持的身子吧。${heart(1)}」`,
            );
            await era.printAndWait(`「唔……又顶到最敏感的那一点了呢。${heart(1)}」`);
            await era.printAndWait(
              `「像野兽般不顾仪态地交欢，${heart(1)}竟教人如此沉醉呢。${heart(3)}」`,
            );
          }
        }
        // CFLAG:322  = 6（变量语义：CFLAG 族，322）
        kojo.背后位 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.背后位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「虽说早就答应由大人随心处置……」`,
          );
          await era.printAndWait(
            `「可从背后这般急切地顶弄……${heart(1)}实在教人招架不住呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「请……再多疼爱我一会儿吧，大人。${heart(3)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「唔……太深了，腰都快挺不直了！」`);
          await era.printAndWait(
            `「请再尽兴些吧，${heart(1)}就这样把种子留在深处，让${sc()}怀上您的孩子也无妨呢。${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……大人按得太紧了。${heart(1)}」`);
          await era.printAndWait(
            `「从背后被这般占有，心里竟生出欢喜……真是羞煞人了。${heart(1)}」`,
          );
          await era.printAndWait(`「${sc()}的双腿都在打颤，快要撑不住了呢。${heart(3)}」`);
        }
        // CFLAG:322  = 5（变量语义：CFLAG 族，322）
        kojo.背后位 = 5;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (kojo.背后位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「明明是如此屈辱失态的姿势……唔，怎么会……」`,
        );
        await era.printAndWait(
          `「身子竟自己迎合起来了……${scf()}、${sc()}实在撑不住了！」`,
        );
        // CFLAG:322  = 4（变量语义：CFLAG 族，322）
        kojo.背后位 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (kojo.背后位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「请、请您继续吧……${sc()}会乖乖承受的……唔！」`,
        );
        await era.printAndWait(`${target_name}咬着牙承受着背后的冲撞，眼角终究滑落了泪水。`);
        // CFLAG:322  = 3（变量语义：CFLAG 族，322）
        kojo.背后位 = 3;
      } else if (kojo.背后位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「让${sc()}摆出这般卑微的姿势……唔，你这无礼之徒！」`,
        );
        // CFLAG:322  = 2（变量语义：CFLAG 族，322）
        kojo.背后位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 22) {
    if (kojo.对面座位 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「面对面相拥着被您贯穿……这份失礼的荣幸，${sc()}当真要好好谢过主人呢。${heart(1)}」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「被大人这样温柔地抱在怀里交出初夜……多谢您珍重收下。${heart(3)}」`);
        } else {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「请、请别抱得这样紧……贴得如此之近还直视我的脸，叫人怎么开口！」`);
        }
      } else {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「请再向上顶深一些吧，主人。${heart(1)}」`,
          );
          await era.printAndWait(
            `「${sc()}的腰胯以下都软得使不上力了，全凭您托着呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}满脸沉醉，主动收紧双臂贴进你怀中。`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「心悦您……好喜欢大人您，唔……请再多亲吻我些。」`,
          );
          await era.printAndWait(
            `${target_name}双臂轻柔地环住${player_name}的脖颈，依恋地靠在肩头。`,
          );
          await era.printAndWait(
            `「能这样贴着胸口彼此相望，真是最令人安心的相爱姿态呢。${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「唔！从下方这样往上顶……不可以，实在太深了！」`,
          );
        }
      }
      // CFLAG:323  = 1（变量语义：CFLAG 族，323）
      kojo.对面座位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.对面座位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「请再往上顶重些吧，主人，那里正发痒呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「${sc()}的腰肢都酥软得动弹不得了，请您再抱紧些吧。${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}双颊酡红，毫不掩饰眼底的迷醉，柔顺地贴了上来。`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「${heart(1)}唔……${heart(1)}顶得这样准，真是太舒畅了呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「${sc()}的深处${heart(1)}被主人填得满满当当，连缝隙都不剩了呢。${heart(3)}」`,
          );
          await era.printAndWait(
            `${maybe_opener('shoulder', target, 0.15)}「恕我冒昧，请容${sc()}为主人献上一吻吧……唔。${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「腰身自己便摆动起来，实在停不下来了呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「${sc()}这处贪欢的花穴，本就是为了尽数吞纳主人而存在的呢，${heart(1)}您可还满意？」`,
          );
          await era.printAndWait(
            `「唔……真的快要承受不住这股酥麻了呢。」`,
          );
        }
        // CFLAG:323  = 6（变量语义：CFLAG 族，323）
        kojo.对面座位 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.对面座位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「唔……还想要大人更多的亲吻呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「不行……难得${sc()}想好好侍奉您，被您这样一顶，腰都软了呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「别、别再从下面往上撞了……唔，声音都要漏出来了。」`,
          );
          await era.printAndWait(
            `${target_name}轻摆腰肢，每当深处被顶中，眉眼便染上掩不住的迷离。`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「${sc()}会自己好好摆动腰身的，请大人安心交予${sc()}便是。${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}轻抿唇角，缓缓前后摆动起腰身。`,
          );
          await era.printAndWait(
            `「请用力抱紧${sc()}吧，让我真切感受到您就在怀里。${heart(3)}」`,
          );
        } else {
          await era.printAndWait(`「好喜欢您……大人，请再吻我一下吧。」`);
          await era.printAndWait(
            `${target_name}双臂柔柔地勾住${player_name}的颈项，难得卸下矜持撒起娇来。`,
          );
          await era.printAndWait(`「这样彼此紧贴着，真是再亲密不过的姿态了呢。${heart(3)}」`);
        }
        // CFLAG:323  = 5（变量语义：CFLAG 族，323）
        kojo.对面座位 = 5;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (kojo.对面座位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「不、不要……怎么腰自己就动起来了……好、好的，我会抱紧大人您的……」`,
        );
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「唔……好生奇怪，深处竟一阵阵发麻发软……」`,
        );
        await era.printAndWait(`「不行……腰快撑不住了，请停一停！」`);
        // CFLAG:323  = 4（变量语义：CFLAG 族，323）
        kojo.对面座位 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (kojo.对面座位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「是的……我会依言自己起伏的，请、请别再从下面往上顶了……」`,
        );
        await era.printAndWait(`「唔……请慢些，腰间实在撑不住了……」`);
        // CFLAG:323  = 3（变量语义：CFLAG 族，323）
        kojo.对面座位 = 3;
      } else if (kojo.对面座位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「这般坐着进得太深了……请、请别再动了！」`,
        );
        // CFLAG:323  = 2（变量语义：CFLAG 族，323）
        kojo.对面座位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 23) {
    if (kojo.背面座位 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「从背后被您拥着贯穿……这份羞耻与欢愉，我都会好好领受呢。${heart(1)}」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「原来被心仪之人从背后环抱着交出初夜，是这般安心的感觉呢……多谢大人收下。${heart(1)}」`);
        } else {
          await era.printAndWait(`「请、请别从背后这样抱紧我……全身上下都要被你看透了，实在太失礼了！」`);
        }
      } else {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「靠在您怀里承受自下而上的顶弄，竟这般令人着迷呢。」`);
          await era.printAndWait(
            `「请不必留情，把那里彻底搅乱也无妨，主人。${heart(1)}」`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「请、请温柔一些……您动作这般急切，唔，实在吃不消呢。」`,
          );
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「这般粗重地顶上来，教人怎么忍得住……${heart(1)}唔，太深了。${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`「进、进到最深处了……唔！」`);
        }
      }
      // CFLAG:324  = 1（变量语义：CFLAG 族，324）
      kojo.背面座位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.背面座位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(`「唔……顶得这般深呢。${heart(1)}」`);
          await era.printAndWait(
            `「隔着小腹，都能清晰觉察到您的轮廓呢，主人。${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}承受着自下而上的顶弄，垂眸怜爱地轻抚着自己的小腹。`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「请再重些、再深些欺负那里吧，${sc()}最贪恋主人的这份宠爱了。${heart(1)}」`,
          );
          await era.printAndWait(
            `「太舒畅了……${heart(1)}深处怕是要被您彻底占坏了呢。${heart(3)}」`,
          );
          await era.printAndWait(
            `${target_name}随着每一次顶撞吐露着露骨的恳求，往日端方矜持的仪态早已荡然无存。`,
          );
        } else {
          await era.printAndWait(
            `「${heart(1)}唔……${heart(1)}就是那里，请别停下来。${heart(1)}」`,
          );
          await era.printAndWait(
            `「太美妙了……${heart(1)}请再多欺负一下这处不知足的花穴吧。${heart(1)}」`,
          );
        }
        // CFLAG:324  = 6（变量语义：CFLAG 族，324）
        kojo.背面座位 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.背面座位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「唔……腰身不听使唤，自己便贴着您晃动起来了呢。」`,
          );
          await era.printAndWait(`「请从背后牢牢抱紧${sc()}吧，大人。」`);
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「${heart(1)}大人……${heart(1)}实在太深了，连声音都收不住了呢。${heart(3)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「好喜欢您，${heart(1)}被大人这样从背后环在怀里，最令人安心了呢。${heart(3)}」`,
          );
          await era.printAndWait(
            `「大人的手这般温柔……${sc()}的身子都要软得不像话了呢。」`,
          );
          await era.printAndWait(
            `${target_name}仰靠在你胸前，难得流露出几分娇憨，轻轻晃动起腰肢。`,
          );
        } else {
          await era.printAndWait(
            `每当${player_name}自下而上顶入，${target_name}唇边便会漏出一声轻软的喘息。`,
          );
          await era.printAndWait(
            `「唔……${heart(1)}好深，连胸口都在发烫呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「被您温柔拥着、又这般紧密相连……实在太幸福了，快要攀上顶峰了呢。${heart(3)}」`,
          );
        }
        // CFLAG:324  = 5（变量语义：CFLAG 族，324）
        kojo.背面座位 = 5;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (kojo.背面座位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「好、好的……我会把双腿再张开些……不、不行！请别把那种地方也撑开啊！」`,
        );
        await era.printAndWait(
          `「唔……好的，我会试着吞得更深……可实在胀得发紧……」`,
        );
        await era.printAndWait(`「唔……顶得太重了！」`);
        // CFLAG:324  = 4（变量语义：CFLAG 族，324）
        kojo.背面座位 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (kojo.背面座位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「好、好的……我会再把腿张开些……啊，请别刻意撑开那里！」`,
        );
        // CFLAG:324  = 3（变量语义：CFLAG 族，324）
        kojo.背面座位 = 3;
      } else if (kojo.背面座位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「里头被撑得好满……唔，请慢一些！」`);
        // CFLAG:324  = 2（变量语义：CFLAG 族，324）
        kojo.背面座位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 24) {
    if (kojo.逆强奸 === 0) {
      mark_first_played();
      if (era.get(`talent:${player}:0`) === 1) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `${maybe_opener('profile', target, 0.15)}「${player_name}的处子之身，${heart(1)}便由${sc()}亲手为您好好疼爱吧。${heart(3)}」`,
          );
          await era.printAndWait(
            `「痛楚只在最初片刻罢了，${heart(1)}来吧，不必忍耐，尽情在${sc()}身下失声哭泣便是。${heart(3)}」`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「哎呀，连大人的初次也要托付给我吗？那便请您安心交予我处置吧。${heart(1)}」`);
        } else {
          await era.printAndWait(`「竟会提出这般荒唐的要求……」`);
          await era.printAndWait(`「您的癖好，还真是令人不敢恭维呢。」`);
        }
      } else {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「您的第一次便由我恭敬收下了……能获此殊荣，实在是荣幸之至呢。${heart(3)}」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「请把一切都交给我吧，我会格外轻柔、妥帖地为您收下的。${heart(1)}」`);
        } else {
          await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「哎呀，竟要由我来取走您的第一次……这未免也太失礼了些。」`);
        }
      }
      // CFLAG:325  = 1（变量语义：CFLAG 族，325）
      kojo.逆强奸 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.逆强奸 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「那么，请容我好好疼爱您吧……直到您开口求饶之前，我可不会停手呢。${heart(3)}」`);
        // CFLAG:325  = 6（变量语义：CFLAG 族，325）
        kojo.逆强奸 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.逆强奸 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「由我来主导这番亲密……这份殊荣，倒也不讨厌呢。${heart(1)}」`);
        // CFLAG:325  = 5（变量语义：CFLAG 族，325）
        kojo.逆强奸 = 5;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        era.get(`abl:${target}:20`) >= 3 &&
        (kojo.逆强奸 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「唔……看来您也很期待呢。${heart(1)}」`);
          await era.printAndWait(
            `「${sc()}会悉心管教你的，定叫你在我身下彻底服帖。${heart(1)}」`,
          );
        } else {
          await era.printAndWait(`「被${sc()}这般反客为主，您也动情了吧？」`);
          await era.printAndWait(`「来吧，不妨坦白说出来，被${sc()}这般对待很舒畅吧？」`);
        }
        // CFLAG:325  = 4（变量语义：CFLAG 族，325）
        kojo.逆强奸 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (kojo.逆强奸 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「真是拿您没有办法呢……${heart(1)}」`);
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「既然是命令，那便恕${sc()}僭越，不再客气了呢。${heart(1)}」`,
        );
        // CFLAG:325  = 3（变量语义：CFLAG 族，325）
        kojo.逆强奸 = 3;
      } else if (kojo.逆强奸 <= 1 || game.kojo.口上开关 === 2) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「至少……我会尽量放轻动作，不叫你吃太多苦头。」`);
        } else {
          await era.printAndWait(
            `「这般荒唐的玩闹，也请适可而止吧。」`,
          );
        }
        // CFLAG:325  = 2（变量语义：CFLAG 族，325）
        kojo.逆强奸 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 26) {
    if (kojo.正常位肛交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        if (era.get(`talent:${target}:314`) === 7) {
          await era.printAndWait(
            `「${sc()}竟会因为后庭被您贯穿而满心欢喜，真是无可救药了呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}微张着唇，彻底沉醉在后庭被填满的异样快意里。`,
          );
          await era.printAndWait(
            `「主人，请往这名堕落精灵的后庭深处，尽情灌满炽热的白浊吧。${heart(1)}」`,
          );
          await era.printAndWait(
            `「请将${sc()}调教成只听命于主人的专属后庭玩物吧。${heart(5)}」`,
          );
        } else {
          await era.printAndWait(
            `「唔……后庭竟把您整根都吞进去了呢。${heart(3)}」`,
          );
          await era.printAndWait(
            `${target_name}唇角含着魅惑的笑意，主动用双腿勾住了${player_name}的腰际。`,
          );
          await era.printAndWait(
            `「请吧，请往${sc()}的后庭深处灌下属于您的印记吧。${heart(1)}」`,
          );
        }
      } else if (era.get(`talent:${target}:85`) === 1) {
        if (era.get(`talent:${target}:314`) === 1) {
          await era.printAndWait(
            `「竟连${sc()}的身后……也一并交付给您了呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}修长的双耳红透了，默默咬唇忍受着后庭处那股紧涩与羞耻。`,
          );
          await era.printAndWait(
            `「${scf()}、${sc()}……我不要紧的，大人。${heart(1)}」`,
          );
          await era.printAndWait(
            `${maybe_opener('lashes', target, 0.15)}「只是……初次承受这里，还请您动作温柔一些。${heart(3)}」`,
          );
        } else {
          await era.printAndWait(
            `「进、进到后庭里面了……唔，好紧。${heart(1)}」`,
          );
          await era.printAndWait(
            `「我会忍住的……既然是大人所愿，我一定会好好忍耐……」`,
          );
          await era.printAndWait(`「所以，请大人不必顾虑，尽兴便是。${heart(3)}」`);
        }
      } else if (has_body_gap(target, 26)) {
        await era.printAndWait(
          `「请住手！前面已被你欺负得够呛，竟还敢强闯我从未习惯的身后……你究竟有没有把起码的分寸放在眼里！」`,
        );
        await era.printAndWait(
          `${target_name}被先前的调弄耗去了大半气力，察觉那处生涩之地受迫，眼底顿时燃起羞愤的光。`,
        );
      } else {
        await era.printAndWait(
          `「住手！那里绝不是用来做这种事的地方！」`,
        );
        await era.printAndWait(`「不要……太疼了，快退出来！」`);
      }
      // CFLAG:TARGET:327  = 1（变量语义：CFLAG 族，TARGET:327）
      kojo.正常位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.正常位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「${heart(1)}请再深一些，把这处后庭彻底拓宽成您的形状吧。${heart(1)}」`,
          );
          await era.printAndWait(
            `${maybe_opener('profile', target, 0.15)}「恕我失礼……后庭实在舒畅得教人难以自持呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「可若再这样被您反复贯入，${sc()}怕是真要站不稳了呢。${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「唔……${heart(1)}请再多折腾这处后庭一些吧，主人。${heart(3)}」`,
          );
          await era.printAndWait(
            `${target_name}唇角溢出一缕银丝，彻底沉醉在与${player_name}的后庭欢爱之中。`,
          );
          await era.printAndWait(
            `此刻的${target_name}脑中一片空白，满心只剩身后那股滚烫的快意。`,
          );
        } else {
          await era.printAndWait(
            `「进出得好快……${heart(1)}每一下都擦过最痒的地方呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「后庭……怕是要彻底沦为您专用的欢愉之处了呢。${heart(1)}真教人羞耻，却又甘之如饴。${heart(1)}」`,
          );
          await era.printAndWait(
            `「${heart(1)}唔……${heart(1)}请别停下，就这样继续吧。${heart(3)}」`,
          );
        }
        // CFLAG:327  = 7（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.正常位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……${heart(1)}请再重些占有这处后庭吧，主人。${heart(1)}」`,
        );
        await era.printAndWait(
          `「若再多承接您几回，${sc()}的后庭定会严丝合缝地贴合主人的形状呢。${heart(3)}」`,
        );
        // CFLAG:327  = 6（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.正常位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「怎么会……${sc()}的后庭竟真的生出快意了，唔……实在太丢人了。${heart(3)}」`,
          );
          await era.printAndWait(
            `「请您别盯着我看……贪恋身后快意而失态成这副模样的${sc()}，实在无颜面对大人您。${heart(1)}」`,
          );
          await era.printAndWait(
            `「明明请您别看了……大人真是坏心眼呢。${heart(3)}」`,
          );
        } else {
          await era.printAndWait(
            `「不、不行……后庭竟变得如此敏感，实在太不成体统了。」`,
          );
          await era.printAndWait(
            `「请别再这样狠狠顶弄${sc()}脆弱的后庭了……再继续下去，真的要撑不住了呢。」`,
          );
          await era.printAndWait(
            `「唔……要去了！连身后都要攀上顶峰了，实在太美妙了呢。${heart(5)}」`,
          );
        }
        // CFLAG:327  = 5（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.正常位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「不行……身后怎么会这么有感觉，请慢一些。」`,
        );
        await era.printAndWait(
          `「忽然就动得这么快……大人真是坏心眼呢。」`,
        );
        // CFLAG:327  = 4（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.正常位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「为什么……身后那处竟会泛起这般异样的麻痒……明明不该如此的。」`,
        );
        await era.printAndWait(
          `「不、不要动得那样急……唔，实在受不住！」`,
        );
        // CFLAG:327  = 3（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 3;
      } else if (kojo.正常位肛交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「拜、拜托了……那里被强行撑开实在太难受了，请停下……」`,
        );
        // CFLAG:327  = 2（变量语义：CFLAG 族，327）
        kojo.正常位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 27) {
    if (kojo.背后位肛交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        if (era.get(`talent:${target}:314`) === 7) {
          await era.printAndWait(
            `「请您从背后狠狠占有${heart(1)}这名堕落精灵的后庭吧，主人。${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}反手分开臀瓣，主动迎向${player_name}；${player_name}顺势扣住她的腰身，从背后贯入了后庭。`,
          );
          await era.printAndWait(
            `「滑进后庭了……那股滚烫直直顶到深处了呢。${heart(3)}」`,
          );
          await era.printAndWait(
            `「${sc()}的后庭，此刻便如同主人的专属玩物一般任您摆布呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「哪怕只当成泄欲的器物也无妨，请主人尽情取乐吧。${heart(5)}」`,
          );
        } else {
          await era.printAndWait(
            `${maybe_opener('shoulder', target, 0.15)}「请尽情享用吧，${heart(1)}这具身子的后庭，早已只归${player_name}所有了。${heart(1)}」`,
          );
          await era.printAndWait(
            `「请再多欺负身后一些吧，${heart(1)}这里一被顶弄，便舒畅得叫人浑身发软呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「好深、好胀……真教人招架不住呢。${heart(3)}」`,
          );
        }
      } else if (era.get(`talent:${target}:85`) === 1) {
        if (era.get(`talent:${target}:314`) === 1) {
          await era.printAndWait(
            `「后、后庭实在不行……唔，请慢一些！」`,
          );
          await era.printAndWait(
            `「唔……${heart(1)}真的被大人从背后贯入那里了呢。${heart(1)}好烫……${heart(1)}」`,
          );
          await era.printAndWait(
            `「才、才没有呢……${scf()}、${sc()}绝不是因为身后被欺负而感到欢喜……唔！${heart(1)}」`,
          );
          await era.printAndWait(
            `「${heart(1)}唔……${heart(1)}对、对不起，我实在忍耐不住声音了。」`,
          );
          await era.printAndWait(
            `「身为精灵的${target_name}，竟成了连后庭被占有都会满心欢喜的失态之徒……请您责罚吧。${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「这般伏低身子的姿态本就羞人，您还要碰触那里……${heart(1)}」`,
          );
          await era.printAndWait(
            `「不、不行……后庭实在承受不住，唔！」`,
          );
          await era.printAndWait(
            `「唔……${heart(1)}竟然已经顶到这么深的地方了呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「${heart(1)}从背后被您占有那处，心里竟隐隐雀跃起来……真是羞人。」`,
          );
        }
      } else if (has_body_gap(target, 27)) {
        await era.printAndWait(
          `「从背后按住腰身、执意侵犯这处从未开启的地方……别处的燥热尚未平息，你便要如此折辱于我吗！」`,
        );
        await era.printAndWait(
          `${target_name}侧过脸极力藏住失态的神色，绷紧的肩线在身后的压迫下细细发抖。`,
        );
      } else {
        await era.printAndWait(
          `「请、请快住手！这等屈辱的姿势，${sc()}绝不会屈服……唔，不要！」`,
        );
      }
      // CFLAG:TARGET:328  = 1（变量语义：CFLAG 族，TARGET:328）
      kojo.背后位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「像这样伏低身子、由您从背后占有后庭，真是教人沉醉呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「主人，请再深一些、再重一些贯入进来吧。${heart(1)}」`,
          );
          await era.printAndWait(
            `「眼下${heart(1)}除了您填满身后的充实感，${heart(1)}脑中已容不下旁的事物了呢。${heart(3)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「后庭要攀上顶峰了……唔，请别停下！${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}发出一声满足的低喘，随即顺从地迎合起背后的冲撞。`,
          );
          await era.printAndWait(
            `「请再肆意些……就像驯服野兽那般占有${sc()}吧。${heart(1)}」`,
          );
          await era.printAndWait(
            `「${heart(1)}唔……太深、太重了，连腰都快折了呢！」`,
          );
        } else {
          await era.printAndWait(
            `「这处后庭，早已彻底变成专供主人欢愉的地方了呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「主人，请不必客气，尽情享用这里吧。${heart(3)}」`,
          );
          await era.printAndWait(
            `「若只让${sc()}独自沉醉于这份快意，那可就失礼了呢，请您也尽兴吧。${heart(1)}」`,
          );
        }
        // CFLAG:328  = 7（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.背后位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「伏在您身前、任由后庭被您贯入，真是再令人着迷不过了。${heart(1)}」`,
        );
        await era.printAndWait(
          `「主人，请再多赐予我一些吧，里头还空着呢。${heart(1)}」`,
        );
        // CFLAG:328  = 6（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「唔……不行，身后怎么会变得如此舒畅呢。${heart(1)}」`,
          );
          await era.printAndWait(`「请您再多疼爱那里一些吧，大人。${heart(3)}」`);
        } else {
          await era.printAndWait(
            `「明明不该如此的……身后酸软得快要使不上劲了呢。${heart(1)}」`,
          );
          await era.printAndWait(`「不行……腰臀自己便往后凑过去了，真是失态呢。${heart(1)}」`);
          await era.printAndWait(
            `「唔……已经顾不上体面了，大人想如何便如何吧！」`,
          );
        }
        // CFLAG:328  = 5（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.背后位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……不行，后庭怎么会这样敏感呢。${heart(1)}」`,
        );
        await era.printAndWait(`「再这样下去，${sc()}当真要像失了分寸的野兽一般了呢。」`);
        // CFLAG:328  = 4（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「${heart(1)}身后又麻又软……连站都站不稳了呢。${heart(1)}」`,
        );
        await era.printAndWait(
          `「唔……若这样也能令您满意，${sc()}便顺从地承受下去吧。${heart(1)}」`,
        );
        // CFLAG:328  = 3（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 3;
      } else if (kojo.背后位肛交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「竟把${sc()}折腾成这副模样……比野兽还要失礼，唔！」`,
        );
        // CFLAG:328  = 2（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 28) {
    if (kojo.对面座位肛交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「主人真是坏心眼，连占有后庭时都要面对面这样亲昵呢。${heart(1)}」`,
        );
        await era.printAndWait(`「您的兴致，还真是教人招架不住呢。${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「连根部都尽数没进身后了……唔！」`);
        await era.printAndWait(
          `「不、不行……请别这样近地盯着我看，${player_name}……实在教人无地自容。」`,
        );
        await era.printAndWait(
          `${target_name}羞红了耳根，把脸轻轻埋进了${player_name}的颈窝。`,
        );
      } else if (has_body_gap(target, 28)) {
        await era.printAndWait(
          `「明知我身后从未承受过这等事，偏要面对面抱着往下按……别那样盯着我的脸看，快松手！」`,
        );
        await era.printAndWait(
          `${target_name}双手抵着你的肩头试图撑起身体，发软的双腿却怎么也使不上劲，耳尖红得透亮。`,
        );
      } else {
        await era.printAndWait(
          `「用这种面对面的姿势……还偏要进到身后，唔……」`,
        );
        await era.printAndWait(
          `「好、好的，我会试着整根吞下去……请先别突然动起来！」`,
        );
      }
      // CFLAG:TARGET:329  = 1（变量语义：CFLAG 族，TARGET:329）
      kojo.对面座位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.对面座位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「唔……${heart(1)}后庭被您整根填得满满当当了呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「实在忍耐不住了……恕${sc()}僭越，先自己动起来了呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}言罢便轻扶你的肩头，缓缓起伏腰身，独自品尝起深处的快意。`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「连最深处都抵得严丝合缝了呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「${sc()}的身后，如今已彻底成了只为迎接您而敞开的秘穴了呢。${heart(3)}」`,
          );
          await era.printAndWait(
            `${target_name}毫不避讳地吐露着大胆的话语，往日谨守礼法的模样已无影无踪。`,
          );
        } else {
          await era.printAndWait(
            `「后庭又酸又软……${heart(1)}像是正欢喜地迎合着您呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `${maybe_opener('shoulder', target, 0.15)}「如何呢，主人？后庭这般轻轻绞紧，您可觉得舒畅？${heart(3)}」`,
          );
        }
        // CFLAG:329  = 7（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.对面座位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「后庭被您彻底撑开了呢。${heart(1)}」`);
        await era.printAndWait(
          `「里头感受着您的炽热，变得湿滑柔顺极了呢。${heart(3)}」`,
        );
        // CFLAG:329  = 6（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.对面座位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「连后庭这等隐秘之处，也已被大人调教得如此听话了呢。${heart(1)}」`);
          await era.printAndWait(
            `「${sc()}平日里绝不是这般放纵的性子……${heart(1)}」`,
          );
          await era.printAndWait(
            `「可被您整根填满身后，心里竟还是满溢着欢喜……真是难为情呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「请大人千万别嫌弃这般失态的${sc()}……唔。${heart(3)}」`,
          );
        } else {
          await era.printAndWait(
            `「${sc()}这具身子，如今连身后也成了与大人倾诉爱意的地方了呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「大人若想再激烈些抽送，也无妨的……请随您心意吧。${heart(1)}」`,
          );
        }
        // CFLAG:329  = 5（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.对面座位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「身后被您填得这样满，连喘气都发紧呢。」`);
        await era.printAndWait(
          `「我、我只是实在撑不住才抱紧您的……唔，别笑话我了。${heart(1)}」`,
        );
        // CFLAG:329  = 4（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.对面座位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「明明整根都陷在身后那处……为什么、为什么竟会这般舒畅！」`,
        );
        await era.printAndWait(`「不、不行……别再动了，真的受不住了！」`);
        // CFLAG:329  = 3（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 3;
      } else if (kojo.对面座位肛交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「身后还在被一点点撑开……好胀、好难受……」`);
        // CFLAG:329  = 2（变量语义：CFLAG 族，329）
        kojo.对面座位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 29) {
    if (kojo.背面座位肛交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「请从下方顶上来吧，主人。${heart(1)}」`);
        await era.printAndWait(
          `「后庭正一点点张开，将您尽数吞纳进去呢。${heart(1)}」`,
        );
        await era.printAndWait(
          `${maybe_opener('gaze', target, 0.15)}「${heart(1)}靠在您怀里承受身后的贯入，实在太美妙了呢。${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「身后那处……实在、实在太难为情了，唔……」`,
        );
        await era.printAndWait(
          `「靠在您怀里被这样占有后庭……明明该拒绝的，却连推开的力气都没有呢。${heart(1)}」`,
        );
      } else if (has_body_gap(target, 29)) {
        await era.printAndWait(
          `「胸口已被你摆弄得发软，如今又将我托在怀里往身后沉……如此无礼的举动，休想让我顺从！」`,
        );
        await era.printAndWait(
          `${target_name}仰靠在你胸前无处借力，端庄的面容终于浮现出掩不住的慌乱。`,
        );
      } else {
        await era.printAndWait(
          `「不、不要……把双腿张得这么开……唔！进去了！」`,
        );
      }
      // CFLAG:TARGET:330  = 1（变量语义：CFLAG 族，TARGET:330）
      kojo.背面座位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背面座位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「${heart(1)}请再重些顶弄这处后庭吧，主人。${heart(1)}」`,
          );
          await era.printAndWait(
            `「再激烈些才好呢，${heart(1)}请再多赐予我一些吧。${heart(1)}」`,
          );
          await era.printAndWait(`「哪怕把这里彻底占坏也无妨，请一直继续下去吧。${heart(3)}」`);
        } else {
          await era.printAndWait(
            `「腰身根本停不下来了呢。${heart(3)}」`,
          );
          await era.printAndWait(
            `${maybe_opener('gaze', target, 0.15)}「恕我失态……后庭实在太过舒畅，腰肢竟自己摆动起来了呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「请您责罚我吧，${heart(1)}请狠狠管教这处贪欢不知足的后庭吧。${heart(1)}」`,
          );
        }
        // CFLAG:330  = 7（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.背面座位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「只要身后被您顶弄，双腿便不由自主地为您敞开了呢。${heart(1)}」`,
        );
        await era.printAndWait(
          `「${heart(1)}唔……${heart(1)}请再深一些占有我吧。${heart(1)}」`,
        );
        // CFLAG:330  = 6（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背面座位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「请再温柔些抱紧我吧，大人。」`);
          await era.printAndWait(
            `「身后太舒畅了……快要攀上顶峰了，${heart(1)}唔，请别松手。${heart(1)}」`,
          );
          await era.printAndWait(
            `「连后庭都要彻底听命于大人了呢。${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「唔……${heart(1)}被大人从背后温柔拥着，身后却被这般深重地占有……${heart(1)}」`,
          );
          await era.printAndWait(
            `「不行了……${heart(1)}腰以下都酥软得没了知觉，全靠大人托着了呢。${heart(1)}」`,
          );
        }
        // CFLAG:330  = 5（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.背面座位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('shoulder', target, 0.15)}「明明怀抱如此温柔，${heart(1)}身后却被您欺负成这样呢。${heart(1)}」`,
        );
        await era.printAndWait(`「思绪都变得昏昏沉沉的了呢。${heart(1)}」`);
        // CFLAG:330  = 4（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背面座位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「身后泛起一阵阵陌生的酥麻……唔，怎么会这样！」`,
        );
        await era.printAndWait(`「里头被填得满满当当……为什么反倒觉得发痒发软呢……」`);
        // CFLAG:330  = 3（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 3;
      } else if (kojo.背面座位肛交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「这、这样不行……请别再晃动了！」`,
        );
        // CFLAG:330  = 2（变量语义：CFLAG 族，330）
        kojo.背面座位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 30) {
    if (kojo.手淫 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「已然挺立得如此炽热了呢，主人。${heart(1)}」`,
        );
        await era.printAndWait(`「您更偏爱轻柔地抚慰，还是激烈些的侍奉呢？」`);
        await era.printAndWait(
          `${target_name}眼底掠过几分狡黠的笑意，轻抿唇瓣，稳稳握住了那处炽热。`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「好烫……热得几乎要灼伤掌心了呢。${heart(1)}」`,
        );
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「我会放轻手劲，绝不伤着大人您的……请安心享用吧。${heart(1)}」`,
        );
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `「竟如此滚烫……好、好的，我会尽量轻柔地侍奉……」`,
        );
      } else {
        await era.printAndWait(
          `「竟要我亲手握住这种东西……唔，好烫，实在有失体统。」`,
        );
      }
      // CFLAG:TARGET:331  = 1（变量语义：CFLAG 族，TARGET:331）
      kojo.手淫 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (era.get(`talent:${player}:318`) === 1) {
          await era.printAndWait(
            `「如此雄伟硕大之物……若纳入体内，定会教人神魂颠倒吧。${heart(1)}」`,
          );
        } else if (era.get(`talent:${player}:318`) === 2) {
          await era.printAndWait(
            `「虽还带着几分青涩娇小，却已拼尽全力挺立着呢，${heart(1)}不过这般模样，可还不足以折服女人哦？${heart(1)}」`,
          );
        } else if (era.get(`talent:${player}:318`) === 3) {
          await era.printAndWait(
            `「我最欢喜亲手褪开这层紧裹的外皮了，${heart(1)}迎面涌上的雄浑气味，实在教人把持不住呢。${heart(1)}」`,
          );
        } else if (era.get(`talent:${player}:318`) === 4) {
          await era.printAndWait(
            `「竟硕大如烈马一般……若被这等巨物贯入，怕是真要失了心智吧。${heart(1)}」`,
          );
        }
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `${maybe_opener('gaze', target, 0.15)}「主人，${heart(1)}${sc()}会更用心地为您套弄侍奉的。${heart(1)}」`,
          );
          await era.printAndWait(
            `「请不必忍耐，尽情释放出来，好好舒畅一番吧。${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「明明只是用手为您侍奉，${sc()}自己那里却早已湿润不堪，真是失态呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「光是看着您在掌中动情挺跳，${sc()}便已按捺不住了呢。${heart(3)}」`,
          );
        }
        // CFLAG:331  = 7（变量语义：CFLAG 族，331）
        kojo.手淫 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.手淫 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「掌中竟滚烫成这样……唔，跳得好厉害呢。${heart(1)}」`,
        );
        await era.printAndWait(
          `「只是这样握着，便教人有些忍耐不住了呢，主人。${heart(1)}」`,
        );
        await era.printAndWait(
          `手下不停套弄的${target_name}抬起眼帘，神情难耐地望向你。`,
        );
        // CFLAG:331  = 6（变量语义：CFLAG 族，331）
        kojo.手淫 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.手淫 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (era.get(`talent:${player}:318`) === 1) {
          await era.printAndWait(
            `「如此雄伟炽热……真想让大人将它深深纳入${sc()}体内呢。${heart(1)}」`,
          );
        } else if (era.get(`talent:${player}:318`) === 2) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「虽显得青涩娇小，却如此努力地挺立着呢，${heart(1)}真是可爱极了。${heart(1)}」`,
          );
        } else if (era.get(`talent:${player}:318`) === 3) {
          await era.printAndWait(
            `「我最喜欢替大人轻轻褪开这层包裹的外皮了，${heart(1)}属于您的独特气味，教人满心欢喜呢。${heart(1)}」`,
          );
        } else if (era.get(`talent:${player}:318`) === 4) {
          await era.printAndWait(
            `「竟如此惊人的伟岸……若真纳入体内，怕是要教人彻底失了神呢。${heart(1)}」`,
          );
        }
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「明明只是在掌中替您侍奉，思绪却不知不觉乱了呢。」`,
          );
          await era.printAndWait(
            `「竟把${target_name}撩拨得这般失态，大人您这里真是坏心眼呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「${target_name}会全心全意为您侍奉的，在大人满足之前，绝不停手。${heart(3)}」`,
          );
        } else {
          await era.printAndWait(`「大人，这样抚弄可还觉得舒畅？」`);
          await era.printAndWait(
            `「只是为您轻轻套弄，${sc()}心里也跟着泛起阵阵欢喜呢。」`,
          );
          await era.printAndWait(`「请放松身子，安心享受这份侍奉吧。${heart(3)}」`);
        }
        // CFLAG:331  = 5（变量语义：CFLAG 族，331）
        kojo.手淫 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.手淫 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「能亲手为大人侍奉，${sc()}心里很是欢喜呢。${heart(1)}」`);
        await era.printAndWait(
          `「在${sc()}掌心一跳一跳的，倒像个任性的孩子一般可爱呢。${heart(1)}」`,
        );
        await era.printAndWait(
          `「${sc()}会更加用心，让大人您愈发舒畅的。${heart(1)}」`,
        );
        // CFLAG:331  = 4（变量语义：CFLAG 族，331）
        kojo.手淫 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.手淫 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「竟如此滚烫……唔，屋里的空气似乎都变得燥热起来了呢。」`,
        );
        await era.printAndWait(`「顺着这里轻轻上下滑动……这样便会舒畅些吧？」`);
        // CFLAG:331  = 3（变量语义：CFLAG 族，331）
        kojo.手淫 = 3;
      } else if (kojo.手淫 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「好烫……掌心都跟着发麻了，真教人无所适从。」`,
        );
        // CFLAG:331  = 2（变量语义：CFLAG 族，331）
        kojo.手淫 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 31) {
    const _rod_31 = player_rod_mode();
    if (_rod_31 !== 'penis') {
      return await speak_rod_branch_K3(31, _rod_31, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.口交_奴 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「${heart(1)}主人，无论我用唇舌如何侍奉这里，您都不会怪罪吧？${heart(1)}」`,
        );
        await era.printAndWait(
          `${maybe_opener('gaze', target, 0.15)}「${target_name}定会竭尽所能，用唇舌让您满意的……${heart(1)}唔，请您享用。${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}欣然启唇，唇间溢出的津液顺势滴落在即将含入口中的炽热之上。`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「虽说实在令人羞赧，但${target_name}会用唇舌好好侍奉大人这处滚烫坚硬之物的。${heart(1)}」`,
        );
        await era.printAndWait(
          `「${heart(1)}唔……先轻吻一下前端。${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}眉眼柔和，专注而欣喜地继续用唇舌侍奉着。`);
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `「是、是的……${heart(1)}我会依言用嘴侍奉的……唔。」`,
        );
        await era.printAndWait(`「唔……好烫，连呼吸都有些急了……」`);
      } else if (has_body_gap(target, 31)) {
        await era.printAndWait(
          `「身子已被你摆弄成那样还不知足，竟敢开口让我屈尊用嘴侍奉……你的傲慢也该有个限度！」`,
        );
        await era.printAndWait(
          `${target_name}略微抬起下颌强撑着端庄仪态，泛红的耳垂与急促的呼吸却早已泄露了她内心的动摇。`,
        );
      } else {
        await era.printAndWait(
          `「明明都做到这个地步了，还要用${scf()}、用${sc()}的嘴来……实在太过分了……唔。」`,
        );
      }
      // CFLAG:TARGET:332  = 1（变量语义：CFLAG 族，TARGET:332）
      kojo.口交_奴 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.口交_奴 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「请放心，我会用唇舌细致地为您吮吸干净的。${heart(1)}」`,
          );
          await era.printAndWait(
            `「唔……唇舌卷紧前端，${heart(1)}再含深一些，${heart(1)}您可觉得舒畅？${heart(3)}」`,
          );
          await era.printAndWait(
            `${target_name}抛却了一切矜持，以大胆而娴熟的唇舌全心侍奉着。`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `${target_name}仅仅嗅到近在咫尺的雄性气味，神情便已染上掩不住的迷醉。`,
          );
          await era.printAndWait(
            `「唔……${heart(1)}最喜欢用唇舌侍奉主人了，实在教人爱不释口呢。${heart(3)}」`,
          );
          await era.printAndWait(
            `「太喜欢这股味道了……${heart(1)}请容我含得更深些，好好为您吮吸吧。${heart(3)}」`,
          );
        } else {
          await era.printAndWait(
            `${target_name}面露愉悦，主动张口含住了近在眼前的炽热。`,
          );
          await era.printAndWait(
            `「${heart(1)}唔……${heart(1)}主人的滋味，${heart(1)}当真甘美得教人沉醉呢。${heart(3)}」`,
          );
          await era.printAndWait(
            `「请把白浊${heart(1)}一滴不剩地${heart(1)}尽数赐予我的口中吧。${heart(1)}」`,
          );
        }
        // CFLAG:332  = 5（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.口交_奴 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「唔……又烫又硬呢，${heart(1)}请尽情享用${sc()}的唇舌吧，大人。${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}满怀依恋地轻眯双眼，柔顺地将炽热含入口中。`,
          );
          await era.printAndWait(
            `「${heart(1)}唔……${heart(1)}轻轻舔过这里，${heart(1)}大人似乎很受用呢。」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `${maybe_opener('shoulder', target, 0.15)}「其实……我私心里最喜欢用嘴为大人侍奉了呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「因为每当将它含入口中，它便会在舌尖一跳一跳地回应着我，实在教人怜爱呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「唔……这样细细吮吸的滋味，${heart(1)}怕是早已令我上瘾了呢。${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「让您见识到我如此贪恋侍奉的模样，真是失礼呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「可唇舌一旦贴上去，便怎么也舍不得松开了呢。${heart(1)}」`,
          );
          await era.printAndWait(
            `「请原谅我的贪心……若您有兴致，请尽管释放到${target_name}口中吧。${heart(3)}」`,
          );
        }
        // CFLAG:332  = 4（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.口交_奴 <= 2 || game.kojo.口上开关 === 2)
      ) {
        era.print(
          `「唔……是、是的，要专注地舔舐前端，对吧？」`,
        );
        await era.printAndWait(
          `「前端溢出了好多清液……唔，我会替您舔干净的。」`,
        );
        // CFLAG:332  = 3（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 3;
      } else if (kojo.口交_奴 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「这种事……明明不想做的……唔，好涩。」`);
        // CFLAG:332  = 2（变量语义：CFLAG 族，332）
        kojo.口交_奴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 32) {
    if (kojo.乳交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「要我用胸口为您侍奉吗？${heart(1)}」`);
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「呵呵，既然您有意，便请用${sc()}的胸口尽兴吧。${heart(3)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「真是的……偏要我用胸口夹着侍奉吗。」`);
        await era.printAndWait(
          `「虽说早已习惯了大人这些越矩的兴致，不过……好吧，我会替您伺候妥当的。${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}嘴角含着一点促狭的笑意，端正地俯身用胸口将它拢住。`,
        );
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `「用胸口夹着……唔，贴得太烫了，连胸前都跟着发烧。」`,
        );
      } else {
        await era.printAndWait(`「这样动作……您觉得舒服吗？」`);
      }
      // CFLAG:TARGET:333  = 1（变量语义：CFLAG 族，TARGET:333）
      kojo.乳交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.口交_奴 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「贴在胸口烫得厉害……连我自己都跟着发麻了。${heart(1)}」`,
          );
          await era.printAndWait(
            `「看您的神色，似乎也十分受用呢。」`,
          );
          if (
            era.get(`talent:${target}:110`) === 1 ||
            era.get(`talent:${target}:114`) === 1 ||
            era.get(`talent:${target}:119`) === 1
          ) {
            await era.printAndWait(
              `「若到了时候，便请直接洒在${sc()}的胸口吧。${heart(1)}」`,
            );
          }
          await era.printAndWait(`${target_name}眼波柔软，动作愈发轻缓地继续侍奉。`);
        } else {
          await era.printAndWait(`「这样用胸口伺候，您还满意吗？」`);
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「隔着肌肤都能感到它的滚烫与紧绷……再这样蹭下去，${sc()}都要失态了。${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}轻吐舌尖，眼看便要凑上前将顶端含入口中。`,
          );
        }
        // CFLAG:333  = 7（变量语义：CFLAG 族，333）
        kojo.乳交 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.口交_奴 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「烫得惊人……胸口被蹭得又热又软。${heart(1)}」`,
        );
        await era.printAndWait(`「看来大人也很喜欢这样被拢着呢。」`);
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(
            `「请不必客气，直接留在${sc()}的胸前便好。${heart(1)}」`,
          );
        }
        await era.printAndWait(`${target_name}神情温婉而迷离，手下侍奉丝毫未停。`);
        // CFLAG:333  = 6（变量语义：CFLAG 族，333）
        kojo.乳交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.乳交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「要由${sc()}用胸口为您侍奉，是吗？」`,
          );
          if (
            era.get(`talent:${target}:110`) === 1 ||
            era.get(`talent:${target}:114`) === 1 ||
            era.get(`talent:${target}:119`) === 1
          ) {
            await era.printAndWait(
              `「从前总觉得这双丰盈太过累赘，如今倒不这么想了。${heart(1)}」`,
            );
          }
          await era.printAndWait(
            `「能替大人派上用场，心里竟觉得欢喜。${heart(3)}」`,
          );
        } else {
          await era.printAndWait(
            `「请用${sc()}的胸口尽情享用吧。${heart(1)}」`,
          );
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「直到此刻才明白，这副身子原是为了取悦大人而生的。${heart(3)}」`,
          );
        }
        // CFLAG:333  = 5（变量语义：CFLAG 族，333）
        kojo.乳交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.乳交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「是要用${sc()}的胸口侍奉对吧。」`);
        if (
          era.get(`talent:${target}:110`) === 1 ||
          era.get(`talent:${target}:114`) === 1 ||
          era.get(`talent:${target}:119`) === 1
        ) {
          await era.printAndWait(
            `「从前还嫌它碍事，现在却庆幸它生得合您心意。${heart(1)}」`,
          );
        }
        await era.printAndWait(
          `「只要能让大人舒心，${sc()}便心满意足了。${heart(3)}」`,
        );
        // CFLAG:333  = 4（变量语义：CFLAG 族，333）
        kojo.乳交 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.乳交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「我、我会好好照做的……唔，这就用胸口为您侍奉。」`,
        );
        await era.printAndWait(
          `「真古怪……贴着您的地方又烫又痒，让人坐立难安。」`,
        );
        // CFLAG:333  = 3（变量语义：CFLAG 族，333）
        kojo.乳交 = 3;
      } else if (kojo.乳交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「胸口……怎么烫成这样……」`);
        // CFLAG:333  = 2（变量语义：CFLAG 族，333）
        kojo.乳交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 33) {
    if (kojo.股间性交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「${sc()}早就做好准备了，您却偏不肯进来，只这样磨蹭着欺负人。${heart(1)}」`,
        );
        await era.printAndWait(`「一直这样贴着摩挲，实在磨人。${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「这样夹着伺候，真是叫人害臊。」`);
        await era.printAndWait(`「竟要我用腿间夹紧了替您侍奉……」`);
        await era.printAndWait(
          `${target_name}嘴上虽说着羞赧，腿间却配合地夹紧，专注地侍奉着。`,
        );
      } else {
        await era.printAndWait(
          `「别这样磨蹭了……${sc()}那里都湿得止不住了……」`,
        );
      }
      // CFLAG:TARGET:334  = 1（变量语义：CFLAG 族，TARGET:334）
      kojo.股间性交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`talent:${target}:0`) === 1 &&
        (kojo.股间性交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('shoulder', target, 0.15)}「${heart(1)} ${sc()}的深处究竟盼着什么，您心里不是最清楚吗？」`,
        );
        await era.printAndWait(
          `「明明里头早就空虚得发慌，连初夜都巴不得亲手奉上，您却偏要吊着胃口。」`,
        );
        await era.printAndWait(
          `「主人，求您别再捉弄了……快些进来要了${sc()}吧。${heart(3)}」`,
        );
        await era.printAndWait(
          `即便神思已被情欲搅乱，${target_name}仍维持着体态，未曾停下腿间的侍奉。`,
        );
        // CFLAG:334  = 6（变量语义：CFLAG 族，334）
        kojo.股间性交 = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.股间性交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「好烫……明明该专心伺候您，腰却自己软下来了。${heart(1)}」`,
        );
        await era.printAndWait(
          `「只是夹着摩擦，水就流个不停……${heart(1)} 这副不知廉耻的身子，实在失礼。${heart(1)}」`,
        );
        await era.printAndWait(
          `「${heart(1)} 我会端正地夹紧，好好为您侍奉的。」`,
        );
        // CFLAG:334  = 5（变量语义：CFLAG 族，334）
        kojo.股间性交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`talent:${target}:0`) === 1 &&
        (kojo.股间性交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……请慢些，${sc()}明明还是清白之身呢……」`,
        );
        await era.printAndWait(
          `「您的轮廓与热意，隔着腿间都快印进骨子里了。${heart(3)}」`,
        );
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「请饶过${sc()}吧，再这样磨蹭下去，脑子都要一片空白了。」`,
        );
        // CFLAG:334  = 4（变量语义：CFLAG 族，334）
        kojo.股间性交 = 4;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.股间性交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「好烫……紧贴着的地方烫得人发慌。${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}双颊泛红，克制而缓慢地摆动起腰肢。`,
        );
        await era.printAndWait(
          `「已经……实在忍耐不住了……请您进来吧，别再只停在外头。${heart(3)}」`,
        );
        await era.printAndWait(
          `${player_name}扣住${target_name}的腰侧，偏不深入，只在外围反复摩挲着湿润的秘处。`,
        );
        // CFLAG:334  = 3（变量语义：CFLAG 族，334）
        kojo.股间性交 = 3;
      } else if (kojo.股间性交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「明明……只是在外面磨蹭着而已……」`,
        );
        await era.printAndWait(`「里头却湿得不成样子……实在不成体统。」`);
        // CFLAG:334  = 2（变量语义：CFLAG 族，334）
        kojo.股间性交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 34) {
    if (kojo.骑乘位 === 0) {
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:76`) === 1) {
          if (era.get(`talent:${target}:314`) === 7) {
            await era.printAndWait(
              `${target_name}轻抿嘴唇，眼底带着掩不住的期待，跨坐到了${player_name}身上。`,
            );
            await era.printAndWait(
              `「啊${heart(1)}……要我亲手奉上初夜吗？主人可知${sc()}盼这一句话盼了多久。${heart(1)}」`,
            );
            await era.printAndWait(
              `「这里从未让旁人瞧过碰过，从头到尾都是专属于主人的地方。${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}轻笑一声，纤指缓缓拨开秘处。`,
            );
            await era.printAndWait(
              `「请过目……${sc()}珍藏至今的清白，今日便请主人尽数收下吧。${heart(3)}」`,
            );
            await era.printAndWait(
              `${target_name}缓缓沉下腰身，将滚烫的硕大一点点纳入尚未习惯的紧致深处。`,
            );
            await era.printAndWait(
              `「唔、啊……${heart(3)} 抵到最深处了……竟真的全数吞进去了。${heart(5)}」`,
            );
            await era.printAndWait(
              `随着一声轻颤，${target_name}的处女膜被缓缓破开，将${player_name}尽数纳于体内。`,
            );
            await era.printAndWait(
              `「${heart(5)} 真的……完全进来了。${heart(1)}」`,
            );
          } else {
            if (era.get(`talent:${target}:317`) === 4) {
              await era.printAndWait(
                `「那么，请容不知检点的${target_name}，将初夜恭敬奉给主人。${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}面颊绯红，抬手优雅地分开腿心。`,
              );
              await era.printAndWait(
                `「说起来，${sc()}在故乡原是有婚约的……至于他的名姓容貌，如今早已记不清了。${heart(1)}」`,
              );
              await era.printAndWait(
                `「毕竟从今往后，${sc()}的身心都只归主人一人所有。${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}扶稳身形对准秘处，缓缓坐了下去。`,
              );
              await era.printAndWait(
                `「${sc()}已是主人的人了。${heart(1)} 日后无论怎样驱使，都请随您心意。${heart(3)}」`,
              );
            } else {
              await era.printAndWait(
                `${maybe_opener('profile', target, 0.15)}「那么，请容${target_name}亲手将这份清白奉给主人。${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}红着脸颊，主动分开湿润的秘处。`,
              );
              await era.printAndWait(
                `「往后，便要日日承欢于您身下了吧。${heart(1)}」`,
              );
              await era.printAndWait(
                `「朝暮不休地被主人拥入怀中疼爱……光想着便叫人发软。${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}对准位置，稳稳垂落腰身。`,
              );
              await era.printAndWait(
                `处女膜被缓缓顶破，${target_name}将${player_name}整根吞入深处。`,
              );
              await era.printAndWait(
                `「好满……好烫……主人的一切，我都想好好收下。${heart(1)}」`,
              );
            }
          }
        } else if (era.get(`talent:${target}:85`) === 1) {
          if (era.get(`talent:${target}:314`) === 1) {
            await era.printAndWait(`「虽说……明白大人贵为魔王……」`);
            await era.printAndWait(
              `「可要我亲手跨坐着献上初夜，实在太过有失体统了！」`,
            );
            await era.printAndWait(
              `长耳耳尖涨得通红的${target_name}嘴上虽仍在嗔怪，却还是伏在你身上缓缓分开了腿心。`,
            );
            await era.printAndWait(
              `「既然……唔${heart(1)}……大人执意要${target_name}亲自动手……那便依您。${heart(1)}」`,
            );
            await era.printAndWait(
              `秘处每擦过一分，${target_name}便逸出一声压抑的轻吟，敏感的长耳羞赧地轻颤。`,
            );
            await era.printAndWait(
              `「魔王大人……请将精灵女儿守护至今的清白……亲手夺走吧。${heart(5)}」`,
            );
            await era.printAndWait(
              `${target_name}话音未落便主动沉腰，将那份炽热直直纳入深处。`,
            );
          } else {
            if (era.get(`talent:${target}:317`) === 4) {
              await era.printAndWait(
                `「${heart(1)} 是的……曾为勇者的${target_name}，只为大人留到今日的清白，此刻便献给您。${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}跨坐于${player_name}身上，一手撑稳肩头维持仪态，另一手轻扶着对准秘处。`,
              );
              await era.printAndWait(
                `「请让${sc()}真正成为大人的人吧。${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}缓缓扭腰坐下，破瓜的刺痛令她眉尖紧蹙，却仍咬唇硬撑着没有退缩。`,
              );
              await era.printAndWait(
                `「往后，也请允许${sc()}一直留在您身旁。${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}心口忽地一紧，只是那份莫名酸涩的来由，早已被她抛诸脑后。`,
              );
            } else {
              await era.printAndWait(
                `「${heart(1)} 呼……真没想到，竟会以这样主动的方式交付清白。${heart(1)}」`,
              );
              await era.printAndWait(
                `「既然如此，请让${sc()}归属于您吧。${heart(1)} 请在最深处刻下您的印记。${heart(1)}」`,
              );
              await era.printAndWait(
                `${player_name}扣住${target_name}的腰肢猛地向下一按，径直破开了那层薄壁。`,
              );
              await era.printAndWait(
                `「唔啊……！疼归疼，从今往后，请您好好怜惜这里吧。${heart(1)}」`,
              );
            }
          }
        } else {
          if (era.get(`talent:${target}:317`) === 4) {
            await era.printAndWait(
              `「不要……住手……这样太残忍了……唔、不行！」`,
            );
            await era.printAndWait(
              `「对不起……真的对不起……都是${sc()}太过软弱……唔！」`,
            );
            await era.printAndWait(
              `${target_name}低声向故乡的恋人致歉，却只能在${player_name}自下而上的挺动中无力承受。`,
            );
          } else {
            await era.printAndWait(
              `「这种事……我怎么做得出来……请饶了我吧，要我自己动实在太勉强了……」`,
            );
            await era.printAndWait(
              `${player_name}不容分说地扣住${target_name}的腰肢，强硬地将她按了下去。`,
            );
          }
        }
      } else {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「请交给${target_name}来侍奉主人吧。${heart(1)}」`,
          );
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「既然您想看，便请好好欣赏${target_name}这副失态的模样吧。${heart(1)}」`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「您这样直勾勾地看着，实在叫人羞窘。${heart(1)}」`);
          await era.printAndWait(
            `「相连的地方又烫又软……简直要把骨头都酥掉了。${heart(1)}」`,
          );
        } else if (has_body_gap(target, 34)) {
          await era.printAndWait(
            `「要我亲自跨坐上去承接这头一回吗？别处早被你弄得腿软，可别指望我会在上面乖乖讨好你。」`,
          );
          await era.printAndWait(
            `${target_name}端着架子扶稳你的双肩，缓缓沉下腰身时，眼底仍掠过几分藏不住的羞窘。`,
          );
        } else {
          await era.printAndWait(
            `「不行……这个姿势实在太羞人了，根本使不上力……啊！请别从下面顶上来！」`,
          );
        }
      }
      // CFLAG:TARGET:335  = 1（变量语义：CFLAG 族，TARGET:335）
      kojo.骑乘位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.骑乘位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.printAndWait(
            `「腰根本停不下来……${heart(1)} 主人，里头太舒服了，唔！${heart(1)}」`,
          );
          await era.printAndWait(
            `「竟贪恋您的东西到这般地步，实在失仪……可在到达顶峰之前，腰实在停不住了。${heart(3)}」`,
          );
        } else if (rand_n(3) === 0) {
          await era.printAndWait(
            `「唔……${heart(1)} ${sc()}其实最偏爱这个姿势，因为……」`,
          );
          await era.printAndWait(
            `「能清清楚楚地体会到，自己正将您整根含进最深处。${heart(3)} 啊，太满、太舒服了。${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「${heart(1)} 如此不知节制，真是失礼……可身子实在贪恋得紧。${heart(1)}」`,
          );
          await era.printAndWait(
            `${maybe_opener('profile', target, 0.15)}「实在太受用了……请再狠些顶进来，哪怕让${sc()}失神也无妨。${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「啊、不行了……${heart(1)} 顶得太深了，要撑不住了！${heart(1)}」`,
          );
          await era.printAndWait(
            `「再这样往最里头撞进来……唔嗯！${heart(1)}」`,
          );
          await era.printAndWait(
            `「脑子里一片发白，如今满心满眼都只剩您这一处了。${heart(3)}」`,
          );
        }
        // CFLAG:335  = 6（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.骑乘位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.printAndWait(
            `「大人不必费力，且安稳躺着便是。${heart(1)}」`,
          );
          await era.printAndWait(
            `「请把一切都交给${sc()}来伺候吧。${heart(1)} 哎呀，您可不许偷偷捣乱。」`,
          );
          era.print(
            `「${sc()}一定会让您舒舒服服的……唔，请再多依靠我一些。${heart(3)}」`,
          );
        } else if (rand_n(3) === 0) {
          await era.printAndWait(
            `「喜欢……真的好喜欢这样。${heart(1)} 自己掌握着深浅坐下去时……」`,
          );
          await era.printAndWait(
            `「每一次都能真切感受到，您正稳稳抵在最深处。${heart(1)}」`,
          );
          await era.printAndWait(
            `${maybe_opener('profile', target, 0.15)}「不行，腰完全不听使唤了……${heart(1)} 没到顶峰前，实在停不下来。${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「真是失礼了${heart(1)}……被您填得这样满，腰根本没法停住。${heart(1)}」`,
          );
          await era.printAndWait(
            `「明知这副模样不成体统${heart(1)}，可身子偏偏贪恋得放不开手。${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「若是可以，真想就这样一直与您相连，一刻也不分开。${heart(1)}」`,
          );
          await era.printAndWait(
            `「只盼能永远这般紧贴着大人，连呼吸都交托给您。${heart(3)}」`,
          );
        }
        // CFLAG:335  = 5（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 5;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (kojo.骑乘位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(3) === 0) {
          await era.printAndWait(
            `「${heart(1)} 抵到……最深的地方了……${heart(1)}」`,
          );
          await era.printAndWait(
            `「这样失态的举动……我明明不想自己动起来的……」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「唔……${heart(1)} 太深了……腰自己就软下去了……」`,
          );
          await era.printAndWait(`「明明告诉自己要忍住……腰却不听话地动了起来。」`);
        } else {
          await era.printAndWait(`「请、请别这样盯着我看……」`);
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「实在太磨人了……请别看我这副自己晃腰的失态模样……」`,
          );
        }
        // CFLAG:335  = 4（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (kojo.骑乘位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「${sc()}会自己动的……请别突然从下面往上顶……唔！」`,
        );
        await era.printAndWait(`「唔……啊、别顶那么深……」`);
        // CFLAG:335  = 3（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 3;
      } else if (kojo.骑乘位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「明明已经没力气了……唔嗯，请别再故意欺负${sc()}了……」`,
        );
        // CFLAG:335  = 2（变量语义：CFLAG 族，335）
        kojo.骑乘位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 35) {
    if (kojo.全身擦洗 === 0 && allow_legacy_resist_first(target)) {
      if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `「正好，便由我替您把每一寸都仔细拭洗干净吧。${heart(1)}」`,
        );
        await era.printAndWait(`「哎呀，那处可不是您该随意乱碰的地方。」`);
      } else {
        await era.printAndWait(
          `「要${sc()}直接用身子替您沐浴……这也太有失体统了！」`,
        );
        await era.printAndWait(
          `${player_name}看着嘴上责备、手下却已乖乖打好泡沫的${target_name}，只觉格外惹人怜爱。`,
        );
      }
      // CFLAG:TARGET:336  = 1（变量语义：CFLAG 族，TARGET:336）
      kojo.全身擦洗 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.全身擦洗 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「泡沫滑腻温热，贴在身上倒格外舒坦。${heart(1)}」`,
        );
        await era.printAndWait(
          `「唔……${heart(1)} 大人，您在替我涂抹还是在趁机捉弄人呢？${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}虽细致地为对方拭洗，腿间却不断渗出滑腻湿意，尽数混进了泡沫里。`,
        );
        // CFLAG:336  = 5（变量语义：CFLAG 族，336）
        kojo.全身擦洗 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.全身擦洗 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「请您安坐别动，交给我来便是。${heart(1)}」`,
        );
        await era.printAndWait(
          `「${sc()}会替大人洗得干干净净……唔！那、那种私密之处就不必您亲自动手回敬了吧。${heart(1)}」`,
        );
        // CFLAG:336  = 4（变量语义：CFLAG 族，336）
        kojo.全身擦洗 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.全身擦洗 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「这香皂起泡倒颇为绵密，用起来很是顺手。」`,
        );
        await era.printAndWait(`「请自重，那里不许乱碰。」`);
        // CFLAG:336  = 3（变量语义：CFLAG 族，336）
        kojo.全身擦洗 = 3;
      } else if (kojo.全身擦洗 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「沐浴时若是敢动什么歪心思，我可不会轻饶你……唔！」`,
        );
        // CFLAG:336  = 2（变量语义：CFLAG 族，336）
        kojo.全身擦洗 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 36) {
    if (kojo.骑乘位肛交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「呵呵，这次便由${target_name}用后庭好好伺候大人吧。${heart(1)}」`,
        );
        await era.printAndWait(`「请您放宽心，尽情享受便是。${heart(3)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「${heart(1)} 后庭正被您一点点撑开……唔嗯，好紧。${heart(1)}」`,
        );
        await era.printAndWait(
          `「唔……${heart(1)} 竟然连根部都尽数吞进后头去了。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「住手……后头被撑得生疼……唔、受不住了！」`,
        );
      }
      // CFLAG:TARGET:337  = 1（变量语义：CFLAG 族，TARGET:337）
      kojo.骑乘位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.骑乘位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「${heart(1)} 主人，连后庭都这般受用，实在不知羞耻。${heart(1)}」`,
          );
          await era.printAndWait(
            `「后头快撑不住了……${heart(1)} 腰根本不听使唤，自己就坐下去了。${heart(1)}」`,
          );
          await era.printAndWait(
            `「${heart(1)} 请责罚不知检点的${sc()}吧，怎样严厉我都甘愿受着。${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「唔啊……${heart(1)} 后庭正被您填得满满当当呢。${heart(3)}」`,
          );
          await era.printAndWait(
            `${target_name}唇边浮起妩媚笑意，缓缓起伏腰肢，紧致的后穴正死死咬合着闯入者。`,
          );
          await era.printAndWait(
            `「干脆把${sc()}彻底折腾坏吧，反正早已离不开您了。${heart(3)}」`,
          );
        }
        // CFLAG:337  = 7（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.骑乘位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「用后庭承欢，竟也能这般畅快。${heart(1)}」`);
        await era.printAndWait(
          `${maybe_opener('shoulder', target, 0.15)}「连后头都能如此动情……${sc()}真是越发不成体统了。${heart(1)}」`,
        );
        // CFLAG:337  = 6（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.骑乘位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「真没想到，后庭竟也会生出这般酥软的快意。${heart(1)}」`,
          );
          await era.printAndWait(
            `「${heart(1)} 严丝合缝地贴合进去了……唔，腰又要自己动起来了。${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「${heart(1)} 真是失礼……${sc()}竟成了连后庭都敏感至极的模样。${heart(1)}」`,
          );
          await era.printAndWait(
            `「${heart(1)} 咦？您准许我再放纵一些吗？」`,
          );
          await era.printAndWait(
            `「多谢大人恩典……那${sc()}便不客气地沉溺其中了。${heart(3)}」`,
          );
        }
        // CFLAG:337  = 5（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.骑乘位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「请用${sc()}这处不体面的后穴，尽情疏解吧。${heart(1)}」`,
        );
        // CFLAG:337  = 4（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.骑乘位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「后头已经热起来了……${sc()}这就为您动起来，请看好。${heart(1)}」`,
        );
        // CFLAG:337  = 3（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 3;
      } else if (kojo.骑乘位肛交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「竟然……整根都进到后头去了……不行，快退出去！」`,
        );
        // CFLAG:337  = 2（变量语义：CFLAG 族，337）
        kojo.骑乘位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 37) {
    if (kojo.肛门侍奉 === 0 && allow_legacy_resist_first(target)) {
      if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(`「这种侍奉……${sc()}还是头一回做呢……」`);
        await era.printAndWait(`${target_name}收敛心神，俯身以唇舌轻柔侍奉起后庭。`);
      } else {
        await era.printAndWait(
          `「竟要我用嘴去碰这种地方……唔、太失礼了……」`,
        );
      }
      // CFLAG:TARGET:338  = 1（变量语义：CFLAG 族，TARGET:338）
      kojo.肛门侍奉 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.肛门侍奉 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「既然是主人的吩咐，连这处${sc()}也会为您侍奉妥当。${heart(1)}」`,
        );
        await era.printAndWait(`「每一道褶皱，都会仔细为您舔拭干净。${heart(3)}」`);
        await era.printAndWait(
          `「唔……连这处的味道都渐渐习惯了，舌尖竟有些停不下来。${heart(1)}」`,
        );
        // CFLAG:338  = 5（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.肛门侍奉 <= 3 || game.kojo.口上开关 === 2)
      ) {
        era.print(`「连这里都要我俯首侍奉吗……${heart(1)}」`);
        era.print(`「既然如此，我会更仔细地用舌尖伺候好的。${heart(1)}」`);
        // CFLAG:338  = 4（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.肛门侍奉 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……请容我缓一口气……」`);
        await era.printAndWait(`「${sc()}的嘴唇……沾上这等味道了……唔……」`);
        // CFLAG:338  = 3（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 3;
      } else if (kojo.肛门侍奉 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「唔……轻些按我的头……咳……」`);
        await era.printAndWait(`「够了……请饶过我这一遭吧……」`);
        // CFLAG:338  = 2（变量语义：CFLAG 族，338）
        kojo.肛门侍奉 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 38) {
    if (kojo.足交 === 0 && allow_legacy_resist_first(target)) {
      await era.printAndWait(`「想被我踩在脚下吗？您的兴致还真是别致。」`);
      // CFLAG:TARGET:339  = 1（变量语义：CFLAG 族，TARGET:339）
      kojo.足交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:20`) >= 3 &&
        (kojo.足交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          era.print(`「呵呵，${heart(1)}`);
        } else {
          era.print(`「被这样踩踏着，很受用吧？`);
        }
        if (rand_n(2) === 0) {
          await era.printAndWait(`不必强忍，再多发出些动听的声音给我听听。」`);
        } else {
          await era.printAndWait(
            `心里还盼着我怎样对待您，不妨老实告诉${scf()}吧，真是个无可救药的人。」`,
          );
        }
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「若肯老实求饶，我便多赏您几分快意。${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「若肯乖乖开口，我就用足心为您夹得更紧些。${heart(1)}」`,
          );
        }
        // CFLAG:TARGET:339  = 5（变量语义：CFLAG 族，TARGET:339）
        kojo.足交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:20`) >= 3 &&
        (kojo.足交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (era_flag.assi > 0 && era_flag.assiplay) {
          await era.printAndWait(
            `「${scf()}会好好管教您，直到您彻底服帖为止。」`,
          );
          await era.printAndWait(`「请做好觉悟吧。${heart(3)}」`);
        } else {
          await era.printAndWait(`「呵呵${heart(1)}，寻常的欢愉已经满足不了您了吗？」`);
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「偏偏喜欢讨要这等折辱，真叫人拿您没办法。${heart(1)}」`,
          );
        }
        // CFLAG:TARGET:339  = 4（变量语义：CFLAG 族，TARGET:339）
        kojo.足交 = 4;
        return 0;
      } else if (
        era.get(`abl:${target}:20`) >= 1 &&
        (kojo.足交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「来吧，您不是正盼着被我踩上去吗？」`);
        } else {
          await era.printAndWait(`「就这么想被${scf()}踩在足下吗？」`);
        }
        if (rand_n(3) === 0) {
          await era.printAndWait(`「您这副甘之如饴的模样，真让人瞧不起。」`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「真是无可救药的恶劣嗜好呢。」`);
        } else {
          await era.printAndWait(`「如此低俗的渴求，实在令人不齿。」`);
        }
        // CFLAG:TARGET:339  = 3（变量语义：CFLAG 族，TARGET:339）
        kojo.足交 = 3;
        return 0;
      } else if (kojo.足交 <= 1 || game.kojo.口上开关 === 2) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「竟要我用脚来替您做这种事吗？」`);
        } else {
          await era.printAndWait(`「您确定要我用脚来伺候？」`);
        }
        if (rand_n(2) === 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「恕我实在无法理解您的兴致。」`);
        } else {
          await era.printAndWait(`「这等癖好，真是令人费解。」`);
        }
        // CFLAG:TARGET:339  = 2（变量语义：CFLAG 族，TARGET:339）
        kojo.足交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 40) {
    if (kojo.打屁股 === 0 && allow_legacy_resist_first(target)) {
      await era.printAndWait(
        `「住手！请别这样掌掴${target_name}……好痛！」`,
      );
      // CFLAG:TARGET:341  = 1（变量语义：CFLAG 族，TARGET:341）
      kojo.打屁股 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.打屁股 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「${heart(1)} 啊……火辣辣的，却又酥麻得发颤……${heart(3)}」`,
        );
        await era.printAndWait(
          `${target_name}的臀瓣被接连拍打，已然浮起一片醒目的绯红。`,
        );
        await era.printAndWait(
          `「是${sc()}失仪在先……请主人再重重责罚${sc()}吧。${heart(1)}」`,
        );
        // CFLAG:TARGET:341  = 5（变量语义：CFLAG 族，TARGET:341）
        kojo.打屁股 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.打屁股 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「${heart(1)} 唔啊……每一下都又痛又烫……${heart(1)}」`,
        );
        await era.printAndWait(
          `「魔王大人，请再严厉些管教${target_name}吧。${heart(1)}」`,
        );
        await era.printAndWait(
          `每落下一掌，${target_name}的眉眼便松散一分，竟露出了近乎陶醉的失神神色。`,
        );
        // CFLAG:TARGET:341  = 4（变量语义：CFLAG 族，TARGET:341）
        kojo.打屁股 = 4;
        return 0;
      } else if (
        era.get(`mark:${target}:0`) === 3 &&
        era.get(`mark:${target}:2`) === 3 &&
        (kojo.打屁股 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「是……${target_name}这就端正地抬高腰臀，方便您责罚……啊！」`,
        );
        await era.printAndWait(
          `${target_name}顺从地将臀瓣抬起，随着轻颤似在无声邀约下一记掌风。`,
        );
        // CFLAG:TARGET:341  = 3（变量语义：CFLAG 族，TARGET:341）
        kojo.打屁股 = 3;
        return 0;
      } else if (kojo.打屁股 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「请住手……不要再打了……好痛！」`);
        await era.printAndWait(
          `${target_name}的臀瓣已被拍得红肿发烫，眼角不断滚落隐忍的泪珠。`,
        );
        // CFLAG:TARGET:341  = 2（变量语义：CFLAG 族，TARGET:341）
        kojo.打屁股 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 41) {
    if (kojo.鞭 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「若这是您的意旨，请责罚${target_name}吧。${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「唔……这一鞭，我受着便是。${heart(1)}」`);
        await era.printAndWait(`「不过是皮肉之痛……我还撑得住。」`);
      } else {
        await era.printAndWait(`「住手！别拿鞭子抽我！」`);
      }
      // CFLAG:TARGET:342  = 1（变量语义：CFLAG 族，TARGET:342）
      kojo.鞭 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.鞭 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「${heart(1)} 可以再重一些……请尽情挥下来吧。${heart(1)}」`,
        );
        await era.printAndWait(
          `「${heart(1)} 明明挨着鞭责，身子却偏偏热得发慌。${heart(1)}」`,
        );
        await era.printAndWait(
          `长鞭每抽落一次，${target_name}腿间便跟着溅出点点晶莹湿意。`,
        );
        // CFLAG:TARGET:342  = 9（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.鞭 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「${heart(1)} 一听见鞭声就腿软发烫，${sc()}真是彻底不成体统了。${heart(1)}」`,
        );
        await era.printAndWait(`「哪怕抽到昏厥，我也甘愿受着。${heart(1)}」`);
        await era.printAndWait(
          `鞭梢每每落下便激起一声压抑的娇吟，令${player_name}手下的挥鞭愈发果决。`,
        );
        // CFLAG:TARGET:342  = 8（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.鞭 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「请再严厉些管教${sc()}吧。${heart(1)}」`,
        );
        await era.printAndWait(
          `每挨一下抽打，${target_name}的身躯便不受控地轻扭着迎合。`,
        );
        // CFLAG:TARGET:342  = 7（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 7;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.鞭 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「${heart(1)} 呼……抽过的地方火辣辣的，连深处都在跟着抽紧。${heart(1)}」`,
        );
        await era.printAndWait(
          `「请别手软……再多责罚${sc()}一些吧。${heart(1)}」`,
        );
        // CFLAG:TARGET:342  = 6（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.鞭 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「${heart(1)} 真是痛快得叫人发抖……${heart(1)}」`,
        );
        await era.printAndWait(
          `长鞭每次挥落，${target_name}的秘处便跟着溢出一股热流。`,
        );
        // CFLAG:TARGET:342  = 5（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.鞭 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「请饶过${target_name}吧……别再抽了……」`);
        await era.printAndWait(
          `${target_name}肩背轻颤，眼底满是难以掩饰的惊惧。`,
        );
        // CFLAG:TARGET:342  = 4（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 4;
      } else if (
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.鞭 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔……明明该痛彻心扉的……为何小腹反倒泛起热意……」`,
        );
        await era.printAndWait(
          `每落下一鞭，${target_name}便死死并紧双腿，咬唇忍耐着陌生的异样躁动。`,
        );
        // CFLAG:TARGET:342  = 3（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 3;
      } else if (kojo.骑乘位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不要……求你住手，别再用鞭子打我了！」`);
        // CFLAG:TARGET:342  = 2（变量语义：CFLAG 族，TARGET:342）
        kojo.鞭 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 42) {
    if (kojo.针 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「请住手！万万不可用这种东西……请饶过${sc()}吧！」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「${sc()}究竟犯了什么错，竟要受此酷刑……啊！」`,
        );
      } else {
        await era.printAndWait(
          `「你拿这细针想做什么……别过来！住手！」`,
        );
      }
      // CFLAG:TARGET:343  = 1（变量语义：CFLAG 族，TARGET:343）
      kojo.针 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.针 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「${heart(1)} 真古怪……明明刺痛入骨，却让人浑身发麻得停不下来。${heart(1)}」`,
        );
        await era.printAndWait(
          `细针刺破肌肤渗出血珠，${target_name}唇边却逸出一声近乎愉悦的轻喘。`,
        );
        // CFLAG:TARGET:343  = 9（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.针 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「针尖在里头轻捻……整片肌肤都发麻发软了。${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}垂眸感受着那股麻痒异样，神情有些恍惚。`);
        // CFLAG:TARGET:343  = 8（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.针 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「是${sc()}失仪惹您不快了……还请宽恕我这一回。」`,
        );
        await era.printAndWait(`${target_name}难忍尖锐刺痛，终究红着眼眶落下了泪。`);
        // CFLAG:TARGET:343  = 7（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 7;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.针 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「若是您的兴致……请再多刺进几分吧。${heart(1)}」`,
        );
        await era.printAndWait(
          `殷红血珠自雪肤渗出，${target_name}却发出压抑而满足的低吟。`,
        );
        // CFLAG:TARGET:343  = 6（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.针 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……刺得好深……酥麻得连指尖都使不上力。${heart(1)}」`);
        await era.printAndWait(`${target_name}对自己生出的奇异麻痒感暗自心惊。`);
        // CFLAG:TARGET:343  = 5（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.针 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「请饶过${target_name}吧……这样刺痛实在太难熬了，求你停手……」`,
        );
        await era.printAndWait(`${target_name}被尖锐的痛楚逼出了泪水，肩头不住发抖。`);
        // CFLAG:TARGET:343  = 4（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 4;
      } else if (
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.针 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「刺过的地方……整个都麻软下来了。${heart(1)}」`);
        await era.printAndWait(`${target_name}望着针痕，对那股诡异的麻意倍感困惑。`);
        // CFLAG:TARGET:343  = 3（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 3;
      } else if (kojo.针 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「不要！快把针拿开！」`);
        // CFLAG:TARGET:343  = 2（变量语义：CFLAG 族，TARGET:343）
        kojo.针 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 43 && era.get(`tequip:${target}:43`)) {
    if (kojo.眼罩 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「要蒙住我的双眼吗？也好，既看不见，便全凭您做主了。${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「眼前一片漆黑……大人此刻正瞧着我哪一处呢？光想着，身子便热了。${heart(1)}」`);
      } else {
        await era.printAndWait(`「蒙住眼睛做什么？什么都看不见实在失礼，请快些取下。」`);
      }
      // CFLAG:TARGET:344  = 1（变量语义：CFLAG 族，TARGET:344）
      kojo.眼罩 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.眼罩 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「请继续吧。反正我什么也瞧不见，无论您想做什么，我都乖乖受着。${heart(3)}」`);
        // CFLAG:TARGET:344  = 9（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「黑暗早已不再令人不安，反倒只剩大人的动静格外清晰，真叫人害臊。${heart(1)}」`);
        // CFLAG:TARGET:344  = 8（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.眼罩 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「视觉被遮蔽后，您指尖落下的每一寸，都变得分外鲜明。${heart(1)}」`);
        // CFLAG:TARGET:344  = 7（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 7;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.眼罩 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「请容我缓一缓……明明眼前全黑，却反倒更觉羞赧。${heart(1)}」`);
        // CFLAG:TARGET:344  = 6（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「既蒙住了眼，动手前还请先出声告知，免得我失态惊呼。」`);
        // CFLAG:TARGET:344  = 5（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.眼罩 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「哎呀，至少先知会一声呀，这样突然遮眼，教我如何维持仪态。${heart(1)}」`);
        // CFLAG:TARGET:344  = 4（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 4;
      } else if (
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.眼罩 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「眼前骤然一黑，实在让人心慌……请快些替我摘下来。」`);
        // CFLAG:TARGET:344  = 3（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 3;
      } else if (kojo.眼罩 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「怎么突然蒙住我的眼睛？你究竟打算做什么？」`);
        // CFLAG:TARGET:344  = 2（变量语义：CFLAG 族，TARGET:344）
        kojo.眼罩 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 43 &&
    ((era.get(`tequip:${target}:43`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.眼罩着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「总算重见光亮了……请让我好好端详大人的面容吧。${heart(1)}」`);
      // CFLAG:380  = 3（变量语义：CFLAG 族，380）
      kojo.眼罩着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.眼罩着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「又能看见您了，心里踏实了许多。${heart(1)}」`);
      // CFLAG:380  = 2（变量语义：CFLAG 族，380）
      kojo.眼罩着脱 = 2;
    } else if (kojo.眼罩着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「无端遮人视线，果然还是太不讲礼数了。」`);
      // CFLAG:380  = 1（变量语义：CFLAG 族，380）
      kojo.眼罩着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 44 && era.get(`tequip:${target}:44`)) {
    if (kojo.绳子 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「嗯，若您喜欢，再捆紧些也无妨。${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「何必动用绳索呢？${sc()}早就彻底属于大人了。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「太失礼了，快替我解开！」`);
      }
      // CFLAG:TARGET:345  = 1（变量语义：CFLAG 族，TARGET:345）
      kojo.绳子 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.绳子 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「再勒紧些也没关系，我受得住。${heart(1)}」`,
        );
        await era.printAndWait(
          `「若是就这样被您彻底占有${heart(1)}，倒真是再美妙不过了。${heart(3)}」`,
        );
        await era.printAndWait(`绳索越收越紧，${target_name}腿间已然湿滑一片。`);
        // CFLAG:TARGET:345  = 9（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.绳子 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「${heart(1)} 呼……麻绳深深嵌进肌肤里了。${heart(1)}」`,
        );
        await era.printAndWait(
          `「已经……连指尖都动弹不得了，主人。${heart(3)}」`,
        );
        await era.printAndWait(
          `${target_name}虽被缚住，眼波却流转着隐秘的期待望向你。`,
        );
        // CFLAG:TARGET:345  = 8（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.绳子 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「绳结连胸口都紧紧勒住了……${heart(1)}」`);
        await era.printAndWait(`${target_name}垂眸望着身上的绳痕，唇角竟噙着浅浅笑意。`);
        // CFLAG:TARGET:345  = 7（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 7;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.绳子 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「不行……勒得太紧，实在难耐。${heart(1)}」`);
        await era.printAndWait(
          `「连腿心都被麻绳紧紧抵住……明明难受，却又酥麻得发颤。${heart(1)}」`,
        );
        await era.printAndWait(
          `粗绳将${target_name}束得动弹不得，她却仰起脖颈，发出近乎沉醉的娇喘。`,
        );
        // CFLAG:TARGET:345  = 6（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.绳子 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「请再稍微收紧一些吧。${heart(1)}」`);
        await era.printAndWait(
          `「被这样牢牢缚在手心，反倒更真切地感到${target_name}是大人的人了。${heart(3)}」`,
        );
        await era.printAndWait(
          `${target_name}任由绳索缠身，神情竟透出几分安然与惬意。`,
        );
        // CFLAG:TARGET:345  = 5（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.绳子 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「${sc()}正被大人亲手缚住呢……${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}目光迷离，安静地承受着绳索的束缚。`);
        // CFLAG:TARGET:345  = 4（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 4;
      } else if (
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.绳子 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔，绳子请再${heart(1)}勒紧半分吧。${heart(1)}」`,
        );
        await era.printAndWait(
          `绳索每收紧一寸，${target_name}喉间便溢出一声更甜腻的低吟。`,
        );
        // CFLAG:TARGET:345  = 3（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 3;
      } else if (kojo.绳子 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「请住手……勒得太紧、快喘不过气了，快替我解开！」`,
        );
        // CFLAG:TARGET:345  = 2（变量语义：CFLAG 族，TARGET:345）
        kojo.绳子 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 44 &&
    ((era.get(`tequip:${target}:44`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.绳子着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「其实，被绳子这样绑着，倒也不算讨厌呢。${heart(1)}」`,
      );
      // CFLAG:385  = 2（变量语义：CFLAG 族，385）
      kojo.绳子着脱 = 2;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.绳子着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「若是您愿意，就算绑上一整日，${sc()}也毫无怨言。${heart(1)}」`,
      );
      // CFLAG:385  = 2（变量语义：CFLAG 族，385）
      kojo.绳子着脱 = 2;
    } else if (kojo.绳子着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「手腕上勒出的红痕，竟这么深……」`);
      // CFLAG:385  = 1（变量语义：CFLAG 族，385）
      kojo.绳子着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 45 && era.get(`tequip:${target}:45`)) {
    if (kojo.口塞 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「唔……嗯……${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「唔嗯……${heart(1)}」`);
      } else {
        await era.printAndWait(`「唔……唔！」`);
      }
      // CFLAG:TARGET:346  = 1（变量语义：CFLAG 族，TARGET:346）
      kojo.口塞 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.口塞 <= 8 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「嗯唔……${heart(1)}」`);
        // CFLAG:TARGET:346  = 9（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 9;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.口塞 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔、嗯……${heart(1)}」`);
        // CFLAG:TARGET:346  = 8（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 8;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.口塞 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔嗯……嗯……${heart(1)}」`);
        // CFLAG:TARGET:346  = 7（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 7;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 5 &&
        (kojo.口塞 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「唔……嗯……${heart(1)}」`);
        // CFLAG:TARGET:346  = 6（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.口塞 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「嗯……唔……${heart(1)}」`);
        // CFLAG:TARGET:346  = 5（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.口塞 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔嗯……${heart(1)}」`);
        // CFLAG:TARGET:346  = 4（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 4;
      } else if (
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.口塞 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……！」`);
        // CFLAG:TARGET:346  = 3（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 3;
      } else if (kojo.口塞 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔、唔……！」`);
        // CFLAG:TARGET:346  = 2（变量语义：CFLAG 族，TARGET:346）
        kojo.口塞 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 45 &&
    ((era.get(`tequip:${target}:45`) || 0) === 0)
  ) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.口塞着脱 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「呼……主人，总算能开口唤您了。${heart(1)}」`);
      // CFLAG:386  = 3（变量语义：CFLAG 族，386）
      kojo.口塞着脱 = 3;
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (kojo.口塞着脱 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「堵着嘴实在难受得紧，连话都说不清。${heart(1)}」`,
      );
      // CFLAG:386  = 2（变量语义：CFLAG 族，386）
      kojo.口塞着脱 = 2;
    } else if (kojo.口塞着脱 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「咳……下回请别塞得这么久。」`);
      // CFLAG:386  = 1（变量语义：CFLAG 族，386）
      kojo.口塞着脱 = 1;
    }
    return 0;
  }

  if (era_flag.selectcom === 46 && era.get(`tequip:${target}:46`)) {
    if (kojo.灌肠肛塞 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「灌进来了……${heart(1)} 温热的药液在腹中翻涌，既涨又烫。${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「不行……${sc()}的小腹变得好奇怪，滚烫得发胀，快停下来！」`,
        );
      } else {
        await era.printAndWait(
          `「小腹胀得难受……请您先停手吧……」`,
        );
      }
      // CFLAG:TARGET:347  = 1（变量语义：CFLAG 族，TARGET:347）
      kojo.灌肠肛塞 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.灌肠肛塞 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「${heart(1)} 里头好烫……越灌越胀了。${heart(1)}」`,
        );
        await era.printAndWait(
          `「唔${heart(1)}……别这样轻柔地揉我小腹${heart(1)}，再揉就真要忍不住了。${heart(1)}」`,
        );
        await era.printAndWait(
          `「呼……灌进来太多了，小腹沉甸甸的。${heart(3)}」`,
        );
        // CFLAG:347  = 7（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.灌肠肛塞 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「温热的液体直往深处涌……${heart(1)} 又涨又烫，叫人发软。${heart(1)}」`,
        );
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「主人，若您想瞧我这副狼狈忍耐的模样，便请看个够吧。${heart(1)}」`,
        );
        // CFLAG:347  = 6（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.灌肠肛塞 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「小腹在咕噜噜作响……实在失礼。${heart(1)}」`,
        );
        await era.printAndWait(
          `「竟把这般不堪入目的窘态全暴露在您眼前了。${heart(1)}」`,
        );
        await era.printAndWait(
          `「不过，若是大人的话，倒也无妨……请看着我吧。${heart(1)}」`,
        );
        // CFLAG:347  = 5（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.灌肠肛塞 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「小腹一直发出难听的声响……${heart(1)}」`,
        );
        await era.printAndWait(`「实在太难受了……请饶过我这一次吧……唔。」`);
        // CFLAG:347  = 4（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.灌肠肛塞 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「小腹绞得发慌，后头也古怪得很……求您快停下来！」`,
        );
        // CFLAG:347  = 3（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 3;
      } else if (kojo.灌肠肛塞 <= 1 || game.kojo.口上开关 === 2) {
        if (era.get(`tequip:${target}:54`) === 1 && era_flag.prevcom === 46) {
          await era.printAndWait(
            `「万万不可！赤身在人前做那种事……唔、肚子好疼！」`,
          );
        } else if (era_flag.prevcom === 46) {
          await era.printAndWait(
            `「住手！别再往里灌了……肚子快撑破了！」`,
          );
        } else {
          await era.printAndWait(
            `${maybe_opener('shoulder', target, 0.15)}「小腹胀得实在煎熬……请别再这样折磨${sc()}了……」`,
          );
        }
        // CFLAG:347  = 2（变量语义：CFLAG 族，347）
        kojo.灌肠肛塞 = 2;
      }
      return 0;
    }
  } else if (
    era_flag.selectcom === 46 &&
    ((era.get(`tequip:${target}:46`) || 0) === 0)
  ) {
    if (kojo.灌肠肛塞着脱 === 0) {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        era.get(`abl:${target}:21`) >= 3
      ) {
        if (
          era.get(`tequip:${target}:54`) === 1 &&
          era.get(`tequip:${target}:53`) === 1
        ) {
          if (era.get(`tequip:${target}:44`) === 0) {
            await era.printAndWait(
              `${target_name}竟亲手分开后庭，将本应羞于见人的失仪一幕展露无遗。`,
            );
          }
          await era.printAndWait(
            `「唔……啊……实在忍耐不住了！${black_heart(1)}」`,
          );
          await era.printAndWait(
            `「啊……${black_heart(1)} 您要看便看吧${black_heart(1)}，要录下来也随您。${black_heart(1)}」`,
          );
          await era.printAndWait(
            `「后庭被彻底撑开了……${black_heart(1)} 哗啦啦地止不住了……${black_heart(1)}」`,
          );
          await era.printAndWait(
            `「竟像畜生一样当众失态……请看好这副因极度羞耻而发颤的身子吧。${black_heart(1)}」`,
          );
        } else if (era.get(`tequip:${target}:54`) === 1) {
          await era.printAndWait(
            `「唔……${black_heart(1)} 啊……${black_heart(1)} 停不下来，整个人都要昏过去了！${black_heart(1)}」`,
          );
          await era.printAndWait(
            `「来了……${black_heart(1)} 在众人眼前大张着后穴……连体面都顾不得了！${black_heart(1)}」`,
          );
          await era.printAndWait(
            `「耻辱到极致，竟反倒生出这般酥麻的快意……${black_heart(1)} 实在无药可救了。${black_heart(1)}」`,
          );
        } else if (era.get(`tequip:${target}:53`) === 1) {
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「${target_name}这副最不堪的失仪之态${black_heart(1)}，请您务必细细观赏。${black_heart(1)}」`,
          );
          await era.printAndWait(
            `「唔啊${black_heart(1)}……又涌出来了${black_heart(1)}，彻底失控了！${black_heart(1)}」`,
          );
          await era.printAndWait(
            `「滑腻滚烫地一泻千里${black_heart(1)}……${sc()}的脑袋都空白了。${black_heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `${target_name}在初次强制排泄的羞耻与失控中，浑身止不住地剧烈轻颤。`,
          );
          await era.printAndWait(
            `「啊……${black_heart(1)} 真是奇耻大辱${black_heart(1)}……可为何偏偏这样畅快！${black_heart(1)}」`,
          );
          await era.printAndWait(
            `「如此越界的苛责，倒正配得上如今彻底堕落的${sc()}。${black_heart(1)}」`,
          );
        }
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「纵然${sc()}甘愿做主人的奴仆，这……这也实在太过分了！${black_heart(1)}」`,
        );
        await era.printAndWait(
          `「啊${black_heart(1)}……止不住了……倾泻得没完没了！${black_heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「请别看……唯独这副模样，绝不想映进主人眼底……唔，求您别看！」`,
        );
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        era.get(`abl:${target}:21`) >= 3
      ) {
        if (
          era.get(`talent:${target}:成为勇者前的生活`) === 5 ||
          era.get(`talent:${target}:成为勇者前的生活`) === 7 ||
          era.get(`talent:${target}:成为勇者前的生活`) === 9 ||
          era.get(`talent:${target}:成为勇者前的生活`) === 20
        ) {
          // 同一行输出：无后缀 PRINTFORM 链，
          // 是四选一的出身（IF 链收行，#623）
          const former_life = era.get(`talent:${target}:成为勇者前的生活`);
          await era.printAndWait(
            (former_life === 5
              ? `「从娼妇`
              : former_life === 7
                ? `「从乞丐`
                : former_life === 9
                  ? `「从贫民`
                  : `「从奴隶`) + `一路熬成勇者，本以为总算能摆脱那段不堪的过往……」`,
          );
          await era.printAndWait(
            `「${sc()}究竟是怎么一步步落到这般田地的……」`,
          );
          if (era.get(`tequip:${target}:53`) === 1) {
            await era.printAndWait(
              `${maybe_opener('breath', target, 0.15)}「全被水晶球录下来了……${sc()}最不堪的丑态，竟成了铁证……」`,
            );
          }
          await era.printAndWait(
            `「呀……怎么会这样……被迫排泄这等奇耻大辱，为何竟让我浑身发麻……」`,
          );
        } else {
          era.print(
            `在初次强制排泄的极度羞耻中，${target_name}的身体却记住了那份错乱的快意。`,
          );
          await era.printAndWait(
            `「胡说……这种事怎么可能会舒服……啊？唔、停不下来！${black_heart(1)}」`,
          );
        }
      } else {
        if (
          era.get(`talent:${target}:成为勇者前的生活`) === 5 ||
          era.get(`talent:${target}:成为勇者前的生活`) === 7 ||
          era.get(`talent:${target}:成为勇者前的生活`) === 9 ||
          era.get(`talent:${target}:成为勇者前的生活`) === 20
        ) {
          // 同一行输出（与上一段同型，
          // IF 链收行，#623）
          const former_life = era.get(`talent:${target}:成为勇者前的生活`);
          const origin_word =
            former_life === 5
              ? `娼妇`
              : former_life === 7
                ? `乞丐`
                : former_life === 9
                  ? `贫民`
                  : `奴隶`;
          await era.printAndWait(
            `「住手！这、这般待遇，岂不是连` +
              origin_word +
              `都不如吗！」`,
          );
          await era.printAndWait(
            `「${sc()}好不容易才以勇者之身挣脱泥沼……怎么又要受此折辱！」`,
          );
          if (era.get(`tequip:${target}:53`) === 1) {
            await era.printAndWait(
              `「别拍！求你别把${sc()}这副狼狈模样刻进水晶球里！」`,
            );
          }
          await era.printAndWait(
            `「停下……已经什么都不剩了……求你住手！」`,
          );
        } else if (
          era.get(`tequip:${target}:54`) === 1 &&
          era.get(`tequip:${target}:53`) === 1
        ) {
          era.print(
            `水晶球忠实录下了只戴着项圈、赤身在迷宫中被迫排泄的${target_name}。`,
          );
          await era.printAndWait(
            `「这等奇耻大辱，我绝不会饶恕你……绝对不会！」`,
          );
          await era.printAndWait(
            `「终有一日，我定要亲手砸碎那枚水晶球……唔、又来了，快停下！」`,
          );
        } else if (era.get(`tequip:${target}:54`) === 1) {
          await era.printAndWait(
            `「我认输了……至少让我去隐蔽之处再……啊！不要！」`,
          );
          await era.printAndWait(
            `「竟在迷宫这种地方当众失禁……简直无地自容！」`,
          );
        } else if (era.get(`tequip:${target}:53`) === 1) {
          era.print(
            `留影水晶球分毫不差地将${target_name}的狼狈从头到尾收进其中。`,
          );
          await era.printAndWait(
            `「连遮蔽都没有的地方……竟要我当众暴露这般丑态……」`,
          );
          await era.printAndWait(
            `「撑不住了……唔！又泄出来了……别看，求你别看！」`,
          );
        } else {
          await era.printAndWait(
            `「魔王，你的折辱手段当真层出不穷……唔！」`,
          );
          await era.printAndWait(
            `「我并非无智野兽，你怎能在这种地方逼${sc()}出丑……」`,
          );
          await era.printAndWait(
            `「唔……又压不住了……！」`,
          );
        }
      }
      // CFLAG:TARGET:387  = 1（变量语义：CFLAG 族，TARGET:387）
      kojo.灌肠肛塞着脱 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.灌肠肛塞着脱 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (era.get(`tequip:${target}:54`) === 1) {
          if (rand_n(2) === 0) {
            era.print(`「唔啊……${heart(1)}`);
          } else {
            era.print(`「哈啊……${heart(1)}`);
          }
          if (rand_n(2) === 0) {
            era.print(`控制不住了……${heart(3)}`);
          } else {
            era.print(`里头全涌出来了……${heart(3)}`);
          }
          if (rand_n(2) === 0) {
            await era.printAndWait(`真是太失仪了！${heart(3)}」`);
          } else {
            await era.printAndWait(`整个人都发软了！${heart(3)}」`);
          }

          for (const count of era.getAddedCharacters()) {
            if (
              chara(count).invasion.状态 === 2 &&
              chara(count).dungeon.侵攻阶层 === 9 &&
              era.get(`abl:${target}:17`) >= 5
            ) {
              if (rand_n(3) === 0) {
                // 同一行输出：无后缀
                // PRINTFORM 链，三选一遭遇的 RAND 链
                // 按原序先抽，末尾收行（#623）
                await era.printAndWait(
                  `「${black_heart(1)} 一想到${sc()}留下的痕迹，若是被探索迷宫的勇者` +
                    (rand_n(3) === 0
                      ? `找到`
                      : rand_n(2) === 0
                        ? `一不小心捡到`
                        : `无意中踩到`) +
                    `，心里竟止不住地发烫。${black_heart(1)}」`,
                );
                await era.printAndWait(
                  `「明知荒唐，却实在叫人按捺不住战栗。${black_heart(1)}」`,
                );
              } else if (rand_n(2) === 0) {
                await era.printAndWait(
                  `「赤身漫步在迷宫里，还这般肆无忌惮地失仪……${black_heart(1)}」`,
                );
                await era.printAndWait(
                  `${maybe_opener('profile', target, 0.15)}「有脚步声靠近了……他们很快便会撞见${sc()}这副不堪的模样吧。${black_heart(1)}」`,
                );
              } else {
                await era.printAndWait(
                  `「主人，还有暗处的诸位，请一并观赏吧。${black_heart(1)}」`,
                );
                await era.printAndWait(
                  `「赤身的${target_name}正在迷宫里彻底失态……请好好记住这副有失体统的光景。${black_heart(1)}」`,
                );
              }
              // CFLAG:387  = 7（变量语义：CFLAG 族，387）
              kojo.灌肠肛塞着脱 = 7;
              return 0;
            }
          }

          if (era.get(`tequip:${target}:53`) === 1) {
            if (rand_n(3) === 0) {
              await era.printAndWait(
                `「全都录进去了……${black_heart(1)} ${target_name}在野外的丑态，分毫不落。${black_heart(1)}」`,
              );
            } else if (rand_n(2) === 0) {
              await era.printAndWait(
                `「又涌出来了……${black_heart(1)} 请再看得仔细些，多留些影像吧。${black_heart(1)}」`,
              );
            } else {
              await era.printAndWait(
                `「既赤身暴露，又当众失禁……${black_heart(1)} 这种羞耻竟叫人欲罢不能。${black_heart(1)}」`,
              );
            }
          } else {
            if (rand_n(3) === 0) {
              await era.printAndWait(
                `「在这样的地方泄出这么多……实在叫人浑身发烫。${black_heart(1)}」`,
              );
            } else if (rand_n(2) === 0) {
              await era.printAndWait(
                `${maybe_opener('lashes', target, 0.15)}「主人，请直视${sc()}在野外的失态吧，不必移开目光。${black_heart(1)}」`,
              );
            } else {
              await era.printAndWait(
                `「根本收不住了……${black_heart(1)} 赤身露体地在迷宫里一泻千里。${black_heart(1)}」`,
              );
            }
          }
        } else {
          if (rand_n(2) === 0) {
            await era.printAndWait(
              `「停不下来……${black_heart(1)} 腹中一空，反倒涌起诡异的舒畅。${black_heart(1)}」`,
            );
          } else {
            await era.printAndWait(
              `「唔……${black_heart(1)} 灌肠液连带着全冲出来了……实在太磨人。${black_heart(1)}」`,
            );
          }
        }
        // CFLAG:387  = 7（变量语义：CFLAG 族，387）
        kojo.灌肠肛塞着脱 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.灌肠肛塞着脱 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (era.get(`tequip:${target}:54`) === 1) {
          if (rand_n(2) === 0) {
            era.print(`「唔啊……${heart(1)}`);
          } else {
            era.print(`「哈啊……${heart(1)}`);
          }
          if (rand_n(2) === 0) {
            era.print(`肚子好涨……${heart(3)}`);
          } else {
            era.print(`已经压不住了……${heart(3)}`);
          }
          if (rand_n(2) === 0) {
            await era.printAndWait(`要彻底失态了！${heart(3)}」`);
          } else {
            await era.printAndWait(`请别看这里！${heart(3)}」`);
          }
          if (rand_n(2) === 0) {
            await era.printAndWait(
              `「主人……唔${heart(1)}，求您别盯着那里看。${heart(3)}」`,
            );
          } else {
            await era.printAndWait(
              `「停不下来了……在这种地方，${scf()}真的要当众失仪了！${heart(3)}」`,
            );
          }
        } else {
          await era.printAndWait(
            `「${heart(1)} 主人……实在忍耐不住了！${heart(3)}」`,
          );
        }
        // CFLAG:387  = 6（变量语义：CFLAG 族，387）
        kojo.灌肠肛塞着脱 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.灌肠肛塞着脱 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「请别看那里……真的撑不住了……求您转过头去！」`,
        );
        // CFLAG:387  = 4（变量语义：CFLAG 族，387）
        kojo.灌肠肛塞着脱 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (kojo.灌肠肛塞着脱 <= 2 || game.kojo.口上开关 === 2)
      ) {
        for (const count of era.getAddedCharacters()) {
          if (
            era.get(`tequip:${target}:54`) === 1 &&
            chara(count).invasion.状态 === 2 &&
            chara(count).dungeon.侵攻阶层 === 9 &&
            era.get(`abl:${target}:17`) >= 5
          ) {
            if (rand_n(3) === 0) {
              await era.printAndWait(
                `「怎么会这么舒服……！不管是魔物还是勇者，若是撞见了可怎么好！」`,
              );
              await era.printAndWait(
                `「赤身在迷宫里失态的样子……心里竟隐隐生出想被人瞧见的念头。」`,
              );
            } else if (rand_n(2) === 0) {
              await era.printAndWait(
                `「明知万万不可，可身子却偏偏发颤发烫……唔。」`,
              );
              await era.printAndWait(
                `「在随时会有人经过的迷宫里如此失仪，竟让人渐渐上了瘾。」`,
              );
            } else {
              await era.printAndWait(
                `${maybe_opener('lashes', target, 0.15)}「停不下来！好像有人走近了……可我根本收不住！」`,
              );
              await era.printAndWait(
                `「在迷宫里赤身排泄，竟连停下的念头都生不出来……实在太荒唐了。」`,
              );
            }
            // CFLAG:387  = 3（变量语义：CFLAG 族，387）
            kojo.灌肠肛塞着脱 = 3;
            return 0;
          } else if (
            era.get(`tequip:${target}:54`) === 1 &&
            chara(count).invasion.状态 === 2 &&
            chara(count).dungeon.侵攻阶层 === 9
          ) {
            await era.printAndWait(
              `「此刻随时都可能撞上正在探索迷宫的同伴……！」`,
            );
            await era.printAndWait(
              `「明明赤身在野外如此狼狈，为何身子却烫得停不下来？！」`,
            );
            // CFLAG:387  = 3（变量语义：CFLAG 族，387）
            kojo.灌肠肛塞着脱 = 3;
            return 0;
          }
        }

        if (era.get(`tequip:${target}:54`) === 1) {
          if (rand_n(3) === 0) {
            await era.printAndWait(
              `「在迷宫这种光天化日之下赤身失态，${sc()}竟然……」`,
            );
          } else if (rand_n(2) === 0) {
            await era.printAndWait(
              `「请饶了我吧……唔、压不住了，又涌出来了！」`,
            );
          } else {
            await era.printAndWait(
              `「彻底泄出来了！连遮蔽都没有，为何反倒觉得浑身酥软……」`,
            );
          }
        } else {
          // 同一行输出：PRINTFORM 不换行，三支的
          // PRINTFORMW 各自收行。前缀提到语句外共用，各支语句只列本支的基准，
          // 前缀留在里面会多出一段不属于本支的插值记号（抽签顺序不变，#623）
          const crying_out = rand_n(3) === 0;
          const line_head = `「怎会如此……就这样控制不住地倾泻，后庭竟还在不停抽动`;
          if (crying_out) {
            await era.printAndWait(line_head + `着……太荒唐了……」`);
          } else if (rand_n(2) === 0) {
            await era.printAndWait(line_head + `着……唔！」`);
          } else {
            await era.printAndWait(line_head + `着……明明绝不可以这样……」`);
          }
        }
        // CFLAG:387  = 3（变量语义：CFLAG 族，387）
        kojo.灌肠肛塞着脱 = 3;
      } else if (kojo.灌肠肛塞着脱 <= 1 || game.kojo.口上开关 === 2) {
        if (era.get(`mark:${target}:2`) === 3) {
          for (const count of era.getAddedCharacters()) {
            if (
              era.get(`tequip:${target}:54`) === 1 &&
              chara(count).invasion.状态 === 2 &&
              chara(count).dungeon.侵攻阶层 === 9
            ) {
              await era.printAndWait(
                `「求求您，唯独这件事请手下留情……啊！压不住了！」`,
              );
              await era.printAndWait(
                `「快停下……这副狼狈若是被别的勇者撞见，我还有何颜面……」`,
              );
              // CFLAG:387  = 2（变量语义：CFLAG 族，387）
              kojo.灌肠肛塞着脱 = 2;
              return 0;
            }
          }

          if (
            era.get(`tequip:${target}:54`) === 1 &&
            era.get(`tequip:${target}:53`) === 1
          ) {
            era.print(`赤身裸体的${target_name}在迷宫通道中无力地持续失禁。`);
            await era.printAndWait(
              `「请宽恕我……求您别把${sc()}这副不堪的模样留存下来……」`,
            );
          } else if (era.get(`tequip:${target}:54`) === 1) {
            await era.printAndWait(
              `「不要……在迷宫里赤身露体，又怎么都停不下来……唔！」`,
            );
          } else if (era.get(`tequip:${target}:53`) === 1) {
            await era.printAndWait(`「请别看……至少别用水晶球录下来……」`);
          } else {
            // 三条支合成同一行输出：前缀不换行（行尾的全角空格是行
            // 排版的一部分，保留），三支各自的语句各自收行。前缀为三
            // 支共用，提到语句外（#623）
            const birth_shown = rand_n(3) === 0;
            const line_head = `「请饶过我……唔！`;
            if (birth_shown) {
              await era.printAndWait(
                line_head + `又要涌出来了……快停下来！」`,
              );
            } else if (rand_n(2) === 0) {
              await era.printAndWait(
                line_head +
                  `请发发慈悲吧……唔、不要再继续了！」`,
              );
            } else {
              await era.printAndWait(
                line_head + `求您住手……实在受不住了……」`,
              );
            }
          }
        } else {
          for (const count of era.getAddedCharacters()) {
            if (
              era.get(`tequip:${target}:54`) === 1 &&
              chara(count).invasion.状态 === 2 &&
              chara(count).dungeon.侵攻阶层 === 9
            ) {
              await era.printAndWait(
                `「停下、快停下！别再泄出来了……唔！」`,
              );
              await era.printAndWait(
                `「再这样下去，${sc()}留下的丑态真要被其他勇者撞见了！」`,
              );
              // CFLAG:387  = 2（变量语义：CFLAG 族，387）
              kojo.灌肠肛塞着脱 = 2;
              return 0;
            }
          }

          if (
            era.get(`tequip:${target}:54`) === 1 &&
            era.get(`tequip:${target}:53`) === 1
          ) {
            await era.printAndWait(
              `「快停下来！这副狼狈要是被录进水晶球里，教我如何做人！」`,
            );
          } else if (era.get(`tequip:${target}:54`) === 1) {
            await era.printAndWait(
              `「不要……在迷宫里赤身露体，还根本控制不住自己……」`,
            );
          } else if (era.get(`tequip:${target}:53`) === 1) {
            await era.printAndWait(
              `「至少带我去净室……别在这里录影，求你了！」`,
            );
          } else {
            await era.printAndWait(`「求您饶过我这一回吧……！」`);
          }
        }
        // CFLAG:387  = 2（变量语义：CFLAG 族，387）
        kojo.灌肠肛塞着脱 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 55) {
    if (kojo.放置PLAY === 0) {
      mark_first_played();
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(`${target_name}神色自若地静静望着这边。`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「这是……打算歇息片刻吗？」`);
        await era.printAndWait(
          `${target_name}轻蹙眉尖，略带幽怨地看向${player_name}。`,
        );
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「主人，别这样晾着我了……至少抱一抱我吧。」`,
        );
        await era.printAndWait(
          `${target_name}眼眶泛起水光，难得放下矜持向${player_name}轻声撒娇。`,
        );
      } else {
        await era.printAndWait(`「您什么都不打算做吗？」`);
        await era.printAndWait(`${target_name}端坐着，神情平静地望向这边。`);
      }
      era.print('');

      if (era.get(`tequip:${target}:11`)) {
        await era.printAndWait(
          `藏在${target_name}秘处里的穴蠕虫正不知疲倦地缓缓钻动。`,
        );
      }

      if (era.get(`tequip:${target}:13`)) {
        await era.printAndWait(
          `潜伏在${target_name}后庭里的肛门虫仍在腔内来回蠕动。`,
        );
      }

      if (era.get(`tequip:${target}:19`)) {
        await era.printAndWait(
          `嵌在${target_name}后穴里的拉珠令紧致之处一阵阵轻抽。`,
        );
      }

      if (era.get(`tequip:${target}:14`)) {
        await era.printAndWait(
          `夹在${target_name}敏感处的电动阴蒂夹正持续送出细密震颤。`,
        );
      }

      if (era.get(`tequip:${target}:15`)) {
        await era.printAndWait(
          `贴在${target_name}胸前的跳蛋仍在不停嗡鸣颤动。`,
        );
      }

      if (era.get(`tequip:${target}:16`)) {
        era.print(`套在${target_name}胸前的榨乳器正有条不紊地汲取着乳汁。`);
      }

      if (era.get(`tequip:${target}:17`)) {
        await era.printAndWait(
          `套在${target_name}那处的飞机杯正紧贴着抽动，随时都要逼出释放。`,
        );
      }

      if (era.get(`tequip:${target}:43`)) {
        await era.printAndWait(`${target_name}的双眼仍被眼罩牢牢遮住。`);
      }

      if (era.get(`tequip:${target}:44`)) {
        await era.printAndWait(
          `${target_name}周身仍被麻绳紧密束缚着。`,
        );
      }

      if (era.get(`tequip:${target}:46`)) {
        await era.printAndWait(
          `${target_name}的小腹因灌肠液而低低作响，一旦拔掉塞子恐怕立刻便会倾泻。`,
        );
      }

      if (era.get(`tequip:${target}:49`)) {
        await era.printAndWait(
          `插在${target_name}后庭的电极棒不时送出细小电流，激得她一阵轻颤。`,
        );
      }

      if (era.get(`tequip:${target}:53`)) {
        await era.printAndWait(
          `而${target_name}此刻的模样，正分毫不差地被水晶球收录其中。`,
        );
      }
      // CFLAG:356  = 1（变量语义：CFLAG 族，356）
      kojo.放置PLAY = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        await era.printAndWait(`「当真什么都不做吗？」`);
        await era.printAndWait(`${target_name}故作镇定地打量着这边。`);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`palam:${target}:5`) >= PALAMLV[3] &&
        (kojo.放置PLAY <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「您好生过分……只拿那样的目光看着，明明${sc()}早就被您撩拨得坐立难安了。${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}已被体内翻涌的渴求折磨得面颊绯红，纵然无人触碰也几近失守。`,
        );
        // CFLAG:356  = 6（变量语义：CFLAG 族，356）
        kojo.放置PLAY = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.放置PLAY <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('shoulder', target, 0.15)}「主人，求您了……至少过来抱一抱${sc()}吧。」`,
        );
        await era.printAndWait(
          `${target_name}眸光盈润，低声向${player_name}讨要安抚。`,
        );
        // CFLAG:356  = 5（变量语义：CFLAG 族，356）
        kojo.放置PLAY = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`palam:${target}:5`) >= PALAMLV[3] &&
        (kojo.放置PLAY <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「别光顾着歇息了……快些过来疼爱${sc()}吧。${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}显然再难忍受这般冷落与悬置。`);
        // CFLAG:356  = 4（变量语义：CFLAG 族，356）
        kojo.放置PLAY = 4;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.放置PLAY <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「您这是要歇息了吗？」`);
        await era.printAndWait(
          `${target_name}轻眯眼眸，满含不满地注视着${player_name}。`,
        );
        // CFLAG:356  = 3（变量语义：CFLAG 族，356）
        kojo.放置PLAY = 3;
      } else if (kojo.放置PLAY <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「什么也不做吗？」`);
        await era.printAndWait(`${target_name}仪态端正地静候在一旁。`);
        // CFLAG:356  = 2（变量语义：CFLAG 族，356）
        kojo.放置PLAY = 2;
      }
      era.print('');

      if (era.get(`tequip:${target}:11`)) {
        await era.printAndWait(
          `藏在${target_name}秘处里的穴蠕虫正不知疲倦地缓缓钻动。`,
        );
      }

      if (era.get(`tequip:${target}:13`)) {
        await era.printAndWait(
          `潜伏在${target_name}后庭里的肛门虫仍在腔内来回蠕动。`,
        );
      }

      if (era.get(`tequip:${target}:19`)) {
        await era.printAndWait(
          `嵌在${target_name}后穴里的拉珠令紧致之处一阵阵轻抽。`,
        );
      }

      if (era.get(`tequip:${target}:14`)) {
        await era.printAndWait(
          `夹在${target_name}敏感处的电动阴蒂夹正持续送出细密震颤。`,
        );
      }

      if (era.get(`tequip:${target}:15`)) {
        await era.printAndWait(
          `贴在${target_name}胸前的跳蛋仍在不停嗡鸣颤动。`,
        );
      }

      if (era.get(`tequip:${target}:16`)) {
        era.print(`套在${target_name}胸前的榨乳器正有条不紊地汲取着乳汁。`);
      }

      if (era.get(`tequip:${target}:17`)) {
        await era.printAndWait(
          `套在${target_name}那处的飞机杯正紧贴着抽动，随时都要逼出释放。`,
        );
      }

      if (era.get(`tequip:${target}:43`)) {
        await era.printAndWait(`${target_name}的双眼仍被眼罩牢牢遮住。`);
      }

      if (era.get(`tequip:${target}:44`)) {
        await era.printAndWait(
          `${target_name}周身仍被麻绳紧密束缚着。`,
        );
      }

      if (era.get(`tequip:${target}:46`)) {
        await era.printAndWait(
          `${target_name}的小腹因灌肠液而低低作响，一旦拔掉塞子恐怕立刻便会倾泻。`,
        );
      }

      if (era.get(`tequip:${target}:49`)) {
        await era.printAndWait(
          `插在${target_name}后庭的电极棒不时送出细小电流，激得她一阵轻颤。`,
        );
      }

      if (era.get(`tequip:${target}:53`)) {
        await era.printAndWait(
          `而${target_name}此刻的模样，正分毫不差地被水晶球收录其中。`,
        );
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 56) {
    if (kojo.交谈 === 0) {
      if (era.get(`tequip:${target}:53`) === 1) {
        era.print(`${master_name}示意${target_name}对着水晶球开口自报家门。`);
        if (
          rand_n(3) === 0 &&
          (era.get(`talent:${target}:89`) || era.get(`abl:${target}:17`) >= 5)
        ) {
          // 同一行输出（#600）
          const masturbation = (era.get(`abl:${target}:31`) || 0) >= 3;
          era.print(
            `${target_name}将自己的真名、接下来的闺房私事` +
              (masturbation ? '连同独处自慰时的绮念' : '') +
              `一五一十、神色自若地娓娓道来。`,
          );
          era.print(
            `单是想象水晶球流传回故乡后的情景，${target_name}的腿间便已悄然湿润。`,
          );
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if (era.get(`talent:${target}:76`) === 1) {
          era.print(`${target_name}正对水晶球，语调温雅地道出露骨之辞。`);
          await era.printAndWait(`「诸位安好。」`);
          await era.printAndWait(`「故乡的各位，可都瞧得清楚吗？」`);
          await era.printAndWait(
            `「接下来，我便要与身旁的魔王大人行些极为私密的欢好之事。${heart(1)}」`,
          );
          await era.printAndWait(
            `「${sc()}在魔王大人调教下究竟蜕变成了怎样的模样，便请诸位细细鉴赏吧。${heart(1)}」`,
          );
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if (era.get(`talent:${target}:85`) === 1) {
          era.print(`${target_name}面向水晶球，仪态端庄地做起自我介绍。`);
          await era.printAndWait(`「诸位安好。」`);
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「故乡的各位，都看见了吗？」`);
          await era.printAndWait(
            `「立于我身侧的这位，正是诸位所熟知的魔王大人。${heart(1)}」`,
          );
          await era.printAndWait(
            `「今日，我将以${sc()}最倾心的伴侣身份，请大家见证我们的恩爱缠绵。${heart(1)}」`,
          );
          await era.printAndWait(
            `被${master_name}揽入怀后，${target_name}温顺地侧首，在${master_name}颊边落下细密轻吻。`,
          );
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if (
          era.get(`palam:${target}:5`) >= PALAMLV[4] &&
          (era.get(`talent:${target}:76`) || era.get(`abl:${target}:11`) >= 5)
        ) {
          era.print(`${target_name}对着水晶球，姿态从容地道出放浪之语。`);
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if (
          era.get(`abl:${target}:10`) >= 3 ||
          era.get(`abl:${target}:11`) >= 4 ||
          era.get(`abl:${target}:17`) >= 2
        ) {
          era.print(`${target_name}对着水晶球，落落大方地开始自我介绍。`);
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else {
          await era.printAndWait(`${target_name}偏过视线，紧抿双唇一言不发。`);
        }
      } else {
        if (
          era.get(`palam:${target}:5`) >= PALAMLV[4] &&
          (era.get(`talent:${target}:85`) ||
            era.get(`abl:${target}:10`) >= 5) &&
          game.event.插着不拔
        ) {
          // 同一行输出：PRINTFORM 不换行、
          // PRINTFORML 收行（前缀与支文本本来就在同一条语句里，只是基准漏了
          // ，#623 按各支的末行各记各的，其余支仍是各自的行）
          era.print(
            `${player_name}出声搭话后，${target_name}轻摆腰肢，柔声倾诉着爱意。`,
          );
        } else if (
          era.get(`palam:${target}:5`) >= PALAMLV[4] &&
          (era.get(`talent:${target}:76`) ||
            era.get(`abl:${target}:11`) >= 5) &&
          game.event.插着不拔
        ) {
          era.print(
            player_name + `出声搭话后，${target_name}轻摆腰肢，语带妩媚地道出露骨情话。`,
          );
        } else if (
          (era.get(`palam:${target}:4`) >= PALAMLV[4] ||
            era.get(`abl:${target}:10`) >= 5 ||
            era.get(`talent:${target}:85`) ||
            era.get(`talent:${target}:76`)) &&
          era.get(`palam:${target}:5`) >= PALAMLV[4]
        ) {
          // 同一行输出：中段 IF/ELSEIF 二选一（
          // 都不中时那一截就是空的，末行 PRINTFORML 收行（#600）
          const excited =
            era.get(`tequip:${target}:11`) ||
            era.get(`tequip:${target}:13`) ||
            era.get(`tequip:${target}:14`) ||
            era.get(`tequip:${target}:15`) ||
            era.get(`tequip:${target}:16`) ||
            era.get(`tequip:${target}:17`);
          const painful =
            era.get(`tequip:${target}:44`) || era.get(`tequip:${target}:49`);
          era.print(
            player_name +
              `出声搭话后，${target_name}逸出一声` +
              (excited ? '欢愉的' : painful ? '吃痛的' : '') +
              `轻呼，仍强打精神勉力应答。`,
          );
        } else if (era.get(`talent:${target}:76`) === 1) {
          era.print(
            player_name +
              `听到搭话，${target_name}眼含羞意地轻靠过来。`,
          );
          await era.printAndWait(
            `「主人……无论您想对${sc()}做什么，都请随心所欲吧。${heart(1)}」`,
          );
        } else if (
          era.get(`palam:${target}:4`) >= PALAMLV[4] ||
          era.get(`talent:${target}:85`) ||
          era.get(`abl:${target}:10`) >= 5
        ) {
          era.print(
            player_name + `出声搭话后，${target_name}神色温顺地柔声应答。`,
          );
          await era.printAndWait(
            `「请尽管吩咐${sc()}便是。${heart(1)}」`,
          );
        } else if (
          era.get(`palam:${target}:4`) >= PALAMLV[2] ||
          era.get(`abl:${target}:10`) >= 3
        ) {
          era.print(
            player_name +
              `听到搭话，${target_name}绷紧肩背，略带忐忑地轻声回应。`,
          );
          await era.printAndWait(`「是、是的……」`);
        } else {
          era.print(
            player_name + `出声搭话后，${target_name}却恍若未闻，只静静垂着眼帘。`,
          );
        }
      }
      // CFLAG:357  = 1（变量语义：CFLAG 族，357）
      kojo.交谈 = 1;
      return 0;
    } else {
      if (era.get(`tequip:${target}:53`) === 1) {
        era.print(`${master_name}催促${target_name}尽快对着水晶球自报家门。`);
        if (
          era.get(`palam:${target}:5`) >= PALAMLV[4] &&
          (era.get(`talent:${target}:85`) ||
            era.get(`abl:${target}:10`) >= 5) &&
          game.event.插着不拔
        ) {
          era.print(`${target_name}轻摆腰肢，柔声吐露着绵绵情意。`);
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if (
          era.get(`palam:${target}:5`) >= PALAMLV[4] &&
          (era.get(`talent:${target}:76`) ||
            era.get(`abl:${target}:11`) >= 5) &&
          game.event.插着不拔
        ) {
          era.print(`${target_name}轻摆腰肢，语气温雅却字字露骨。`);
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if (
          rand_n(3) === 0 &&
          (era.get(`talent:${target}:89`) || era.get(`abl:${target}:17`) >= 5)
        ) {
          // 与上一段同型（#600）
          const masturbation = (era.get(`abl:${target}:31`) || 0) >= 3;
          era.print(
            `${target_name}将自己的真名、接下来的闺房私事` +
              (masturbation ? '连同独处自慰时的绮念' : '') +
              `从容不迫地娓娓道来。`,
          );
          era.print(
            `单是想到这段留影将在故乡流传，${target_name}腿间便悄然涌出湿意。`,
          );
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if (era.get(`talent:${target}:76`) === 1) {
          era.print(`${target_name}对着水晶球，语调从容地道出放浪之辞。`);
          await era.printAndWait(`「诸位安好。」`);
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「故乡的各位，可都瞧清楚了吗？」`);
          await era.printAndWait(
            `「接下来，我便要与身旁的魔王大人行些极为私密的欢好之事。${heart(1)}」`,
          );
          await era.printAndWait(
            `「${sc()}在魔王大人调教下究竟蜕变成了怎样的模样，便请诸位细细鉴赏吧。${heart(1)}」`,
          );
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if (era.get(`talent:${target}:85`) === 1) {
          era.print(`${target_name}面向水晶球，仪态端庄地做起自我介绍。`);
          await era.printAndWait(`「诸位安好。」`);
          await era.printAndWait(`「故乡的各位，都看见了吗？」`);
          await era.printAndWait(
            `「立于我身侧的这位，正是诸位所熟知的魔王大人。${heart(1)}」`,
          );
          await era.printAndWait(
            `「今日，我将以${sc()}最倾心的伴侣身份，请大家见证我们的恩爱缠绵。${heart(1)}」`,
          );
          await era.printAndWait(
            `被${master_name}揽入怀后，${target_name}温顺地侧首，在${master_name}颊边落下细密轻吻。`,
          );
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if (
          era.get(`palam:${target}:5`) >= PALAMLV[4] &&
          (era.get(`talent:${target}:76`) || era.get(`abl:${target}:11`) >= 5)
        ) {
          era.print(`${target_name}对着水晶球，语气温雅地道出露骨之语。`);
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else if (
          era.get(`abl:${target}:10`) >= 3 ||
          era.get(`abl:${target}:11`) >= 4 ||
          era.get(`abl:${target}:17`) >= 2
        ) {
          era.print(`${target_name}面向水晶球，落落大方地开始自我介绍。`);
          // TFLAG:32 | = 2（变量语义：TFLAG 族，32 |）
          game.kojo.录像内容 |= 2;
        } else {
          await era.printAndWait(`${target_name}偏过视线，紧抿双唇一言不发。`);
        }
      } else {
        if (
          era.get(`palam:${target}:5`) >= PALAMLV[4] &&
          (era.get(`talent:${target}:85`) ||
            era.get(`abl:${target}:10`) >= 5) &&
          game.event.插着不拔
        ) {
          // 与上一段同型（二回目，基准漏了一段，#623）
          era.print(
            `${player_name}出声搭话后，${target_name}轻摆腰肢，柔声倾诉着爱意。`,
          );
        } else if (
          era.get(`palam:${target}:5`) >= PALAMLV[4] &&
          (era.get(`talent:${target}:76`) ||
            era.get(`abl:${target}:11`) >= 5) &&
          game.event.插着不拔
        ) {
          era.print(
            player_name + `出声搭话后，${target_name}轻摆腰肢，语带妩媚地道出露骨情话。`,
          );
        } else if (
          (era.get(`palam:${target}:4`) >= PALAMLV[4] ||
            era.get(`abl:${target}:10`) >= 5 ||
            era.get(`talent:${target}:85`) ||
            era.get(`talent:${target}:76`)) &&
          era.get(`palam:${target}:5`) >= PALAMLV[4]
        ) {
          // 与上一段同型（#600）
          const excited =
            era.get(`tequip:${target}:11`) ||
            era.get(`tequip:${target}:13`) ||
            era.get(`tequip:${target}:14`) ||
            era.get(`tequip:${target}:15`) ||
            era.get(`tequip:${target}:16`) ||
            era.get(`tequip:${target}:17`);
          const painful =
            era.get(`tequip:${target}:44`) || era.get(`tequip:${target}:49`);
          era.print(
            player_name +
              `出声搭话后，${target_name}逸出一声` +
              (excited ? '欢愉的' : painful ? '吃痛的' : '') +
              `轻呼，仍强打精神勉力应答。`,
          );
        } else if (era.get(`talent:${target}:76`) === 1) {
          era.print(
            player_name +
              `听到搭话，${target_name}眼含羞意地轻靠过来。`,
          );
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「主人……无论您想对${sc()}做什么，都请随心所欲吧。${heart(1)}」`,
          );
        } else if (
          era.get(`palam:${target}:4`) >= PALAMLV[4] ||
          era.get(`talent:${target}:85`) ||
          era.get(`abl:${target}:10`) >= 5
        ) {
          era.print(
            player_name + `出声搭话后，${target_name}神色温顺地柔声应答。`,
          );
          await era.printAndWait(
            `「请尽管吩咐${sc()}便是。${heart(1)}」`,
          );
        } else if (
          era.get(`palam:${target}:4`) >= PALAMLV[2] ||
          era.get(`abl:${target}:10`) >= 3
        ) {
          era.print(
            player_name +
              `听到搭话，${target_name}绷紧肩背，略带忐忑地轻声回应。`,
          );
          await era.printAndWait(`「是、是的……」`);
        } else {
          era.print(
            player_name + `出声搭话后，${target_name}却恍若未闻，只静静垂着眼帘。`,
          );
        }
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 123) {
    if (kojo.乳夹口交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${target_name}以丰润双乳将${player_name}的阳物紧紧夹拢，随即低首含住从乳沟间探出的前端，细细吮吸起来。`,
        );
        await era.printAndWait(
          `「嗯……仅凭这一处，便同时占满了${sc()}的胸口与唇舌，实在令人失态，请再赏赐多些吧……${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${target_name}将${player_name}的阳物温柔夹在胸前，垂下眼帘，轻柔亲吻着从柔软深处露出的顶端。`,
        );
        await era.printAndWait(
          `「${heart(1)} ${target_name}会仔细侍奉的，请让${sc()}这样轻吻${player_name}大人的灼热之处吧。${heart(1)}」`,
        );
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `${target_name}端正跪姿，用双乳夹紧${player_name}的阳物，谨慎地伸出舌尖舔舐着探出的顶端。`,
        );
        await era.printAndWait(
          `「${heart(1)} 既然是您的吩咐，请容${target_name}以胸口与唇舌为您效劳。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `${target_name}抿紧嘴唇，勉强拢起双乳夹住${player_name}的阳物，生涩地将露出的前端含入口中。`,
        );
        await era.printAndWait(`「如此失礼的姿势，实在有辱斯文……嗯，请容我缓口气，唔……」`);
      }
      // CFLAG:TARGET:360  = 1（变量语义：CFLAG 族，TARGET:360）
      kojo.乳夹口交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.乳夹口交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}熟练地以双乳裹紧${player_name}的阳物，上下轻拢慢揉，红唇紧贴着探出的顶端频频吸吮。`,
        );
        await era.printAndWait(
          `「唔……胸口与唇齿俱被您填满，恕${sc()}难以自持，请尽情享用吧……${heart(1)}」`,
        );
        // CFLAG:360  = 5（变量语义：CFLAG 族，360）
        kojo.乳夹口交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.乳夹口交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}以双乳将${player_name}的阳物温柔相拥，眸光盈盈，细密地亲吻着自乳峰间露出的前端。`,
        );
        await era.printAndWait(
          `「${heart(1)} ${target_name}会全心侍奉的，${player_name}大人，这样的服侍可还称心？${heart(1)}」`,
        );
        // CFLAG:360  = 4（变量语义：CFLAG 族，360）
        kojo.乳夹口交 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.乳夹口交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `${target_name}拢紧双乳夹住${player_name}的阳物，专注而柔顺地舔舐着自胸前探出的顶端。`,
          );
        } else {
          await era.printAndWait(
            `${target_name}以胸前软肉将${player_name}的阳物严密包裹，轻启红唇，用舌尖细细勾勒深藏其中的炽热。`,
          );
        }
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「${heart(1)} 承蒙错爱，能以这副身躯侍奉左右，是${sc()}的荣幸。${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「真是拿您没有法子。${heart(1)} ${sc()}的胸口这般服侍，可还让您舒心？」`,
          );
        }
        // CFLAG:360  = 3（变量语义：CFLAG 族，360）
        kojo.乳夹口交 = 3;
      } else if (kojo.乳夹口交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `${target_name}垂首敛目，用双乳夹住${player_name}的阳物，克制着羞意将前端含入口中。`,
        );
        await era.printAndWait(`「这般行径实在难登大雅……嗯，别再往深处顶了，唔……」`);
        // CFLAG:360  = 2（变量语义：CFLAG 族，360）
        kojo.乳夹口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 125) {
    const _rod_125 = player_rod_mode();
    if (_rod_125 !== 'penis') {
      return await speak_rod_branch_K3(125, _rod_125, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.口交时自慰 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${target_name}一手探向自己湿润的幽处细细揉弄，同时主动将阳物深含口中，沉醉地吮吸起来。`,
        );
        await era.printAndWait(
          `「${heart(1)} 嗯，唔……${heart(1)} 唇齿间满是您的味道，叫人再也停不下来了。${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${target_name}依言将纤手探向身下花穴，指尖轻颤着抚慰自己，同时含住阳物柔声侍奉。`,
        );
        await era.printAndWait(
          `「啊${heart(1)}……一边含着您，一边亲手抚慰自己，实在太不知羞耻了……${heart(3)}」`,
        );
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `${target_name}强抑耳根的燥热，遵从指令一边含弄阳物，一边用指尖轻触自己身下。`,
        );
        await era.printAndWait(
          `「${target_name}明白……既蒙吩咐，${target_name}自当遵命，一边侍奉，一边抚慰自身……」`,
        );
      } else {
        await era.printAndWait(
          `${target_name}僵着肩背，听从指令将手伸向身下，勉力含住阳物开始自慰。`,
        );
        await era.printAndWait(
          `「${target_name}知道了……不必再催促，${target_name}会照着您的要求去做的……」`,
        );
      }
      // CFLAG:TARGET:361  = 1（变量语义：CFLAG 族，TARGET:361）
      kojo.口交时自慰 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.口交时自慰 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}纤指熟练地探入自己湿热的花穴拨弄，红唇则紧紧含住阳物，津津有味地吞吐吸吮。`,
        );
        await era.printAndWait(
          `「${heart(1)} 嗯唔，啾……${heart(1)} 实在甘美得紧，恕${sc()}贪心了。${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}双颊酡红，唇角溢出银丝，指尖在身下愈发急促地搅动，故意弄出清晰的水声。`,
        );
        // CFLAG:361  = 5（变量语义：CFLAG 族，361）
        kojo.口交时自慰 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.口交时自慰 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}依命将手指探入身下幽谷，一面轻柔自抚，一面将阳物含入口中仔细舔吮。`,
        );
        await era.printAndWait(
          `「啊${heart(1)}……当着您的面做这种放浪之举，${sc()}的脸都要烧起来了……${heart(3)}」`,
        );
        await era.printAndWait(
          `「可若是${player_name}大人的心愿，无论多么逾矩之事，${sc()}都愿为您应承……嗯，哈啊……${heart(1)}」`,
        );
        // CFLAG:361  = 4（变量语义：CFLAG 族，361）
        kojo.口交时自慰 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.口交时自慰 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}竭力维持着跪姿端庄，照着指令一边以口舌侍奉，一边机械地抚弄自己。`,
        );
        await era.printAndWait(
          `「${target_name}听明白了……会认真含住，也会好好抚慰自己，请阁下过目……」`,
        );
        // CFLAG:361  = 3（变量语义：CFLAG 族，361）
        kojo.口交时自慰 = 3;
      } else if (kojo.口交时自慰 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `${target_name}紧锁眉头，在命令下不得不一面含住阳物，一面生涩地触碰自己身下。`,
        );
        await era.printAndWait(
          `「这种羞辱……${target_name}记下了，请您别再凑得那样近……」`,
        );
        // CFLAG:361  = 2（变量语义：CFLAG 族，361）
        kojo.口交时自慰 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 126) {
    const _rod_126 = player_rod_mode();
    if (_rod_126 !== 'penis') {
      return await speak_rod_branch_K3(126, _rod_126, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.手搓口交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${target_name}眼波流转，带着几分难掩的妩媚握住阳物，细细套弄几下后，便将前端含入口中。`,
        );
        await era.printAndWait(
          `「${heart(1)} 嗯，啾……请尽情交付于${sc()}的唇舌吧。${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${target_name}双眸含水，凝望着${player_name}的神色，轻含住顶端，双手柔顺地套弄着柱身。`,
        );
        await era.printAndWait(
          `「${heart(1)} 唔，啾……这样轻缓地侍奉，您可还满意？${heart(1)}」`,
        );
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `${target_name}敛目含住阳物顶端，双手握住柱身，循规蹈矩地上下套弄起来。`,
        );
        await era.printAndWait(
          `「嗯，唔……掌心与口中俱是灼热，实在令人心惊呢。」`,
        );
      } else {
        await era.printAndWait(
          `${target_name}屏住呼吸，僵硬地含住前端，双手生疏地套弄起柱身。`,
        );
      }
      // CFLAG:TARGET:362  = 1（变量语义：CFLAG 族，TARGET:362）
      kojo.手搓口交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.手搓口交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}唇角含笑，姿态虽仍端庄，双手却熟练地握紧阳物上下套弄，红唇紧裹着前端反复舔吮。`,
        );
        await era.printAndWait(
          `「${heart(1)} 啾，嗯唔……连顶端也这般滚烫呢。${heart(1)}」`,
        );
        await era.printAndWait(
          `「阁下觉得如何？掌心与唇舌一同伺候着，可还舒坦？${sc()}的手与嘴唇都烫得发颤，快要招架不住了……${heart(3)}」`,
        );
        // CFLAG:362  = 5（变量语义：CFLAG 族，362）
        kojo.手搓口交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.手搓口交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}眼含柔情地仰望${player_name}，将前端温柔含入口中，纤手稳稳套弄着灼热的柱身。`,
        );
        await era.printAndWait(
          `「${heart(1)} 嗯，啾……请再放松些，交给${sc()}便是。${heart(1)}」`,
        );
        await era.printAndWait(
          `「${heart(1)} ${target_name}会更用心地伺候好您，直到您彻底尽兴为止。${heart(1)}」`,
        );
        // CFLAG:362  = 4（变量语义：CFLAG 族，362）
        kojo.手搓口交 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.手搓口交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}将前端含入口中细细舔弄，双手紧贴柱身，认真地上下套弄。`,
        );
        await era.printAndWait(
          `「唔，嗯……您这里真是滚烫，${sc()}会尽力伺候妥当的。」`,
        );
        // CFLAG:362  = 3（变量语义：CFLAG 族，362）
        kojo.手搓口交 = 3;
      } else if (kojo.手搓口交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `${target_name}垂下视线，将阳物顶端含在口中，双手略显笨拙地上下摩擦。`,
        );
        await era.printAndWait(
          `「唔，嗯……如此贴近，实在有失体统……嗯，啾……」`,
        );
        // CFLAG:362  = 2（变量语义：CFLAG 族，362）
        kojo.手搓口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 127) {
    if (kojo.真空口交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${target_name}主动将阳物深含至喉头，收紧双颊，伴着湿润的吮吸声卖力吞吐起来。`,
        );
        await era.printAndWait(
          `「${heart(1)}……嗯唔，啾……${heart(1)}……含到最深处了，唔……${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${target_name}柔顺地将阳物纳至喉间深处，竭力忍耐着异物感，发出细密而温软的吮吸声。`,
        );
        await era.printAndWait(
          `「${heart(1)}……嗯，唔……${heart(1)}……为您吸吮到深处，唔……${heart(1)}」`,
        );
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `${target_name}竭力克制喉间的不适，勉强将阳物吞至深处，合紧双唇用力吮吸。`,
        );
        await era.printAndWait(
          `「唔，嗯……喉咙顶到了，唔嗯！」`,
        );
      } else {
        await era.printAndWait(
          `${target_name}眼眶泛红，被迫将阳物勉强吞入喉咙深处，在窒闷中发出含糊的吮吸声。`,
        );
        await era.printAndWait(
          `「唔……太深了，喘不过气，嗯呜！」`,
        );
      }
      // CFLAG:TARGET:363  = 1（变量语义：CFLAG 族，TARGET:363）
      kojo.真空口交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.真空口交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}毫无迟疑地将阳物纳进喉间深处，鼓动双颊发出清晰的水声，贪婪地吮吸着。`,
        );
        await era.printAndWait(
          `「${heart(1)}……嗯唔，啾……${heart(1)}……深处全被填满了，呜……${heart(1)}」`,
        );
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「${heart(1)} 唔，啾……${heart(1)} 请不必客气，浊液交由${target_name}悉数承接便是。${heart(1)}」`,
        );
        // CFLAG:363  = 5（变量语义：CFLAG 族，363）
        kojo.真空口交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.真空口交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}温顺地吞下整根阳物，任其抵住喉头，双唇紧紧收拢，卖力地吸吮起来。`,
        );
        await era.printAndWait(
          `「${heart(1)} 嗯，啾……${heart(1)} 唔……${heart(1)} 越含越深了，呜……${heart(1)}」`,
        );
        await era.printAndWait(
          `「${heart(1)} 请放心释放在口中吧，${target_name}会一滴不漏地为您咽下。${heart(1)}」`,
        );
        // CFLAG:363  = 4（变量语义：CFLAG 族，363）
        kojo.真空口交 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.真空口交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}蹙起眉尖，竭力将阳物含进喉咙深处，端正仪态般用力吮吸着。`,
        );
        await era.printAndWait(
          `「唔，嗯……喉头好紧，唔嗯！」`,
        );
        await era.printAndWait(
          `「既已承命，浊液也会为您悉数吸尽……唔，嗯……${heart(1)}」`,
        );
        // CFLAG:363  = 3（变量语义：CFLAG 族，363）
        kojo.真空口交 = 3;
      } else if (kojo.真空口交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `${target_name}面色发白，勉力将阳物吞至喉间深处，呛咳般发出难耐的呜咽。`,
        );
        await era.printAndWait(
          `「唔……请慢些，喉咙要受不住了，嗯呜！」`,
        );
        // CFLAG:363  = 2（变量语义：CFLAG 族，363）
        kojo.真空口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 69) {
    if (kojo.六九式 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${target_name}与${player_name}彼此伏在对方股间，以唇舌贪婪相迎。每当花穴传来一阵酥麻，${target_name}便会下意识含紧阳物用力吮吸。`,
        );
        await era.printAndWait(
          `「${heart(1)} 这般捉弄${sc()}，可是有失公平呢。${heart(1)} 请专心让${target_name}用唇舌侍奉您吧。${heart(3)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${target_name}与${player_name}彼此用唇舌贴近对方私处。${target_name}竭力忍住身下传来的阵阵颤栗，仍专注地吮吸着阳物。`,
        );
        await era.printAndWait(
          `「您这样捉弄下面，叫${sc()}如何专心侍奉您的灼热之处呢……${heart(1)}」`,
        );
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `${target_name}与${player_name}彼此伏身舔弄对方股间，${target_name}抵挡不住花穴传来的刺激，喉间溢出克制不住的轻喘。`,
        );
        await era.printAndWait(
          `「不、请别同时碰那里……这样一来，${sc()}就没法好好为您侍奉了，哈啊……${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `${target_name}与${player_name}相互伏在彼此身下。${target_name}窘迫地轻晃腰臀，竭力躲避花穴上传来的湿热撩拨。`,
        );
        await era.printAndWait(
          `「实在太失礼了……快要忍耐不住，请高抬贵手，饶过${target_name}吧……」`,
        );
      }
      // CFLAG:TARGET:364  = 1（变量语义：CFLAG 族，TARGET:364）
      kojo.六九式 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.六九式 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}与${player_name}肆意舔舐着彼此的私处，每逢花穴被舌尖挑逗，${target_name}便愈发紧实而热情地吮紧口中阳物。`,
        );
        await era.printAndWait(
          `「${heart(1)} 又在下面使坏了呢。${heart(1)} 请多给${target_name}一点时间，让我好好伺候您吧。${heart(3)}」`,
        );
        await era.printAndWait(
          `「嗯唔，啾……${heart(1)} 唇舌都快跟不上了，唔……${heart(1)} 再深些，嗯……${heart(1)}」`,
        );
        // CFLAG:364  = 5（变量语义：CFLAG 族，364）
        kojo.六九式 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.六九式 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}与${player_name}彼此以唇舌交缠私处，${target_name}强忍着花穴间不断涌上的麻意，轻柔而执着地吮吸着阳物。`,
        );
        await era.printAndWait(
          `「这般捉弄，叫${sc()}心神大乱，都快顾不上好好服侍您了……${heart(1)}」`,
        );
        await era.printAndWait(
          `「您真是坏心眼呢。${heart(1)} 唔，啾……${heart(1)} 这下可要加倍讨回来才行。${heart(3)}」`,
        );
        // CFLAG:364  = 4（变量语义：CFLAG 族，364）
        kojo.六九式 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.六九式 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}与${player_name}相互舔舐着彼此股间，${target_name}被花穴的刺激逼得呼吸紊乱，连连漏出细喘。`,
        );
        await era.printAndWait(
          `「请、请暂缓一下……您那样舔着，${sc()}实在难以专心侍奉了，嗯啊……${heart(1)}」`,
        );
        // CFLAG:364  = 3（变量语义：CFLAG 族，364）
        kojo.六九式 = 3;
      } else if (kojo.六九式 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `${target_name}与${player_name}互相伏在对方股间，${target_name}难堪地扭动腰臀，徒劳地想要躲开身下的纠缠。`,
        );
        await era.printAndWait(
          `「别再舔那里了……如此不堪的姿态，请您饶了${target_name}吧……」`,
        );
        // CFLAG:364  = 2（变量语义：CFLAG 族，364）
        kojo.六九式 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 124) {
    const _rod_124 = player_rod_mode();
    if (_rod_124 !== 'penis') {
      return await speak_rod_branch_K3(124, _rod_124, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.深喉 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `${target_name}将整根阳物径直吞入喉咙深处，红唇紧贴着根部，细细吮吸起来。`,
        );
        await era.printAndWait(
          `「${heart(1)}……唔，嗯……${heart(1)}……连根部也含住了，哈啊……${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `${target_name}温顺地将阳物纳进喉间最深处，双唇轻吻着根部，柔声承接。`,
        );
        await era.printAndWait(
          `「${heart(1)} 嗯，唔……${heart(1)} 喉咙深处全都是您……${heart(1)} 啾，呜……${heart(1)}」`,
        );
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `${target_name}强忍着喉头翻涌的干呕，勉强将阳物吞至最深处，气喘吁吁地继续口腔侍奉。`,
        );
        await era.printAndWait(
          `「唔！嗯，咳……太深了，喉咙快要窒息了，唔呜！」`,
        );
      } else {
        await era.printAndWait(
          `${target_name}面露难色，被迫将阳物硬生生吞进喉咙深处，呼吸骤停般勉力承受。`,
        );
        await era.printAndWait(
          `「唔？！咳，嗯……请退后些，喘不过气了，呜！」`,
        );
      }
      // CFLAG:TARGET:365  = 1（变量语义：CFLAG 族，TARGET:365）
      kojo.深喉 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.真空口交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}面不改色地将整根阳物没入喉管深处，湿润的红唇紧紧包裹住根部反复吮吸。`,
        );
        await era.printAndWait(
          `「${heart(1)}……嗯，唔……${heart(1)}……喉咙深处正紧紧含着您呢，哈啊……${heart(1)}」`,
        );
        await era.printAndWait(
          `「${sc()}的唇舌与喉间，原就是专为承接您而备下的。${heart(1)} 嗯，唔……请尽情深入吧。${heart(1)}」`,
        );
        // CFLAG:365  = 5（变量语义：CFLAG 族，365）
        kojo.深喉 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.真空口交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}轻闭双眸，将阳物悉数纳进喉咙深处，唇瓣温柔地吮吸着根部。`,
        );
        await era.printAndWait(
          `「${heart(1)} 嗯，唔……${heart(1)} 请不必顾忌，${heart(1)} ${sc()}还能含得更深些，呜……${heart(1)}」`,
        );
        await era.printAndWait(
          `「${heart(1)} 不妙呢……满口都是您的味道，教${sc()}的思绪都要跟着昏沉起来了……${heart(1)}」`,
        );
        // CFLAG:365  = 4（变量语义：CFLAG 族，365）
        kojo.深喉 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.真空口交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${target_name}竭力克制着喉间痉挛，勉强将阳物吞到深处，呼吸急促地坚持侍奉。`,
        );
        await era.printAndWait(
          `「唔！嗯，咳……喉咙被撑得好满，唔呜！」`,
        );
        await era.printAndWait(
          `「竟不自觉含得这样深了……失态了呢，请容${sc()}再为您多侍奉片刻吧。${heart(1)}」`,
        );
        // CFLAG:365  = 3（变量语义：CFLAG 族，365）
        kojo.深喉 = 3;
      } else if (kojo.真空口交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `${target_name}眼角溢出生理泪水，被迫将阳物塞进喉咙深处，艰难地忍受着窒息感。`,
        );
        await era.printAndWait(
          `「唔？！嗯，咳……太勉强了，请放开我，呜！」`,
        );
        // CFLAG:365  = 2（变量语义：CFLAG 族，365）
        kojo.深喉 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 80) {
    const _rod_80 = player_rod_mode();
    if (_rod_80 !== 'penis') {
      return await speak_rod_branch_K3(80, _rod_80, target, target_name, player_name, rand_n, mark_first_played);
    }
    if (kojo.强制口交 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「嗯唔，咳……${heart(1)} 再深些也无妨……${heart(1)} 唔，呜……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}从容承受着喉咙深处传来的剧烈顶撞，灵巧的舌尖仍贴着柱身细细缠绕侍奉。`,
        );
      } else if (era.get(`abl:${target}:16`) >= 3) {
        await era.printAndWait(
          `「唔，嗯……慢一些，喉咙要撞痛了，唔呜！」`,
        );
        await era.printAndWait(`${target_name}无力挣扎，只能任由自己的双唇与喉管被这般强行侵犯。`);
      } else {
        await era.printAndWait(`「唔，咳哈……太粗暴了，请高抬贵手……唔！」`);
        await era.printAndWait(
          `${target_name}因喉咙深处遭反复顶撞而眼眶泛红，滚烫的泪珠顺着眼角滑落。`,
        );
      }
      // CFLAG:TARGET:381  = 1（变量语义：CFLAG 族，TARGET:381）
      kojo.强制口交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.强制口交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「${heart(1)} 唔，嗯……${heart(1)} 被您这样握着头顶撞深处，唔呜……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}顺从地承受着喉间激烈的抽送，舌尖非但不退，反而灵巧地卷裹侍奉。`,
        );
        await era.printAndWait(
          `「哈啊……${heart(1)} 承蒙主人宠幸……咳，请尽情享用这专属于您的唇舌吧。${heart(1)}」`,
        );
        // CFLAG:381  = 5（变量语义：CFLAG 族，381）
        kojo.强制口交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:16`) >= 5 &&
        (kojo.强制口交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔，嗯……喉咙深处好烫，嗯唔！」`,
        );
        await era.printAndWait(
          `${target_name}喉咙深处被频频顶入，只能仰着颈项任由双唇被彻底占有。`,
        );
        await era.printAndWait(
          `「${heart(1)} ${sc()}的这张嘴，怕是早已成了专供您泄欲的温软深处呢……${heart(1)}」`,
        );
        // CFLAG:381  = 4（变量语义：CFLAG 族，381）
        kojo.强制口交 = 4;
      } else if (
        era.get(`abl:${target}:16`) >= 3 &&
        (kojo.强制口交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「唔，咳……嗯，喉咙被顶得发酸，唔呜！」`,
        );
        await era.printAndWait(
          `${target_name}喉咙深处不断承受着撞击，眉尖紧蹙地任由口腔被强行贯穿。`,
        );
        await era.printAndWait(
          `「并、并无大碍……只要您舒心，请尽管多用用${target_name}的唇舌吧。」`,
        );
        // CFLAG:381  = 3（变量语义：CFLAG 族，381）
        kojo.强制口交 = 3;
      } else if (kojo.强制口交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「咳啊……喉咙又痛又胀，实在受不住了，请饶了我……唔，呜！」`,
        );
        await era.printAndWait(
          `${target_name}被顶撞得喉头作呕，泪水止不住地顺着紧绷的脸颊滑落。`,
        );
        // CFLAG:381  = 2（变量语义：CFLAG 族，381）
        kojo.强制口交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 87) {
    // 延迟读取：主启动图的 COM80-90 注册仍仅由 com-hardcore 自己负责。顶层
    // require 会让 main-loop 漏装时模块仍被间接拉进来，#274/#282 接入锁与
    // M1249 一起失明（#233 全量变异抓到，这张工单重犯一次）
    const { piercing_state } = require('#/system/train/com-hardcore');
    p = piercing_state.p;

    if (kojo.穿环 === 0) {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        era.print('');
      } else if (era.get(`talent:${target}:76`) === 1) {
        if (chara(target).train.穿环状态 & p) {
          await era.printAndWait(
            `${target_name}初次在肌肤上穿孔，疼得倒抽冷气，喉间逸出一声短促的惊呼。`,
          );

          if (p === 1) {
            await era.printAndWait(
              `「多精巧的乳环呀。只是刚戴上，乳尖便绷得这样硬挺了……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}轻晃肩胸，胸前新添的乳环随之摇曳，折射出细碎的冷光。`,
            );
          } else if (p === 2) {
            await era.printAndWait(
              `「承蒙赐下这般别致的饰物，${sc()}甚是欢喜呢。」`,
            );
            await era.printAndWait(`${target_name}垂眸轻抚着肚脐周遭的肌肤，指尖反复摩挲那枚新环。`);
          } else if (p === 4) {
            await era.printAndWait(
              `「戴上此物，日后怕是无时无刻都要记起这份酥麻了，真教人为难呢……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}双颊泛起艳色，因阴唇环的牵扯而隐隐动情。`,
            );
          } else if (p === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(
                `「蒙您赐下这般别致的装点，身下竟热得按捺不住了……${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}低头望着阴茎上新嵌的金属环，神色渐渐变得迷离恍惚。`,
              );
            } else {
              await era.printAndWait(
                `「戴上这枚环后，${sc()}满脑子竟只剩下与您欢好之事了……${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}因阴蒂被穿孔嵌环，眼波迷离，露出了几近恍惚的神情。`,
              );
            }
          } else if (p === 16) {
            await era.printAndWait(
              `「${sc()}定会善用这条添了饰物的舌头，更尽心地侍奉魔王大人。${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}轻吐舌尖，像在展示那枚光亮的舌环般，慢条斯理地舔过唇瓣。`,
            );
          } else if (p === 32) {
            await era.printAndWait(`「您看，这枚唇环可还衬${sc()}的容色？」`);
            await era.printAndWait(
              `${target_name}伸出舌尖轻抵下唇，细细确认着唇环冰凉的轮廓。`,
            );
          } else if (p === 64) {
            await era.printAndWait(`「真是枚光洁的鼻环呢，戴在身上倒也别有一番风致。」`);
            await era.printAndWait(`${target_name}抬起纤指，小心翼翼地擦拭着鼻间那枚银环。`);
          }
        } else {
          await era.printAndWait(`${target_name}抬手轻触摘去饰环后留下的淡痕，神色若有所思。`);
        }
      } else if (era.get(`talent:${target}:85`) === 1) {
        if (chara(target).train.穿环状态 & p) {
          await era.printAndWait(
            `${target_name}初次经历皮肉穿刺之痛，竭力咬住下唇，仍忍不住发出一声压抑的轻呼。`,
          );

          if (p === 1) {
            await era.printAndWait(
              `「竟在${sc()}胸前赐下这等饰物……啊，只是轻轻一晃，便敏锐得令人站不稳了。」`,
            );
            await era.printAndWait(
              `${target_name}挺起胸口，两处乳尖皆已硬挺，衬得那对乳环闪出清亮的光泽。`,
            );
          } else if (p === 2) {
            await era.printAndWait(
              `「大人亲手赐下的信物，${sc()}定会珍重爱护的。」`,
            );
            await era.printAndWait(`${target_name}垂眼凝视着肚脐周围，指腹温柔地抚过那枚冰凉的饰环。`);
          } else if (p === 4) {
            await era.printAndWait(
              `「蜜液都要止不住滑落了……实在太敏感了，请容${sc()}缓一缓……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}被穿上了沉甸甸的阴唇环，细密的湿意顺着腿根滑落不止。`,
            );
          } else if (p === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(
                `「那处被穿过之后，感觉变得好陌生……${sc()}的身子都发软了……${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}望着阴茎上新添的环饰，耳根与双颊一并染上了绯红。`,
              );
            } else {
              await era.printAndWait(
                `「请、请别这样……被赐下此物，${sc()}怕是要变得越来越不知矜持了……${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}因阴蒂被穿环嵌饰，满脸羞红地垂下了眼帘。`,
              );
            }
          } else if (p === 16) {
            await era.printAndWait(
              `「舌尖似乎已经牢牢扣住了呢……只是说话还有些发麻。」`,
            );
            await era.printAndWait(
              `${player_name}轻捏住${target_name}的舌尖，仔细检查着舌环扣合的情形。`,
            );
          } else if (p === 32) {
            await era.printAndWait(
              `「${target_name}有些担心它是否牢靠……大人可否赏赐一个吻，替${sc()}确认一下呢？${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}用舌尖轻触唇环，随即抬眸望向${player_name}，露出了含羞的依赖之色。`,
            );
          } else if (p === 64) {
            await era.printAndWait(
              `「既然是主人亲手赐予的印记，${target_name}便会好好珍惜它。」`,
            );
            await era.printAndWait(`${target_name}垂眸敛容，轻柔地擦拭着鼻尖那枚饰环。`);
          }
        } else {
          await era.printAndWait(
            `${target_name}指尖摩挲着摘环后留下的细小印记，眉宇间透出几分淡淡的怅惘。`,
          );
        }
      } else {
        if (chara(target).train.穿环状态 & p) {
          await era.printAndWait(
            `${target_name}初次被刺穿肌肤，剧痛之下失声痛呼，清泪顺着紧绷的脸颊滑落。`,
          );

          if (p === 1) {
            await era.printAndWait(
              `「住手……请别这样对待我的胸口……太疼了，唔……」`,
            );
            await era.printAndWait(
              `${target_name}因乳环穿刺带来的剧烈痛楚而双肩发抖，眼泪止不住地往下掉。`,
            );
          } else if (p === 2) {
            await era.printAndWait(
              `「竟、竟在肚脐处穿孔戴环……实在有伤风化，太过羞耻了……」`,
            );
            await era.printAndWait(
              `${target_name}因肚脐穿环的刺痛而紧咬牙关，泪水很快模糊了视线。`,
            );
          } else if (p === 4) {
            await era.printAndWait(
              `「快取下来……请立刻摘掉！在那种私密之处穿环，实在太荒唐了……唔！」`,
            );
            await era.printAndWait(
              `${target_name}被强行戴上阴唇环，屈辱与痛楚交加，泪珠成串滚落。`,
            );
          } else if (p === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(`「被刻下这种印记……日后教我还有何颜面见人……」`);
              await era.printAndWait(
                `${target_name}的阴茎已被穿孔嵌环，冰冷的金属泛着沉暗的寒光。`,
              );
            } else {
              await era.printAndWait(
                `「求您了……无论什么要求我都听，请把这枚环取下来吧！${scf()}、${sc()}快要承受不住了！」`,
              );
              await era.printAndWait(
                `${target_name}的阴蒂被穿孔嵌上铁环，冷硬的金属在腿间闪着沉暗的光。`,
              );
            }
          } else if (p === 16) {
            await era.printAndWait(`「别……唔，请不要这样扯着我的舌头……」`);
            await era.printAndWait(
              `${player_name}扣住${target_name}的舌尖，毫不留情地翻看检查着舌环。`,
            );
          } else if (p === 32) {
            await era.printAndWait(
              `「竟在${sc()}的嘴唇上钉入如此粗鄙之物……真是奇耻大辱。」`,
            );
            await era.printAndWait(
              `${target_name}饱满的唇瓣被穿上了金属环，冰冷的环身泛出沉闷的微光。`,
            );
          } else if (p === 64) {
            await era.printAndWait(
              `「您竟如此折辱${sc()}……把人当成牲畜看待吗……唔……」`,
            );
            await era.printAndWait(
              `${target_name}的鼻间被穿上了形似牛环的饰物，屈辱的泪水顺着下颌不断滑落。`,
            );
          }
        } else {
          await era.printAndWait(`${target_name}一言不发地抬手擦拭着摘环后留下的红痕，指尖仍隐隐发颤。`);
        }
      }
      // CFLAG:TARGET:348  = 1（变量语义：CFLAG 族，TARGET:348）
      kojo.穿环 = 1;
      return 0;
    } else {
      if (era_flag.assi > 0 && era_flag.assiplay) {
        era.print('');
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.穿环 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (chara(target).train.穿环状态 & p) {
          if (p === 1) {
            await era.printAndWait(
              `${maybe_opener('profile', target, 0.15)}「真是赏心悦目的乳环呢。才刚扣稳，胸前便已挺立得这般明显了……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}轻摆肩身，胸前悬着的乳环随呼吸轻晃，折射出几点细碎亮光。`,
            );
          } else if (p === 2) {
            await era.printAndWait(
              `「又蒙您赏下这样称心的饰物，${sc()}真是受宠若惊。」`,
            );
            await era.printAndWait(`${target_name}指尖流连在肚脐周遭，细细抚摸着新换上的环饰。`);
          } else if (p === 4) {
            await era.printAndWait(
              `「这般一来，行坐之间怕是都要被牵动心弦了，真是教人无所适从呢……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}因阴唇环的冰凉牵扯，呼吸渐促，眼角已染上浓重的媚意。`,
            );
          } else if (p === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(
                `「被您如此细心装点，身下炽热得连站姿都快端不住了……${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}凝视着阴茎上的金属环，眸光涣散，露出了沉溺其中的神态。`,
              );
            } else {
              await era.printAndWait(
                `「戴上此物之后，${sc()}心底便再容不下旁事，满心只想着与您亲近了……${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}因阴蒂被再次穿环，神情迷蒙，全然忘却了痛楚。`,
              );
            }
          } else if (p === 16) {
            await era.printAndWait(
              `「${sc()}定会用这条愈发灵巧的舌头，加倍细致地侍奉魔王大人。${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}刻意探出舌尖展示那枚舌环，眼波盈盈地舔过自己的红唇。`,
            );
          } else if (p === 32) {
            await era.printAndWait(`「阁下请瞧，这枚唇环可还合您的眼缘？」`);
            await era.printAndWait(
              `${target_name}轻舔下唇，用舌尖反复确认着唇环的位置。`,
            );
          } else if (p === 64) {
            await era.printAndWait(`「这枚鼻环倒是愈发衬人了，承蒙您的好眼光。」`);
            await era.printAndWait(`${target_name}神态从容，以指腹细细擦亮鼻间的银环。`);
          }
        } else {
          await era.printAndWait(`${target_name}轻抚着摘环后留下的细孔，眼底掠过几分意犹未尽。`);
        }
        // CFLAG:348  = 4（变量语义：CFLAG 族，348）
        kojo.穿环 = 4;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.穿环 <= 2 || game.kojo.口上开关 === 2)
      ) {
        if (chara(target).train.穿环状态 & p) {
          if (p === 1) {
            await era.printAndWait(
              `「竟在${sc()}的乳尖再添新饰……啊，稍稍一碰，酥麻便直窜脊背。」`,
            );
            await era.printAndWait(
              `${target_name}双乳挺翘，硬挺的乳尖托着那对乳环，在灯影下频频闪光。`,
            );
          } else if (p === 2) {
            await era.printAndWait(
              `「大人亲赐的饰物，${sc()}定会妥善戴在身上，绝不辜负。」`,
            );
            await era.printAndWait(`${target_name}低下头，指尖温柔地沿着肚脐周遭缓缓摩挲。`);
          } else if (p === 4) {
            await era.printAndWait(
              `「湿意都要顺着腿根淌下来了……太敏感了，实在失礼……${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}被换上了略带分量的阴唇环，清透的蜜液很快濡湿了大腿内侧。`,
            );
          } else if (p === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(
                `「那里被金属紧箍着，感觉好奇特……${sc()}快要端不住身子了……${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}感受着阴茎上传来的冰凉分量，脸颊绯红如霞。`,
              );
            } else {
              await era.printAndWait(
                `「再这样下去，${sc()}怕是要彻底丢掉矜持，变得只知贪欢了……${heart(1)}」`,
              );
              await era.printAndWait(
                `${target_name}因阴蒂戴上新环，双颊飞红，害羞地并紧了双膝。`,
              );
            }
          } else if (p === 16) {
            await era.printAndWait(
              `「看来已经扣得很稳了呢……只是舌头还略微有些僵硬。」`,
            );
            await era.printAndWait(
              `${player_name}捏住${target_name}伸出的舌尖，细细查验着舌环是否稳妥。`,
            );
          } else if (p === 32) {
            await era.printAndWait(
              `「${target_name}总觉得心里不踏实……大人愿不愿意吻一下，替${sc()}试试它牢不牢固？${heart(1)}」`,
            );
            await era.printAndWait(
              `${target_name}舔了舔唇上的圆环，仰起脸向${player_name}投去满含依恋的目光。`,
            );
          } else if (p === 64) {
            await era.printAndWait(
              `「既是主人亲手戴上的印记，${target_name}便会一直好好护着它。」`,
            );
            await era.printAndWait(`${target_name}神色温顺，细心地擦拭着鼻间那枚金属环。`);
          }
        } else {
          await era.printAndWait(
            `${target_name}轻按着摘环后空落落的穿孔处，眉眼间流露出几分不舍。`,
          );
        }
        // CFLAG:348  = 3（变量语义：CFLAG 族，348）
        kojo.穿环 = 3;
      } else if (kojo.穿环 <= 1 || game.kojo.口上开关 === 2) {
        if (chara(target).train.穿环状态 & p) {
          if (p === 1) {
            await era.printAndWait(
              `「别再碰那里了……如此折磨人的胸口，未免太过狠心……唔……」`,
            );
            await era.printAndWait(
              `${target_name}忍受着乳环牵扯的剧痛，泪水顺着苍紧的脸颊无声滑落。`,
            );
          } else if (p === 2) {
            await era.printAndWait(
              `「竟、竟又在这种地方穿孔……实在太不成体统了……」`,
            );
            await era.printAndWait(
              `${target_name}因肚脐穿刺的刺痛而紧蹙蛾眉，眼眶很快蓄满了泪水。`,
            );
          } else if (p === 4) {
            await era.printAndWait(
              `「请立刻取下来……在那里穿环，连站立都成折磨……唔啊！」`,
            );
            await era.printAndWait(
              `${target_name}因阴唇环的剧烈刺痛而浑身紧绷，清泪不住滚落。`,
            );
          } else if (p === 8) {
            if (
              era.get(`talent:${target}:121`) ||
              era.get(`talent:${target}:122`)
            ) {
              await era.printAndWait(`「被弄成这副模样……今后还叫我如何见人……」`);
              await era.printAndWait(
                `${target_name}的阴茎上新嵌了铁环，金属表面泛着冷硬暗光。`,
              );
            } else {
              await era.printAndWait(
                `「算我求您……什么我都肯依，请把环摘了吧！${scf()}、${sc()}真的撑不住了！」`,
              );
              await era.printAndWait(
                `${target_name}的阴蒂上扣着冰冷的铁环，在昏暗光线下闪着沉闷的寒光。`,
              );
            }
          } else if (p === 16) {
            await era.printAndWait(`「唔……请松手，不要这样拉扯我的舌头……」`);
            await era.printAndWait(
              `${player_name}捏住${target_name}的舌头，仔细检查着舌环的松紧。`,
            );
          } else if (p === 32) {
            await era.printAndWait(
              `「竟在${sc()}的嘴唇上留下这等粗鄙的穿孔……」`,
            );
            await era.printAndWait(
              `${target_name}娇嫩的唇瓣上嵌着冰冷唇环，在微光下透出刺眼的寒意。`,
            );
          } else if (p === 64) {
            await era.printAndWait(
              `「一再对${sc()}施以这般羞辱……您究竟要折磨到何时……唔……」`,
            );
            await era.printAndWait(
              `${target_name}鼻间挂着形似牲畜鼻环的铁环，泪珠顺着面颊不断坠落。`,
            );
          }
        } else {
          await era.printAndWait(`${target_name}默默按住摘环后的红肿处，低头擦去残留的痕迹。`);
        }
        // CFLAG:348  = 2（变量语义：CFLAG 族，348）
        kojo.穿环 = 2;
      }
    }
    return 0;
  }

  // ============================================================
  // 触手系（COM102-110），K3 正文原先一条分支都没有（整族缺格）。
  //
  // == 方向（读实现定，不猜）==
  //   102-107 与 109 走 JUMP 到各自的「器具」真身，**不改写 SELECTCOM**
  //   （`com-tentacle.js:294-311` 的 `jump_com` 默认不 rewrite），所以分支键
  //   仍是 102-109；108 由本族真身 `com108` 自处理（`com-tentacle.js:313`）。
  //   触手是**玩家操控的一方**，动作全落在目标身上（B 文本见
  //   `com-tentacle.js:578-624` 的 B_TOGGLE 表）。
  //
  // == 着脱判定 ==
  //   照 43/44/45 的既有写法：`tequip:N` 为 1 = 这一下是「装上」，0 = 「解开」
  //   （`com-toy.js` 的 set_tq 逐条取反；`com-sm.js:786` 的 46 同）。
  //
  // == 计数槽 ==
  //   CFLAG:132-140（本体）/ 141-149（着脱）：一个指令一槽、按指令号升序一一
  //   对应（102→132 … 110→140）。`_slot-registry.cjs --claim 132…149` 核为
  //   净空；K0-K3 共用同一组号（同 CFLAG:301 的先例）。
  //
  // == 语感（只取本文件正文）==
  //   句尾多「~」「呀~」「呢~」，自称 `${sc()}`（首字 `${scf()}`），
  //   称调教者「主人」/「大人您」，「请…」用得重。**低档不许预设亲昵**：
  //   初回一律陌生/抗拒/不知所措（对手是第一次见的异形）。
  // ============================================================
  const t_kojo = (i) => era.get(`cflag:${target}:${132 + i}`) || 0;
  const t_set = (i, v) => era.set(`cflag:${target}:${132 + i}`, v);
  const d_kojo = (i) => era.get(`cflag:${target}:${141 + i}`) || 0;
  const d_set = (i, v) => era.set(`cflag:${target}:${141 + i}`, v);
  // COM135 / COM150 的里程碑计数器（CFLAG:211 / 212）。
  // 这两条都**不是 TEQUIP 装/解型**指令，所以不用 t_/d_ 那一对「装着中 / 放开后」
  // 阶梯，只留**一条**「初回 0 → 1，二回目以降走五阶」的计数器 ， 形制同
  // `kojo.爱抚`（CFLAG:301）的单计数器写法。
  // 取 211 / 212 的依据（**没有**顺着上面 141-149 往下加：149 已被本文件头
  // 声明的 141-149 着脱段占为 d_kojo(8) 的预留位，150 之后 151/152 又各有其主、
  // 153-189 是加厚层专批区）：跑 `_audit/probes/_slot-registry.cjs --free` 取净空段
  // 211-213，再 `--claim 211 212` 实测 **两个都「可用 ✓」**。
  // K0-K3 共用同一组号（同 CFLAG:132-148 的先例：一个角色只会命中一份 K 的口上）。
  const f135 = () => era.get(`cflag:${target}:211`) || 0;
  const f135_set = (v) => era.set(`cflag:${target}:211`, v);
  const f150 = () => era.get(`cflag:${target}:212`) || 0;
  const f150_set = (v) => era.set(`cflag:${target}:212`, v);
  // COM122 阴茎互捅的里程碑计数器（CFLAG:213）， 与上面 211/212 同一个净空段：
  // `_audit/probes/_slot-registry.cjs --free` 出 211-213，`--claim 213` 实测「可用 ✓」。
  // 形制同 f135/f150（初回 0 → 1，二回目以降五档）；K0-K3 共用这一个号。
  const f122 = () => era.get(`cflag:${target}:213`) || 0;
  const f122_set = (v) => era.set(`cflag:${target}:213`, v);

  // IF SELECTCOM == 102（肛交触手／TEQUIP:13；CFLAG:132）
  if (era_flag.selectcom === 102) {
    if (era.get(`tequip:${target}:13`)) {
      if (t_kojo(0) === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「后庭……被那样粗硕之物慢慢撑开了，实在太满，恕${sc()}难以自持……」`,
          );
          await era.printAndWait(
            `${target_name}的秘处被粗长湿滑的触手缓缓撑开，不断向深处挤入。`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「真的进来了……实在太撑，请、请动作轻缓一些。」`);
          await era.printAndWait(`${target_name}紧咬下唇，难堪地将发烫的脸颊埋进枕间。`);
        } else {
          await era.printAndWait(
            `「住手！如此丑陋的异物，岂能触碰那种地方……快撤出去！」`,
          );
          await era.printAndWait(
            `${target_name}竭力扭动腰肢想要避开，却被滑腻的触手死死按住了身躯。`,
          );
        }
        t_set(0, 1);
        return 0;
      }
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (t_kojo(0) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「太深了……肠壁全被它搅动起来了，真令人失态……${heart(1)}」`,
        );
        await era.printAndWait(
          `「请再往里送些也无妨……${sc()}的后庭，早已记熟这副形状了呢。」`,
        );
        t_set(0, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (t_kojo(0) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「又被它填满了……明明胀得厉害，却教人怎么也生不起厌恶呢。」`,
        );
        t_set(0, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (t_kojo(0) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「主人，深处烫得发紧……请准许它再动一动吧。」`,
        );
        t_set(0, 4);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (t_kojo(0) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「实在太粗了些……但既是您的吩咐，${sc()}会尽力忍耐下去。」`,
        );
        t_set(0, 3);
      } else if (t_kojo(0) <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「怎么又是这怪物……请住手，后庭实在承受不住！」`);
        t_set(0, 2);
      }
      return 0;
    }
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(0) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「终于撤出去了……可里面竟还空落落地抽动着，实在羞人。」`);
      d_set(0, 2);
    } else if (d_kojo(0) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「总算……肯放过我了吗……」`);
      d_set(0, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 103（触手凌辱阴蒂／TEQUIP:14；CFLAG:133）
  if (era_flag.selectcom === 103) {
    if (era.get(`tequip:${target}:14`)) {
      if (t_kojo(1) === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「啊……那处最禁不起这般纠缠了，实在失礼……」`);
          await era.printAndWait(
            `${target_name}敏感的阴蒂被触手末端纤细的分支严密缠绕起来。`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「别、别那样缠着那里……实在太敏感，受不住的。」`);
          await era.printAndWait(`${target_name}下意识并紧双腿，耳尖却已红得透亮。`);
        } else {
          await era.printAndWait(`「休得无礼！快把那东西从那里移开！」`);
          await era.printAndWait(
            `${target_name}慌忙伸手去挡，纤细的手腕却被另一条触手牢牢缠住。`,
          );
        }
        t_set(1, 1);
        return 0;
      }
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:0`) >= 3 &&
        (t_kojo(1) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「正是那里……请再多磨蹭几下吧，真叫人把持不住。${heart(1)}」`,
        );
        t_set(1, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (t_kojo(1) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「又专挑那处敏感的地方纠缠……真是拿它没法子。」`);
        t_set(1, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:0`) >= 3 &&
        (t_kojo(1) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「主人，请让它缓一缓吧，那样拨弄实在太折磨人了。」`);
        t_set(1, 4);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (t_kojo(1) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「那里本就娇嫩，请、请吩咐它动作轻柔些。」`);
        t_set(1, 3);
      } else if (t_kojo(1) <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「住手！不许碰触那种私密之处！」`);
        t_set(1, 2);
      }
      return 0;
    }
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(1) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「总算松开了……双腿软得几乎站立不稳，真是失态。」`);
      d_set(1, 2);
    } else if (d_kojo(1) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「终于停手了……真是荒唐透顶。」`);
      d_set(1, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 104（触手凌辱乳头／TEQUIP:15；CFLAG:134）
  if (era_flag.selectcom === 104) {
    if (era.get(`tequip:${target}:15`)) {
      if (t_kojo(2) === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「胸前……被缠得这样紧，真是教人无处可躲呢。」`);
          await era.printAndWait(
            `${target_name}的胸口被数条纤细的触手一圈圈缠绕束紧。`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「乳尖被那样反复摩挲的话，实在太难为情了……」`);
          await era.printAndWait(`${target_name}垂下眼帘，矜持地环抱双臂，却遮不住胸前的颤栗。`);
        } else {
          await era.printAndWait(`「住手！休要碰触我的胸口！」`);
          await era.printAndWait(
            `${target_name}抬臂护住胸前，滑腻的触手却仍从指缝间强行钻了进去。`,
          );
        }
        t_set(2, 1);
        return 0;
      }
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:1`) >= 3 &&
        (t_kojo(2) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「请再用些力也无妨……乳尖都已绷得那样硬了呢。${heart(1)}」`,
        );
        t_set(2, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (t_kojo(2) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「又缠上来了……明明是异物，竟叫人觉得这般舒爽。」`);
        t_set(2, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:1`) >= 3 &&
        (t_kojo(2) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「主人，胸前被这般戏弄，${sc()}都要站不直身子了。」`,
        );
        t_set(2, 4);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (t_kojo(2) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「请轻缓些……那里实在太敏感了。」`);
        t_set(2, 3);
      } else if (t_kojo(2) <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「放开！不许那样揉捏胸前！」`);
        t_set(2, 2);
      }
      return 0;
    }
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(2) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「虽然松开了……可乳尖依旧硬挺着，实在有碍观瞻。」`);
      d_set(2, 2);
    } else if (d_kojo(2) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「总算撤开了……真是有辱斯文。」`);
      d_set(2, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 105（触手榨乳／TEQUIP:16；CFLAG:135）
  if (era_flag.selectcom === 105) {
    if (era.get(`tequip:${target}:16`)) {
      if (t_kojo(3) === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「啊……竟然紧紧吸附上来了，吸得胸口直发麻呢。」`);
          await era.printAndWait(
            `${target_name}胸前被带吸盘的触手牢牢吸住，娇躯随之一阵轻颤。`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「别、别这样吸吮那里……实在太羞耻了。」`);
          await era.printAndWait(`${target_name}轻缩肩头，徒劳地想掩住胸前的狼狈模样。`);
        } else {
          await era.printAndWait(`「快拿开！这种诡异的吸吮感，实在令人作呕！」`);
          await era.printAndWait(
            `${target_name}死死攥紧身下锦被，屈辱的泪珠终究滚落脸颊。`,
          );
        }
        t_set(3, 1);
        return 0;
      }
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:1`) >= 3 &&
        (t_kojo(3) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「请尽情吸吮吧……即便全被榨干也无妨。${heart(1)}」`,
        );
        t_set(3, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (t_kojo(3) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「又吸得这样急……胸口都快被它吸空了呢。」`);
        t_set(3, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:1`) >= 3 &&
        (t_kojo(3) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('shoulder', target, 0.15)}「主人，被这般不停吸吮着……${sc()}、${sc()}实在要站不住了，啊……」`,
        );
        t_set(3, 4);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (t_kojo(3) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「这副模样实在太难为情了……请不要一直盯着看。」`);
        t_set(3, 3);
      } else if (t_kojo(3) <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「快住手！又痛又诡异，别再吸了！」`);
        t_set(3, 2);
      }
      return 0;
    }
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(3) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「总算松口了……胸口还隐隐发胀发疼呢。」`);
      d_set(3, 2);
    } else if (d_kojo(3) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「终于放开了……真是莫大的羞辱。」`);
      d_set(3, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 106（触手紧缚／TEQUIP:44；CFLAG:136）
  if (era_flag.selectcom === 106) {
    if (era.get(`tequip:${target}:44`)) {
      if (t_kojo(4) === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「浑身都被缠住了呢……动弹不得，可既是主人的触手，倒也让人安心。」`,
          );
          await era.printAndWait(
            `${target_name}纤细的身躯被无数湿滑触手层层缠绕，动弹不得。`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「勒得太紧了些……请、请稍微留一点余地吧。」`);
          await era.printAndWait(
            `${target_name}双腕被反绞至身后，紧绷的肩头止不住轻颤。`,
          );
        } else {
          await era.printAndWait(`「动弹不得了……放肆，立刻放开${sc()}！」`);
          await era.printAndWait(
            `${target_name}徒劳地挣动了几下，反倒叫触手越收越紧。`,
          );
        }
        t_set(4, 1);
        return 0;
      }
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (t_kojo(4) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「请再绑紧些也无妨……被这般彻底束缚着，${sc()}反倒觉得……${heart(1)}」`,
        );
        t_set(4, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (t_kojo(4) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「浑身丝毫动弹不得……明明很失礼，心底却生出几分奇异的安稳。」`,
        );
        t_set(4, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (t_kojo(4) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「主人，${sc()}绝不会逃开的……所以，请再收紧些吧。」`,
        );
        t_set(4, 4);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (t_kojo(4) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「既然是主人亲手下的令，${sc()}自当忍耐。」`,
        );
        t_set(4, 3);
      } else if (t_kojo(4) <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「勒得喘不过气了……请立刻解开！」`);
        t_set(4, 2);
      }
      return 0;
    }
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(4) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「终于松绑了呢……肌肤上还留着一道道被缠绕的红痕。」`,
      );
      d_set(4, 2);
    } else if (d_kojo(4) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「总算肯放开${sc()}了……」`);
      d_set(4, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 107（触手灌肠／TEQUIP:46；CFLAG:137）
  if (era_flag.selectcom === 107) {
    if (era.get(`tequip:${target}:46`)) {
      if (t_kojo(5) === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「滚烫的液体不断涌进来了……小腹都涨得鼓了起来，真是羞人。」`,
          );
          await era.printAndWait(
            `${target_name}的小腹被粗硕触手灌入大量浓液，已明显隆起。`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「肚子好胀……实在有些难受，请慢一点。」`);
          await era.printAndWait(`${target_name}以手掌轻按发胀的小腹，呼吸变得急促紊乱。`);
        } else {
          await era.printAndWait(
            `「住手！别往里面灌这种东西……太胀了，实在有辱体面！」`,
          );
          await era.printAndWait(
            `${target_name}腹中传来清晰的水声，羞恼的泪水终究夺眶而出。`,
          );
        }
        t_set(5, 1);
        return 0;
      }
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (t_kojo(5) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「请再多灌进来一些也无妨……腹中涨得这般充实，教人……${heart(1)}」`,
        );
        t_set(5, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (t_kojo(5) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「又一股暖流涌进来了……腹中咕噜作响，实在失礼呢。」`,
        );
        t_set(5, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        era.get(`abl:${target}:21`) >= 3 &&
        (t_kojo(5) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「主人，请您看着吧……${sc()}定会端正忍耐，直到极限为止。」`,
        );
        t_set(5, 4);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (t_kojo(5) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「腹中胀得发紧……但既然是您的要求，${sc()}会尽力忍过去。」`,
        );
        t_set(5, 3);
      } else if (t_kojo(5) <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「不行……要失禁了，请立刻停下来！」`,
        );
        t_set(5, 2);
      }
      return 0;
    }
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(5) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「刚一撤出去……里面的东西便要涌出来了，实在失礼，啊……」`,
      );
      d_set(5, 2);
    } else if (d_kojo(5) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「总算……熬过去了……」`);
      d_set(5, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 108（触手口辱／TEQUIP:98；CFLAG:138）
  // 嘴巴被塞住 ⇒ 台词走「唔~…」+ 括弧里的心声（口塞系同款处理）。
  if (era_flag.selectcom === 108) {
    if (era.get(`tequip:${target}:98`)) {
      if (t_kojo(6) === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「唔……（竟然直接探进喉间了，滑腻得紧呢……）」`);
          await era.printAndWait(
            `${target_name}的唇角被撑开，喉咙深处发出一连串含糊的闷响。`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「唔嗯……（请不要这样塞进深处……）」`);
          await era.printAndWait(`${target_name}紧闭双眸，清瘦的双肩止不住地发抖。`);
        } else {
          await era.printAndWait(`「唔呜！（放肆……快把这东西拿出去！）」`);
          await era.printAndWait(
            `${target_name}抬手奋力推拒触手，却被轻而易举地压制下来。`,
          );
        }
        t_set(6, 1);
        return 0;
      }
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        (t_kojo(6) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔嗯……（连喉咙深处都被填得满满当当，真是失态呢……）${heart(1)}」`);
        await era.printAndWait(
          `${target_name}主动俯首凑近，喉结顺从地一收一放，吞咽着深处的异物。`,
        );
        t_set(6, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (t_kojo(6) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「唔……（实在太粗了些，都快喘不过气了……）」`);
        t_set(6, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:16`) >= 3 &&
        (t_kojo(6) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嗯唔……（既然是主人赏赐之物，${sc()}自会好好含住的。）」`,
        );
        t_set(6, 4);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (t_kojo(6) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「唔……（请动作缓和些，不要太勉强了……）」`);
        t_set(6, 3);
      } else if (t_kojo(6) <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「唔呜！（快拔出去！请立刻住手！）」`);
        t_set(6, 2);
      }
      return 0;
    }
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(6) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「咳哈……真是失礼，唇角都沾满湿痕了呢。」`);
      d_set(6, 2);
    } else if (d_kojo(6) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「咳咳……喉咙又酸又涩，实在荒唐……」`);
      d_set(6, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 109（触手凌辱阴茎／TEQUIP:17；CFLAG:139）
  // ABLE 判 `TALENT:121 扶她 || 122 男人` ⇒ 对象必有阴茎。
  if (era_flag.selectcom === 109) {
    if (era.get(`tequip:${target}:17`)) {
      if (t_kojo(7) === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「那里……被那样层层裹住了，真教人无所适从呢。」`);
          await era.printAndWait(
            `${target_name}的肉茎被布满肉瘤的触手一圈圈紧紧缠绕起来。`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「请不要那样碰触那里……实在太羞人了。」`);
          await era.printAndWait(`${target_name}屈身微伏，竭力想遮掩赤裸的身躯。`);
        } else {
          await era.printAndWait(`「住手！别让那种脏东西碰我！」`);
          await era.printAndWait(
            `${target_name}死死并拢双膝，却被冰凉的触手从下方硬生生钻入。`,
          );
        }
        t_set(7, 1);
        return 0;
      }
      if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:0`) >= 3 &&
        (t_kojo(7) <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「请再快些套弄吧……${sc()}快要失态了……${heart(1)}」`,
        );
        t_set(7, 6);
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (t_kojo(7) <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「又缠上来了……明明羞耻得很，偏偏舒爽得教人挪不开神。」`,
        );
        t_set(7, 5);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:0`) >= 3 &&
        (t_kojo(7) <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「主人，请您亲眼看着……${sc()}被触手摆弄成这副模样。」`,
        );
        t_set(7, 4);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (t_kojo(7) <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「请别一直盯着看……${sc()}这副失态的模样实在不堪入目。」`);
        t_set(7, 3);
      } else if (t_kojo(7) <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「快停下……要、要守不住了，住手！」`);
        t_set(7, 2);
      }
      return 0;
    }
    if (
      (era.get(`talent:${target}:76`) === 1 ||
        era.get(`talent:${target}:85`) === 1) &&
      (d_kojo(7) < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「虽然松开了……可那里依旧挺立着，实在有碍观瞻呢。」`);
      d_set(7, 2);
    } else if (d_kojo(7) < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「终于放开了……真是莫大的耻辱。」`);
      d_set(7, 1);
    }
    return 0;
  }

  // IF SELECTCOM == 110（穿脱衣服；CFLAG:140）
  // ⚠ `com110` 是**自带输入循环的子菜单**、全出口 `return 0`
  // （`com-cloth.js` 文件头「子菜单不消耗调教回合」）⇒ train-loop 判为回合
  // 取消，SOURCE_CHECK 不跑、口上入口（`source-check.js:3537`）根本不被调用。
  // 本分支按指令票补齐（覆盖矩阵要求 110 有落点），待子菜单语义改动后生效。
  if (era_flag.selectcom === 110) {
    if (t_kojo(8) === 0) {
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「要在此处更衣吗？既是阁下的雅兴，那便请快些挑选吧。」`);
      } else if (era.get(`abl:${target}:17`) >= 3) {
        await era.printAndWait(`「当着主人的面宽衣解带，未免太考验人的定力了……」`);
        await era.printAndWait(`${target_name}纤指搭在衣襟之上，迟疑了许久才缓缓松开。`);
      } else {
        await era.printAndWait(`「竟要在这里更衣？请阁下暂且转身回避片刻。」`);
        await era.printAndWait(
          `${target_name}将衣物抱在胸前，端着仪态退到了屏风之后。`,
        );
      }
      t_set(8, 1);
      return 0;
    }
    if (
      era.get(`talent:${target}:76`) === 1 &&
      era.get(`abl:${target}:17`) >= 3 &&
      (t_kojo(8) <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「这件衣裳剪裁未免太过大胆了些……不过既是主人亲手挑的，${sc()}自当穿戴整齐。${heart(1)}」`,
      );
      t_set(8, 6);
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (t_kojo(8) <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「被您这般注视着更衣，竟比想象中还要教人难为情呢。」`);
      t_set(8, 5);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      era.get(`abl:${target}:17`) >= 3 &&
      (t_kojo(8) <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「主人挑选的衣衫，${sc()}会仔仔细细穿好的……请您过目。」`,
      );
      t_set(8, 4);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (t_kojo(8) <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「请不要那样目不转睛地盯着看呀，怪让人不好意思的。」`);
      t_set(8, 3);
    } else if (t_kojo(8) <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「众目睽睽之下宽衣实在失礼，请您快些挑好吧。」`);
      t_set(8, 2);
    }
    return 0;
  }

  // IF SELECTCOM == 122（阴茎互捅；CFLAG:213）
  // **这条不是插入**：门 `able122`（`com-advanced.js:167`）只要求对象 `talent:121 扶她`
  // 或 `talent:122 男人`、玩家侧同理（或带把 `has_pband()`）⇒ 两边都有阴茎，
  // 动作是**两人对等贴着磨**。引擎正文 `message_b122`（同文件 :1193）写的是
  // 「…用已经湿掉的阴茎摩擦着自己的阴茎……」／「…和…用勃起的阴茎相互摩擦着……」。
  // 实行值门 `order122()`（同文件 :1028，阈值 20）；源值走 `src:11-14`。
  // 档位：初回 0 → 1；二回目以降五档（淫乱 6 / 爱慕 5 / 屈服刻印Lv3 4 / 屈服Lv2 3 / 其余 2）。
  // **低档一律不预设想腻、不称「主人」**；K3 的语尾记号为「~」，照本文件正文。
  if (era_flag.selectcom === 122) {
    const mark2 = era.get(`mark:${target}:2`) || 0;
    if (f122() === 0) {
      await era.printAndWait(
        `「您是说，要让${sc()}的那处与您的贴在一起相互摩擦吗？」`,
      );
      await era.printAndWait(
        `${target_name}将这番要求又确认了一遍，方才抿紧唇瓣，缓缓将自己的肉茎扶起。`,
      );
      // CFLAG:213  = 1（变量语义：CFLAG 族，213）
      f122_set(1);
      return 0;
    }
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (f122() <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「这般贴合着反复磨蹭，教${sc()}的心神都要乱了呢。」`,
      );
      await era.printAndWait(
        `${target_name}腰肢动得又急又贪，凑到你耳畔低声重复方才的话语。`,
      );
      // CFLAG:213  = 6（变量语义：CFLAG 族，213）
      f122_set(6);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f122() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「主人，请让${sc()}与您贴得再近些吧……这样相抵着，实在令人安心。${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}将两根灼热并在一处捧稳，抬眸望你时眼波漾起水光。`,
      );
      // CFLAG:213  = 5（变量语义：CFLAG 族，213）
      f122_set(5);
    } else if (mark2 === 3 && (f122() <= 3 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「相贴的地方烫得厉害……实在教人难以静心。」`);
      await era.printAndWait(
        `${target_name}的腰肢比嘴先一步迎合，磨蹭数下后才惊觉失态，耳根顿时红透。`,
      );
      // CFLAG:213  = 4（变量语义：CFLAG 族，213）
      f122_set(4);
    } else if (mark2 === 2 && (f122() <= 2 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(
        `「将${sc()}的那处与您这样贴着摩擦……脸颊都快烧起来了。」`,
      );
      await era.printAndWait(
        `${target_name}别开视线，手上却顺从地照着你的意思缓缓摩擦起来。`,
      );
      // CFLAG:213  = 3（变量语义：CFLAG 族，213）
      f122_set(3);
    } else if (f122() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「请自重！把那种东西贴在一起摩擦，成何体统！」`);
      await era.printAndWait(
        `${target_name}边斥责边向后退避，被按回来时仍冷眼瞪视着你。`,
      );
      // CFLAG:213  = 2（变量语义：CFLAG 族，213）
      f122_set(2);
    }
    return 0;
  }

  // IF SELECTCOM == 135（自助舔舐；CFLAG:211）
  // 门在 `com-advanced.js` 的 `able135`：只放行 `talent:314 种族 == 4`（无头骑士）、
  // 并显式排除 `talent:122 男人` ⇒ 分队只看 `talent:121 扶她`：有阴茎者是「自我口交」
  // （叼自己的阴茎），否则摘头舔自己的阴部（「自助舔阴」）。
  // 引擎正文（`message_b135`，同文件 :3667）写的是「拿下自己的头、放到阴部处舔舐」
  // ⇒ 身体动作一律按取头写，不写弯腰/折身那类柔韧系姿势。
  // 档位：初回 0 → 1；二回目以降五阶（淫乱+`abl:31 自慰中毒` 6 / 淫乱 5 /
  // 爱慕+自慰中毒 4 / 爱慕 3 / 其余 2）。**低档一律不预设想腻、不称「主人」**。
  if (era_flag.selectcom === 135) {
    const f135_penis = era.get(`talent:${target}:121`) === 1;
    if (f135() === 0) {
      if (f135_penis) {
        await era.printAndWait(`「您竟要${sc()}取下自己的头颅，亲口含住自己的私处吗？」`);
        await era.printAndWait(
          `${target_name}难以置信地又确认了一遍，才极不情愿地将手搭上颈侧。`,
        );
      } else {
        await era.printAndWait(`「您是说，要${sc()}取下头颅去舔舐自己吗？这未免太过荒唐。」`);
        await era.printAndWait(
          `${target_name}僵立良久，只是冷淡地偏过脸去，丝毫不肯抬手触碰颈间。`,
        );
      }
      f135_set(1);
      return 0;
    }
    if (
      era.get(`talent:${target}:76`) === 1 &&
      era.get(`abl:${target}:31`) >= 3 &&
      (f135() <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        f135_penis
          ? `「自己含弄自己的分寸，${sc()}早已拿捏得十分熟稔了呢。」`
          : `「如何贴合才最妥帖，${sc()}早就一清二楚了呢。」`,
      );
      await era.printAndWait(
        `${target_name}稳稳托举着自己的头颅细细舔舐，举止间全无半分迟疑。`,
      );
      f135_set(6);
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (f135() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「亲口抚慰自身，竟能带来这般奇异的欢愉，实在令人意外。${heart(1)}」`);
      await era.printAndWait(
        `${target_name}唇舌动作未曾停歇，迷离的目光却始终牢牢锁在你身上。`,
      );
      f135_set(5);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      era.get(`abl:${target}:31`) >= 3 &&
      (f135() <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「主人，${sc()}这般侍奉自身，可还合您的心意？」`);
      await era.printAndWait(
        `${target_name}将捧在掌中的头颅抬稳了些，好让你看得更加真切。`,
      );
      f135_set(4);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f135() <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人，${sc()}会端正做好的，请您看着便是。」`);
      await era.printAndWait(
        `${target_name}虽满面含羞，依言照做时却丝毫没有敷衍。`,
      );
      f135_set(3);
    } else if (f135() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「休想！如此有辱斯文的行径，${sc()}绝不从命！」`);
      await era.printAndWait(`${target_name}紧紧并拢双膝，神色冷峻，半步不肯退让。`);
      f135_set(2);
    }
    return 0;
  }

  // IF SELECTCOM == 150（<癖好名>调教；CFLAG:212）
  // 指令名是**动态**的：`fetish(target) = cstr:<cid>:7`（`com-tentacle.js:75`；
  // 菜单名见 `train-name.js` 的 150 特例）。实现是**泛化的「被按着自己的癖好对待」**
  // ，源值走 `src:18 局部快感`，按 `abl:4 局部感觉` 与 `abl:40 局部中毒` 分档
  // （`com-tentacle.js:345-374`）。**本分支不写死任何具体癖好**（足 / 首绞 / 束缚…），
  // 动态读取 `cstr:<cid>:7`（空值回落「那里」）并自然嵌入台词。
  // 档位：初回 0 → 1；二回目以降五阶（淫乱+`abl:40 局部中毒`>=5 6 / 淫乱 5 /
  // 爱慕+局部中毒>=3 4 / 爱慕 3 / 其余 2）。
  if (era_flag.selectcom === 150) {
    const f150_name = String(era.get(`cstr:${target}:7`) || '').trim() || '那里';
    if (f150() === 0) {
      await era.printAndWait(`「您竟要专盯着${sc()}的${f150_name}来对待？阁下究竟从何得知此事？」`);
      await era.printAndWait(
        `${target_name}尚未被触碰，呼吸便已先乱了分寸，窘迫地别开了视线。`,
      );
      f150_set(1);
      return 0;
    }
    if (
      era.get(`talent:${target}:76`) === 1 &&
      era.get(`abl:${target}:40`) >= 5 &&
      (f150() <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「偏偏挑中${sc()}的${f150_name}来摆弄……真教人再也端不住仪态了。${heart(1)}」`);
      await era.printAndWait(
        `${target_name}主动将${f150_name}贴靠过来，先前的矜持克制早已抛到九霄云外。`,
      );
      f150_set(6);
    } else if (
      era.get(`talent:${target}:76`) === 1 &&
      (f150() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「请、请再照着${f150_name}多给一些吧……」`);
      await era.printAndWait(
        `${target_name}的腰肢早已软了下来，嘴上却仍勉强维持着最后的体面。`,
      );
      f150_set(5);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      era.get(`abl:${target}:40`) >= 3 &&
      (f150() <= 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「主人，${sc()}的${f150_name}……请您悉数照着心意来便是。」`,
      );
      await era.printAndWait(
        `${target_name}低声说完，红晕一路从耳尖蔓延到了颈项。`,
      );
      f150_set(4);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f150() <= 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人，世上唯有您，才洞悉${sc()}的${f150_name}这般敏感呢。」`);
      await era.printAndWait(`${target_name}并未闪躲，只垂下眼帘，温顺地将身躯交托出来。`);
      f150_set(3);
    } else if (f150() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「您怎么会知道${f150_name}这般私隐！请立刻住手！」`);
      await era.printAndWait(
        `${target_name}被正中${f150_name}，身躯已止不住发颤，嘴上却仍死死不肯松口。`,
      );
      f150_set(2);
    }
    return 0;
  }

  // ============================================================
  // COM18 / 47 / 48 / 49 ， K3 原先一条分支都没有（覆盖矩阵实测缺格）。
  //
  // == 号源（214 不可用，顺延到 215-218）==
  //   任务书原定 214-217。跑 `_audit/probes/_slot-registry.cjs --claim 214` 实测
  //   **214 不可用 ✗（保留集，全角色共享）**，214 被 `kojo-k14-nobleman.js:5165`
  //   的「首次C绝顶」占着。于是 `--claim 215 216 217 218` 复核，四个全「可用 ✓」。
  //   本层取 215(18) / 216(47) / 217(48) / 218(49)，与 211-213 同一个净空段。
  //   形制同 f135/f150/f122：初回 0 → 1，二回目以降五档。K0-K3 共用这一组号。
  //
  // == 两态判定（读实现定，不猜）==
  //   18：`com-toy.js:547` 的 `set_tq(target, 18, 1 - tq(target, 18))` 逐次取反。
  //   47：`com-sm.js:895-906` 已穿着 → `set_tq(target, 47, 0)` 即返回；否则置 1。
  //   49：`com-sm.js:1116` 的 `set_tq(target, 49, 1 - tq(target, 49))` 逐次取反。
  //   ⇒ 口上跑在指令**之后**（位已落定）：「已置」＝刚打开、「已清」＝刚关掉。
  //
  // == 方向（`message_b*` 逐字核过）==
  //   18 调教者拿水冲对象；47 调教者给对象套上／解开拘束衣；
  //   48 `message_b48` 是「${player_name}把${tname}的…阴茎、用脚踩着…」
  //      ⇒ **调教者踩对象**，对象是被踩的一边（一次性、无反向）；
  //   49 调教者给对象的菊花插电极／拔电极。
  // ============================================================
  const f18 = () => era.get(`cflag:${target}:215`) || 0;
  const f18_set = (v) => era.set(`cflag:${target}:215`, v);
  const f47 = () => era.get(`cflag:${target}:216`) || 0;
  const f47_set = (v) => era.set(`cflag:${target}:216`, v);
  const f48 = () => era.get(`cflag:${target}:217`) || 0;
  const f48_set = (v) => era.set(`cflag:${target}:217`, v);
  const f49 = () => era.get(`cflag:${target}:218`) || 0;
  const f49_set = (v) => era.set(`cflag:${target}:218`, v);

  // IF SELECTCOM == 18（淋浴；CFLAG:215，两态）
  // 档位：初回 0 → 1；二回目以降五档（淫乱 6 / 爱慕 5 / 屈服刻印Lv3 4 / Lv2 3 / 其余 2）。
  // **低档一律不预设想腻、不称「主人」**。
  if (era_flag.selectcom === 18) {
    const mark2 = era.get(`mark:${target}:2`) || 0;
    if (era.get(`tequip:${target}:18`)) {
      // ， 刚开（`tequip:18` 已置），
      if (f18() === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「温水浇落下来真是舒畅，被这样冲刷着，连身子都轻快了呢。${heart(1)}」`);
          await era.printAndWait(
            `${target_name}轻扬下颌承接温水，湿发贴在颈侧，身躯不自觉向水柱下靠拢。`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「主人，那便有劳您替${sc()}沐浴洁身了。」`);
          await era.printAndWait(
            `${target_name}低眉立于水幕之下，脊背起初绷得笔直，淋湿后才渐渐舒缓下来。`,
          );
        } else {
          await era.printAndWait(`「水温略微偏凉了些，请阁下留神。」`);
          await era.printAndWait(
            `${target_name}轻缩双肩，温水滑过脖颈时身子一颤，却仍克制着没有闪避。`,
          );
        }
        // CFLAG:215  = 1（变量语义：CFLAG 族，215；COM18 初回）
        f18_set(1);
        return 0;
      }
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (f18() <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「请再往下冲洗些吧，那里${sc()}自己着实不太好够到呢。${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}舒展腰肢迎向水流，水珠顺着脊沟滑落，喉间逸出软糯轻吟。`,
        );
        // CFLAG:215  = 6（变量语义：CFLAG 族，215）
        f18_set(6);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (f18() <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「竟劳烦主人亲手替${sc()}淋浴……这般厚爱，实在令人受宠若惊。${heart(1)}」`);
        await era.printAndWait(
          `${target_name}凝视着你的手，被水汽熏得绯红的脸颊始终未曾移开。`,
        );
        // CFLAG:215  = 5（变量语义：CFLAG 族，215）
        f18_set(5);
      } else if (mark2 === 3 && (f18() <= 3 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(`「随阁下冲洗便是，反正${sc()}也无力阻拦。」`);
        await era.printAndWait(
          `${target_name}偏过脸去，温水冲刷肩头时，紧绷的肩线悄然松软下来。`,
        );
        // CFLAG:215  = 4（变量语义：CFLAG 族，215）
        f18_set(4);
      } else if (mark2 === 2 && (f18() <= 2 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(`「水温太高了些……实在有些烫人。」`);
        await era.printAndWait(
          `${target_name}缩了缩脖颈，肌肤被热水熏得泛红，却仍站定原地没有退后。`,
        );
        // CFLAG:215  = 3（变量语义：CFLAG 族，215）
        f18_set(3);
      } else if (f18() <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「请住手，别这样拿水往${sc()}身上冲！」`);
        await era.printAndWait(
          `${target_name}别开脸任由水流浇落，每当被指尖触碰，浑身便立刻绷紧。`,
        );
        // CFLAG:215  = 2（变量语义：CFLAG 族，215）
        f18_set(2);
      }
      return 0;
    }
    // ， 刚关（`tequip:18` 已清），
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (f18() <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「怎么忽然停水了呢？${sc()}还没冲洗尽兴呢。${heart(1)}」`);
      await era.printAndWait(
        `${target_name}立在原地任水珠滚落，回眸望来时眼波含着几分依恋。`,
      );
      // CFLAG:215  = 6（变量语义：CFLAG 族，215）
      f18_set(6);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f18() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人，已经冲洗妥当了吗？${sc()}身上还在不断滴水呢。${heart(1)}」`);
      await era.printAndWait(
        `${target_name}环抱双臂立于朦胧水汽之中，发梢的水珠一滴滴落向地面。`,
      );
      // CFLAG:215  = 5（变量语义：CFLAG 族，215）
      f18_set(5);
    } else if (mark2 === 3 && (f18() <= 3 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「停了便停了吧，省得平白折腾。」`);
      await era.printAndWait(`${target_name}轻甩湿发，神色淡然地移开了视线。`);
      // CFLAG:215  = 4（变量语义：CFLAG 族，215）
      f18_set(4);
    } else if (mark2 === 2 && (f18() <= 2 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「总算关上水阀了。」`);
      await era.printAndWait(
        `${target_name}轻吐一口浊气，浑身湿透地站立着，双颊依旧残留着红晕。`,
      );
      // CFLAG:215  = 3（变量语义：CFLAG 族，215）
      f18_set(3);
    } else if (f18() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「全身都湿透了……实在失礼。」`);
      await era.printAndWait(
        `${target_name}拢了拢湿透的衣襟，别过头去不再言语。`,
      );
      // CFLAG:215  = 2（变量语义：CFLAG 族，215）
      f18_set(2);
    }
    return 0;
  }

  // IF SELECTCOM == 47（拘束衣穿着；CFLAG:216，两态）
  // 门 `com-sm.js:1819`：`tq(47)` 已穿着时放行（= 解除），否则要 `item:23 拘束衣`
  // ＋ 助手在场且助手 `abl:20 抖S >= 2`。口上**不写「谁穿在谁身上」的措辞**。
  if (era_flag.selectcom === 47) {
    const mark2 = era.get(`mark:${target}:2`) || 0;
    if (era.get(`tequip:${target}:47`)) {
      // ， 刚穿上（`tequip:47` 已置），
      if (f47() === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「呵，原来是这种束具……请尽管系紧些，不必客气。${heart(1)}」`);
          await era.printAndWait(
            `${target_name}主动将手臂探进长袖，束带层层勒紧时，喉间先逸出一声低喘。`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「主人，如此一来，${sc()}便彻底动弹不得了呢。」`);
          await era.printAndWait(
            `${target_name}温顺地抬起双臂，被厚重衣袖裹住后，双颊顿时染上绯红。`,
          );
        } else {
          await era.printAndWait(`「这是何等粗暴的束具？休要往${sc()}身上套！」`);
          await era.printAndWait(
            `${target_name}奋力挣动两下，终究还是被按着将双臂塞进了长袖之中。`,
          );
        }
        // CFLAG:216  = 1（变量语义：CFLAG 族，216；COM47 初回）
        f47_set(1);
        return 0;
      }
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (f47() <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「请再勒紧些吧，贴合着皮肉的束缚，${sc()}甚是喜欢呢。${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}在厚袖中轻动手指，束带一收紧，肩线便顺从地软了下去。`,
        );
        // CFLAG:216  = 6（变量语义：CFLAG 族，216）
        f47_set(6);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (f47() <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人，双臂都被牢牢反缚在身后了呢……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}试着轻挣一下，见衣袖纹丝不动，只好含羞垂下了脸庞。`,
        );
        // CFLAG:216  = 5（变量语义：CFLAG 族，216）
        f47_set(5);
      } else if (mark2 === 3 && (f47() <= 3 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(`「您想怎么绑便怎么绑吧，反正${sc()}也挣脱不开。」`);
        await era.printAndWait(
          `${target_name}放弃了徒劳挣扎，垂眸端立原地，姿态透出几分认命的端庄。`,
        );
        // CFLAG:216  = 4（变量语义：CFLAG 族，216）
        f47_set(4);
      } else if (mark2 === 2 && (f47() <= 2 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(`「衣袖勒得太死，双臂根本挪动不了分毫。」`);
        await era.printAndWait(
          `${target_name}扭动肩背试了好几次，越是挣扎，束带便扣得越紧。`,
        );
        // CFLAG:216  = 3（变量语义：CFLAG 族，216）
        f47_set(3);
      } else if (f47() <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「放肆！快把这东西松开！」`);
        await era.printAndWait(
          `${target_name}被裹在厚重衣袖里气恼地踢了两下腿，眼眶已隐隐泛红。`,
        );
        // CFLAG:216  = 2（变量语义：CFLAG 族，216）
        f47_set(2);
      }
      return 0;
    }
    // ， 刚脱下（`tequip:47` 已清），
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (f47() <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「怎么这般快便解开了？${sc()}还尚未被束缚尽兴呢。${heart(1)}」`);
      await era.printAndWait(
        `${target_name}轻揉着被勒红的手腕，语调里透着毫不掩饰的惋惜。`,
      );
      // CFLAG:216  = 6（变量语义：CFLAG 族，216）
      f47_set(6);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f47() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「主人，已经可以松绑了吗？${heart(1)}」`);
      await era.printAndWait(
        `${target_name}缓缓垂下双臂，肩头骤然一轻，眼底却掠过些许失落。`,
      );
      // CFLAG:216  = 5（变量语义：CFLAG 族，216）
      f47_set(5);
    } else if (mark2 === 3 && (f47() <= 3 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「终于解开了吗……」`);
      await era.printAndWait(
        `${target_name}慢慢活动着僵硬的手臂，偏过脸去不让你看清神色。`,
      );
      // CFLAG:216  = 4（变量语义：CFLAG 族，216）
      f47_set(4);
    } else if (mark2 === 2 && (f47() <= 2 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「手臂被捆得有些发麻了……」`);
      await era.printAndWait(
        `${target_name}垂手静立片刻，才逐一将僵直的手指缓缓舒展开。`,
      );
      // CFLAG:216  = 3（变量语义：CFLAG 族，216）
      f47_set(3);
    } else if (f47() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「总算解开了这副累赘。」`);
      await era.printAndWait(
        `${target_name}将拘束衣袖甩到一旁，退开两步，胸口仍剧烈起伏。`,
      );
      // CFLAG:216  = 2（变量语义：CFLAG 族，216）
      f47_set(2);
    }
    return 0;
  }

  // IF SELECTCOM == 48（践踏；CFLAG:217，一次性单向）
  // 方向：`message_b48`（`com-sm.js:2084-2094`）逐字是
  // 「${player_name}把${tname}的…阴茎、用脚踩着…」⇒ **调教者踩对象**。
  // 门 `com-sm.js:1840`：对象须 `talent:121 扶她` 或 `talent:122 男人`。
  if (era_flag.selectcom === 48) {
    const mark2 = era.get(`mark:${target}:2`) || 0;
    if (f48() === 0) {
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「请不必留情，用力踩下来便是……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}主动将腰肢朝你鞋底送去，仰首轻喘，神态里全无半点勉强。`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「主人，竟要亲自用脚踩踏${sc()}那里吗……」`);
        await era.printAndWait(
          `${target_name}凝视着缓缓落下的鞋底，并未闪避，只顺从地合上了双眼。`,
        );
      } else {
        await era.printAndWait(`「阁下意欲何为？竟敢用脚踩踏那种地方，实在有失体统！」`);
        await era.printAndWait(
          `${target_name}仓皇后缩，脚踝却被牢牢制住，鞋底压下时浑身顿时僵直。`,
        );
      }
      // CFLAG:217  = 1（变量语义：CFLAG 族，217；COM48 初回）
      f48_set(1);
      return 0;
    }
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (f48() <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「请再多加几分力……这样踩着，实在叫人欲罢不能。${heart(1)}」`);
      await era.printAndWait(
        `${target_name}挺起腰肢主动迎向足底，被踩得语不成句，眼尾已濡湿一片。`,
      );
      // CFLAG:217  = 6（变量语义：CFLAG 族，217）
      f48_set(6);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f48() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人，被您这样踩在脚下，${sc()}竟然觉得……${heart(1)}」`);
      await era.printAndWait(
        `${target_name}抬起手背掩住发烫的脸庞，腰胯却贴着鞋底丝毫未曾挪开。`,
      );
      // CFLAG:217  = 5（变量语义：CFLAG 族，217）
      f48_set(5);
    } else if (mark2 === 3 && (f48() <= 3 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「随阁下踩踏便是，反正${sc()}也无权拒绝。」`);
      await era.printAndWait(`${target_name}紧咬牙关不肯出声，双膝却在暗暗发抖。`);
      // CFLAG:217  = 4（变量语义：CFLAG 族，217）
      f48_set(4);
    } else if (mark2 === 2 && (f48() <= 2 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「别、别那样碾压那里……实在受不住。」`);
      await era.printAndWait(`${target_name}的腰肢猛地弹起一下，随即又被人稳稳按了回去。`);
      // CFLAG:217  = 3（变量语义：CFLAG 族，217）
      f48_set(3);
    } else if (f48() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「请收回您的脚，别用鞋底碰触${sc()}！」`);
      await era.printAndWait(
        `${target_name}竭力扭身闪躲，鞋底重重压下时，脸色骤然失血般发紧。`,
      );
      // CFLAG:217  = 2（变量语义：CFLAG 族，217）
      f48_set(2);
    }
    return 0;
  }

  // IF SELECTCOM == 49（肛门电极；CFLAG:218，两态）
  // `com-sm.js:1116` 的 `set_tq(target, 49, 1 - tq(target, 49))` 逐次取反；
  // `message_b49`（同文件 :2097-2104）「体内的电极被拿下来了」／「菊花、被插入了电极」。
  if (era_flag.selectcom === 49) {
    const mark2 = era.get(`mark:${target}:2`) || 0;
    if (era.get(`tequip:${target}:49`)) {
      // ， 刚通电／刚插入（`tequip:49` 已置），
      if (f49() === 0) {
        if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「请放进来吧……${sc()}的后庭早已做好承接的准备了。${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}主动抬高腰臀，冰凉异物甫一没入，喉间便滚出一声绵软轻吟。`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「主人，要将那种冰冷器物放进${sc()}体内吗……」`);
          await era.printAndWait(
            `${target_name}轻颤一下，终究还是顺从地沉下腰肢，纤指攥紧床沿不敢松手。`,
          );
        } else {
          await era.printAndWait(`「住手！如此冰冷诡异的器物，岂能塞进那种地方！」`);
          await era.printAndWait(
            `${target_name}拼命夹紧双腿抗拒，被人强行掰开时，屈辱的眼泪先落了下来。`,
          );
        }
        // CFLAG:218  = 1（变量语义：CFLAG 族，218；COM49 初回）
        f49_set(1);
        return 0;
      }
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (f49() <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「电流再强些也无妨……${sc()}深处都麻透了，实在痛快。${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}的腰肢不受控制地剧烈颤抖，声线早已走调，口中却仍在索求更多。`,
        );
        // CFLAG:218  = 6（变量语义：CFLAG 族，218）
        f49_set(6);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (f49() <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「主人，体内一阵阵发麻，像在不停轻跳呢……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}羞赧地将脸埋进臂弯，腰臀却朝着你的方向悄然抬高了些。`,
        );
        // CFLAG:218  = 5（变量语义：CFLAG 族，218）
        f49_set(5);
      } else if (mark2 === 3 && (f49() <= 3 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(`「阁下要通电便通吧，${sc()}忍着便是。」`);
        await era.printAndWait(
          `${target_name}将牙关咬得死紧，指尖把身下的布料攥出深深褶皱。`,
        );
        // CFLAG:218  = 4（变量语义：CFLAG 族，218）
        f49_set(4);
      } else if (mark2 === 2 && (f49() <= 2 || game.kojo.口上开关 === 2)) {
        await era.printAndWait(`「里面……有股酥麻在不停窜动，实在难受。」`);
        await era.printAndWait(
          `${target_name}的腰肢下意识缩了一下，被人按住后才慢慢放松下来。`,
        );
        // CFLAG:218  = 3（变量语义：CFLAG 族，218）
        f49_set(3);
      } else if (f49() <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「太麻了……请立刻把它取出去！」`);
        await era.printAndWait(
          `${target_name}紧夹双腿试图将异物挤出，却被人按住腰胯动弹不得。`,
        );
        // CFLAG:218  = 2（变量语义：CFLAG 族，218）
        f49_set(2);
      }
      return 0;
    }
    // ， 刚拔出（`tequip:49` 已清），
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (f49() <= 5 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「怎么忽然取出来了？${sc()}还尚未尽兴呢。${heart(1)}」`);
      await era.printAndWait(
        `${target_name}的腰臀仍悬在半空，深处骤然一空后，反倒难耐地轻扭了一下。`,
      );
      // CFLAG:218  = 6（变量语义：CFLAG 族，218）
      f49_set(6);
    } else if (
      era.get(`talent:${target}:85`) === 1 &&
      (f49() <= 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「主人，已经结束了吗？方才那阵酥麻还留在里面呢。${heart(1)}」`);
      await era.printAndWait(`${target_name}缓缓放平身躯，胸口起伏不定，呼吸一时尚未平复。`);
      // CFLAG:218  = 5（变量语义：CFLAG 族，218）
      f49_set(5);
    } else if (mark2 === 3 && (f49() <= 3 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「总算取出来了……」`);
      await era.printAndWait(
        `${target_name}缓了片刻才端正并拢双腿，沉默着未再多言。`,
      );
      // CFLAG:218  = 4（变量语义：CFLAG 族，218）
      f49_set(4);
    } else if (mark2 === 2 && (f49() <= 2 || game.kojo.口上开关 === 2)) {
      await era.printAndWait(`「终于撤出去了……」`);
      await era.printAndWait(
        `${target_name}整个人彻底松弛下来，腰臀间仍一阵阵轻微抽搐。`,
      );
      // CFLAG:218  = 3（变量语义：CFLAG 族，218）
      f49_set(3);
    } else if (f49() <= 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(`「总算……熬过这一遭了。」`);
      await era.printAndWait(
        `${target_name}侧过身将脸埋入阴影里，许久未再挪动分毫。`,
      );
      // CFLAG:218  = 2（变量语义：CFLAG 族，218）
      f49_set(2);
    }
    return 0;
  }

  return 0;
}

// EVENTTRAIN NORMAL 档：初调教 CFLAG:201 状态机
on(
  'EVENTTRAIN',
  async () => {
    await eventtrain_k3();
  },
  TIER.NORMAL,
);

// EVENTEND NORMAL 档：CFLAG:301 钳回 1 + 调教结束台词
on(
  'EVENTEND',
  async () => {
    await eventend_k3();
  },
  TIER.NORMAL,
);

async function eventtrain_k3(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  if ((era.get(`ex_talent:${target}:2`) || 0) !== 0) return 0;
  if (((era.get(`talent:${target}:220`) || 0) !== 0 || (target >= 201 && target <= 210) || target === 100) && (era.get(`ex_talent:${target}:2`) || 0) === 0) return 0;
  const target_name = chara_callname(target);
  const player_name = chara_callname(era_flag.player);
  const master_name = chara_name(0);
  const assi = era_flag.assi;
  const assi_name = assi >= 0 ? chara_callname(assi) : '';
  const sc = () => self_call(target);
  const scf = () => self_call_first(target);
  const kojo = chara(target).kojo;

  if (game.kojo.口上开关 <= 0) {
    return 0;
  }
  if (era.get(`talent:${target}:163`) !== 1) {
    return 0;
  }

  if ((era.get(`cflag:${target}:9387`) || 0) > 0) {
    if (kojo.初调教 === 0) kojo.初调教 = 1;
    return 0;
  }
  if (kojo.初调教 === 0) {
    era.drawLine();

    if (era.get(`talent:${target}:314`) === 1) {
      if (game.event.精灵领域征服完了 >= 1) {
        await era.printAndWait(
          `「即便……即便${sc()}的故国已然倾覆，也绝不会向你这样的人屈服。」`,
        );
        await era.printAndWait(
          `即便得知故国已落入你手，${target_name}仍挺直脊背，神情冷峻而不露怯色。`,
        );
        await era.printAndWait(
          `「更何况……${sc()}绝不是任你当作玩物的女人！」`,
        );
        await era.printAndWait(
          `可你很清楚，刚被关进牢笼时，${target_name}曾强忍悲惶，独自低泣着发抖……`,
        );
      } else {
        await era.printAndWait(`「请退后，不要触碰${sc()}。」`);
        await era.printAndWait(`「你可清楚站在面前的${sc()}究竟是谁？」`);
        await era.printAndWait(
          `「身为精灵族的姬勇士，${target_name}岂容你这般轻慢……」`,
        );
        era.print('');
        await era.printAndWait(`「……不必再多费唇舌了。」`);
        await era.printAndWait(
          `「原来你便是魔王。呵，莫非以为将我囚于此地，便能令${sc()}低头吗？」`,
        );
        await era.printAndWait(
          `纵然败北被俘，${target_name}唇边仍噙着从容的冷笑，全无畏怯……`,
        );
      }
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
    } else if (era.get(`talent:${target}:314`) === 2) {
      await era.printAndWait(
        `「呵，早些放开${sc()}，兴许还能留你一个痛快的死法。」`,
      );
      await era.printAndWait(
        `身为狼人的${target_name}纵然身陷囹圄，神色间仍透着几分从容。`,
      );
      await era.printAndWait(
        `看来她对自己强韧的体魄颇有自信，不过很快便会明白，在这里这并无用处……`,
      );
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
    } else if (era.get(`talent:${target}:314`) === 3) {
      await era.printAndWait(
        `「呵……沦为阶下之囚倒是头一遭。只是与你这等粗鄙之辈周旋，实在令人兴致索然。」`,
      );
      await era.printAndWait(`身为吸血鬼的${target_name}冷眼睨着你。`);
      await era.printAndWait(`「请立刻放开${sc()}。」`);
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
    } else if (era.get(`talent:${target}:314`) === 4) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「求饶吗？……不知要如何低声下气，才合你的心意呢？」`);
      await era.printAndWait(`身为无头骑士的${target_name}比预想中还要镇定。`);
      await era.printAndWait(`（走着瞧吧……定能寻到脱身的契机……）`);
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
    } else if (era.get(`talent:${target}:314`) === 5) {
      await era.printAndWait(
        `「若非力量遭人封印，像你这等狂徒早已灰飞烟灭了！」`,
      );
      await era.printAndWait(`龙少女${target_name}眼中燃着恨意，直勾勾地盯着你。`);
      await era.printAndWait(
        `「将${sc()}囚禁于此的账，他日必让你加倍偿还！」`,
      );
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
    } else if (era.get(`talent:${target}:314`) === 6) {
      await era.printAndWait(
        `「无论你施以何种手段，${sc()}都绝不会屈服！」`,
      );
      await era.printAndWait(`「${sc()}这副身躯，乃是献予伟大父神之物！」`);
      await era.printAndWait(
        `身为天使的${target_name}即便力量受封，依旧昂首不屈……`,
      );
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
    } else if (era.get(`talent:${target}:314`) === 9) {
      await era.printAndWait(
        `「这怎么可能……${sc()}竟……竟沦为如此污秽的魔族……」`,
      );
      await era.printAndWait(
        `看来${target_name}尚未认清自己已被改造成魔族的事实。`,
      );
      await era.printAndWait(
        `尚在震惊与悲恸中的${target_name}察觉到你的脚步，立刻以魔族的双目怒视过来。`,
      );
      await era.printAndWait(`「我绝不会……绝不会宽恕你的恶行！」`);
      await era.printAndWait(
        `原以为化作魔族后会安分些，看来接下来的调教反倒更有趣了……`,
      );
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;

      // CFLAG:370  = 1（变量语义：CFLAG 族，370）
      kojo.魔族化 = 1;
    } else if (era.get(`talent:${target}:314`) === 10) {
      await era.printAndWait(`「请立刻松开${sc()}！」`);
      await era.printAndWait(
        `纵使身形娇小如霍比特人，${target_name}那股不容侵犯的气势却丝毫不减……`,
      );
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
    } else if (era.get(`talent:${target}:314`) === 11) {
      await era.printAndWait(`「只要肯放${sc()}离去，赎金自然少不了你的。」`);
      await era.printAndWait(
        `你对这番提议嗤之以鼻，缓步朝矮人${target_name}逼近……`,
      );
      // CFLAG:201  = 1（变量语义：CFLAG 族，201）
      kojo.初调教 = 1;
    } else {
      await era.printAndWait(`「荒谬……这绝不可能，怎么会有这种事！」`);
      await era.printAndWait(
        `骤然跌入平生从未设想过的恶劣境地，${target_name}失态地颤声斥喊着。`,
      );
      await era.printAndWait(
        `看来得从头教教她，身在此处究竟该怎样活下去……`,
      );
    }
    // CFLAG:201  = 1（变量语义：CFLAG 族，201）
    kojo.初调教 = 1;
    return 1;
  } else if (
    kojo.初调教 < 5 &&
    kojo.魔族化 === 0 &&
    era.get(`talent:${target}:314`) === 9 &&
    ((era.get(`talent:${target}:85`) || 0) === 0) &&
    ((era.get(`talent:${target}:76`) || 0) === 0)
  ) {
    await era.printAndWait(
      `「即便被改造成这副模样……连自行了断的权利都没有吗……」`,
    );
    await era.printAndWait(
      `如你所愿，${target_name}已被彻底改造成魔族，成了魔族的新成员。`,
    );
    await era.printAndWait(
      `即便侥幸逃回地面，人类社会恐怕也再容不下她了。`,
    );
    await era.printAndWait(`「请……请不要靠过来……」`);
    if (era.get(`mark:${target}:2`) === 3) {
      await era.printAndWait(`「求你……别再把${sc()}当作玩物了……」`);
    }

    // CFLAG:370  = 2（变量语义：CFLAG 族，370）
    kojo.魔族化 = 2;
    return 1;
  } else if (kojo.初调教 >= 1 && kojo.NTR再捕获 === 1) {
    if (era.get(`talent:${target}:85`) || era.get(`talent:${target}:76`)) {
      era.drawLine();
      await era.printAndWait(
        `听你提起那枚水晶球里的画面，${target_name}的脸色骤然发白。`,
      );
      await era.printAndWait(
        `「魔王大人……请宽恕${target_name}……那时实在……实在是情非得已……」`,
      );
      await era.printAndWait(
        `「无论要${sc()}如何赔罪都行……求您，请原谅失节的${sc()}吧……」`,
      );

      // CFLAG:650  = 0（变量语义：CFLAG 族，650）
      kojo.NTR再捕获 = 0;
    } else {
      era.drawLine();
      await era.printAndWait(
        `「特意抓回来重新调教吗……对背叛者直接赐死，岂不更干脆些？」`,
      );
      await era.printAndWait(`${target_name}唇角挑起冷峭的弧度，讥诮地笑了起来……`);

      // CFLAG:650  = 0（变量语义：CFLAG 族，650）
      kojo.NTR再捕获 = 0;
    }
    return 1;
  } else if (
    kojo.初调教 < 2 &&
    era.get(`mark:${target}:2`) === 1 &&
    ((era.get(`talent:${target}:85`) || 0) === 0) &&
    ((era.get(`talent:${target}:76`) || 0) === 0)
  ) {
    era.drawLine();

    if (era.get(`talent:${target}:314`) === 1) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「呵，区区这点手段，休想令${sc()}折腰！」`);
      await era.printAndWait(
        `即便跌坐在冰凉的地板上，${target_name}眼中的桀骜仍未褪去……`,
      );
    } else {
      await era.printAndWait(`「请拿开你的手，别碰${sc()}！……无礼之徒！」`);
      await era.printAndWait(
        `即便浑身发颤，${target_name}仍挺直腰背，毫不退缩地直视着你……`,
      );
    }
    // CFLAG:201  = 2（变量语义：CFLAG 族，201）
    kojo.初调教 = 2;
    return 1;
  } else if (
    kojo.初调教 < 3 &&
    era.get(`mark:${target}:2`) === 2 &&
    ((era.get(`talent:${target}:85`) || 0) === 0) &&
    ((era.get(`talent:${target}:76`) || 0) === 0)
  ) {
    era.drawLine();

    if (era.get(`talent:${target}:314`) === 1) {
      await era.printAndWait(`「${scf()}……请不要碰${sc()}！」`);
      await era.printAndWait(
        `嘴上仍强撑着硬气，${target_name}望向你的目光却已泄出怯意……`,
      );
    } else {
      await era.printAndWait(`「我不会认输……绝不会就此低头……」`);
      await era.printAndWait(
        `${target_name}跌伏在地板上，却依旧咬牙撑着不肯服软……`,
      );
    }
    // CFLAG:201  = 3（变量语义：CFLAG 族，201）
    kojo.初调教 = 3;
    return 1;
  } else if (
    kojo.初调教 < 4 &&
    era.get(`mark:${target}:2`) === 3 &&
    ((era.get(`talent:${target}:85`) || 0) === 0) &&
    ((era.get(`talent:${target}:76`) || 0) === 0)
  ) {
    era.drawLine();

    if (era.get(`talent:${target}:314`) === 1) {
      await era.printAndWait(
        `「请、请别再走近了……不要再那样苛待${sc()}了……」`,
      );
      await era.printAndWait(`「求您了……请不要再做那样残忍的事……」`);
      await era.printAndWait(
        `${target_name}无力地跌坐在地，因惧怕而止不住地发抖……`,
      );
    } else {
      await era.printAndWait(`「已经……彻底败给你了呢……这样便够了吗……」`);
      await era.printAndWait(`神情恍惚的${target_name}轻声喃喃着……`);
    }
    // CFLAG:201  = 4（变量语义：CFLAG 族，201）
    kojo.初调教 = 4;
    return 1;
  } else if (
    kojo.初调教 < 5 &&
    ((era.get(`talent:${target}:85`) || 0) === 0) &&
    era.get(`talent:${target}:76`) === 1 &&
    era.get(`talent:${target}:314`) !== 9
  ) {
    era.drawLine();

    if (era.get(`talent:${target}:314`) === 7) {
      await era.printAndWait(`${target_name}端正地跪坐在冰凉的地板上。`);
      await era.printAndWait(`「主人，那个……请容我失礼……」`);
      await era.printAndWait(
        `${target_name}眼神游移，竭力稳住声线想要开口。`,
      );
      await era.printAndWait(
        `「${scf()}、${sc()}实在难耐……想要主人的、您的肉棒……恳请主人赏赐……」`,
      );
      await era.printAndWait(
        `${target_name}轻咽了一口唾液，视线直直落在${player_name}的胯间。`,
      );
      await era.printAndWait(
        `「${sc()}如今……离了主人的恩赐便活不下去，已是无可救药的淫乱精灵了……」`,
      );
      await era.printAndWait(`${target_name}眼中最后的清明正悄然散去。`);
      await era.printAndWait(`「还请主人……怜悯一二吧……」`);
      await era.printAndWait(
        `${target_name}说着俯身叩拜，臀瓣却按捺不住地左右轻摆……`,
      );
    } else {
      await era.printAndWait(`「主人，您终于来了……」`);
      await era.printAndWait(`${target_name}展颜一笑，主动依偎进你怀中。`);
      await era.printAndWait(
        `「实在……实在按捺不住了。还请主人好好管教${sc()}这副不知廉耻的身子吧……」`,
      );
      await era.printAndWait(
        `${target_name}言行放浪，眉宇间却仍带着几分端庄气度，柔声向你撒娇……`,
      );
    }
    // CFLAG:201  = 5（变量语义：CFLAG 族，201）
    kojo.初调教 = 5;
    return 1;
  } else if (
    era.get(`talent:${target}:314`) === 9 &&
    kojo.初调教 < 6 &&
    ((era.get(`talent:${target}:85`) || 0) === 0) &&
    era.get(`talent:${target}:76`) === 1
  ) {
    era.drawLine();

    if (kojo.魔族化 === 1) {
      await era.printAndWait(
        `「我早就留意到了，魔王大人身上的味道，实在教人沉醉……${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}魔族的眼眸泛起水光，毫不遮掩情动之态，缓步向你走来。`,
      );
      await era.printAndWait(
        `「请准许${sc()}为您侍奉吧……${heart(1)} 我想好好服侍魔王大人的身子呢。${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}贴靠在你身侧，在你的耳畔、颈间与胸口落下细密的轻吻。`,
      );
      await era.printAndWait(
        `「已经忍耐不住了……${heart(1)} 请把您的肉棒赏赐给我吧……${heart(3)}」`,
      );
      await era.printAndWait(
        `望着彻底堕落的${target_name}，你带着几分轻蔑朝她勾起唇角。`,
      );
      await era.printAndWait(
        `「请别用那样的眼神看我……${sc()}不过是、实在渴求您的宠爱罢了……${heart(1)}」`,
      );
      // CFLAG:201  = 6（变量语义：CFLAG 族，201）
      kojo.初调教 = 6;
      return 1;
    } else if (kojo.魔族化 === 2) {
      await era.printAndWait(
        `「近来只要能侍奉魔王大人，${sc()}心中便格外安宁呢……${heart(1)}」`,
      );
      await era.printAndWait(`${target_name}魔族的双眸盈满水色，温顺地贴近过来。`);
      await era.printAndWait(
        `「不行了……我已一刻也离不得魔王大人身侧了……${heart(3)}」`,
      );
      await era.printAndWait(
        `她轻柔地依偎在${master_name}身旁，伸手细细抚过${master_name}的身体。`,
      );
      await era.printAndWait(
        `「请准许我更多地侍奉您吧……${heart(1)} 请将${sc()}彻底染上您的颜色吧……${heart(1)}」`,
      );
      await era.printAndWait(
        `彻底堕落的${target_name}唇角溢出一线银丝，娇声向你依偎撒娇……`,
      );
      // CFLAG:201  = 6（变量语义：CFLAG 族，201）
      kojo.初调教 = 6;
      return 1;
    } else {
      await era.printAndWait(
        `「${heart(1)} 原来化作魔族，竟是这般美妙的滋味……${heart(1)}」`,
      );
      await era.printAndWait(
        `你刚一踏入，${target_name}的神情便泛起媚意，唇瓣微张，险些溢出涎水。`,
      );
      await era.printAndWait(
        `「魔王大人的魔力……正一点点渗进${sc()}体内呢……嗯啊……${heart(1)}」`,
      );
      await era.printAndWait(
        `「脑中烧得发烫……已经顾不得体面了，无论前面还是后庭，都盼着您狠狠疼爱呢……${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}情动难耐，看模样随时便要当场自行抚慰起来……`,
      );
      if (era.get(`talent:${target}:0`) === 1) {
        await era.printAndWait(
          `${target_name}抛开了最后一点矜持，当着你的面大大敞开双腿。`,
        );
        await era.printAndWait(
          `「魔王大人，请将您的阳具贯入${heart(1)} ${sc()}专为您留存的处女花穴吧……${heart(1)}」`,
        );
        await era.printAndWait(
          `「恳请您成全……若是大人无暇顾及，便赏给魔物或犬只享用也无妨……${heart(1)}」`,
        );
        await era.printAndWait(
          `看来她已按捺不住了，是时候好好疼爱她一番了……`,
        );
      }
      // CFLAG:201  = 6（变量语义：CFLAG 族，201）
      kojo.初调教 = 6;
      return 1;
    }
  } else if (
    kojo.初调教 < 7 &&
    era.get(`talent:${target}:85`) === 1 &&
    ((era.get(`talent:${target}:76`) || 0) === 0) &&
    era.get(`talent:${target}:314`) !== 9
  ) {
    era.drawLine();

    if (era.get(`talent:${target}:314`) === 1) {
      await era.printAndWait(
        `「真没想到，${sc()}竟会对您生出这般心绪……」`,
      );
      await era.printAndWait(
        `${target_name}展露出前所未见的柔婉神色，静静凝望着你。`,
      );
      await era.printAndWait(
        `「魔王大人……若蒙不弃，${sc()}愿长伴您左右，永不离弃。」`,
      );
      await era.printAndWait(
        `${target_name}轻步凑近，在你耳畔用精灵语低声吐露了几句轻语。`,
      );
      await era.printAndWait(
        `听语调应是满怀爱意的倾诉，只是你并不通晓精灵语，未能听清字句。`,
      );
      await era.printAndWait(
        `${target_name}修长的耳尖红得透亮，趁你略一怔神之际，轻轻退开半步……`,
      );
      era.print('');
      await era.printAndWait(`「今后也请准许${sc()}常伴您身侧侍奉吧……」`);
    } else {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「魔王大人，请稍候……」`);
      await era.printAndWait(
        `${target_name}眼中已无半分畏惧，只余柔情地望着你……`,
      );
      await era.printAndWait(`「那个……我有一个不情之请……」`);
      era.print('');
      await era.printAndWait(`「日后……可否准许我唤您一声‘亲爱的’呢……？」`);
    }
    // CFLAG:201  = 7（变量语义：CFLAG 族，201）
    kojo.初调教 = 7;
    return 1;
  } else if (
    era.get(`talent:${target}:314`) === 9 &&
    kojo.初调教 < 8 &&
    era.get(`talent:${target}:85`) === 1 &&
    ((era.get(`talent:${target}:76`) || 0) === 0)
  ) {
    era.drawLine();

    if (kojo.魔族化 === 1) {
      await era.printAndWait(
        `${target_name}款步走近，神态自然地俯下身，轻吻了${master_name}的足尖。`,
      );
      await era.printAndWait(
        `那动作行云流水，不见半分迟疑。望着平日高傲的她竟做出如此谦卑之举，你一时怔住，${target_name}则抬眸朝你展颜一笑。`,
      );
      await era.printAndWait(
        `「魔王大人……${sc()}愿向您起誓，此生献上永恒的忠诚……${heart(1)}」`,
      );
      era.print('');
      await era.printAndWait(
        `你略一沉吟，伸手轻抚${target_name}的脸颊作为回应。`,
      );
      await era.printAndWait(`「${sc()}……此刻真是无比幸福呢……${heart(1)}」`);
      await era.printAndWait(
        `${target_name}身后的尾巴轻轻摇摆，娇躯因欣喜而轻颤……`,
      );
      // CFLAG:201  = 8（变量语义：CFLAG 族，201）
      kojo.初调教 = 8;
      return 1;
    } else if (kojo.魔族化 === 2) {
      await era.printAndWait(
        `${target_name}款步上前，自然地屈膝俯身，轻吻了${master_name}的足尖。`,
      );
      await era.printAndWait(
        `她的举止没有半分滞涩。见你因这反差极大的谦卑姿态而意外，${target_name}仰起脸，对你露出柔顺的笑意。`,
      );
      await era.printAndWait(
        `「${sc()}的归处……如今便只有您身旁了……${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}像温顺的犬只般伏在你脚边讨好，昔日的高傲已荡然无存。`,
      );
      await era.printAndWait(
        `「请准许${target_name}永远侍奉在魔王大人左右吧……${heart(1)}」`,
      );
      // CFLAG:201  = 8（变量语义：CFLAG 族，201）
      kojo.初调教 = 8;
      return 1;
    } else {
      await era.printAndWait(
        `「终于成为真正的魔族了……${heart(1)} 真是令人欣喜呢……${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}喜悦得身子轻颤，舒展羽翼、轻摆尾巴，向你展示着自己的新姿。`,
      );
      await era.printAndWait(
        `「真想一直这样侍奉在您身旁……还想为您诞下子嗣呢……${heart(1)}」`,
      );
      await era.printAndWait(
        `昔日的勇者如今成了魔族新贵，带着少女般的羞赧笑意，柔声向你撒娇……`,
      );
      // CFLAG:201  = 8（变量语义：CFLAG 族，201）
      kojo.初调教 = 8;
      return 1;
    }
  } else if (era.get(`talent:${target}:9`) === 1 && kojo.初调教 < 9) {
    era.drawLine();
    await era.printAndWait(
      `「不要……请放我出去……父亲大人！母亲大人！……啊、啊啊啊！」`,
    );
    await era.printAndWait(
      `${target_name}以双手反复拍打着墙壁，指节早已血肉模糊。`,
    );
    await era.printAndWait(`${target_name}破碎的神智，恐怕再也无法复原了……`);
    // CFLAG:201  = 9（变量语义：CFLAG 族，201）
    kojo.初调教 = 9;
    return 1;
  } else if (era_flag.assi < 0) {
    await k3_kojo2(rand_n);
  } else if (era_flag.assi === 17) {
    era.drawLine();

    if (kojo.简易助手_0 === 0) {
      mark_first_played();
      if (era.get(`talent:${target}:9`) === 1) {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`『……主人，这位小姐已经彻底坏掉了哦。』`);
        text_style.pop_manual();
      } else if (era.get(`talent:${target}:76`) === 1 && kojo.初调教 >= 5) {
        await era.printAndWait(
          `见${master_name}领着${assi_name}进来，${target_name}略显诧异地挑了挑眉。`,
        );
        await era.printAndWait(
          `「哎呀，这位姑娘是……呵呵，看来你也被主人好好调教过了呢。」`,
        );
        await era.printAndWait(
          `${target_name}慵懒地从床榻起身，从容理了理散落的鬓发。`,
        );
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(
          `『哎呀，果然瞒不过姐姐呢。主人说了，今天要我来陪姐姐好好玩一玩♪』`,
        );
        text_style.pop_manual();
        await era.printAndWait(
          `${assi_name}亲昵地搂住${target_name}，顺势将她轻轻按倒在榻上……`,
        );
      } else if (era.get(`talent:${target}:85`) === 1 && kojo.初调教 >= 7) {
        await era.printAndWait(
          `见${master_name}带着${assi_name}一同现身，${target_name}顿时柳眉倒竖，冷冷瞪了过来。`,
        );
        await era.printAndWait(
          `「明明已有${sc()}侍奉左右……为何还要带这孩子过来！」`,
        );

        if (era.get(`talent:${assi}:85`) === 1) {
          await era.printAndWait(
            `若是昔日那个怯懦的村女，怕是早被${target_name}这记冷眼吓得发软，可如今的${assi_name}却从容接下了她的视线。`,
          );
          text_style.push_manual(text_style.COLORS.memory);
          await era.printAndWait(
            `『哇，好吓人呀。‘前’勇者大人，露出这么一副醋意大发的模样，可不太好看哦♪』`,
          );
          text_style.pop_manual();
          await era.printAndWait(
            `「${scf()}、${sc()}才……才没有吃醋呢……」`,
          );
          await era.printAndWait(
            `许是觉察在${master_name}面前失了体面，${target_name}顿时耳根发烫，抬手掩住了脸庞。`,
          );
          text_style.push_manual(text_style.COLORS.memory);
          await era.printAndWait(
            `『既然咱们都喜欢主人，不如趁今天好好亲近亲近吧？好不好呀？』`,
          );
          text_style.pop_manual();
          await era.printAndWait(
            `${assi_name}趁${target_name}失神的空当，顺势将她按倒在地……`,
          );
        } else {
          text_style.push_manual(text_style.COLORS.memory);
          await era.printAndWait(
            `『哈哈，大姐姐吃醋啦♪ 不管是不是我的主人，反正魔王大人愿意抱谁都一样嘛♪』`,
          );
          text_style.pop_manual();
          await era.printAndWait(
            `「休得胡言乱语……你怎会明白${sc()}对大人的心意……啊，请立刻松手！」`,
          );
          await era.printAndWait(
            `${assi_name}扣住${target_name}的手腕，半强迫地将她拥入怀中。`,
          );
          text_style.push_manual(text_style.COLORS.memory);
          await era.printAndWait(
            `『可今天嘛……是我当着魔王大人的面，把大姐姐拥进怀里了哦……${heart(1)}』`,
          );
          text_style.pop_manual();
        }
      } else {
        await era.printAndWait(
          `见${master_name}领着${assi_name}走进来，${target_name}自始至终冷眼紧盯着这边。`,
        );
        await era.printAndWait(`「带这么一位小姑娘过来……你究竟意欲何为？」`);
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(
          `『哟，架子摆得还挺足嘛。初次见面，大姐姐，今天由玛奥来负责调教你哦。』`,
        );
        text_style.pop_manual();
        await era.printAndWait(`「什么……请、请勿在此放肆！」`);
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(`『我可没放肆，这都是主人的吩咐嘛♪』`);
        text_style.pop_manual();
        await era.printAndWait(
          `${assi_name}一把按倒满脸不甘、紧抿着唇的${target_name}……`,
        );
      }
      // CFLAG:202  = 1（变量语义：CFLAG 族，202）
      kojo.简易助手_0 = 1;
      return 1;
    } else if (kojo.简易助手_0 === 1 && game.kojo.口上开关 === 2) {
      if (era.get(`talent:${target}:9`) === 1) {
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(
          `『既然已经坏掉了……再弄坏一点，主人也不会介意吧★』`,
        );
        text_style.pop_manual();
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `见${master_name}又将${assi_name}带进房中，${target_name}眉眼低垂，难掩落寞之色。`,
        );
        await era.printAndWait(`「我再也不敢忤逆魔王大人的心意了……唉……」`);

        if (era.get(`talent:${assi}:85`) === 1) {
          text_style.push_manual(text_style.COLORS.memory);
          await era.printAndWait(
            `『别摆出那么阴沉的脸色嘛，我只是想和勇者大人好好相处而已呀♪』`,
          );
          text_style.pop_manual();
          await era.printAndWait(
            `「请、请住手……${sc()}的身子是属于大人的……唔……」`,
          );
          await era.printAndWait(
            `脸颊被轻柔摩挲着，${target_name}终究勉为其难地任由${assi_name}贴近。`,
          );
          text_style.push_manual(text_style.COLORS.memory);
          await era.printAndWait(
            `『你看，要是咱们俩处得好，主人也会开心的呀……♪』`,
          );
          text_style.pop_manual();
          await era.printAndWait(
            `收到${master_name}的眼色后，${assi_name}便将${target_name}轻推倒在榻上……`,
          );
        } else {
          await era.printAndWait(
            `「但至少……请至少别在大人面前……做这种有失体统的事……」`,
          );
          await era.printAndWait(
            `${target_name}在${master_name}与${assi_name}的注视下，只能发出低弱的轻吟。`,
          );
          text_style.push_manual(text_style.COLORS.memory);
          await era.printAndWait(
            `『（哦呀，原来主人最想看的，就是这位小姐露出这副神情呀♪）』`,
          );
          text_style.pop_manual();
          text_style.push_manual(text_style.COLORS.memory);
          await era.printAndWait(
            `『可不是我自作主张哦，这可是主人的命令。来吧，一块儿沉醉其中吧♪』`,
          );
          text_style.pop_manual();
          await era.printAndWait(
            `${assi_name}将无力推拒的${target_name}按倒在身下……`,
          );
        }
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `见${master_name}将${assi_name}带过来，${target_name}眼中竟透出几分欣喜。`,
        );
        await era.printAndWait(`「请过来这边吧……」`);

        if (era.get(`talent:${assi}:76`) === 1) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「就在主人面前……让我们一同尽情纵欢吧……♪」`);
          await era.printAndWait(
            `许是从助手身上嗅到了同类的习性，${target_name}失仪地敞开了双腿。`,
          );
          text_style.push_manual(text_style.COLORS.memory);
          await era.printAndWait(
            `『哈哈，在主人面前玩个痛快，好让主人多多夸奖我们吧♪』`,
          );
          text_style.pop_manual();
          await era.printAndWait(
            `${target_name}与${assi_name}随即如藤蔓般紧紧纠缠在一起……`,
          );
        } else {
          await era.printAndWait(
            `「${sc()}很想让身体牢牢记住${assi_name}小姐的手法呢……♪」`,
          );
          await era.printAndWait(
            `${target_name}唇边溢出一声媚笑，舒展身躯迎向对方。`,
          );
          text_style.push_manual(text_style.COLORS.memory);
          await era.printAndWait(`『嗯哼，大姐姐，今天咱们也好好享乐一番吧！』`);
          text_style.pop_manual();
          await era.printAndWait(
            `${assi_name}像哄着心爱玩物般抱住${target_name}，顺势将她压倒在榻上……`,
          );
        }
      } else {
        await era.printAndWait(
          `见${master_name}带着${assi_name}步入房中，${target_name}垂下眼帘，露出了听天由命的神情。`,
        );
        text_style.push_manual(text_style.COLORS.memory);
        await era.printAndWait(
          `『呵呵，大姐姐嘴上再怎么说不要，我今天也会好好伺候你的哦♪』`,
        );
        text_style.pop_manual();
        await era.printAndWait(
          `${assi_name}显然已彻底迷上了摆布昔日勇者的快意。`,
        );
        if (era.get(`mark:${target}:2`) === 3) {
          await era.printAndWait(`「事已至此……随你们处置便是……」`);
          await era.printAndWait(
            `见${target_name}放弃抵抗般仰躺不动，${assi_name}眼中的虐意反倒被挑得更旺……`,
          );
        } else {
          await era.printAndWait(`「真是……奇耻大辱……」`);
          await era.printAndWait(
            `在这间囚室里，${target_name}空有实力却无从施展，只能在${assi_name}身下徒劳挣动……`,
          );
        }
      }
      return 1;
    }
  } else {
    await k3_kojo2(rand_n);
  }
}

async function eventend_k3(rand) {
  void rand;
  const target = era_flag.target;
  if ((era.get(`ex_talent:${target}:2`) || 0) !== 0) return 0;
  if (((era.get(`talent:${target}:220`) || 0) !== 0 || (target >= 201 && target <= 210) || target === 100) && (era.get(`ex_talent:${target}:2`) || 0) === 0) return 0;
  const target_name = chara_callname(target);
  const sc = () => self_call(target);
  const kojo = chara(target).kojo;
  if (kojo.爱抚 >= 1) {
    // CFLAG:301  = 1（变量语义：CFLAG 族，301）
    kojo.爱抚 = 1;
  }

  if (game.kojo.口上开关 <= 0) {
    return 0;
  }
  if (era.get(`talent:${target}:163`) !== 1) {
    return 0;
  }

  if (era.get(`base:${target}:0`) <= 0) {
    return 0;
  }

  if (era.get(`talent:${target}:9`) === 1 && game.kojo.口上开关 === 2) {
    era.drawLine();
    await era.printAndWait(`「好黑……不要关着我……好窄……放我出去……」`);
    await era.printAndWait(
      `${target_name}泪痕与涎水交错，狼狈不堪地蜷躺在地板上……`,
    );
    return 1;
  } else if (
    era.get(`mark:${target}:3`) === 3 &&
    ((era.get(`talent:${target}:85`) || 0) === 0) &&
    ((era.get(`talent:${target}:76`) || 0) === 0)
  ) {
    era.drawLine();
    await era.printAndWait(`「真是……荒唐透顶。」`);
    return 1;
  } else if (
    (era.get(`mark:${target}:2`) || 0) <= 1 &&
    (era.get(`talent:${target}:85`) || 0) === 0 &&
    (era.get(`talent:${target}:76`) || 0) === 0
  ) {
    era.drawLine();
    await era.printAndWait(`「总算……告一段落了吗……」`);
    return 1;
  } else if (
    era.get(`mark:${target}:2`) === 2 &&
    ((era.get(`talent:${target}:85`) || 0) === 0) &&
    ((era.get(`talent:${target}:76`) || 0) === 0)
  ) {
    era.drawLine();
    await era.printAndWait(`「这般折辱，究竟要持续到何时呢……？」`);
    return 1;
  } else if (
    era.get(`mark:${target}:2`) === 3 &&
    ((era.get(`talent:${target}:85`) || 0) === 0) &&
    ((era.get(`talent:${target}:76`) || 0) === 0)
  ) {
    era.drawLine();
    await era.printAndWait(`「区区这种程度……休想令我屈服……」`);
    return 1;
  } else if (
    era.get(`talent:${target}:76`) === 1 &&
    era.get(`base:${target}:0`) >= 500
  ) {
    era.drawLine();

    if (era.get(`talent:${target}:314`) === 7) {
      await era.printAndWait(
        `「${sc()}这副身子，可比寻常人类耐受得多呢……」`,
      );
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「因此，还请大人不必手下留情，尽情享乐吧……」`);
    } else {
      await era.printAndWait(`「还不够……请大人再多疼爱我一些吧……」`);
    }
    return 1;
  } else if (
    era.get(`talent:${target}:76`) === 1 &&
    ((era.get(`base:${target}:0`) || 0) <= 500)
  ) {
    era.drawLine();

    if (era.get(`talent:${target}:314`) === 7) {
      await era.printAndWait(
        `「实在太畅快了……脑中一片空白，什么也顾不得了……${heart(1)}」`,
      );
    } else {
      await era.printAndWait(`「那里……方才的酥麻还留着呢……${heart(1)}」`);
    }
    return 1;
  } else if (
    era.get(`talent:${target}:85`) === 1 &&
    era.get(`base:${target}:0`) >= 500
  ) {
    era.drawLine();

    if (era.get(`talent:${target}:314`) === 1) {
      await era.printAndWait(`「${sc()}竟不知，自己体内的渴求竟会如此之深……」`);
      await era.printAndWait(`「请再多疼爱${sc()}一些吧……」`);
    } else {
      await era.printAndWait(
        `「哎呀，其实您再重些疼爱${sc()}，我也承受得住呢……」`,
      );
    }
    return 1;
  } else if (
    era.get(`talent:${target}:85`) === 1 &&
    ((era.get(`base:${target}:0`) || 0) <= 500)
  ) {
    era.drawLine();

    if (era.get(`talent:${target}:314`) === 1) {
      await era.printAndWait(`「果然……我最倾慕的，还是大人您呢♪」`);
    } else {
      await era.printAndWait(`「今日真是称心如意呢……♪」`);
    }
    return 1;
  }
  return 0;
}

async function k3_kojo2(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const target_name = chara_callname(target);
  const player_name = chara_callname(era_flag.player);
  const master_name = chara_name(0);
  const sc = () => self_call(target);
  const kojo = chara(target).kojo;

  if (era.get(`talent:${target}:9`) === 1 && game.kojo.口上开关 === 2) {
    era.drawLine();
    await era.printAndWait(
      `${maybe_opener('breath', target, 0.15)}「父亲大人……请恕罪……父亲大人……${sc()}、${sc()}已经撑不住了……啊！」`,
    );
    await era.printAndWait(
      `神智已溃的${target_name}，如今恐怕再难给出像样的回应了……`,
    );
    return 1;
  } else if (era.get(`mark:${target}:3`) === 3 && game.kojo.口上开关 === 2) {
    era.drawLine();

    if (era.get(`talent:${target}:314`) === 1) {
      await era.printAndWait(
        `「你若敢碰我一根指头……${target_name}定会咬断你的咽喉！」`,
      );
      await era.printAndWait(
        `${target_name}双目如刃，死死盯住这边，似随时都要扑咬上来……`,
      );
    } else {
      await era.printAndWait(`「你这无耻之徒！」`);
      await era.printAndWait(
        `${target_name}双眸含怒，眼中几乎要喷出火来……`,
      );
    }
    return 1;
  } else if (
    ((era.get(`mark:${target}:2`) || 0) === 0) &&
    game.kojo.口上开关 === 2 &&
    ((era.get(`talent:${target}:85`) || 0) === 0) &&
    ((era.get(`talent:${target}:76`) || 0) === 0)
  ) {
    era.drawLine();

    if (era.get(`talent:${target}:314`) === 1) {
      await era.printAndWait(`「污秽不堪……请移开你的视线！」`);
      await era.printAndWait(`${target_name}紧咬下唇，怒视着${player_name}……`);
    } else {
      if (era.get(`talent:${target}:317`) === 4) {
        await era.printAndWait(`「能触碰${sc()}身躯的，世间唯有那个人而已！」`);
        await era.printAndWait(
          `${target_name}望向${player_name}的目光满含嫌恶，像是生怕脏了自己的眼……`,
        );
      } else {
        await era.printAndWait(`「请勿用你那双脏手触碰${sc()}。」`);
        await era.printAndWait(
          `${target_name}冷哼一声，满面不悦地别过脸去……`,
        );
      }
    }
    return 1;
  } else if (
    era.get(`mark:${target}:2`) === 1 &&
    game.kojo.口上开关 === 2 &&
    ((era.get(`talent:${target}:85`) || 0) === 0) &&
    ((era.get(`talent:${target}:76`) || 0) === 0)
  ) {
    era.drawLine();

    if (era.get(`talent:${target}:314`) === 1) {
      await era.printAndWait(`「哼……这点伎俩，不足挂齿！」`);
      await era.printAndWait(`${target_name}依旧紧绷着姿态，不肯示弱……`);
    } else {
      if (era.get(`talent:${target}:317`) === 4) {
        await era.printAndWait(
          `「竟遭这等卑劣之徒玷污……${target_name}实在无颜面对那个人……」`,
        );
        await era.printAndWait(`${target_name}满腔愤懑，冷冷盯住这边……`);
      } else {
        await era.printAndWait(`「竟沦落到被这等粗鄙之人轻薄……」`);
        await era.printAndWait(
          `${target_name}面色阴沉，厌恶地轻抚着自己泛起寒意的手臂……`,
        );
      }
    }
    return 1;
  } else if (
    era.get(`mark:${target}:2`) === 2 &&
    game.kojo.口上开关 === 2 &&
    ((era.get(`talent:${target}:85`) || 0) === 0) &&
    ((era.get(`talent:${target}:76`) || 0) === 0)
  ) {
    era.drawLine();

    if (era.get(`talent:${target}:314`) === 1) {
      await era.printAndWait(`「${sc()}绝不会……在这种地方……」`);
      await era.printAndWait(
        `${target_name}眼中虽还留着些许希冀，神态却已显出强弩之末的疲态……`,
      );
    } else {
      if (era.get(`talent:${target}:317`) === 4) {
        await era.printAndWait(`「至少……请动作放轻些吧……」`);
        await era.printAndWait(
          `${target_name}垂下视线，带着几分认命低声呢喃……`,
        );
      } else {
        await era.printAndWait(`「今、今日……也要继续吗……」`);
        await era.printAndWait(
          `${target_name}神色黯然，像是已无力抗争般轻声自语……`,
        );
      }
    }
    return 1;
  } else if (
    era.get(`mark:${target}:2`) === 3 &&
    ((era.get(`talent:${target}:85`) || 0) === 0) &&
    game.kojo.口上开关 === 2 &&
    ((era.get(`talent:${target}:76`) || 0) === 0)
  ) {
    era.drawLine();

    if (era.get(`talent:${target}:314`) === 1) {
      await era.printAndWait(`「只要您不做太过火的事……我便顺从。」`);
      await era.printAndWait(`${target_name}已然彻底放弃了反抗……`);
    } else {
      if (
        era.get(`talent:${target}:317`) === 4 &&
        game.system.人间界侵攻度 >= 5000
      ) {
        await era.printAndWait(
          `「恳求您……无论如何处置${sc()}的身子都无妨，只求……」`,
        );
        await era.printAndWait(
          `「至少请放过那座城里……放过那个人的孩子一条生路……」`,
        );
        await era.printAndWait(
          `${target_name}借着守护故乡恋人的名义主动献身，看着她以此自欺欺人地靠进怀里，你颇感惬意……`,
        );
      } else {
        await era.printAndWait(
          `「${target_name}明白了……一切听凭您处置。」`,
        );
        await era.printAndWait(
          `${target_name}似已下定决心，温顺地垂首听从${player_name}的安排……`,
        );
      }
    }
    return 1;
  } else if (era.get(`talent:${target}:76`) === 1 && game.kojo.口上开关 === 2) {
    era.drawLine();

    if (era.get(`talent:${target}:314`) === 7) {
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「主人，体内燥热得实在难耐……恳请您用肉棒将${target_name}填满吧……${heart(3)}」`,
        );
        await era.printAndWait(
          `${target_name}伏在${master_name}脚边，将脸深埋进胯间，连引以为傲的长耳被压得弯折也浑然不顾……`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「身子……滚烫得受不了了……${heart(3)}」`);
        await era.printAndWait(
          `「独自抚慰竟也能这般畅快……实在失态……嗯啊……${heart(3)}」`,
        );
        await era.printAndWait(
          `「主人，还请您赏光……看看堕落女精灵为您献上的蜜穴之舞吧……${heart(5)}」`,
        );
        await era.printAndWait(
          `${target_name}竟擅自抚慰起自己，如此不知规矩，看来非得好好惩戒一番不可……`,
        );
      } else {
        await era.printAndWait(
          `「将${sc()}调教成这副模样，还请主人负起责任来呢……嗯呜……${heart(1)}」`,
        );
        await era.printAndWait(
          `「${sc()}的胸口也好，臀瓣也好，隐秘之处也好，全都是属于主人的所有物……${heart(3)}」`,
        );
        await era.printAndWait(
          `${target_name}轻舔唇瓣，修长的耳尖轻颤着贴靠向${master_name}……`,
        );
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `「主人……${heart(1)}${'\u3000'}今日准许${sc()}先用唇舌侍奉您，可好？${heart(3)}」`,
        );
        await era.printAndWait(
          `${target_name}凑近${player_name}耳畔，柔声软语地轻声吐露……`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `「主人……${heart(1)}${'\u3000'}像${target_name}这般不知检点的下流身子……」`,
        );
        await era.printAndWait(`「还请您狠狠责罚一番吧……${heart(3)}」`);
        await era.printAndWait(
          `${target_name}伸出双手轻轻掰开浑圆的臀瓣，含笑向${player_name}发出邀请……`,
        );
      } else {
        await era.printAndWait(
          `「主人，请快些……赏赐我您的宠爱吧……${heart(1)}」`,
        );
        await era.printAndWait(
          `「${sc()}身上无论何处，都任凭主人使用，定会让您满意的……${heart(1)}」`,
        );
      }
    }
    return 1;
  } else if (era.get(`talent:${target}:85`) === 1 && game.kojo.口上开关 === 2) {
    era.drawLine();

    if (
      kojo.寄生 >= 1 &&
      (era.get(`talent:${target}:190`) === 1 ||
        era.get(`talent:${target}:191`) === 1)
    ) {
      if (rand_n(3) === 0) {
        era.print(`「呵呵……腹中的小家伙，竟已长这么大了呢……${heart(1)}」`);
        await era.printAndWait(
          `${target_name}神色慈爱，轻柔抚摸着因蠕虫寄生而隆起的腹部……`,
        );
      } else if (rand_n(2) === 0) {
        era.print(
          `「大人亲手种在腹中的孩子们，正安稳地长大着呢……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}眉眼弯弯，怜爱地轻抚着因虫卵而高高鼓起的腹部……`,
        );
      } else {
        era.print(
          `「${target_name}腹中的这些孩子……真盼着它们早日破壳而出呢……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}神情恍惚而满足，缓手抚过塞满虫卵而浑圆隆起的小腹……`,
        );
      }
    } else if (era.get(`talent:${target}:314`) === 1) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「故乡什么的……如今对我而言，早已不再重要了……」`);
        await era.printAndWait(`「请准许${sc()}一直留在这座宫殿里吧……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「魔王大人……♪」`);
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「我一直盼着您过来呢。来，请到这边坐吧……」`,
        );
      } else {
        await era.printAndWait(
          `「究竟为何……我会对身为魔族之王的大人倾心至此呢……」`,
        );
        await era.printAndWait(`「纵使就此随您坠入深渊，${sc()}亦无怨无悔……」`);
        await era.printAndWait(
          `「呀！方、方才的话您都听见了吗？实在失礼，请务必忘掉吧！」`,
        );
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「大人，今日也打算疼爱我吗……♪」`);
        await era.printAndWait(
          `${target_name}牵起你的手贴在脸颊上，温顺地轻轻蹭着你的掌心……`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「大人，我……已经等候您许久了呢。」`);
        await era.printAndWait(
          `${target_name}轻阖双眸，在你的脸颊上印下羽毛般的一吻……`,
        );
      } else {
        await era.printAndWait(`「今日……还请您动作温柔些吧。」`);
        await era.printAndWait(
          `${target_name}指尖绕着鬓发，带着几分矜持的羞意轻声恳求……`,
        );
      }
    }
    return 1;
  }
  return 0;
}

async function dog_kojo_3(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const target_name = chara_callname(target);
  const master_name = chara_name(0);
  const sc = () => self_call(target);
  const kojo = chara(target).kojo;

  if (era_flag.selectcom === 0) {
    if (kojo.爱抚 === 0) {
      if (era.get(`talent:${target}:136`) === 1) {
        await era.printAndWait(`「欢迎……嗯，正是如此，再靠近些也无妨……嗯唔！」`);
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「魔王大人是想亲眼瞧瞧，${sc()}被野狗摆弄成何等失态的模样吧……啊嗯！」`,
        );
      } else if (era.get(`mark:${target}:2`) === 3) {
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「这般屈辱……竟要受犬只舔弄……实在……呜啊！」`,
        );
      } else if (era.get(`mark:${target}:2`) >= 2) {
        await era.printAndWait(`「为何……${sc()}非要蒙受这等奇耻大辱不可！」`);
      } else {
        await era.printAndWait(`「请立刻制止它！这种荒唐事，我绝不接受！」`);
      }
      // CFLAG:301  = 1（变量语义：CFLAG 族，301）
      kojo.爱抚 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        chara(target).chara.结婚对象 === 900 &&
        (kojo.爱抚 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「${heart(1)} 请过来吧，夫君大人……啊、嗯啊……」`,
        );
        // CFLAG:301  = 8（变量语义：CFLAG 族，301）
        kojo.爱抚 = 8;
      } else if (
        era.get(`talent:${target}:136`) === 1 &&
        (kojo.爱抚 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「能得以伺候魔王大人座下这只雌犬${sc()}，你倒真是一条好福气的野狗呢……呵呵♪」`,
        );
        // CFLAG:301  = 7（变量语义：CFLAG 族，301）
        kojo.爱抚 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.爱抚 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「${dog_ref(target, 'haughty')}的舌头又宽又烫……呜啊，真是教人心跳加速呢♪」`,
        );
        // CFLAG:301  = 6（变量语义：CFLAG 族，301）
        kojo.爱抚 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.爱抚 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「魔王大人……对手竟然是狗，这实在……嗯！请住手，啊！」`,
        );
        // CFLAG:301  = 5（变量语义：CFLAG 族，301）
        kojo.爱抚 = 5;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (kojo.爱抚 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「请不要……至少别让畜生这般触碰我……」`);
        // CFLAG:301  = 4（变量语义：CFLAG 族，301）
        kojo.爱抚 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 2 &&
        (kojo.爱抚 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「够、够了……呜……恳请您叫它停下吧……」`);
        // CFLAG:301  = 3（变量语义：CFLAG 族，301）
        kojo.爱抚 = 3;
      } else if (
        ((era.get(`mark:${target}:2`) || 0) <= 1) &&
        (kojo.爱抚 <= 1 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「快、快退开！这畜生……呜！」`);
        // CFLAG:301  = 2（变量语义：CFLAG 族，301）
        kojo.爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 1) {
    if (kojo.舔阴 === 0) {
      if (era.get(`talent:${target}:136`) === 1) {
        await era.printAndWait(
          `「便是此处，可明白了吗？……啊嗯，没错，正是那里……嗯啊！」`,
        );
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「竟这般凑近嗅闻那处……嗯呜♪ 没错，就照这样细细舔弄吧……」`,
        );
      } else if (era.get(`talent:${target}:0`) === 1) {
        await era.printAndWait(`「请住手……别碰那里！快叫它退开！」`);
      } else {
        await era.printAndWait(`「请、请停下……它在做什么……呜啊！别舔那里！」`);
      }
      // CFLAG:302  = 1（变量语义：CFLAG 族，302）
      kojo.舔阴 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        chara(target).chara.结婚对象 === 900 &&
        (kojo.舔阴 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「来吧，夫君大人……${heart(1)} 照往常那样，就是此处……啊嗯！手法真是越发娴熟了呢……${heart(1)}」`,
        );
        // CFLAG:302  = 7（变量语义：CFLAG 族，302）
        kojo.舔阴 = 7;
      } else if (
        era.get(`talent:${target}:136`) === 1 &&
        (kojo.舔阴 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「闻到雌犬的气味了吧？${'\u3000'}呵呵，没错，正是那里……啊呜！嗯、啊……♪」`,
        );
        // CFLAG:302  = 6（变量语义：CFLAG 族，302）
        kojo.舔阴 = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.舔阴 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「嗯啊……不只是阴蒂，连整片花穴都被舔遍了呢……啊嗯♪」`,
        );
        // CFLAG:302  = 5（变量语义：CFLAG 族，302）
        kojo.舔阴 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.舔阴 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「果、果然还是${master_name}的指尖更令我安心……啊！嗯啊！」`,
        );
        // CFLAG:302  = 4（变量语义：CFLAG 族，302）
        kojo.舔阴 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (kojo.舔阴 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「……请随意吧，不必顾及我的感受。」`);
        // CFLAG:302  = 3（变量语义：CFLAG 族，302）
        kojo.舔阴 = 3;
      } else if (kojo.舔阴 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「请快些住手！别让它再舔下去了……！」`);
        // CFLAG:302  = 2（变量语义：CFLAG 族，302）
        kojo.舔阴 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 5) {
    if (kojo.胸爱抚 === 0) {
      if (era.get(`talent:${target}:130`) === 1) {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(
            `「竟对${dog_ref(target, 'haughty')}的气味与舌尖起了反应……${sc()}的胸口，连母犬般的乳汁都要溢出来了……${heart(1)}」`,
          );
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「明明对手只是一条野狗……${sc()}这副不知检点的胸乳，竟还是泌出了这么多乳汁……${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「请、请不要……别这样舔……明明满心厌恶，胸口却……」`,
          );
        }
      } else if (era.get(`talent:${target}:136`) === 1) {
        await era.printAndWait(
          `「既已同为犬类……呵呵……${heart(1)} 无妨，请尽情舔弄吧。」`,
        );
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「明明只是一条野狗……偏偏身子却不争气地起了反应……」`,
        );
      } else {
        await era.printAndWait(`「住手！这畜生究竟在舔哪里……！」`);
      }
      // CFLAG:TARGET:306  = 1（变量语义：CFLAG 族，TARGET:306）
      kojo.胸爱抚 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        chara(target).chara.结婚对象 === 900 &&
        era.get(`talent:${target}:130`) === 1 &&
        (kojo.胸爱抚 <= 7 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「夫、夫君大人真是的……${heart(1)} 这般反复舔舐下去，胸乳要受不住了……${heart(1)}」`,
        );
        // CFLAG:306  = 8（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 8;
      } else if (
        era.get(`talent:${target}:136`) === 1 &&
        chara(target).chara.结婚对象 === 900 &&
        (kojo.胸爱抚 <= 6 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「真是温柔呢，夫君大人……${heart(1)} 再用力些疼爱${sc()}也无妨的……${heart(1)}」`,
        );
        // CFLAG:306  = 7（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 7;
      } else if (
        era.get(`talent:${target}:136`) === 1 &&
        (kojo.胸爱抚 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「比起胸口……它更像野兽般粗鲁呢。呵，既已同为犬类，便再重些也无妨……」`,
        );
        // CFLAG:306  = 6（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.胸爱抚 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「明明对手只是野狗……实在失态，乳尖竟硬挺成这般模样了♪」`,
        );
        // CFLAG:306  = 5（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.胸爱抚 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「说不上来的感受……既有几分酥麻，又教人难堪……嗯！」`);
        // CFLAG:306  = 4（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (kojo.胸爱抚 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「……只要能令您满意，怎样都好。」`);
        // CFLAG:306  = 3（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 3;
      } else if (kojo.胸爱抚 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「真、真是令人作呕……！」`);
        // CFLAG:306  = 2（变量语义：CFLAG 族，306）
        kojo.胸爱抚 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 6) {
    if (kojo.接吻 === 0 && game.train.初吻与自我口上) {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        chara(target).chara.结婚对象 === 900
      ) {
        era.print(`「${target_name}亲爱的夫君大人……」`);
        await era.printAndWait(
          `「仅仅是与夫君大人接吻，这副不知廉耻的雌犬身子便燥热如焚了……${heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}与${dog_ref(target, 'haughty')}以舌尖紧紧相缠，脸上浮现出陶醉的笑意。`,
        );
      } else if (era.get(`talent:${target}:136`) === 1) {
        await era.printAndWait(
          `「初吻的对象竟是一条野狗……呵，看来我早已从里到外都彻底沦为雌犬了呢……♪${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「唇瓣竟被野狗夺走，而且还是头一回……哈啊，实在教人按捺不住兴奋呢……${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「请、请不要……！${'\u3000'}呜……怎会如此……我的初吻，竟然要交给这等畜生……」`,
        );
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      kojo.接吻 = 1;
      return 0;
    } else if (kojo.接吻 === 0) {
      if (era.get(`talent:${target}:136`) === 1) {
        await era.printAndWait(
          `「与野狗接吻竟也能教人心跳加速……呵呵，${target_name}果然早已身心俱化作雌犬了呢……${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(
          `「被野狗这般强占双唇……哈啊，兴奋得浑身都要烧起来了呢……」`,
        );
      } else {
        await era.printAndWait(`「这怎么可以……与一条野狗接吻什么的，实在有失体统……」`);
      }
      // CFLAG:307  = 1（变量语义：CFLAG 族，307）
      kojo.接吻 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        (kojo.接吻 <= 5 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          era.print(`「真是妙不可言呢……${heart(1)}」`);
        } else {
          era.print(`「舒服得整个人都要飘起来了呢……${heart(1)}」`);
        }
        // 同一行输出：无后缀 PRINTFORM 链，
        // 是 RAND:2 二选一的插入段，PRINTFORMW 收行（#623）
        await era.printAndWait(
          `${target_name}` +
            (rand_n(2) === 0 ? `满脸陶醉地` : `全神贯注地`) +
            `与野狗以唇舌紧紧相缠。`,
        );
        // CFLAG:307  = 6（变量语义：CFLAG 族，307）
        kojo.接吻 = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.接吻 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「既然是魔王大人的吩咐……我自当欣然从命。」`);
        // CFLAG:307  = 5（变量语义：CFLAG 族，307）
        kojo.接吻 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.接吻 <= 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`「魔王大人……您为何要如此待我……」`);
        } else {
          await era.printAndWait(
            `「魔王大人，这莫非是在试探${target_name}对您的真心吗……」`,
          );
        }
        // CFLAG:307  = 4（变量语义：CFLAG 族，307）
        kojo.接吻 = 4;
      } else if (
        era.get(`abl:${target}:10`) >= 2 &&
        (kojo.接吻 <= 2 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「要我与一条野狗接吻吗……」`);
        } else {
          await era.printAndWait(`「${target_name}明白了……我会照您的意思与它接吻的……」`);
        }
        // CFLAG:307  = 3（变量语义：CFLAG 族，307）
        kojo.接吻 = 3;
      } else if (kojo.接吻 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「好腥臭的气味……唔，实在难以下咽……」`);
        // CFLAG:307  = 2（变量语义：CFLAG 族，307）
        kojo.接吻 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 9) {
    if (kojo.舔肛 === 0) {
      if (era.get(`talent:${target}:136`) === 1) {
        await era.printAndWait(
          `「后庭也请再尽情些，细致地舔舐吧……${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「那、那里实在……啊嗯……${heart(1)}」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「这、这实在太令人难堪了……」`);
      } else {
        await era.printAndWait(`「请不要这样……恳请您宽恕${target_name}吧……」`);
      }
      // CFLAG:TARGET:310  = 1（变量语义：CFLAG 族，TARGET:310）
      kojo.舔肛 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        (kojo.舔肛 <= 5 || game.kojo.口上开关 === 2)
      ) {
        era.print(`「请再卖力些舔吧，把那里彻底濡湿……」`);
        await era.printAndWait(
          `「请好好惩戒${target_name}这处不知检点的后庭吧……」`,
        );
        // CFLAG:310  = 6（变量语义：CFLAG 族，310）
        kojo.舔肛 = 6;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.舔肛 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「真是奇妙又教人坐立难安的感受呢……」`);
        // CFLAG:310  = 5（变量语义：CFLAG 族，310）
        kojo.舔肛 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.舔肛 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('gaze', target, 0.15)}「若是魔王大人的意愿，${target_name}自会咬牙忍耐。」`,
        );
        // CFLAG:310  = 4（变量语义：CFLAG 族，310）
        kojo.舔肛 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (kojo.舔肛 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「既是魔王大人的命令，我也无从违逆呢……」`,
        );
        // CFLAG:310  = 3（变量语义：CFLAG 族，310）
        kojo.舔肛 = 3;
      } else if (kojo.舔肛 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「呜……为何非要做这等不堪入目之事……」`);
        // CFLAG:310  = 2（变量语义：CFLAG 族，310）
        kojo.舔肛 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 21) {
    if (kojo.背后位 === 0) {
      if (era.get(`talent:${target}:0`) === 1) {
        if (era.get(`talent:${target}:136`) === 1) {
          era.print(
            `「真是荣幸之至……${heart(1)} 竟能将初夜献予犬大人，请尽管粗暴地享用${sc()}这只雌犬吧……${heart(3)}」`,
          );
          await era.printAndWait(
            `${target_name}四肢着地伏在地上，刻意轻摆臀瓣，神情恍惚陶醉，唇角挂着涎水，舌尖也失仪地探了出来。`,
          );
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「初夜的对手竟是野狗吗……呵，配${target_name}这副淫乱的处子之身，倒也相称呢……${heart(1)}」`,
          );
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「若这是魔王大人的期许，${target_name}便坦然接受这份宿命……」`,
          );
        } else {
          await era.printAndWait(`「请住手……不要让这种野兽碰我！」`);
        }
      } else {
        if (era.get(`talent:${target}:136`) === 1) {
          era.print(
            `「正是如此……${sc()}的蜜穴专为犬大人留存，今后日日都愿侍奉交尾。${heart(1)}」`,
          );
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(`「对手是野狗吗？呵呵……倒也颇令人期待呢。${heart(1)}」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(`「唔……魔王大人，此事还请您三思……」`);
        } else {
          await era.printAndWait(`「与畜生交合什么的……请立刻住手！」`);
        }
      }
      // CFLAG:322  = 1（变量语义：CFLAG 族，322）
      kojo.背后位 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        (kojo.背后位 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (era.get(`tequip:${target}:53`)) {
          era.print(
            `「请诸位看仔细了……${heart(1)} 犬大人的肉棒正深深贯入${sc()}的蜜穴之中……${heart(3)}」`,
          );
          era.print(
            `「好烫……${heart(1)} 顶到最深处了……${heart(2)} 这才是真正的交尾呢……${heart(3)}」`,
          );
          era.print(
            `${target_name}伏地跪趴，一边对着水晶球从容解说，一边承接野狗的冲撞。`,
          );
          await era.printAndWait(`两头野兽就这样彼此索取，彻底溺毙在原始的肉欲之中……`);
        } else if (rand_n(3) === 0) {
          era.print(`「${heart(1)} 请再激烈些，不必留情……${heart(3)}」`);
          era.print(`${target_name}四肢着地伏在地板上，任由野狗自背后肆意贯穿。`);
          await era.printAndWait(
            `两头野兽浑然不顾周遭视线，彼此贪婪索求，耽溺于肉欲之中……`,
          );
        } else if (rand_n(2) === 0) {
          era.print(`「${heart(1)} 犬大人的阳具……正满满堵住我的深处呢……${heart(3)}」`);
          await era.printAndWait(
            `${target_name}已彻底抛却身为人类的体面，如野兽般尽情享受着被野狗贯穿的欢愉。`,
          );
        } else {
          era.print(
            `「请贯进来吧……${heart(1)} 请尽情使用${target_name}这具专为犬大人准备的器物吧……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}将早已湿润的秘处大方展露在野狗眼前，翘起臀瓣，唇角扬起妖冶而从容的笑意。`,
          );
        }
        // CFLAG:322  = 7（变量语义：CFLAG 族，322）
        kojo.背后位 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        (kojo.背后位 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「比起魔王大人先前召来的那些魔物……区区野狗，倒也算不得什么呢。」`,
        );
        // CFLAG:322  = 6（变量语义：CFLAG 族，322）
        kojo.背后位 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.背后位 <= 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「魔王大人……${target_name}愿倾尽余生竭诚侍奉，只求您网开一面……」`,
          );
        } else {
          await era.printAndWait(`「恳请您移开视线……莫要看${target_name}这副不堪的模样……」`);
        }
        // CFLAG:322  = 5（变量语义：CFLAG 族，322）
        kojo.背后位 = 5;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        era.get(`abl:${target}:2`) >= 3 &&
        (kojo.背后位 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「我才……才没有因为${dog_ref(target, 'haughty')}的东西而感到愉悦呢……」`);
        // CFLAG:322  = 4（变量语义：CFLAG 族，322）
        kojo.背后位 = 4;
      } else if (
        era.get(`mark:${target}:2`) === 3 &&
        (kojo.背后位 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「这绝不是什么玩笑吧……您竟真的要做到这一步……」`);
        // CFLAG:322  = 3（变量语义：CFLAG 族，322）
        kojo.背后位 = 3;
      } else if (kojo.背后位 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(
          `「恳请您……饶过${target_name}这一回吧，求您了……」`,
        );
        // CFLAG:322  = 2（变量语义：CFLAG 族，322）
        kojo.背后位 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 27) {
    if (kojo.背后位肛交 === 0) {
      if (era.get(`talent:${target}:136`) === 1) {
        era.print(`${target_name}轻摆臀瓣，主动向野狗发出邀请。`);

        await era.printAndWait(`「${sc()}的不净之穴，便在此处恭候了……${heart(1)}」`);
      } else if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「这般背德污秽的玩法，我倒是头一回领教呢♪」`);
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(`「如此污秽不堪的行径，我还是头一回经历呢♪」`);
      } else {
        await era.printAndWait(`「如此肮脏不堪的事，请恕我难以从命……」`);
      }
      // CFLAG:TARGET:328  = 1（变量语义：CFLAG 族，TARGET:328）
      kojo.背后位肛交 = 1;
      return 0;
    } else {
      if (
        era.get(`talent:${target}:136`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 6 || game.kojo.口上开关 === 2)
      ) {
        if (era.get(`tequip:${target}:53`)) {
          era.print(
            `${target_name}透过水晶球，静静注视着自己与野狗紧密相连的光景。`,
          );
          era.print(`「还请诸位细赏……${sc()}的后庭正被犬大人的阳具抵至最深处……」`);
          era.print(
            `「${sc()}竟真的动情了……${heart(1)} 请好好看看这副因后庭含住兽根而欢愉的${sc()}吧……${heart(1)}」`,
          );
          await era.printAndWait(
            `${target_name}面泛潮红、神情迷醉，语调平稳地实况解说着自己的丑态。`,
          );
        } else if (rand_n(2) === 0) {
          era.print(`${target_name}已被后庭涌来的快意彻底俘获，神情迷离。`);
          era.print(`「犬大人的硕大阳具……正将${sc()}的后庭撑得满满当当呢……♪」`);
          await era.printAndWait(
            `堕落至此，${target_name}恐怕再也变不回从前了。`,
          );
        } else {
          era.print(`${target_name}眼含兴奋，主动伸手掰开了臀瓣。`);
          era.print(`「犬大人，若不嫌弃${sc()}这处不净之穴，还请尽情享用吧……」`);
          await era.printAndWait(
            `${target_name}向野兽摇尾献媚的丑态，简直比畜生还要卑微。`,
          );
        }
        // CFLAG:328  = 7（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 7;
      } else if (
        era.get(`talent:${target}:76`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 5 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「竟会因这等污秽行径而产生快意……${sc()}果然已是个无可救药的变态了呢。」`,
        );
        // CFLAG:328  = 6（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 6;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 4 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「竟会在如此不堪的交合里动情……${sc()}当真是彻底堕落了呢。」`,
        );
        // CFLAG:328  = 5（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 5;
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (kojo.背后位肛交 <= 3 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(`「这实在……太过污秽不堪了。」`);
        // CFLAG:328  = 4（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 4;
      } else if (
        era.get(`abl:${target}:3`) >= 3 &&
        (kojo.背后位肛交 <= 2 || game.kojo.口上开关 === 2)
      ) {
        await era.printAndWait(
          `「用${dog_ref(target, 'haughty')}的东西做这等脏事……我才绝不会有任何感觉……」`,
        );
        // CFLAG:328  = 3（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 3;
      } else if (kojo.背后位肛交 <= 1 || game.kojo.口上开关 === 2) {
        await era.printAndWait(`「实在太过肮脏了……」`);
        // CFLAG:328  = 2（变量语义：CFLAG 族，328）
        kojo.背后位肛交 = 2;
      }
      return 0;
    }
  }

  if (era_flag.selectcom === 56) {
    const family = era.get(`talent:${target}:320`) || 0;
    const local_3 = Math.floor((family % 1000) / 100);
    const local_4 = Math.floor((family % 10000) / 1000);
    const local_5 = Math.floor((family % 1000000) / 100000);
    const local_6 = Math.floor((family % 10000000) / 1000000);
    const local_7 = Math.floor((family % 100000000) / 10000000);
    const local_8 = Math.floor((family % 1000000000) / 100000000);
    const local_9 = local_5 + local_6 + local_7 + local_8;

    if (kojo.交谈 === 0) {
      if (era.get(`tequip:${target}:53`)) {
        if (
          era.get(`talent:${target}:136`) === 1 &&
          chara(target).chara.结婚对象 === 900
        ) {
          await era.printAndWait(
            `「正在观赏这枚影像的诸位，初次见面。${sc()}名为${target_name}。」`,
          );
          await era.printAndWait(
            `${maybe_opener('shoulder', target, 0.15)}「今日便请诸位赏鉴${sc()}与夫君大人琴瑟和鸣的交尾之姿。」`,
          );
          if (era.get(`talent:${target}:157`)) {
            await era.printAndWait(
              `「亲爱的，你可瞧见了？${'\u3000'}${sc()}如今正与这位出色的夫君大人恩爱缠绵呢♪」`,
            );
          }
          await era.printAndWait(`说着，${target_name}亲昵地将脸颊贴在了野狗毛茸茸的侧颈上。`);
          await era.printAndWait(
            `「真是令人期待呢。身为雌犬的${sc()}，腰肢已按捺不住地轻晃起来了……」`,
          );
          await era.printAndWait(
            `「这副垂涎发情的丑态，还请诸位一边尽兴观赏，一边自行慰藉吧♪」`,
          );

          if (local_3 && local_4) {
            await era.printAndWait(
              `「其实${sc()}膝下育有一双儿女呢♪${'\u3000'}孩子们，快瞧瞧吧♪${'\u3000'}母亲已经嫁给这只犬大人了哦♪」`,
            );
            await era.printAndWait(`「这位便是你们的新父亲，快来见礼吧♪」`);
          } else if (local_3) {
            await era.printAndWait(
              `「其实${sc()}家中还有个女儿呢♪${'\u3000'}乖孩子，快瞧瞧吧♪${'\u3000'}母亲已经嫁给这只犬大人了哦♪」`,
            );
            await era.printAndWait(`「这位便是你的新父亲，记得行礼哦♪」`);
          } else if (local_4) {
            await era.printAndWait(
              `「其实${sc()}家中还有个儿子呢♪${'\u3000'}乖孩子，快瞧瞧吧♪${'\u3000'}母亲已经嫁给这只犬大人了哦♪」`,
            );
            await era.printAndWait(`「这位便是你的新父亲，记得行礼哦♪」`);
          }

          if (local_9 > 0) {
            // 同一行输出：无后缀 PRINTFORM/PRINT 链，
            // 是 15 支兄弟姊妹称呼的 IF/ELSEIF（末支 ELSE 保底处理），
            // 的 PRINTFORMW 收行（#623）
            await era.printAndWait(
              `「${sc()}家中尚有` +
                (local_5 && local_6 && local_7 && local_8
                  ? `姐姐、哥哥、弟弟与妹妹`
                  : local_5 && local_6 && local_7
                    ? `姐姐、哥哥与妹妹`
                    : local_5 && local_6 && local_8
                      ? `姐姐、哥哥与弟弟`
                      : local_5 && local_7 && local_8
                        ? `姐姐、弟弟与妹妹`
                        : local_6 && local_7 && local_8
                          ? `哥哥、弟弟与妹妹`
                          : local_5 && local_6
                            ? `姐姐和哥哥`
                            : local_5 && local_8
                              ? `姐姐和弟弟`
                              : local_5 && local_7
                                ? `姐姐和妹妹`
                                : local_6 && local_8
                                  ? `哥哥和弟弟`
                                  : local_6 && local_7
                                    ? `哥哥和妹妹`
                                    : local_7 && local_8
                                      ? `弟弟和妹妹`
                                      : local_5
                                        ? `姐姐`
                                        : local_6
                                          ? `哥哥`
                                          : local_7
                                            ? `妹妹`
                                            : local_8
                                              ? `弟弟`
                                              : `兄弟姐妹`) +
                `呢♪」`,
            );

            if (local_5 && local_6) {
              await era.printAndWait(
                `${maybe_opener('cheek', target, 0.15)}「姐姐，哥哥♪${'\u3000'}你们素来珍视的妹妹${target_name}，如今已彻底堕落为雌犬了呢♪」`,
              );
              await era.printAndWait(
                `「还请细细赏鉴血脉相连的妹妹与野兽交合的模样，若觉蒙羞，便请寄来断绝关系的书信吧♪」`,
              );
            } else if (local_5) {
              await era.printAndWait(
                `「姐姐♪${'\u3000'}你素来珍视的妹妹${target_name}，如今已彻底堕落为雌犬了呢♪」`,
              );
              await era.printAndWait(
                `「还请细细赏鉴血脉相连的妹妹与野兽交合的模样，若觉蒙羞，便请寄来断绝关系的书信吧♪」`,
              );
            } else if (local_6) {
              await era.printAndWait(
                `「哥哥♪${'\u3000'}你素来珍视的妹妹${target_name}，如今已彻底堕落为雌犬了呢♪」`,
              );
              await era.printAndWait(
                `「还请细细赏鉴血脉相连的妹妹与野兽交合的模样，哥哥不妨借此自行慰藉一番♪」`,
              );
            }

            if (local_7 && local_8) {
              await era.printAndWait(
                `「可爱的弟弟妹妹们♪${'\u3000'}你们的姐姐此刻正坦然地与野兽交尾呢♪」`,
              );
              await era.printAndWait(
                `「这便当作姐姐为你们准备的启蒙课吧♪${'\u3000'}日后也会定期寄去影像，务必仔细观看哦♪」`,
              );
            } else if (local_7) {
              await era.printAndWait(
                `「可爱的妹妹♪${'\u3000'}你的姐姐此刻正坦然地与野兽交尾呢♪」`,
              );
              await era.printAndWait(
                `「有我这样放荡的姐姐真是失礼了呢♪${'\u3000'}若是在故乡遭人欺凌凌辱，不妨也来魔王大人此处吧♪」`,
              );
            } else if (local_8) {
              await era.printAndWait(
                `「可爱的弟弟♪${'\u3000'}你的姐姐此刻正坦然地与野兽交尾呢♪」`,
              );
              await era.printAndWait(
                `「有我这样放荡的姐姐真是失礼了呢♪${'\u3000'}不妨看着女人身为雌性的丑态，好好慰藉一下自己吧♪」`,
              );
            }
          }
        } else if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(
            `「正在观赏这枚影像的诸位，初次见面。${sc()}名为${target_name}。」`,
          );
          await era.printAndWait(
            `「今日便请诸位赏鉴${sc()}与犬主大人亲密交尾的模样。」`,
          );
          await era.printAndWait(`说着，${target_name}温顺地将脸颊贴向野狗。`);
          await era.printAndWait(
            `「真是令人期待呢。身为雌犬的${sc()}，腰肢已按捺不住地轻晃起来了……」`,
          );
          await era.printAndWait(
            `「这副垂涎发情的丑态，还请诸位一边尽兴观赏，一边自行慰藉吧♪」`,
          );

          if (local_3 && local_4) {
            await era.printAndWait(
              `「其实${sc()}膝下育有一双儿女呢♪${'\u3000'}孩子们，快瞧瞧吧♪${'\u3000'}母亲已经彻底臣服于犬只了哦♪」`,
            );
            await era.printAndWait(
              `「母亲沦为雌兽的模样，还请你们仔细看清楚哦♪」`,
            );
          } else if (local_3) {
            await era.printAndWait(
              `「其实${sc()}家中还有个女儿呢♪${'\u3000'}乖孩子，快瞧瞧吧♪${'\u3000'}母亲已经彻底臣服于犬只了哦♪」`,
            );
            await era.printAndWait(`「母亲沦为雌兽的模样，还请你仔细看清楚哦♪」`);
          } else if (local_4) {
            await era.printAndWait(
              `${maybe_opener('profile', target, 0.15)}「其实${sc()}家中还有个儿子呢♪${'\u3000'}乖孩子，快瞧瞧吧♪${'\u3000'}母亲已经彻底臣服于犬只了哦♪」`,
            );
            await era.printAndWait(`「母亲沦为雌兽的模样，还请你仔细看清楚哦♪」`);
          }

          if (local_9 > 0) {
            // 同一行输出：无后缀 PRINTFORM/PRINT 链，
            // 是 15 支兄弟姊妹称呼的 IF/ELSEIF（末支 ELSE 保底处理），
            // 的 PRINTFORMW 收行（#623）
            await era.printAndWait(
              `「${sc()}家中尚有` +
                (local_5 && local_6 && local_7 && local_8
                  ? `姐姐、哥哥、弟弟与妹妹`
                  : local_5 && local_6 && local_7
                    ? `姐姐、哥哥与妹妹`
                    : local_5 && local_6 && local_8
                      ? `姐姐、哥哥与弟弟`
                      : local_5 && local_7 && local_8
                        ? `姐姐、弟弟与妹妹`
                        : local_6 && local_7 && local_8
                          ? `哥哥、弟弟与妹妹`
                          : local_5 && local_6
                            ? `姐姐和哥哥`
                            : local_5 && local_8
                              ? `姐姐和弟弟`
                              : local_5 && local_7
                                ? `姐姐和妹妹`
                                : local_6 && local_8
                                  ? `哥哥和弟弟`
                                  : local_6 && local_7
                                    ? `哥哥和妹妹`
                                    : local_7 && local_8
                                      ? `弟弟和妹妹`
                                      : local_5
                                        ? `姐姐`
                                        : local_6
                                          ? `哥哥`
                                          : local_7
                                            ? `妹妹`
                                            : local_8
                                              ? `弟弟`
                                              : `兄弟姐妹`) +
                `呢♪」`,
            );

            if (local_5 && local_6) {
              await era.printAndWait(
                `「姐姐，哥哥♪${'\u3000'}你们素来珍视的妹妹${target_name}，如今已彻底堕落为雌犬了呢♪」`,
              );
              await era.printAndWait(
                `「还请细细赏鉴血脉相连的妹妹与野兽交合的模样，若觉蒙羞，便请寄来断绝关系的书信吧♪」`,
              );
            } else if (local_5) {
              await era.printAndWait(
                `「姐姐♪${'\u3000'}你素来珍视的妹妹${target_name}，如今已彻底堕落为雌犬了呢♪」`,
              );
              await era.printAndWait(
                `「还请细细赏鉴血脉相连的妹妹与野兽交合的模样，若觉蒙羞，便请寄来断绝关系的书信吧♪」`,
              );
            } else if (local_6) {
              await era.printAndWait(
                `「哥哥♪${'\u3000'}你素来珍视的妹妹${target_name}，如今已彻底堕落为雌犬了呢♪」`,
              );
              await era.printAndWait(
                `「还请细细赏鉴血脉相连的妹妹与野兽交合的模样，哥哥不妨借此自行慰藉一番♪」`,
              );
            }

            if (local_7 && local_8) {
              await era.printAndWait(
                `「可爱的弟弟妹妹们♪${'\u3000'}你们的姐姐此刻正坦然地与野兽交尾呢♪」`,
              );
              await era.printAndWait(
                `「这便当作姐姐为你们准备的启蒙课吧♪${'\u3000'}日后也会定期寄去影像，务必仔细观看哦♪」`,
              );
            } else if (local_7) {
              await era.printAndWait(
                `${maybe_opener('lashes', target, 0.15)}「可爱的妹妹♪${'\u3000'}你的姐姐此刻正坦然地与野兽交尾呢♪」`,
              );
              await era.printAndWait(
                `「有我这样放荡的姐姐真是失礼了呢♪${'\u3000'}若是在故乡遭人欺凌凌辱，不妨也来魔王大人此处吧♪」`,
              );
            } else if (local_8) {
              await era.printAndWait(
                `「可爱的弟弟♪${'\u3000'}你的姐姐此刻正坦然地与野兽交尾呢♪」`,
              );
              await era.printAndWait(
                `「有我这样放荡的姐姐真是失礼了呢♪${'\u3000'}不妨看着女人身为雌性的丑态，好好慰藉一下自己吧♪」`,
              );
            }
          }
        } else if (era.get(`talent:${target}:76`) === 1) {
          await era.printAndWait(
            `「正在观赏这枚影像的诸位，初次见面。${sc()}名为${target_name}。」`,
          );
          await era.printAndWait(`「今日将为您呈现${sc()}与野狗交尾的画面。」`);
          await era.printAndWait(`「虽然尚且生疏失仪，还请诸位一边观赏，一边尽兴自慰吧♪」`);
        } else if (era.get(`talent:${target}:85`) === 1) {
          await era.printAndWait(
            `「正在观赏这枚影像的诸位，初次见面。${sc()}名为${target_name}。」`,
          );
          await era.printAndWait(`「今日将为您呈现${sc()}与野狗交尾的画面。」`);
          await era.printAndWait(`「虽然仍觉难堪生疏，还请诸位一边观赏，一边聊以自慰吧♪」`);
        } else {
          await era.printAndWait(
            `「正在观赏这枚影像的诸位，初次见面……${sc()}名为${target_name}……」`,
          );
          await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「今日……唔，${sc()}与野狗……不、恕我实在说不出口……」`);
          await era.printAndWait(`「恳请您饶了我吧……请不要逼我了……」`);
        }
      }
      // CFLAG:357  = 1（变量语义：CFLAG 族，357）
      kojo.交谈 = 1;
      return 0;
    } else {
      if (era.get(`tequip:${target}:53`)) {
        if (
          era.get(`talent:${target}:136`) === 1 &&
          chara(target).chara.结婚对象 === 900 &&
          (kojo.胸爱抚 <= 5 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(
            `「正在观赏这枚影像的诸位，日安。${sc()}名为${target_name}。」`,
          );
          await era.printAndWait(
            `「今日亦请诸位赏鉴${sc()}与夫君大人恩爱缠绵的交尾之姿。」`,
          );
          if (era.get(`talent:${target}:157`)) {
            await era.printAndWait(
              `「亲爱的，你可瞧见了？${'\u3000'}${sc()}今日也迫不及待想化作雌兽了呢♪♪」`,
            );
          }
          await era.printAndWait(`说着，${target_name}亲昵地将脸颊依偎向野狗。`);
          await era.printAndWait(
            `「真是令人期待呢。身为雌犬的${sc()}，腰肢已按捺不住地轻晃起来了……」`,
          );
          await era.printAndWait(
            `「这副垂涎发情的丑态，还请诸位一边尽兴观赏，一边自行慰藉吧♪」`,
          );

          if (local_3 && local_4) {
            await era.printAndWait(
              `「其实${sc()}膝下育有一双儿女呢♪${'\u3000'}孩子们，快瞧瞧吧♪${'\u3000'}这便是新父亲的硕大阳具哦♪」`,
            );
            await era.printAndWait(
              `「为了替你们添置新的弟弟妹妹，母亲今日也会与新父亲好生努力造人的♪」`,
            );
          } else if (local_3) {
            await era.printAndWait(
              `「其实${sc()}家中还有个女儿呢♪${'\u3000'}乖孩子，快瞧瞧吧♪${'\u3000'}这便是新父亲的硕大阳具哦♪」`,
            );
            await era.printAndWait(
              `「为了替你添置新的弟弟妹妹，母亲今日也会与新父亲好生努力造人的♪」`,
            );
          } else if (local_4) {
            await era.printAndWait(
              `「其实${sc()}家中还有个儿子呢♪${'\u3000'}乖孩子，快瞧瞧吧♪${'\u3000'}这便是新父亲的硕大阳具哦♪」`,
            );
            await era.printAndWait(
              `「为了替你添置新的弟弟妹妹，母亲今日也会与新父亲好生努力造人的♪」`,
            );
          }

          if (local_9 > 0) {
            // 同一行输出：无后缀 PRINTFORM/PRINT 链，
            // 是 15 支兄弟姊妹称呼的 IF/ELSEIF（末支 ELSE 保底处理），
            // 的 PRINTFORMW 收行（#623）
            await era.printAndWait(
              `「${sc()}家中尚有` +
                (local_5 && local_6 && local_7 && local_8
                  ? `姐姐、哥哥、弟弟与妹妹`
                  : local_5 && local_6 && local_7
                    ? `姐姐、哥哥与妹妹`
                    : local_5 && local_6 && local_8
                      ? `姐姐、哥哥与弟弟`
                      : local_5 && local_7 && local_8
                        ? `姐姐、弟弟与妹妹`
                        : local_6 && local_7 && local_8
                          ? `哥哥、弟弟与妹妹`
                          : local_5 && local_6
                            ? `姐姐和哥哥`
                            : local_5 && local_8
                              ? `姐姐和弟弟`
                              : local_5 && local_7
                                ? `姐姐和妹妹`
                                : local_6 && local_8
                                  ? `哥哥和弟弟`
                                  : local_6 && local_7
                                    ? `哥哥和妹妹`
                                    : local_7 && local_8
                                      ? `弟弟和妹妹`
                                      : local_5
                                        ? `姐姐`
                                        : local_6
                                          ? `哥哥`
                                          : local_7
                                            ? `妹妹`
                                            : local_8
                                              ? `弟弟`
                                              : `兄弟姐妹`) +
                `呢♪」`,
            );

            if (local_5 && local_6) {
              await era.printAndWait(
                `${maybe_opener('profile', target, 0.15)}「姐姐，哥哥♪${'\u3000'}你们素来珍视的妹妹${target_name}，今日也正发情难耐呢♪」`,
              );
              await era.printAndWait(
                `「还请细细赏鉴血脉相连的妹妹如野兽般交合的模样，若觉蒙羞，便请寄来断绝关系的书信吧♪」`,
              );
            } else if (local_5) {
              await era.printAndWait(
                `「姐姐♪${'\u3000'}你素来珍视的妹妹${target_name}，今日也正发情难耐呢♪」`,
              );
              await era.printAndWait(
                `「还请细细赏鉴血脉相连的妹妹如野兽般交合的模样，若觉蒙羞，便请寄来断绝关系的书信吧♪」`,
              );
            } else if (local_6) {
              await era.printAndWait(
                `「哥哥♪${'\u3000'}你素来珍视的妹妹${target_name}，今日也正发情难耐呢♪」`,
              );
              await era.printAndWait(
                `「还请细细赏鉴血脉相连的妹妹如野兽般交合的模样，若觉蒙羞，便请寄来断绝关系的书信吧♪」`,
              );
            }

            if (local_7 && local_8) {
              await era.printAndWait(
                `「可爱的弟弟妹妹们♪${'\u3000'}今日也如约送上了姐姐发情的影像哦♪」`,
              );
              await era.printAndWait(
                `「男女欢好之事可有认真研习呢♪${'\u3000'}日后也会源源不断地寄去，务必按时收看哦♪」`,
              );
            } else if (local_7) {
              await era.printAndWait(
                `「可爱的妹妹♪${'\u3000'}今日也如约送上了姐姐发情的影像哦♪」`,
              );
              await era.printAndWait(
                `「有我这样放荡的姐姐真是失礼了呢♪${'\u3000'}若是在故乡遭人欺凌凌辱，不妨也来魔王大人此处吧♪」`,
              );
            } else if (local_8) {
              await era.printAndWait(
                `「可爱的弟弟♪${'\u3000'}今日也如约送上了姐姐发情的影像哦♪」`,
              );
              await era.printAndWait(
                `「有我这样放荡的姐姐真是失礼了呢♪${'\u3000'}不妨看着女人身为雌性的丑态，好好慰藉一下自己吧♪」`,
              );
            }
          }

          // CFLAG:357  = 6（变量语义：CFLAG 族，357）
          kojo.交谈 = 6;
        } else if (
          era.get(`talent:${target}:136`) === 1 &&
          (kojo.交谈 <= 4 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(
            `「正在观赏这枚影像的诸位，日安。${sc()}名为${target_name}。」`,
          );
          await era.printAndWait(
            `「今日亦请诸位赏鉴${sc()}与犬主大人亲密交尾的模样。」`,
          );
          await era.printAndWait(`说着，${target_name}温顺地将脸颊依偎向野狗。`);
          await era.printAndWait(
            `「真是令人期待呢。身为雌犬的${sc()}，腰肢已按捺不住地轻晃起来了……」`,
          );
          await era.printAndWait(
            `「这副垂涎发情的丑态，还请诸位一边尽兴观赏，一边自行慰藉吧♪」`,
          );

          if (local_3 && local_4) {
            await era.printAndWait(
              `「其实${sc()}膝下育有一双儿女呢♪${'\u3000'}孩子们，快瞧瞧吧♪${'\u3000'}母亲正对着犬只发情呢♪」`,
            );
            await era.printAndWait(
              `「母亲沦为雌兽的模样，还请你们仔细看清楚哦♪」`,
            );
          } else if (local_3) {
            await era.printAndWait(
              `${maybe_opener('profile', target, 0.15)}「其实${sc()}家中还有个女儿呢♪${'\u3000'}乖孩子，快瞧瞧吧♪${'\u3000'}母亲正对着犬只发情呢♪」`,
            );
            await era.printAndWait(`「母亲沦为雌兽的模样，还请你仔细看清楚哦♪」`);
          } else if (local_4) {
            await era.printAndWait(
              `「其实${sc()}家中还有个儿子呢♪${'\u3000'}乖孩子，快瞧瞧吧♪${'\u3000'}母亲正对着犬只发情呢♪」`,
            );
            await era.printAndWait(`「母亲沦为雌兽的模样，还请你仔细看清楚哦♪」`);
          }

          if (local_9 > 0) {
            // 同一行输出：无后缀 PRINTFORM/PRINT 链，
            // 是 15 支兄弟姊妹称呼的 IF/ELSEIF（末支 ELSE 保底处理），
            // 的 PRINTFORMW 收行（#623）
            await era.printAndWait(
              `「${sc()}家中尚有` +
                (local_5 && local_6 && local_7 && local_8
                  ? `姐姐、哥哥、弟弟与妹妹`
                  : local_5 && local_6 && local_7
                    ? `姐姐、哥哥与妹妹`
                    : local_5 && local_6 && local_8
                      ? `姐姐、哥哥与弟弟`
                      : local_5 && local_7 && local_8
                        ? `姐姐、弟弟与妹妹`
                        : local_6 && local_7 && local_8
                          ? `哥哥、弟弟与妹妹`
                          : local_5 && local_6
                            ? `姐姐和哥哥`
                            : local_5 && local_8
                              ? `姐姐和弟弟`
                              : local_5 && local_7
                                ? `姐姐和妹妹`
                                : local_6 && local_8
                                  ? `哥哥和弟弟`
                                  : local_6 && local_7
                                    ? `哥哥和妹妹`
                                    : local_7 && local_8
                                      ? `弟弟和妹妹`
                                      : local_5
                                        ? `姐姐`
                                        : local_6
                                          ? `哥哥`
                                          : local_7
                                            ? `妹妹`
                                            : local_8
                                              ? `弟弟`
                                              : `兄弟姐妹`) +
                `呢♪」`,
            );

            if (local_5 && local_6) {
              await era.printAndWait(
                `「姐姐，哥哥♪${'\u3000'}你们素来珍视的妹妹${target_name}，今日也正发情难耐呢♪」`,
              );
              await era.printAndWait(
                `「还请细细赏鉴血脉相连的妹妹如野兽般交合的模样，若觉蒙羞，便请寄来断绝关系的书信吧♪」`,
              );
            } else if (local_5) {
              await era.printAndWait(
                `「姐姐♪${'\u3000'}你素来珍视的妹妹${target_name}，今日也正发情难耐呢♪」`,
              );
              await era.printAndWait(
                `「还请细细赏鉴血脉相连的妹妹如野兽般交合的模样，若觉蒙羞，便请寄来断绝关系的书信吧♪」`,
              );
            } else if (local_6) {
              await era.printAndWait(
                `「哥哥♪${'\u3000'}你素来珍视的妹妹${target_name}，今日也正发情难耐呢♪」`,
              );
              await era.printAndWait(
                `「还请细细赏鉴血脉相连的妹妹如野兽般交合的模样，若觉蒙羞，便请寄来断绝关系的书信吧♪」`,
              );
            }

            if (local_7 && local_8) {
              await era.printAndWait(
                `「可爱的弟弟妹妹们♪${'\u3000'}今日也如约送上了姐姐发情的影像哦♪」`,
              );
              await era.printAndWait(
                `「男女欢好之事可有认真研习呢♪${'\u3000'}日后也会源源不断地寄去，务必按时收看哦♪」`,
              );
            } else if (local_7) {
              await era.printAndWait(
                `${maybe_opener('breath', target, 0.15)}「可爱的妹妹♪${'\u3000'}今日也如约送上了姐姐发情的影像哦♪」`,
              );
              await era.printAndWait(
                `「有我这样放荡的姐姐真是失礼了呢♪${'\u3000'}若是在故乡遭人欺凌凌辱，不妨也来魔王大人此处吧♪」`,
              );
            } else if (local_8) {
              await era.printAndWait(
                `「可爱的弟弟♪${'\u3000'}今日也如约送上了姐姐发情的影像哦♪」`,
              );
              await era.printAndWait(
                `「有我这样放荡的姐姐真是失礼了呢♪${'\u3000'}不妨看着女人身为雌性的丑态，好好慰藉一下自己吧♪」`,
              );
            }
          }

          // CFLAG:357  = 5（变量语义：CFLAG 族，357）
          kojo.交谈 = 5;
        } else if (
          era.get(`talent:${target}:76`) === 1 &&
          (kojo.交谈 <= 3 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(
            `「正在观赏这枚影像的诸位，日安。${sc()}名为${target_name}。」`,
          );
          await era.printAndWait(`「今日将为您呈现${sc()}与野狗交尾的画面。」`);
          await era.printAndWait(`「虽然尚且生疏失仪，还请诸位一边观赏，一边尽兴自慰吧♪」`);
          // CFLAG:357  = 4（变量语义：CFLAG 族，357）
          kojo.交谈 = 4;
        } else if (
          era.get(`talent:${target}:85`) === 1 &&
          (kojo.交谈 <= 2 || game.kojo.口上开关 === 2)
        ) {
          await era.printAndWait(
            `「正在观赏这枚影像的诸位，日安。${sc()}名为${target_name}。」`,
          );
          await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「今日将为您呈现${sc()}与野狗交尾的画面。」`);
          await era.printAndWait(`「虽然仍觉难堪生疏，还请诸位一边观赏，一边聊以自慰吧♪」`);
          // CFLAG:357  = 3（变量语义：CFLAG 族，357）
          kojo.交谈 = 3;
        } else if (kojo.交谈 <= 1 || game.kojo.口上开关 === 2) {
          await era.printAndWait(
            `「正在观赏这枚影像的诸位，日安……${sc()}名为${target_name}……」`,
          );
          await era.printAndWait(`「今日……唔，${sc()}与野狗……不、请恕我实在说不出口……」`);
          await era.printAndWait(`「恳请您饶了我吧……请不要逼我了……」`);
          // CFLAG:357  = 2（变量语义：CFLAG 族，357）
          kojo.交谈 = 2;
        }
      }
      return 0;
    }
  }
  return 0;
}

async function colosseum_kojo_3(rand) {
  void rand;
  const target = era_flag.target;
  const target_name = chara_callname(target);
  const master_name = chara_name(0);
  const assi = era_flag.assi;
  const assi_name = assi >= 0 ? chara_callname(assi) : '';
  const sc = () => self_call(target);
  const scf = () => self_call_first(target);

  if (era_flag.selectcom == 55 || era_flag.selectcom == 200) {
    if (era.get(`base:${target}:1`) <= 0) {
      await era.printAndWait(`${target_name}瘫软在地，看来已连站起身的力气都所剩无几……`);
    } else {
      await era.printAndWait(
        `角斗场内躁动的热浪与对手步步逼近的目光，令${target_name}止不住地发抖……`,
      );
    }
    return 0;
  }

  if (era_flag.selectcom == 56 || (era_flag.selectcom >= 201 && era_flag.selectcom <= 207)) {
    if (era.get(`base:${target}:1`) <= 0) {
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        await era.printAndWait(`「恳请您……莫要再继续下去了……」`);
        await era.printAndWait(
          `气力耗尽的${target_name}伏在角斗场的沙地上，连喘息都已到了极限……`,
        );
      } else {
        await era.printAndWait(`「请住手……别再那样凌辱我了……求你……」`);
        await era.printAndWait(
          `气力耗尽的${target_name}伏在角斗场的沙地上，连喘息都已到了极限……`,
        );
      }
    } else {
      if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
        await era.printAndWait(`「要与${assi_name}交手吗……我从未听说过这种安排……」`);
        await era.printAndWait(
          `望着奉${master_name}之命全副武装的${assi_name}，${target_name}额角渗出了冷汗……`,
        );
      } else {
        await era.printAndWait(`「世间……竟会有如此丑陋狰狞的怪物……」`);
        await era.printAndWait(
          `望见角斗场上现身的丑陋怪物，${target_name}眼中难掩惊惧……`,
        );
      }
    }
    return 0;
  }

  if (era_flag.selectcom === 31) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(
        `「唔嗯……停下……再、再这样顶进来……呜噗！嗯呜……」`,
      );
      // 同一行输出：无后缀 PRINTFORM 链，
      // 是两个 SIF 插入段（可都为假），PRINTFORMW 收行（#623）
      const assi_penis =
        era.get(`talent:${assi}:121`) === 1 ||
        era.get(`talent:${assi}:122`) === 1;
      const assi_band =
        era.get(`talent:${assi}:121`) !== 1 &&
        era.get(`talent:${assi}:122`) !== 1 &&
        era.get('item:4') === 1;
      await era.printAndWait(
        `${assi_name}用` +
          (assi_penis ? `硕大的阳具` : assi_band ? `假阳具` : '') +
          `逼迫${target_name}含吮，神色间透着愉悦……`,
      );
    } else {
      await era.printAndWait(
        `「如此腥臭的秽物……呜、嗯噗……咳……呸……」`,
      );
      await era.printAndWait(
        `${target_name}强忍作呕，被迫舔舐着散发刺鼻恶臭的阳具……`,
      );
    }
    return 0;
  }

  if (era_flag.selectcom === 5) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(
        `「纵然遭此轻薄，${sc()}也绝不……啊呜！」`,
      );
      await era.printAndWait(`${target_name}的胸乳正遭人毫不留情地反复揉捏……`);
    } else {
      await era.printAndWait(
        `「请立刻松手！${sc()}岂会因这点屈辱便……呜嗯！」`,
      );
      await era.printAndWait(
        `胸口遭到粗暴揉搓，${target_name}终究没能忍住，唇边漏出一声痛哼……`,
      );
    }
    return 0;
  }

  if (era_flag.selectcom === 21) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(
        `「请、请住手……这般强行贯穿……实在受不住……啊！」`,
      );
      // 与上一段同型（#623）
      const assi_penis =
        era.get(`talent:${assi}:121`) === 1 ||
        era.get(`talent:${assi}:122`) === 1;
      const assi_band =
        era.get(`talent:${assi}:121`) !== 1 &&
        era.get(`talent:${assi}:122`) !== 1 &&
        era.get('item:4') === 1;
      await era.printAndWait(
        `${assi_name}听着她的痛呼，用` +
          (assi_penis ? `硕大的阳具` : assi_band ? `假阳具` : '') +
          `毫不留情地贯穿着${target_name}的秘处……`,
      );
    } else if (game.train.死斗场敌种 === 206) {
      await era.printAndWait(`「呃啊……住手……好重……呜啊……」`);
      await era.printAndWait(
        `可怜的${target_name}发出近乎失声的惨哼，继续承受着巨魔的蛮横侵犯……`,
      );
    } else {
      await era.printAndWait(`「请不要……这般粗暴……${scf()}、${sc()}要撑不住了……啊！」`);
      await era.printAndWait(`${target_name}仍在怪物的身下苦苦承受着侵犯……`);
    }
    return 0;
  }

  if (era_flag.selectcom === 27) {
    if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
      await era.printAndWait(`「后庭……这样下去要被弄坏了……啊！」`);
      // 与上一段同型（#623）
      const assi_penis =
        era.get(`talent:${assi}:121`) === 1 ||
        era.get(`talent:${assi}:122`) === 1;
      const assi_band =
        era.get(`talent:${assi}:121`) !== 1 &&
        era.get(`talent:${assi}:122`) !== 1 &&
        era.get('item:4') === 1;
      await era.printAndWait(
        `${assi_name}听着她的痛呼，用` +
          (assi_penis ? `硕大的阳具` : assi_band ? `假阳具` : '') +
          `毫不留情地贯穿着${target_name}的后庭……`,
      );
    } else if (game.train.死斗场敌种 === 206) {
      await era.printAndWait(`「呃……好痛……请、请停下来……」`);
      await era.printAndWait(
        `可怜的${target_name}发出近乎失声的惨哼，继续承受着巨魔的蛮横侵犯……`,
      );
    } else {
      await era.printAndWait(
        `「请住手……${scf()}、${sc()}的后庭……要被撕裂了……啊！」`,
      );
      await era.printAndWait(`${target_name}仍在怪物的身下承受着对后庭的粗暴侵犯……`);
    }
    return 0;
  }

  if (era_flag.selectcom === 51) {
    await era.printAndWait(`「区区……区区媚药而已，休想乱我心神……啊呜！」`);
    return 0;
  }

  return 0;
}

async function kojo_message_palamcng_3(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const target_name = chara_callname(target);
  const sc = () => self_call(target);
  const scf = () => self_call_first(target);
  const kojo = chara(target).kojo;
  const train = chara(target).train;
  let p = 0;
  let a_up = 0;

  if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
    return 0;
  }

  if (era.get(`tequip:${target}:45`)) {
    return 0;
  }

  if (game.train.失神) {
    return 0;
  }

  if (era.get(`talent:${target}:9`) === 1) {
    return 0;
  }

  if (era.get(`tequip:${target}:89`)) {
    return 0;
  }

  if (era.get(`tequip:${target}:90`)) {
    return 0;
  }

  if (era.get(`tequip:${target}:55`)) {
    return 0;
  }

  p = (era.get(`palam:${target}:3`) || 0) + train.润滑增量;
  if (p > PALAMLV[2] && kojo.首次润滑Lv2 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      if (era_flag.selectcom === 50) {
        await era.printAndWait(`「好凉，黏腻得难受……请先替我擦一擦吧。」`);
        await era.printAndWait(`——润滑度初次超过LV2了。`);
      } else {
        await era.printAndWait(`「裙摆下面已经湿透了……真是失礼。${heart(1)}」`);
        await era.printAndWait(`——润滑度初次超过LV2了。`);
      }
    } else {
      if (era_flag.selectcom === 50) {
        await era.printAndWait(`「这种黏腻的液体，涂在身上只会让人不快，请住手。」`);
        await era.printAndWait(`——润滑度初次超过LV2了。`);
      } else {
        await era.printAndWait(`「怎么会……下面竟然湿成这样，请别看过来。」`);
        await era.printAndWait(`——润滑度初次超过LV2了。`);
      }
    }
    // CFLAG:TARGET:221  = 1（变量语义：CFLAG 族，TARGET:221）
    kojo.首次润滑Lv2 = 1;
  }

  p = (era.get(`palam:${target}:5`) || 0) + train.欲情增量;
  if (p > PALAMLV[2] && kojo.首次欲情Lv2 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      if (era_flag.selectcom === 51) {
        await era.printAndWait(
          `${maybe_opener('profile', target, 0.15)}「明知不该受这药性摆布……可心口发慌，实在稳不住了。${heart(1)}」`,
        );
        await era.printAndWait(`——欲情初次超过LV2了。`);
      } else {
        await era.printAndWait(
          `「请您行行好……稍微抱一抱我吧，实在忍耐不住了。」`,
        );
        await era.printAndWait(`——欲情初次超过LV2了。`);
      }
    } else {
      if (era_flag.selectcom === 51) {
        await era.printAndWait(
          `「竟用这种下作的药……我绝不会向这种东西低头。」`,
        );
        await era.printAndWait(`——欲情初次超过LV2了。`);
      } else {
        await era.printAndWait(`「……只是碰一下的话，倒也不是不可以。」`);
        await era.printAndWait(`——欲情初次超过LV2了。`);
      }
    }
    // CFLAG:222  = 1（变量语义：CFLAG 族，222）
    kojo.首次欲情Lv2 = 1;
  }

  p = (era.get(`palam:${target}:8`) || 0) + (era.get(`delta:${target}:8`) || 0); // palam:8 无 train 门面
  if (p > PALAMLV[2] && kojo.首次耻情Lv2 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「${heart(1)} 请、请把视线移开些……这样盯着实在太难为情了。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `「请别一直盯着看……这副模样被大人瞧见，我真不知该把脸往哪儿搁。」`,
        );
      } else {
        await era.printAndWait(
          `「明明不想让您看见这般失态的样子……身体却偏偏不听使唤。」`,
        );
      }
      await era.printAndWait(`——耻情初次超过LV2了。`);
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「请移开您的目光，这般打量实在有失体统。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「不许看！谁准你用这种眼神盯着我看的。」`);
      } else {
        await era.printAndWait(`「别那样看着我……我、我只是觉得房间太热罢了。」`);
      }
      await era.printAndWait(`——耻情初次超过LV2了。`);
    }
    // CFLAG:223  = 1（变量语义：CFLAG 族，223）
    kojo.首次耻情Lv2 = 1;
  }

  p =
    (era.get(`palam:${target}:10`) || 0) + (era.get(`delta:${target}:10`) || 0); // palam:10 无 train 门面

  if (p > PALAMLV[2] && kojo.首次恐怖Lv2 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「请退后一步……大人，您此刻的神情让我有些害怕。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「大人……请别再走近了，我的膝盖在发抖。」`);
      } else {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「脊背都在发寒……求您先把那只手收回去好吗。」`,
        );
      }
      await era.printAndWait(`——恐怖初次超过LV2了。`);
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「站住，别再往前半步！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「少得意了……这种程度的威胁，我才不会怕你。」`);
      } else {
        await era.printAndWait(`「休想看轻我……手发抖不过是着了凉而已。」`);
      }
      await era.printAndWait(`——恐怖初次超过LV2了。`);
    }
    // CFLAG:224  = 1（变量语义：CFLAG 族，224）
    kojo.首次恐怖Lv2 = 1;
  }

  if ((era.get(`nowex:${target}:0`) || 0) > 0 && kojo.首次C绝顶 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(
        `「${heart(1)} 啊……原来，这就是您说的到达顶峰的感觉吗……${heart(1)}」`,
      );
      await era.printAndWait(
        `看来${target_name}头一回因核处的刺激登上了顶峰。`,
      );
    } else {
      await era.printAndWait(
        `「别再碰那里了……要、要站不住了……啊、唔！」`,
      );
      await era.printAndWait(
        `看来${target_name}头一回因核处的刺激登上了顶峰。`,
      );
    }
    // CFLAG:225  = 1（变量语义：CFLAG 族，225）
    kojo.首次C绝顶 = 1;
  }

  if ((era.get(`nowex:${target}:1`) || 0) > 0 && kojo.首次V绝顶 === 0) {
    if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(
        `「深处有什么涌上来了……快要撑不住了，大人。${heart(1)}」`,
      );
      await era.printAndWait(`「别停下……请再重一些，往最里面欺负我吧。${heart(3)}」`);
      await era.printAndWait(
        `「${heart(1)} 啊、唔……腰都软了，不行了……去了！${heart(3)}」`,
      );
      await era.printAndWait(
        `${target_name}头一回因花穴深处的快感失声惊呼起来。`,
      );
    } else if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(
        `「不行，大人……里面实在太满，快要承受不住了。${heart(1)}」`,
      );
      await era.printAndWait(
        `${maybe_opener('cheek', target, 0.15)}「${heart(1)} 呜、啊……请扶住我，眼前全白了……${heart(3)}」`,
      );
      await era.printAndWait(
        `「又要涌上来了……${heart(1)} 啊、大人，抱紧我！」`,
      );
      await era.printAndWait(`${target_name}在初次花穴绝顶的余波里轻轻合上眼，眉梢舒展开来。`);
    } else {
      await era.printAndWait(
        `「住手……里面变得好奇怪，再这样下去就要坏掉了……${heart(1)}」`,
      );
      await era.printAndWait(
        `「不要、真的要来了……呜、啊啊！${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}在初次花穴绝顶后浑身脱力，不得不倚在你的肩头急促喘气。`,
      );
    }
    // CFLAG:TARGET:226  = 1（变量语义：CFLAG 族，TARGET:226）
    kojo.首次V绝顶 = 1;
  }

  if ((era.get(`nowex:${target}:2`) || 0) > 0 && kojo.首次A绝顶 === 0) {
    if (era.get(`talent:${target}:76`) === 1) {
      if (
        era_flag.selectcom === 46 &&
        ((era.get(`tequip:${target}:46`) || 0) === 0) &&
        ((era.get(`abl:${target}:3`) || 0) === 0)
      ) {
        await era.printAndWait(
          `「出来……${black_heart(1)}${'\u3000'}这么粗的一股，全泄出来了……${black_heart(1)}」`,
        );
        await era.printAndWait(
          `「啊、不行……${black_heart(1)}${'\u3000'}后庭竟然一边排泄一边攀上顶峰了……${black_heart(1)}」`,
        );
        await era.printAndWait(
          `「后庭发烫得厉害……${black_heart(1)}${'\u3000'}唔啊${black_heart(1)}${'\u3000'}已经彻底合不拢了，大人……${black_heart(1)}」`,
        );
        await era.printAndWait(
          `${target_name}在初次后庭绝顶的同时失禁般喷出污物，狼狈不堪却神情恍惚地沉浸在战栗之中。`,
        );
      } else {
        await era.printAndWait(
          `「后庭里面又热又痒……请您再多疼爱那里吧。${heart(1)}」`,
        );
        await era.printAndWait(`「后面全软下来了……被您弄得再也收不紧了。${heart(3)}」`);
        await era.printAndWait(
          `「${heart(1)} 啊、唔……${heart(1)} 后庭要去了，大人，快要去了！${heart(5)}」`,
        );
        await era.printAndWait(
          `${target_name}双颊绯红、神情迷乱，头一回因后庭的刺激迎来了绝顶。`,
        );
      }
    } else if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(
        `「不要……后面真的不可以……${heart(1)}」`,
      );
      await era.printAndWait(
        `「明明是那里，怎么会……唔、啊！${heart(1)} 去了！」`,
      );
      await era.printAndWait(
        `「${sc()}竟然会因后面的地方失态……全、全都是大人您害的。」`,
      );
      await era.printAndWait(
        `${target_name}头一回因后庭绝顶的模样落进你眼里，羞恼得别过脸去。`,
      );
    } else {
      if (
        era_flag.selectcom === 46 &&
        era.get(`tequip:${target}:46`) &&
        ((era.get(`abl:${target}:3`) || 0) === 0)
      ) {
        await era.printAndWait(
          `本该只用来排泄的后庭尚未习惯，却已被硬生生撬开了情欲的门扉。`,
        );
        await era.printAndWait(
          `意识到自己竟被倒灌进腹中的液体搅出了高潮，${target_name}脸色煞白，深受打击。`,
        );
        await era.printAndWait(
          `「住手……快停下！${'\u3000'}求你把这个拔出去……${scf()}、${sc()}要变得奇怪了……啊！」`,
        );
      } else if (era_flag.selectcom === 46 && era.get(`tequip:${target}:46`)) {
        await era.printAndWait(
          `在腹中翻涌的灌肠液刺激下，${target_name}头一回尝到了后庭绝顶的滋味。`,
        );
        await era.printAndWait(
          `「怎么会这么舒服……后面、${sc()}的肚子全被灌肠液搅乱了！」`,
        );
      } else if (
        era_flag.selectcom === 46 &&
        ((era.get(`tequip:${target}:46`) || 0) === 0) &&
        ((era.get(`abl:${target}:3`) || 0) === 0) &&
        ((era.get(`base:${target}:1`) || 0) === 0)
      ) {
        await era.printAndWait(
          `从脱力抽搐的后庭里，肠内残存的浑浊液体一泻而出。`,
        );
        await era.printAndWait(
          `此刻的${target_name}既无力气，也找不到半点办法去拦住这场失态。`,
        );

        if (era.get(`talent:${target}:44`) === 1) {
          await era.printAndWait(
          `初次在排泄中迎来后庭绝顶的羞耻与慌乱涌上心头，她早已泣不成声。`,
          );
        } else {
          await era.printAndWait(
          `污物喷出的同时她浑身剧烈颤抖，陌生而荒唐的后庭快感令她手足无措。`,
          );
        }
        await era.printAndWait(
          `「${'\u3000'}${scf()}、${sc()}……后面竟然在排泄的时候感到舒服……怎么会这样！」`,
        );
      } else if (
        era_flag.selectcom === 46 &&
        ((era.get(`tequip:${target}:46`) || 0) === 0) &&
        ((era.get(`abl:${target}:3`) || 0) === 0)
      ) {
        await era.printAndWait(
          `噗哧！${'\u3000'}咕噜噜……！${'\u3000'}哗啦！`,
        );
        await era.printAndWait(
          `后庭接连传出难堪的水声，${target_name}却被排泄带出的快感折磨得咬紧了唇。`,
        );
        await era.printAndWait(
          `排泄的快感在后庭开发时本就容易被勾起，如今在被迫泄出之际意外降临，更令她无所适从。`,
        );
        await era.printAndWait(
          `「${scf()}、${sc()}！${'\u3000'}明明狼狈成这副模样，后面却……骗人的，一定是骗人的！」`,
        );
        await era.printAndWait(
          `「别再流出来了！${'\u3000'}可为什么偏偏这么舒服……不可能！${'\u3000'}怎么会这样！」`,
        );
      } else if (
        era_flag.selectcom === 46 &&
        ((era.get(`tequip:${target}:46`) || 0) === 0)
      ) {
        await era.printAndWait(
          `排空腹部的解脱感夹杂着后庭的剧烈快感，让${target_name}在泄出污物的同时头一回登上了后庭绝顶。`,
        );
        await era.printAndWait(
          `「啊……！${'\u3000'}怎么会这样，后面竟然……舒服得停不下来！」`,
        );
        await era.printAndWait(
          `「又泄出来了……明明这么丢脸，身体却还在发抖……不、不要……${'\u3000'}唔……${black_heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「不行……饶了我吧！后面的地方再这样折腾下去，真的要撑不住了！」`,
        );
        await era.printAndWait(
          `${target_name}头一回因后庭攀上绝顶，浑身筛糠般发抖，接连逸出压抑不住的悲鸣。`,
        );
      }
    }
    // CFLAG:227  = 1（变量语义：CFLAG 族，227）
    kojo.首次A绝顶 = 1;
  }

  if ((era.get(`nowex:${target}:3`) || 0) > 0 && kojo.首次B绝顶 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(
        `${maybe_opener('breath', target, 0.15)}「胸口又酸又麻……${heart(1)} 啊、大人……${heart(1)} 有什么涌上来了……唔！${heart(1)}」`,
      );
      await era.printAndWait(`${target_name}头一回因胸部的刺激登上了绝顶。`);
    } else {
      await era.printAndWait(
        `「别、别再揉那里了……胸口酸软得要命，快要站不稳了……啊！」`,
      );
      await era.printAndWait(`${target_name}头一回因胸部的刺激登上了绝顶。`);
    }
    // CFLAG:TARGET:228  = 1（变量语义：CFLAG 族，TARGET:228）
    kojo.首次B绝顶 = 1;
  }

  a_up = train.反感增量 + train.不快增量;
  if (game.train.处女丧失 === 1 && kojo.处女丧失 === 0) {
    if (game.train.主人导致处女丧失 === 1) {
      if (
        era.get(`talent:${target}:76`) === 1 &&
        (a_up < 500 || game.system.反抗刻印回避 === 1)
      ) {
        await era.printAndWait(
          `「${heart(1)} ……主人，${sc()}的初次，可还合您的心意？」`,
        );
        await era.printAndWait(
          `「从今往后，请随时来享用${sc()}这副身子吧。${heart(1)}」`,
        );
        await era.printAndWait(`${target_name}眼波流转，带着几分妖娆依偎到了你的身侧。`);
      } else if (
        era.get(`talent:${target}:85`) === 1 &&
        (a_up < 500 || game.system.反抗刻印回避 === 1)
      ) {
        await era.printAndWait(
          `「能将最珍贵的初次托付给大人您，我并无半点遗憾。${heart(1)}」`,
        );
        await era.printAndWait(`「余生漫长，往后就请大人多多照拂了。${heart(1)}」`);
        await era.printAndWait(
          `${target_name}眉眼弯弯，难得卸下矜持，轻轻靠进了你的怀里。`,
        );
      } else {
        await era.printAndWait(
          `「${sc()}……再也无颜回到故乡了……呜、呜……」`,
        );
        await era.printAndWait(
          `${target_name}抬起衣袖遮住双目，压抑着喉间的哽咽，泪珠断线般滚落下来。`,
        );
      }
    } else {
      if (era.get(`talent:${target}:76`) === 1) {
        await era.printAndWait(`「${heart(1)} 总算……把那层束缚卸掉了呢♪」`);
        await era.printAndWait(
          `「没关系的……今后就请您好好疼爱这副已经熟透的身子吧。${heart(1)}」`,
        );
      } else if (era.get(`talent:${target}:85`) === 1) {
        await era.printAndWait(
          `「明明一直盼着……能亲手把初次交给大人您的……」`,
        );
        await era.printAndWait(`「事到如今还想着这种事……我真是傻得可笑。」`);
      } else {
        await era.printAndWait(
          `「${sc()}……再也无颜回到故乡了……呜、呜……」`,
        );
        await era.printAndWait(
          `${target_name}抬起衣袖遮住双目，压抑着喉间的哽咽，泪珠断线般滚落下来。`,
        );
      }
    }
    // CFLAG:TARGET:229  = 1（变量语义：CFLAG 族，TARGET:229）
    kojo.处女丧失 = 1;
  }

  if (
    (((era.get(`nowex:${target}:0`) || 0) && kojo.首次C绝顶 === 1) ||
      ((era.get(`nowex:${target}:1`) || 0) && kojo.首次V绝顶 === 1) ||
      ((era.get(`nowex:${target}:2`) || 0) && kojo.首次A绝顶 === 1) ||
      ((era.get(`nowex:${target}:3`) || 0) && kojo.首次B绝顶 === 1)) &&
    (era.get(`talent:${target}:190`) === 1 ||
      era.get(`talent:${target}:191`) === 1)
  ) {
    if (kojo.寄生 >= 100) {
      if (rand_n(3) === 0) {
        era.print(`「${heart(1)} 唔……又要生出来了，实在压不住了……${heart(3)}」`);
        await era.printAndWait(
          `「求您别一直盯着……${target_name}这副不成体统的模样。」`,
        );
      } else if (rand_n(2) === 0) {
        era.print(`「不行……小腹又在收缩，要生出来了！${heart(1)}」`);
      } else {
        await era.printAndWait(
          `「请看好了……${target_name}这就把可爱的孩子们生下来。${heart(3)}」`,
        );
      }
    } else if (kojo.寄生 === 75) {
      era.print(`「我的身子，近来总觉得有些古怪……」`);
      await era.printAndWait(
        `「不论生下多少，小腹深处还是空落落的……还想再多产下几枚卵才好。」`,
      );
    } else {
      if (
        era.get(`talent:${target}:190`) === 1 &&
        era.get(`talent:${target}:191`) === 1
      ) {
        // 同一行输出：无后缀 PRINTFORM 链，
        // 是 RAND:2 二选一的插入段，PRINTFORMW 收行（#623）
        const both_holes = rand_n(2) === 0;
        await era.printAndWait(
          `「我这` +
            (both_holes ? `前后两处` : `花穴和后庭`) +
            `都在往外挤，要、要一起生出来了……啊！」`,
        );
      } else if (era.get(`talent:${target}:190`) === 1) {
        if (rand_n(1) === 0) {
          await era.printAndWait(
            `「您这般刺激下去，肚子绷不住了……要生出来了，啊！」`,
          );
        } else {
          await era.printAndWait(`「又要从身体里滑出来了……请、请您看着这样的我吧。${heart(1)}」`);
        }
      } else {
        if (rand_n(2) === 0) {
          await era.printAndWait(
            `「后面撑得发胀……要、要从后庭里生出来了！」`,
          );
        } else {
          await era.printAndWait(
            `「从${target_name}的后庭里……啊、真的滑出来了！」`,
          );
        }
      }
    }
    // CFLAG:TARGET:230 + = 1（变量语义：CFLAG 族，TARGET:230 +）
    kojo.寄生 += 1;
  }
}

async function kojo_message_markcng_3(rand) {
  void rand;
  const target = era_flag.target;
  const target_name = chara_callname(target);
  const sc = () => self_call(target);
  const kojo = chara(target).kojo;

  if (era_flag.assi > 0 && (era_flag.assiplay || era_flag.selectcom == 201)) {
    return 0;
  }

  if (era.get(`tequip:${target}:45`)) {
    return 0;
  }

  if (game.train.失神) {
    return 0;
  }

  if (era.get(`tequip:${target}:89`)) {
    return 0;
  }

  if (era.get(`tequip:${target}:90`)) {
    return 0;
  }

  if (era.get(`talent:${target}:9`) === 1) {
    return 0;
  }

  if (era.get(`tequip:${target}:55`)) {
    return 0;
  }

  if (game.system.苦痛刻印变动 === 3 && kojo.苦痛刻印Lv3 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(
        `「若这是大人的意愿，请尽管在${sc()}身上留下更多印记吧。」`,
      );
    } else {
      await era.printAndWait(`「好痛……实在太疼了……求你停手，我快撑不住了……」`);
    }
    // CFLAG:297  = 1（变量语义：CFLAG 族，297）
    kojo.苦痛刻印Lv3 = 1;
  }

  if (game.system.快乐刻印变动 === 3 && kojo.快乐刻印Lv3 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(
        `${maybe_opener('breath', target, 0.15)}「大人，请饶了我吧……再这样沉溺下去，我怕是再也离不开您了。${heart(1)}」`,
      );
    } else {
      await era.printAndWait(
        `「这般令人头晕目眩的欢愉……我活到今天还是头一回体会。${heart(1)}」`,
      );
    }
    // CFLAG:298  = 1（变量语义：CFLAG 族，298）
    kojo.快乐刻印Lv3 = 1;
  }

  if (game.system.屈服刻印变动 === 3 && kojo.屈服刻印Lv3 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(
        `「${sc()}记住了……往后定当恪守本分，一切听凭大人吩咐。」`,
      );
    } else {
      await era.printAndWait(
        `「不敢了……我绝不会再违逆您半句，请别再罚我了。」`,
      );
    }
    // CFLAG:299  = 1（变量语义：CFLAG 族，299）
    kojo.屈服刻印Lv3 = 1;
  }

  if (game.system.反抗刻印变动 === 3 && kojo.反抗刻印Lv3 === 0) {
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`${target_name}抿紧双唇，一言不发地静静凝视着你。`);
    } else {
      await era.printAndWait(`${target_name}挺直脊背，一言不发地冷冷瞪着你。`);
    }
    // CFLAG:300  = 1（变量语义：CFLAG 族，300）
    kojo.反抗刻印Lv3 = 1;
  }
}

async function self_kojo_k3(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const target_name = chara_callname(target);
  const sc = () => self_call(target);
  const scf = () => self_call_first(target);
  const kojo = chara(target).kojo;
  const cstr2 = era.get(`cstr:${target}:2`) || '';

  const q = 0; // event-aftertrain 尚未把 Q 传入 SELF_KOJO

  if (game.train.初吻与自我口上 === 1) {
    if (q === 1) {
      era.print(
        `「${sc()}……竟然满脑子想着女孩子，做出这等有失体统的事……${heart(1)}」`,
      );
      era.print(
        `尚未散去的燥热仍在${target_name}体内暗暗烧灼。`,
      );
    } else if (q === 2) {
      era.print(
        `「脑海里挥之不去的竟是猎犬的模样……${sc()}真是比畜生还要不知廉耻。${heart(1)}」`,
      );
      era.print(`堕落的快感令${target_name}即便满怀煎熬，指尖也终究停不下来。`);
    } else {
      if (
        era.get(`talent:${target}:76`) &&
        (kojo.调教后自慰 < 4 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.printAndWait(
            `「唔……不管是前面${heart(1)}，还是后面${heart(1)}，都烫得厉害呢……${heart(3)}」`,
          );
        } else if (rand_n(3) === 0) {
          await era.printAndWait(
            `「竟然两只手齐齐用上，把前后两处都弄得湿漉漉的……${sc()}真是越来越不成体统了。${heart(3)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「手指都快分不清该先安抚哪一边了……这般失态，实在难堪……啊！${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「前面也好，后面也好，全在不由自主地收紧……我这副身子竟变成了这样。${heart(3)}」`,
          );
        }
        if (rand_n(4) === 0) {
          await era.printAndWait(
            `${maybe_opener('shoulder', target, 0.15)}「好想再被大人您狠狠贯穿啊……${heart(1)} 唔，单靠自己的手指，怎么也填不满呢。」`,
          );
        } else if (rand_n(3) === 0) {
          await era.printAndWait(
            `「不够……手指实在太细了……${heart(1)} 被您撑满的那份充实，怎么模仿都差了一截。」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「不过被大人抱过几回，身子便死死记住了您的轮廓……真是拿自己没办法。${heart(3)}」`,
          );
        } else {
          await era.printAndWait(
            `「大人，请您再来一回吧……手指已经安抚不了这副身子了。${heart(1)}」`,
          );
        }
        // CFLAG:261  = 4（变量语义：CFLAG 族，261）
        kojo.调教后自慰 = 4;
      } else if (
        era.get(`talent:${target}:85`) &&
        (kojo.调教后自慰 < 3 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.printAndWait(`「还不够……还想再多要一些……${heart(1)}」`);
        } else if (rand_n(3) === 0) {
          await era.printAndWait(
            `「方才大人赐予的欢愉，竟这么快便觉得不够了……${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「小腹深处还留着那股燥热，怎么也散不掉呢……${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「求您……再赐给${sc()}一次那样的拥抱吧……${heart(1)}」`,
          );
        }
        if (rand_n(4) === 0) {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「${heart(1)} 身子发烫得难受……大人……${heart(1)} 请再抱抱我。${heart(3)}」`,
          );
        } else if (rand_n(3) === 0) {
          await era.printAndWait(
            `「大人……${sc()}的指尖此刻正惦记着您呢……唔。${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「不过在心里轻唤了一声您的名讳，身子便自己动情了……真是丢人。${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `「大人此刻在何处呢……啊，${sc()}又忍不住想您了。${heart(3)}」`,
          );
        }
        // CFLAG:261  = 3（变量语义：CFLAG 族，261）
        kojo.调教后自慰 = 3;
      } else if (
        era.get(`abl:${target}:31`) >= 3 &&
        (kojo.调教后自慰 < 2 || game.kojo.口上开关 === 2)
      ) {
        if (rand_n(4) === 0) {
          await era.printAndWait(
            `「${heart(1)} 身子燥热得厉害，手指怎么也停不下来了……${heart(1)}」`,
          );
        } else if (rand_n(3) === 0) {
          await era.printAndWait(
            `「明明方才已经侍奉过了，指尖却还是不肯安分下来……${heart(1)}」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `「我这副身子竟被您调教到了这步田地，单凭手指就能……唔。${heart(1)}」`,
          );
        } else {
          await era.printAndWait(
            `${maybe_opener('cheek', target, 0.15)}「停不下来……${sc()}的身子已经彻底记住了这种滋味呢。${heart(1)}」`,
          );
        }
        // CFLAG:261  = 2（变量语义：CFLAG 族，261）
        kojo.调教后自慰 = 2;
      } else if (kojo.调教后自慰 < 1 || game.kojo.口上开关 === 2) {
        if (rand_n(4) === 0) {
          await era.printAndWait(`「身子又烫又痒……实在难熬！」`);
        } else if (rand_n(3) === 0) {
          await era.printAndWait(
            `「怎么会这样……小腹深处像有小虫在爬，挠得人心烦意乱。」`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(`「大人明明不在跟前，这身子却还这般躁动……唔。」`);
        } else {
          await era.printAndWait(
            `「不行……${sc()}怎么能自己去碰那种私密的地方……」`,
          );
        }
        // CFLAG:261  = 1（变量语义：CFLAG 族，261）
        kojo.调教后自慰 = 1;
      }
    }
  }

  if (game.train.初吻与自我口上 === 2) {
    if (
      era.get(`talent:${target}:76`) &&
      (kojo.百合PLAY < 5 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(4) === 0) {
        await era.printAndWait(
          `「呵呵……女子之间的亲昵，倒也别有一番风味呢。${heart(1)}」`,
        );
      } else if (rand_n(3) === 0) {
        await era.printAndWait(
          `「同为女儿身，契合起来竟比预想的还要令人愉悦。${heart(1)}」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `「她的肌肤滑腻柔软，比起大人的手掌，倒多了几分细腻呢。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `${maybe_opener('shoulder', target, 0.15)}「没想到女孩子动情时的啼声竟这般悦耳，倒真叫人意外。${heart(1)}」`,
        );
      }
      if (rand_n(4) === 0) {
        await era.printAndWait(`「不知待会儿，她又会发出怎样动听的声音呢？」`);
      } else if (rand_n(3) === 0) {
        await era.printAndWait(`「下一次，就换${sc()}来教她如何婉转承欢吧。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `「那姑娘回去之后，怕是也会在夜里偷偷惦记着${sc()}吧。」`,
        );
      } else {
        await era.printAndWait(`「方才那副迷离的神情，真想再多瞧上几回呢，呵呵。」`);
      }
      // CFLAG:262  = 5（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 5;
    } else if (
      era.get(`talent:${target}:85`) &&
      (kojo.百合PLAY < 4 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(4) === 0) {
        await era.printAndWait(
          `「这般失态的声音，本该只留给那位大人的……唔。${heart(1)}」`,
        );
      } else if (rand_n(3) === 0) {
        await era.printAndWait(
          `「这种话、这种声音，我只想在大人耳边说……可身体为什么停不下来。${heart(1)}」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `${maybe_opener('gaze', target, 0.15)}「不行……明明对方是位姑娘，身子却还是这般敏感……啊。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「求您别让她听见……${sc()}实在羞于在旁人面前这般失声。${heart(1)}」`,
        );
      }
      if (rand_n(4) === 0) {
        await era.printAndWait(
          `「明明不想发出声音的……唔、啊，实在憋不住了……${heart(3)}」`,
        );
      } else if (rand_n(3) === 0) {
        await era.printAndWait(
          `「请住手……别让${sc()}在别人面前如此失仪……唔。${heart(3)}」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `「可偏偏为什么……会舒服得叫人腿软呢……啊。${heart(3)}」`,
        );
      } else {
        await era.printAndWait(
          `「大人……${sc()}此刻正被女孩子弄得神魂颠倒……唔。${heart(3)}」`,
        );
      }
      // CFLAG:262  = 4（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 4;
    } else if (
      era.get(`abl:${target}:33`) >= 3 &&
      (kojo.百合PLAY < 3 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(4) === 0) {
        await era.printAndWait(
          `「呵呵……来吧，让我们一同享受这份隐秘的欢愉吧。${heart(1)}」`,
        );
      } else if (rand_n(3) === 0) {
        await era.printAndWait(
          `「来吧，让${sc()}瞧瞧你的手艺究竟如何。${heart(1)}」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `「这种闺阁秘戏，细细品来倒也不算讨厌呢。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「呵呵，既然开了头，便请陪${sc()}尽兴到底吧。${heart(1)}」`,
        );
      }
      // CFLAG:262  = 3（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 3;
    } else if (
      era.get(`abl:${target}:22`) >= 3 &&
      (kojo.百合PLAY < 2 || game.kojo.口上开关 === 2)
    ) {
      if (rand_n(4) === 0) {
        await era.printAndWait(
          `「唔啊……与女子相拥，竟然也会这般令人心悸……${heart(1)}」`,
        );
      } else if (rand_n(3) === 0) {
        await era.printAndWait(`「这种事……${sc()}竟然也会觉得舒服，真是荒唐……唔。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「女儿家之间的缠绵，原来是这等滋味……啊。」`);
      } else {
        await era.printAndWait(
          `「真叫人难以置信……身子竟然反应得这般热烈。${heart(1)}」`,
        );
      }
      // CFLAG:262  = 2（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 2;
    } else if (kojo.百合PLAY < 1 || game.kojo.口上开关 === 2) {
      if (rand_n(4) === 0) {
        await era.printAndWait(
          `「这、这样不妥吧……同为女子，怎么能做这等事呢……」`,
        );
      } else if (rand_n(3) === 0) {
        await era.printAndWait(
          `「${sc()}、${sc()}向来恪守礼法，这般行径实在有违常规……」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「此事……不会传到外人耳中吧？与女子这般亲近，实在太难为情了。」`,
        );
      } else {
        await era.printAndWait(`「奇怪……不过是被她碰了一下，心跳为何这般急促。」`);
      }
      // CFLAG:262  = 1（变量语义：CFLAG 族，262）
      kojo.百合PLAY = 1;
    }
  }

  if (game.train.初吻与自我口上 === 3) {
    if (
      era.get(`talent:${target}:76`) === 1 &&
      (kojo.朝口交 < 4 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `「${heart(1)} 早安，主人……请容我先用唇舌向您请安。${heart(1)}」`,
      );
      await era.printAndWait(
        `「晨间的侍奉尚未结束，${heart(1)} 您尽管安卧着，不必在意。${heart(1)}」`,
      );
      await era.printAndWait(
        `${target_name}眉眼含春，将你的肉棒径直含进了喉咙深处。`,
      );
      if (rand_n(4) === 0) {
        await era.printAndWait(
          `「唔、咕……${heart(1)} 喉咙里全满了，主人……嗯呜……${heart(3)}」`,
        );
      } else if (rand_n(3) === 0) {
        await era.printAndWait(
          `「唔噗……大人今晨的精神还是这般饱满呢……嗯。${heart(3)}」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `「嘴里已经塞得满满当当了……唔、好热。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「深得都快咽不下去了……可还是舍不得松口呢，唔。${heart(3)}」`,
        );
      }
      // CFLAG:263  = 4（变量语义：CFLAG 族，263）
      kojo.朝口交 = 4;
    } else if (
      era.get(`talent:${target}:85`) &&
      (kojo.朝口交 < 3 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `${maybe_opener('breath', target, 0.15)}「${heart(1)} 早安，我最敬爱的大人。${heart(3)}」`,
      );
      await era.printAndWait(
        `「这里就交给${target_name}用唇舌替您清理吧……${heart(1)} 请稍候片刻。${heart(1)}」`,
      );
      await era.printAndWait(`${target_name}动作轻柔地以舌尖仔细舔舐，替你清洁着肉棒。`);
      if (rand_n(4) === 0) {
        await era.printAndWait(
          `「呵呵，若您起了兴致，便请尽管按着${sc()}的头，尽情享用这张嘴吧。${heart(1)}」`,
        );
      } else if (rand_n(3) === 0) {
        await era.printAndWait(
          `「大人的手正抚在${sc()}的发顶呢……请您就这样别拿开。${heart(1)}」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `「舌尖竟自己绕着您打起转来，实在是不听话呢。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「大人的味道，今晨也好好地记在唇齿间了。${heart(3)}」`,
        );
      }
      // CFLAG:263  = 3（变量语义：CFLAG 族，263）
      kojo.朝口交 = 3;
    } else if (
      era.get(`abl:${target}:16`) >= 5 &&
      (kojo.朝口交 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(`「早安，主人。${heart(1)}」`);
      if (rand_n(4) === 0) {
        await era.printAndWait(
          `「${target_name}会用唇舌为您清理干净的，请您稍安勿躁。${heart(1)}」`,
        );
      } else if (rand_n(3) === 0) {
        await era.printAndWait(
          `${maybe_opener('shoulder', target, 0.15)}「请您先别动……${sc()}还有几处尚未擦拭干净呢。${heart(1)}」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「马上就好……请再宽容片刻。」`);
      } else {
        await era.printAndWait(
          `「请大人安心歇着，这里交给${sc()}妥帖侍奉便是。${heart(1)}」`,
        );
      }
      // CFLAG:263  = 2（变量语义：CFLAG 族，263）
      kojo.朝口交 = 2;
    } else if (kojo.朝口交 < 1 || game.kojo.口上开关 === 2) {
      if (rand_n(4) === 0) {
        await era.printAndWait(
          `「失礼了……一时失神，竟不由自主地含住了您的那处……${heart(1)}」`,
        );
      } else if (rand_n(3) === 0) {
        await era.printAndWait(
          `「万分抱歉……${sc()}绝非有意唐突，请您见谅。${heart(1)}」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `「请您恕罪……方才神思恍惚，竟做出了这等冒失之举。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「大清早便做出这般有失体统的事……实在抱歉，请别见怪。${heart(1)}」`,
        );
      }
      // CFLAG:263  = 1（变量语义：CFLAG 族，263）
      kojo.朝口交 = 1;
    }
  }

  if (game.train.初吻与自我口上 === 4) {
    if (
      era.get(`abl:${target}:2`) >= 4 &&
      (kojo.调教后性交 < 2 || game.kojo.口上开关 === 2)
    ) {
      await era.printAndWait(
        `${maybe_opener('breath', target, 0.15)}「身子燥热得怎么也按捺不住……花穴又酸又痒，实在难熬。${heart(1)}」`,
      );
      if (rand_n(4) === 0) {
        await era.printAndWait(`「请您再多疼爱我一些……再深一些，不要留情！」`);
      } else if (rand_n(3) === 0) {
        await era.printAndWait(`「大人，求您了……请再往深处来一些吧。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `「不够，这样还远远不够……请您把${sc()}彻底填满吧。」`,
        );
      } else {
        await era.printAndWait(`「请别停下来……${sc()}还想再承欢一次……啊。」`);
      }
      // CFLAG:264  = 2（变量语义：CFLAG 族，264）
      kojo.调教后性交 = 2;
    } else if (kojo.调教后性交 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(
        `「身子实在静不下来……深处空虚发痒，叫人坐立难安。${heart(1)}」`,
      );
      if (rand_n(4) === 0) {
        await era.printAndWait(`「那个……方便的话，请您再抱我一次好吗？」`);
      } else if (rand_n(3) === 0) {
        await era.printAndWait(
          `${maybe_opener('shoulder', target, 0.15)}「若您不嫌唐突的话……能否请您再拥抱${sc()}片刻？」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `「这般不知羞耻的恳求，本不该由${sc()}说出口的……可我实在忍不住了。」`,
        );
      } else {
        await era.printAndWait(
          `「大人……就当是怜悯${sc()}，请再抱一抱我吧。」`,
        );
      }
      // CFLAG:264  = 1（变量语义：CFLAG 族，264）
      kojo.调教后性交 = 1;
    }
  }

  if (game.train.初吻与自我口上 === 5) {
    if (kojo.夜袭 < 1 || game.kojo.口上开关 === 2) {
      await era.printAndWait(
        `「夜安……${scf()}、${sc()}冒昧造访，是想恳请主人今夜抱抱我。${heart(1)}」`,
      );
      if (rand_n(4) === 0) {
        await era.printAndWait(`「身子燥热难耐，实在辗转难眠，这才厚着脸皮寻了过来。${heart(1)}」`);
      } else if (rand_n(3) === 0) {
        await era.printAndWait(
          `「这绝非${sc()}存心放浪……只是这副身子实在不听管束。${heart(1)}」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `「明明再三告诫自己不可失礼，双脚却还是径直走到了您门前。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「大人……请您千万别取笑${sc()}这副模样。${heart(1)}」`,
        );
      }
      if (rand_n(4) === 0) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「请您垂怜这个不知检点的侍女，赐予一点慈悲吧。${heart(1)}」`,
        );
      } else if (rand_n(3) === 0) {
        await era.printAndWait(
          `「竟能说出这等毫无体面的话来……请您权当没有听见吧。${heart(1)}」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `「今夜……就请把${sc()}当作一个不知廉耻的女人来对待吧。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「哪怕会被您轻看也无妨……只求大人今夜能抱紧我。${heart(1)}」`,
        );
      }
      // CFLAG:265  = 1（变量语义：CFLAG 族，265）
      kojo.夜袭 = 1;
    }
  }

  if (game.train.初吻与自我口上 === 6) {
    if (era.get(`talent:${target}:136`)) {
      await era.printAndWait(
        `直到被告知即将转卖的那一刻，${target_name}仍与她的「夫君」忘我地交缠在一起。`,
      );
      await era.printAndWait(`「承蒙您赐教，令${sc()}领略了如此美妙的兽爱天地，感激不尽。」`);
      await era.printAndWait(
        `${target_name}与她的爱侣一同爬进铁笼，伏下身来，规规矩矩地向你行了最后一礼。`,
      );
    } else if (
      era.get(`talent:${target}:85`) &&
      ((era.get(`mark:${target}:3`) || 0) < 3)
    ) {
      if (era.get(`talent:${target}:314`) === 1) {
        await era.printAndWait(
          `听闻自己将被卖掉，${target_name}瞳孔骤缩，整个人僵在了原地。`,
        );
        await era.printAndWait(`看她的神情，似乎一时还没能消化这番话的意思。`);
        await era.printAndWait(
          `无奈之下你只好将事实又说了一遍，${target_name}这才失声痛哭起来。`,
        );
        era.print(`………………`);
        await era.printAndWait(`你示意护卫魔物上前将${target_name}牢牢按住。`);
        await era.printAndWait(
          `随后，你在${target_name}引以为傲的那对修长耳廓上，亲手钉上了用于拍卖编号的铁环。`,
        );
        await era.printAndWait(
          `耳环扣合的刹那，${target_name}像是彻底断了念想，骤然安静了下来。`,
        );
      } else if (
        era.get(`talent:${target}:210`) ||
        era.get(`talent:${target}:211`)
      ) {
        await era.printAndWait(
          `「怎会如此……我明明已经做好觉悟，愿作为魔王大人的左右手侍奉终生……」`,
        );
        await era.printAndWait(
          `「不可能……那份誓约，那枚授勋，在您眼里究竟算什么？」`,
        );
        await era.printAndWait(
          `已然泣不成声的${target_name}被奴隶商人粗暴地拽起了手腕。`,
        );
        await era.printAndWait(`也不知${target_name}这副模样，还要哭上多久。`);
      } else {
        await era.printAndWait(`「您在说笑吧……求您告诉我，这只是个玩笑……」`);
        await era.printAndWait(
          `你下令让魔物架起${target_name}，将她带到了门外的马车旁。`,
        );
        await era.printAndWait(`「不要！请住手……您怎么能这样对我！」`);
        await era.printAndWait(
          `「${scf()}、${sc()}只想一直留在大人身边啊……求您收回成命！」`,
        );
      }
    } else if (era.get(`mark:${target}:3`) === 3) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「今日之辱，我必铭记于心……哪怕化作厉鬼，我也绝不会放过你！」`);
    } else if (era.get(`talent:${target}:76`)) {
      if (era.get(`talent:${target}:314`) === 7) {
        await era.printAndWait(
          `「无妨……事到如今，我对这副已然堕落的身子并无半分怨言。」`,
        );
        await era.printAndWait(
          `「只是想到往后再难得见大人，心里难免有些落寞……能请您再匀我片刻光阴吗？」`,
        );
        await era.printAndWait(`${target_name}上前紧紧抱住你，献上了一个绵长而深切的吻。`);
        await era.printAndWait(`「呵呵，就此别过了。魔王大人，万望珍重。」`);
      } else {
        await era.printAndWait(
          `「主人的滋味……我本还想再多品尝些时日的。${heart(1)}」`,
        );
        await era.printAndWait(`「这么快便要道别，着实令人舍不得呢。${heart(1)}」`);
        await era.printAndWait(
          `「说句真心话，待在您身边的这段日子，我过得相当快活。」`,
        );
      }
    } else {
      await era.printAndWait(`「${sc()}往后的命运……究竟会落到何处呢。」`);
    }
    era.print('');
    if (era.get(`talent:${target}:122`) !== 1) {
      await sell_maturo_k0(target, { rand }); // CALL SELL_MATURO_K0
    }
  }

  if (game.train.初吻与自我口上 === 11) {
    if (kojo.妊娠发觉 === 0) {
      if (era.get(`talent:${target}:9`) === 1) {
        await era.printAndWait(
          `${maybe_opener('cheek', target, 0.15)}「为什么？为什么我的肚子会鼓起这么大一块？真有趣呀……」`,
        );
        await era.printAndWait(`${target_name}捂着小腹，失常地大笑起来。`);
      } else if (
        era.get(`talent:${target}:85`) &&
        chara(target).event.妊娠相手 === 1
      ) {
        await era.printAndWait(
          `「这可真是叫人措手不及……那位大人的骨肉，竟真的落在了我腹中。${heart(1)}」`,
        );
        await era.printAndWait(`「我原本都快不抱指望了……谢谢您，大人。」`);
      } else if (chara(target).event.妊娠相手 === 2) {
        await era.printAndWait(
          `「怎么会……${scf()}、${sc()}竟然怀上了身孕……此事必须立刻向主人禀明才行。」`,
        );
        await era.printAndWait(`「算算时日，这孩子莫非是……${cstr2}的？」`);

        await era.printAndWait(
          `${target_name}似乎对腹中孩子的生父已有几分眉目。`,
        );
      } else if (chara(target).event.妊娠相手 === 3) {
        await era.printAndWait(
          `「怎么会……${scf()}、${sc()}竟然怀上了身孕……此事必须立刻向主人禀明才行。」`,
        );
        await era.printAndWait(`「算算时日，这孩子莫非是……${cstr2}的？」`);
        await era.printAndWait(
          `${target_name}似乎对腹中孩子的生父已有几分眉目。`,
        );
      } else if (chara(target).event.妊娠相手 === 5) {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(`「腹中竟怀上了可爱的犬儿，这可真是莫大的福分呢♪」`);
        } else {
          await era.printAndWait(
            `「不可能……${sc()}怎么会怀上那头野狗的孽种……这不是真的！」`,
          );
        }
      } else if (chara(target).event.妊娠相手 === 7) {
        await era.printAndWait(
          `「${scf()}、${sc()}竟怀上了狂王的骨肉……怎么会落到这步田地！」`,
        );
      } else {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「怎么会……${scf()}、${sc()}竟然有孕在身了……该如何向主人交代才好。」`,
        );
        await era.printAndWait(`「究竟该怎么开口……我的心乱作一团。」`);
      }
      // CFLAG:271  = 1（变量语义：CFLAG 族，271）
      kojo.妊娠发觉 = 1;
    } else {
      if (era.get(`talent:${target}:9`) === 1) {
        await era.printAndWait(
          `「又鼓起来了……为什么肚子总是会变大呢？呵呵呵……」`,
        );
        await era.printAndWait(`${target_name}眼神空洞，发狂般笑出了声。`);
      } else if (
        era.get(`talent:${target}:85`) &&
        chara(target).event.妊娠相手 === 1
      ) {
        await era.printAndWait(
          `「您瞧，我又怀上大人的孩子了……真是喜出望外呢。${heart(1)}」`,
        );
        await era.printAndWait(`「定会好好养胎，平平安安地将这孩子生下来。」`);
      } else if (chara(target).event.妊娠相手 === 2) {
        await era.printAndWait(
          `「竟然又有身孕了……${scf()}、${sc()}得尽快如实向主人禀报。」`,
        );
        await era.printAndWait(`「这一次，多半也是${cstr2}的孩子吧……」`);
        await era.printAndWait(
          `${target_name}低垂眼帘，显然已经猜到孩子生父的身份。`,
        );
      } else if (chara(target).event.妊娠相手 === 3) {
        await era.printAndWait(
          `「竟然又有身孕了……${scf()}、${sc()}得尽快如实向主人禀报。」`,
        );
        await era.printAndWait(`「这一次，多半也是${cstr2}的孩子吧……」`);
        await era.printAndWait(
          `${target_name}低垂眼帘，显然已经猜到孩子生父的身份。`,
        );
      } else if (chara(target).event.妊娠相手 === 5) {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(`「又怀上了可爱的犬儿呢，真期待它们降生的那一天♪」`);
        } else {
          await era.printAndWait(
            `${maybe_opener('breath', target, 0.15)}「竟然又怀上了野狗的种……${sc()}这辈子算是彻底毁了……」`,
          );
        }
      } else if (chara(target).event.妊娠相手 === 7) {
        await era.printAndWait(
          `「又怀上了狂王的孩子……${scf()}、${sc()}实在无颜见人了。」`,
        );
      } else {
        await era.printAndWait(
          `「竟又有了身孕……${scf()}、${sc()}必须向主人仔细说明清楚。」`,
        );
        await era.printAndWait(`「只是这番话，究竟该如何启齿才好呢……」`);
      }
      // CFLAG:271  = 1（变量语义：CFLAG 族，271）
      kojo.妊娠发觉 = 1;
    }
  }

  if (game.train.初吻与自我口上 === 12) {
    if (kojo.生产 === 0) {
      if (era.get(`talent:${target}:9`) === 1) {
        await era.printAndWait(
          `「有什么正往外钻呢……要出来了，哈哈哈，真好玩呀！」`,
        );
      } else if (
        era.get(`talent:${target}:85`) &&
        chara(target).event.妊娠相手 === 1
      ) {
        await era.printAndWait(
          `「果然和${sc()}梦里一样可爱……眉眼与大人您简直一模一样。${heart(1)}」`,
        );
      } else if (chara(target).event.妊娠相手 === 2) {
        await era.printAndWait(`「${sc()}的孩子就要降生了……请别慌，稳住呼吸。」`);
      } else if (chara(target).event.妊娠相手 === 3) {
        await era.printAndWait(`「${sc()}的孩子就要降生了……请别慌，稳住呼吸。」`);
      } else if (chara(target).event.妊娠相手 === 5) {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(`「要生了呢，我可爱的犬儿们，快出来吧♪」`);
        } else {
          await era.printAndWait(`「哪怕是这样的孩子，也是${sc()}十月怀胎生下的骨肉……」`);
        }
      } else if (chara(target).event.妊娠相手 === 7) {
        await era.printAndWait(`「狂王的孩子要降生了……事已至此，也只能咬牙撑过去了。」`);
      } else {
        await era.printAndWait(`「${sc()}的孩子就要落地了……愿一切平安顺遂。」`);
      }
      // CFLAG:272  = 1（变量语义：CFLAG 族，272）
      kojo.生产 = 1;
    } else {
      if (era.get(`talent:${target}:9`) === 1) {
        await era.printAndWait(
          `「又有什么要钻出来了……呵呵，哈哈哈哈，停不下来呢！」`,
        );
      } else if (
        era.get(`talent:${target}:85`) &&
        chara(target).event.妊娠相手 === 1
      ) {
        await era.printAndWait(
          `「又添了一个小宝贝……您瞧，这孩子也像极了大人呢。${heart(1)}」`,
        );
      } else if (chara(target).event.妊娠相手 === 2) {
        await era.printAndWait(`「${sc()}的孩子又要出生了……这一回，我定能撑得更体面些。」`);
      } else if (chara(target).event.妊娠相手 === 3) {
        await era.printAndWait(`「${sc()}的孩子又要出生了……这一回，我定能撑得更体面些。」`);
      } else if (chara(target).event.妊娠相手 === 5) {
        if (era.get(`talent:${target}:136`) === 1) {
          await era.printAndWait(`「新一批可爱的犬儿也要降生了呢，真热闹呀♪」`);
        } else {
          await era.printAndWait(`「又是一场煎熬……${sc()}咬紧牙关便是。」`);
        }
      } else if (chara(target).event.妊娠相手 === 7) {
        await era.printAndWait(`「又是狂王的骨肉……罢了，先平安生下来再说吧。」`);
      } else {
        await era.printAndWait(`「${sc()}的孩子又要降生了……请大家搭把手吧。」`);
      }
      // CFLAG:272  = 1（变量语义：CFLAG 族，272）
      kojo.生产 = 1;
    }
  }

  if (game.train.初吻与自我口上 === 13) {
    if (era.get(`talent:${target}:85`) || era.get(`talent:${target}:76`)) {
      if (era.get(`talent:${target}:153`)) {
        await era.printAndWait(`「算着日子快要临盆了，大人也请满怀期待吧♪」`);
        if (rand_n(4) === 0) {
          await era.printAndWait(`${target_name}轻手轻脚地抚着临近分娩的隆起小腹。`);
        } else if (rand_n(3) === 0) {
          await era.printAndWait(
            `${target_name}小心翼翼地托着圆润的肚子，脸上浮现出难以言喻的骄傲。`,
          );
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `${target_name}俯低身子，轻声细语地与腹中孩儿说着话。`,
          );
        } else {
          await era.printAndWait(
            `${target_name}轻抚着小腹，含笑悄悄瞥了你一眼。`,
          );
        }
      } else if (era.get(`talent:${target}:154`)) {
        await era.printAndWait(`「我心爱的小宝贝，真是抱在怀里怎么也看不够呢。」`);
        if (rand_n(3) === 0) {
          await era.printAndWait(`${target_name}端坐着，将襁褓中的幼童稳稳搂在怀里。`);
        } else if (rand_n(2) === 0) {
          await era.printAndWait(
            `${target_name}把孩子揽得极紧，生怕旁人将这宝贝抢走似的。`,
          );
        } else {
          await era.printAndWait(
            `${target_name}垂眸望着怀里的孩子，眉眼间流露出前所未见的柔和。`,
          );
        }
      }
    }
    // CFLAG:273  = 1（变量语义：CFLAG 族，273）
    kojo.育儿室 = 1;
  }

  if (game.train.初吻与自我口上 === 14) {
    if (era.get(`talent:${target}:85`) || era.get(`talent:${target}:76`)) {
      if (rand_n(4) === 0) {
        await era.printAndWait(
          `「呜……孩子已经长大了吗，为何这么快就要离开${sc()}身边……」`,
        );
      } else if (rand_n(3) === 0) {
        await era.printAndWait(
          `「明明是${sc()}含辛茹苦带大的孩子，可既然到了自立之日，也只能放手了……」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「眼泪怎么止不住了……${sc()}明明还没抱够呢。」`);
      } else {
        await era.printAndWait(
          `「真想再把这孩子留在身边多照看几日……大人，请别笑话我失态。」`,
        );
      }
      if (rand_n(3) === 0) {
        await era.printAndWait(`「大人，${sc()}的臂弯里，至今还记着那孩子的分量呢。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `「连名字都还没唤够，转眼便到了道别的时候。」`,
        );
      } else {
        await era.printAndWait(`「这间屋子空下来了……可处处都还留着那孩子的影子。」`);
      }
    }
    // CFLAG:274  = 1（变量语义：CFLAG 族，274）
    kojo.亲离 = 1;
  }

  // 寿命延长（TFLAG:13 = 15）：唯一真调用点 page-shop-labo.js:1550
  // （买寿命后 CALL SELF_KOJO）。此前 22 份全都没有接，K3 同样静默。
  if (game.train.初吻与自我口上 === 15) {
    if (era.get(`talent:${target}:85`)) {
      if (rand_n(3) === 0) {
        await era.printAndWait(
          `「如此一来，便能多陪在大人身侧一些光阴了呢。${heart(1)}」`,
        );
      } else if (rand_n(2) === 0) {
        await era.printAndWait(
          `「竟将如此贵重的勋章用在了${sc()}身上……大人这般厚爱，实在令人受宠若惊。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `${maybe_opener('lashes', target, 0.15)}「这份恩情重若山岳，${sc()}往后该如何报答才好呢……」`,
        );
      }
    } else if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「呵呵，看来这副身子还能再侍奉大人许多年呢，请您慢慢享用吧。」`,
        );
      } else {
        await era.printAndWait(
          `「活得越久，便越是贪恋大人的怀抱，怕是再也脱不了身了。」`,
        );
      }
    } else {
      await era.printAndWait(
        `「寿命竟被延长了……像${sc()}如今这副光景，还要活上这么久吗。」`,
      );
    }
  }

  if (game.train.初吻与自我口上 === 999) {
    if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「大人……临到终点仍能常伴您左右，此生已足够荣幸了。${heart(1)}」`);
      } else {
        await era.printAndWait(`「我这副残躯，直到最后一刻，也依然归大人您所有呢。」`);
      }
    } else {
      await era.printAndWait(`「一切都将在此画上句点……抱歉，我的双腿实在支撑不住了。」`);
    }
  }

  if (game.train.初吻与自我口上 === 998) {
    if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「总算可以不必再强撑仪态了……请容我暂且闭目歇息片刻吧。${heart(1)}」`);
      } else {
        await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「大人……就一会儿，请容${sc()}靠在您肩头缓一缓。」`);
      }
    } else {
      await era.printAndWait(`「怎么回事……四肢全使不上力气了，眼前一片漆黑……」`);
    }
  }

  // TFLAG:13  = 0（变量语义：TFLAG 族，13）
  game.train.初吻与自我口上 = 0;

  return 0;
}

async function dungeon_ryouzyoku_k3(rand) {
  void rand;
  const target = era_flag.target;
  const sc = () => self_call(target);
  const scf = () => self_call_first(target);

  if (era.get(`talent:${target}:0`) === 1) {
    await era.printAndWait(`「${sc()}守了这么多年的清白……怎么会这样，绝不可能！」`);

    if (
      era.get(`talent:${target}:21`) === 1 ||
      era.get(`talent:${target}:22`) === 1
    ) {
      await era.printAndWait(`「到此为止了吗……一切都结束了。」`);

      return 0;
    } else if (
      era.get(`talent:${target}:17`) === 1 ||
      era.get(`talent:${target}:31`) === 1 ||
      era.get(`talent:${target}:36`) === 1
    ) {
      await era.printAndWait(
        `「用${sc()}身上的哪一处都好，只求你们饶我一条性命！」`,
      );

      if (
        era.get(`talent:${target}:106`) === 1 ||
        era.get(`exp:${target}:1`) > 0
      ) {
        await era.printAndWait(
          `「比起前面，后庭会更让你们满意的……请用那里吧！」`,
        );
      }

      if (era.get(`exp:${target}:22`) > 0) {
        await era.printAndWait(
          `「我会用嘴好好侍奉各位的……求你们手下留情，饶过${sc()}吧！」`,
        );
      }
    } else if (
      era.get(`talent:${target}:11`) === 1 ||
      era.get(`talent:${target}:12`) === 1 ||
      era.get(`talent:${target}:15`) === 1 ||
      era.get(`talent:${target}:30`) === 1 ||
      era.get(`talent:${target}:34`) === 1
    ) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「哼，区区一层薄薄的膜，休想折损女子的半分价值！」`);
    } else if (
      era.get(`talent:${target}:10`) === 1 ||
      era.get(`talent:${target}:26`) === 1
    ) {
      await era.printAndWait(`「早知会落得如此下场，当初倒不如早些舍了这清白之身……」`);
    } else {
      await era.printAndWait(`「放肆！你们可知${scf()}、${sc()}究竟是何人？！」`);
    }
  } else {
    await era.printAndWait(`「住手，放开我！${'\u3000'}${sc()}绝不容许这般粗暴的冒犯！」`);

    if (
      era.get(`talent:${target}:21`) === 1 ||
      era.get(`talent:${target}:22`) === 1
    ) {
      await era.printAndWait(`「这定是一场荒诞的噩梦……很快就会醒来的。」`);

      return 0;
    } else if (
      era.get(`talent:${target}:17`) === 1 ||
      era.get(`talent:${target}:31`) === 1 ||
      era.get(`talent:${target}:36`) === 1
    ) {
      await era.printAndWait(
        `「这副身子任由你们处置便是……只求留${sc()}一条生路！」`,
      );

      if (
        era.get(`talent:${target}:106`) === 1 ||
        era.get(`exp:${target}:1`) > 0
      ) {
        await era.printAndWait(
          `「${sc()}的后庭同样可以供各位使用，定会侍奉周全的……」`,
        );
      }

      if (era.get(`exp:${target}:22`) > 0) {
        await era.printAndWait(
          `「不论多少回，我都愿意用嘴侍奉！${'\u3000'}求你们饶过${sc()}的性命！」`,
        );
      }
    } else if (
      era.get(`talent:${target}:11`) === 1 ||
      era.get(`talent:${target}:12`) === 1 ||
      era.get(`talent:${target}:15`) === 1 ||
      era.get(`talent:${target}:30`) === 1 ||
      era.get(`talent:${target}:34`) === 1
    ) {
      await era.printAndWait(
        `${maybe_opener('profile', target, 0.15)}「真不巧，你们惦记的清白我早已不在乎了，真是令各位失望呢。」`,
      );
    } else if (
      era.get(`talent:${target}:10`) === 1 ||
      era.get(`talent:${target}:26`) === 1
    ) {
      await era.printAndWait(`「别碰我！${'\u3000'}干脆一刀杀了${sc()}吧！」`);
    } else {
      await era.printAndWait(`「竟敢令${sc()}蒙受如此奇耻大辱……我绝不会轻饶你们！」`);
    }
  }

  return 0;
}

async function dungeon_ryouzyoku_after_k3(rand) {
  void rand;
  const target = era_flag.target;

  if (era.get(`talent:${target}:0`) === 1) {
    await era.printAndWait(`「万幸……最要紧的地方总算保住了。」`);

    if (
      era.get(`talent:${target}:21`) === 1 ||
      era.get(`talent:${target}:22`) === 1
    ) {
      await era.printAndWait(`「只要人还活着，便还有转机。」`);

      return 0;
    }

    if (era.get(`exp:${target}:1`) > 20) {
      await era.printAndWait(`「后庭火辣辣地发痛……连坐都坐不稳了。」`);
      await era.printAndWait(`「呜……胃里翻江倒海得难受。」`);
    }

    if (era.get(`exp:${target}:22`) > 20) {
      await era.printAndWait(`「喉咙又肿又涩，已经数不清被迫含下过多少次了……呜。」`);
    }

    if (era.get(`exp:${target}:20`) > 20) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「何等残忍的行径……简直令人发指。」`);
    }
  } else {
    await era.printAndWait(`「总算……熬过去了吗？」`);

    if (
      era.get(`talent:${target}:21`) === 1 ||
      era.get(`talent:${target}:22`) === 1
    ) {
      await era.printAndWait(`（累极了……此刻什么都不愿再去想。）`);

      return 0;
    }

    if (era.get(`exp:${target}:0`) > 20) {
      await era.printAndWait(`「任凭你们这般反复践踏，也休想让我低头。」`);
      await era.printAndWait(`「这种耻辱……我定会牢牢记在心底。」`);
    }

    if (era.get(`exp:${target}:1`) > 20) {
      await era.printAndWait(`「后庭撕裂般地疼……实在难以忍受。」`);
      await era.printAndWait(`「求你们……快些停手吧。」`);
    }

    if (era.get(`exp:${target}:22`) > 20) {
      await era.printAndWait(`「呕……竟逼我用唇舌去侍奉那种污秽之物……」`);
    }

    if (era.get(`exp:${target}:20`) > 20) {
      await era.printAndWait(`「别再过来……别再玷污我的身子了。」`);
    }
  }
}

async function benki_koujo_k3(rand) {
  void rand;
  const a = era_flag.target;
  const target_name = chara_callname(a);

  if (game.train.肉便器行动 === 0) {
    if (game.dungeon.肉便器常识改写 === 1) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「呵呵，各位何必这般吃惊？这不过是再寻常不过的礼数罢了♪」`);
      await era.printAndWait(
        `「『即便是面对卑微的贱民，亦当献上最周全的侍奉』，这在${self_call(a)}家中可是『理所当然』的家规呢。」`,
      );
      await era.printAndWait(
        `「来吧，请将您那粗鄙的物什递到${self_call(a)}唇边吧♪ 莫要客气，快些。${heart(1)}」`,
      );
    } else if (era.get(`talent:${a}:76`) === 1) {
      await era.printAndWait(`「请各位莫要拘束，${self_call(a)}定会用这张嘴献上最妥帖的侍奉。${heart(1)}」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「如此一来，我这张嘴便成了慰劳各位的专用器皿呢。${heart(1)}」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「请再多赐予一些吧，连这般粗重的气味，我也早已学会细细品尝了。${heart(1)}」`);
    } else {
      await era.printAndWait(`「这股腥臭实在熏人……呜，求你们行行好，快些结束吧。」`);
    }
  } else if (game.train.肉便器行动 === 1) {
    if (game.dungeon.肉便器常识改写 === 1) {
      await era.printAndWait(
        `${maybe_opener('lashes', target, 0.15)}「说我受了魔王大人的催眠？真是失礼，这分明是${self_call(a)}『心甘情愿』的。」`,
      );
      await era.printAndWait(
        `「能够『如愿成为专供女子享用的便器』，对${self_call(a)}而言实乃无上『幸事』呢♪」`,
      );
      await era.printAndWait(
        `「细想起来，比起男子的粗鲁，果然还是与姑娘们亲近最令人舒心。${heart(1)}」`,
      );
    } else if (era.get(`talent:${a}:76`) === 1) {
      await era.printAndWait(`「女孩子的滋味果然细腻得多……请您再多疼爱我一会儿吧。${heart(3)}」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「竟能蒙您这位姑娘垂青，实在令我感激不尽。${heart(1)}」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「论起侍奉女子的手法，我自问绝不逊色于任何人……请您放宽心交给我吧。${heart(1)}」`);
    } else {
      await era.printAndWait(`「被同为女子的客人这般折辱，实在太过不成体统了……」`);
    }
  } else if (game.train.肉便器行动 === 2) {
    if (game.dungeon.肉便器常识改写 === 1) {
      await era.printAndWait(
        `「像${self_call(a)}这般『卑贱的雌兽』，唯有『供野兽尽情享用』，方能体现这副身子的价值。」`,
      );
      await era.printAndWait(
        `${maybe_opener('cheek', target, 0.15)}「对身为便器的${self_call(a)}而言，这本就是『分内之事』，更是莫大的『福分』呢。${heart(1)}」`,
      );
      await era.printAndWait(
        `「魔王大人竟一眼看穿了${self_call(a)}偏爱『被野兽从身后狠狠贯穿』的癖好，当真体贴入微♪」`,
      );
    } else if (era.get(`talent:${a}:76`) === 1) {
      await era.printAndWait(`「这般沉重而野蛮的充实感……今后也请用它来尽情填满我吧。${heart(1)}」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「这股浓烈的野兽气味，如今闻着竟叫人腿软，怕是再也戒不掉了。${heart(1)}」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「来吧，莫要迟疑，能将我彻底填满的也唯有你们了。${heart(3)}」`);
    } else {
      await era.printAndWait(`「滚开，畜生！别顶到那么深的地方……呜！」`);
    }
  } else if (game.train.肉便器行动 === 3) {
    if (game.dungeon.肉便器常识改写 === 1) {
      await era.printAndWait(
        `「常识改写？您在说什么胡话呢？随意取用便器${self_call(a)}的身子，岂非『天经地义』？」`,
      );
      await era.printAndWait(
        `「${self_call(a)}这副身子本就是供众人共享的『公物』♪ 无论前面还是后面，皆请各位尽情享用。」`,
      );
      await era.printAndWait(
        `「今日能得这许多贵客光顾，${self_call(a)}实在『荣幸之至』。${heart(1)}」`,
      );
    } else if (era.get(`talent:${a}:76`) === 1) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「前后两处都被塞得满满当当……这便是被物尽其用的荣耀吧。${heart(1)}」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「身子被填得这般充实，连分神去想旁事的余地都没有了呢。${heart(1)}」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「请便吧，前后两处皆归大人所有，您想如何享用都可以。${heart(3)}」`);
    } else {
      await era.printAndWait(`「两处一同撑开实在太难受了……求你们放过我吧！」`);
    }
  } else if (game.train.肉便器行动 === 4) {
    if (game.dungeon.肉便器常识改写 === 1) {
      await era.printAndWait(
        `「${self_call(a)}的身子，尤其是这处花穴，本就是供众人取用的『公物』，请尽管随意使用。${heart(1)}」`,
      );
      await era.printAndWait(
        `「常识改写？阁下真爱说笑，${self_call(a)}可『从未受过魔王大人的催眠』哟。」`,
      );
      await era.printAndWait(
        `「今日承蒙这许多客人垂青，${self_call(a)}深感『欢喜』。${heart(1)}」`,
      );
    } else if (era.get(`talent:${a}:76`) === 1) {
      await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「原来这处花穴生来便是为了这般侍奉众人的……我如今总算领悟了。${heart(1)}」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「里面滚烫得厉害……请您莫要客气，再往深处顶进来吧。${heart(1)}」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「请将这里当作您自家的后园，尽兴取用便是。${heart(3)}」`);
    } else {
      await era.printAndWait(`「接连被这么多人侵犯……我这副身子究竟被糟蹋成什么样子了……」`);
    }
  } else if (game.train.肉便器行动 === 5) {
    if (game.dungeon.肉便器常识改写 === 1) {
      await era.printAndWait(
        `「${self_call(a)}的身子，尤其是这处后庭，本就是供众人取用的『公物』，请尽管随意使用。${heart(1)}」`,
      );
      await era.printAndWait(
        `「常识改写？阁下真爱说笑，${self_call(a)}可『从未受过魔王大人的催眠』哟。」`,
      );
      await era.printAndWait(
        `「今日承蒙这许多客人垂青，${self_call(a)}深感『欢喜』。${heart(1)}」`,
      );
    } else if (era.get(`talent:${a}:76`) === 1) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「连后庭都被调教得如此顺服，全仰赖大人平日里的悉心栽培呢。${heart(1)}」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`「居然连后面都能这般妥帖地吞纳下去，连我自己都觉着不可思议。${heart(1)}」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「请随意享用后庭吧，这里早已习惯客人们的造访了。${heart(3)}」`);
    } else {
      await era.printAndWait(`「求你们别碰那种地方……实在太过屈辱了！」`);
    }
  } else if (game.train.肉便器行动 === 6) {
    if (game.dungeon.肉便器常识改写 === 1) {
      // 「请」、对象名与收尾三行同属一行输出（与 K0 四处同型）；名字按 #599
      // 用插值接在 CALL 的位置，拼接基准让前缀行也进锁 B/D
      const player_name_benki =
        require('#/system/train/benki').benki_player_name();
      await era.printAndWait(
        `「恳请${player_name_benki}大人垂怜，用您的阳具向${self_call(a)}的唇舌赐下一点『施舍』吧。${heart(1)}」`,
      );

      await era.printAndWait(
        `「常识改写？您可别开玩笑了，${self_call(a)}向来『以贪恋男根闻名』，这谁人不知呢？」`,
      );
      await era.printAndWait(
        `「这正是唯有沦为便器的${self_call(a)}方能胜任的差事，也是最契合${self_call(a)}的『本职』呢♪」`,
      );
    } else if (era.get(`talent:${a}:76`) === 1) {
      await era.printAndWait(`「唔、咕……这般侍奉我早已驾轻就熟，请您舒舒服服地享用便是。${heart(1)}」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「唔……大人赐下的浓浆，我一滴不漏全都咽下去了呢。${heart(1)}」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「请您尽管释放在深处吧，这张嘴本就是为此而生的。${heart(3)}」`);
    } else {
      await era.printAndWait(`「好腥、好苦……求你们别再往我脸上弄脏了！」`);
    }
  } else if (game.train.肉便器行动 === 7) {
    if (game.dungeon.肉便器常识改写 === 1) {
      await era.printAndWait(
        `「水晶球前的各位观众，请听一言：${target_name}早已不再是昔日的勇者了。」`,
      );
      await era.printAndWait(
        `「${self_call(a)}已彻底臣服于伟大的魔王大人麾下，从身到心都接受了彻头彻尾的调教。」`,
      );
      await era.printAndWait(
        `「就在方才，我终于如愿成了贪恋野兽宠幸的专用便器。${heart(1)}」`,
      );
      await era.printAndWait(
        `「${self_call(a)}的人生虽已偏离旧轨，但只要能终日与野兽交欢，便已别无所求。${heart(1)}」`,
      );
    } else if (era.get(`talent:${a}:76`) === 1) {
      await era.printAndWait(`「各位贵客，请睁大眼睛瞧清楚，看看我是如何在野兽身下彻底失态的吧。${heart(1)}」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「竟在众目睽睽之下被这般贯穿……这份耻辱，我全数收下了。${heart(1)}」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「请诸位再多看几眼吧，我这副狼狈承欢的模样，可是千金难买的景致呢。${heart(3)}」`);
    } else {
      await era.printAndWait(`「被这么多人围观……实在太丢脸了，求你们快把水晶球关掉！」`);
    }
  } else if (game.train.肉便器行动 === 9) {
    if (game.dungeon.肉便器常识改写 === 1) {
      await era.printAndWait(
        `「水晶球前的各位观众，请听一言：${target_name}早已不再是昔日的勇者了。」`,
      );
      await era.printAndWait(
        `「${self_call(a)}已彻底败给伟大的魔王大人，心甘情愿地成了供人驱使的便器。」`,
      );
      await era.printAndWait(
        `「就在不久前，我终于领悟了在野外不着寸缕、任人观赏的乐趣。${heart(1)}」`,
      );
      await era.printAndWait(
        `「${self_call(a)}往后的人生都将赤身裸体地度过，于我而言并无半点不妥。${heart(1)}」`,
      );
    } else if (era.get(`talent:${a}:76`) === 1) {
      await era.printAndWait(`「在室外褪尽衣衫，竟会令人如此心潮澎湃……真是奇妙。${heart(1)}」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「凉风拂过光裸的肌肤，身子反倒烧得更烫了呢。${heart(1)}」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「诸位请尽管欣赏吧，这般坦诚相见的景致，平日里可是难得一见的。${heart(3)}」`);
    } else {
      await era.printAndWait(`「太羞耻了……请你们别再用那种视线打量我的身子了！」`);
    }
  } else if (game.train.肉便器行动 === 12) {
    if (game.dungeon.肉便器常识改写 === 1) {
      await era.printAndWait(
        `「水晶球前的各位观众，请听一言：${target_name}早已不再是昔日的勇者了。」`,
      );
      await era.printAndWait(
        `「${self_call(a)}已彻底拜倒在伟大的魔王大人脚下，这副身子也被开发得纤毫毕现。」`,
      );
      await era.printAndWait(
        `「如今的我，不过是个沉迷于当众自慰的不知廉耻之徒罢了。${heart(1)}」`,
      );
      await era.printAndWait(
        `「请各位务必细细观赏，看看卑微的${self_call(a)}是如何忘情取悦自己的吧。${heart(1)}」`,
      );
    } else if (era.get(`talent:${a}:76`) === 1) {
      await era.printAndWait(`「指尖根本停不下来……各位，请好好看着我这副失态的模样吧。${heart(1)}」`);
    } else if (era.get(`talent:${a}:85`)) {
      await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「明知有无数双眼睛正盯着这里，心底却偏偏泛起一阵欢喜呢。${heart(1)}」`);
    } else if (era.get(`abl:${a}:16`) >= 5) {
      await era.printAndWait(`「请诸位多瞧上几眼吧，这般私密的闺房春色，寻常人可无福消受呢。${heart(3)}」`);
    } else {
      await era.printAndWait(`「别、别盯着看了……这种私密的事，求你们让我一个人静静待着吧！」`);
    }
  }

  return 0;
}

async function dungeon_victory_k3(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const a = era_flag.target;

  await era.printAndWait(`「呵呵，胜负已定呢♪」`);

  if (
    era.get(`talent:${target}:21`) === 1 ||
    era.get(`talent:${target}:22`) === 1
  ) {
    await era.printAndWait(`「胜负已分，无须再费口舌。」`);

    return 0;
  } else if (
    era.get(`talent:${target}:11`) === 1 ||
    era.get(`talent:${target}:12`) === 1 ||
    era.get(`talent:${target}:15`) === 1 ||
    era.get(`talent:${target}:30`) === 1 ||
    era.get(`talent:${target}:34`) === 1
  ) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「承让了，看来是我略胜一筹呢♪」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「倒地这副模样，未免太过难看了些。」`);
    } else {
      await era.printAndWait(`「这点本事，从一开始便没有胜算可言。」`);
    }
  } else if (
    era.get(`talent:${target}:10`) === 1 ||
    era.get(`talent:${target}:26`) === 1
  ) {
    await era.printAndWait(`「总算平安结束了……真让人捏了把汗。」`);

    return 0;
  } else {
    if (rand_n(3) === 0) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「真是粗鄙不堪，差点弄脏了我的裙摆。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「如何，这下可看清彼此的差距了？」`);
    } else {
      await era.printAndWait(`「不过尔尔，实在算不上什么像样的对手♪」`);
    }
  }

  if (
    (era.get(`base:${a}:0`) * 100) / ((era.get(`maxbase:${a}:0`) || 0) < 50) ||
    (era.get(`base:${a}:1`) * 100) / ((era.get(`maxbase:${a}:1`) || 0) < 50)
  ) {
    await era.printAndWait(`（险些失手……看来方才还是大意了。）`);
  } else {
    await era.printAndWait(`「那么，愿您度过愉快的一天♪」`);
  }

  return 0;
}

async function dungeon_attack_k3(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const sc = () => self_call(target);

  if (chara(target).invasion.状态 === 2) {
    if (
      era.get(`talent:${target}:21`) === 1 ||
      era.get(`talent:${target}:22`) === 1
    ) {
      await era.printAndWait(`「失礼了，请接下这一击。」`);

      return 0;
    } else if (
      era.get(`talent:${target}:11`) === 1 ||
      era.get(`talent:${target}:12`) === 1 ||
      era.get(`talent:${target}:15`) === 1 ||
      era.get(`talent:${target}:30`) === 1 ||
      era.get(`talent:${target}:34`) === 1
    ) {
      if (era.get(`talent:${target}:278`)) {
        await era.printAndWait(`「便由${sc()}的圣光将你彻底净化吧！」`);
      } else if (rand_n(3) === 0) {
        await era.printAndWait(`「我绝不会在此落败！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「区区乌合之众，也敢挡路！」`);
      } else {
        await era.printAndWait(`「且让你见识一下${sc()}真正的实力！」`);
      }
    } else if (
      era.get(`talent:${target}:10`) === 1 ||
      era.get(`talent:${target}:26`) === 1
    ) {
      if (era.get(`talent:${target}:256`)) {
        await era.printAndWait(`「咳、咳……偏偏挑在这种时候发作……」`);
      } else {
        await era.printAndWait(`「我还不能倒在这里……绝不能死在这种地方！」`);
      }

      return 0;
    } else {
      if (era.get(`talent:${target}:258`)) {
        await era.printAndWait(`「你的目光，跟得上${sc()}的身法吗？」`);
      } else if (rand_n(3) === 0) {
        await era.printAndWait(`「我会竭尽全力应战的！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「失礼了，接下来轮到${sc()}出招！」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「绝不会轻易输给你的！」`);
      }
    }
  } else {
    if (
      era.get(`talent:${target}:21`) === 1 ||
      era.get(`talent:${target}:22`) === 1
    ) {
      await era.printAndWait(`「遵命，这就替大人扫清障碍。」`);

      return 0;
    } else if (
      era.get(`talent:${target}:11`) === 1 ||
      era.get(`talent:${target}:12`) === 1 ||
      era.get(`talent:${target}:15`) === 1 ||
      era.get(`talent:${target}:30`) === 1 ||
      era.get(`talent:${target}:34`) === 1
    ) {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「乖乖向魔王大人俯首称臣吧！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「省省力气吧，无谓的挣扎只会徒增难堪！」`);
      } else {
        await era.printAndWait(`「请好好领教${sc()}脱胎换骨后的力量吧！」`);
      }
    } else if (
      era.get(`talent:${target}:10`) === 1 ||
      era.get(`talent:${target}:26`) === 1
    ) {
      await era.printAndWait(`「好刺眼的神圣之力……呜，胸口发闷。」`);

      return 0;
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「不必急着抗拒，你迟早也会明白其中滋味的。」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「何等充沛而迷人的力量啊……」`);
      } else {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「体内源源不断涌出的这股力量……真是畅快！」`);
      }
    }
  }

  return 0;
}

async function ntr_koujo_k3(rand, p_arg = 0) {
  const target = era_flag.target;
  const target_name = chara_callname(target);
  const master_name = chara_name(0);
  const sc = () => self_call(target);
  const kojo = chara(target).kojo;
  let p = 0;

  p = p_arg;

  // D 类加厚（ntr / colosseum / benki）：同处变体池的随机源，原句固定在池内第 1 支
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  if (kojo.NTR再捕获 === 0) {
    // CFLAG:650  = 1（变量语义：CFLAG 族，650）
    kojo.NTR再捕获 = 1;
  }

  if (p === 1) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      await era.printAndWait(`「万分抱歉……魔王大人，请您宽恕我……」`);
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `${target_name}泪流满面，为没能将清白之身献给${master_name}而一遍遍低声致歉。`,
        );
      } else {
        await era.printAndWait(`「对不起，魔王大人……${sc()}没能替您守住这份清白……」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「快住手！请不要再继续下去了……啊、不要！」`,
        );
      } else {
        await era.printAndWait(`「放开我……请立刻住手！这等无礼之举，绝不能容忍……啊！」`);
      }
    }
    // CFLAG:651  = 1（变量语义：CFLAG 族，651）
    kojo.NTR_651 = 1;
  } else if (p === 2) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「后庭竟然有了感觉……明明不该对旁人动情的……啊、唔！」`,
        );
      } else {
        await era.printAndWait(`「不行……后面怎么会这么敏感……啊、停下！」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「狂王阁下，这玩笑实在太过分了……啊、住手！」`);
      } else {
        await era.printAndWait(`「狂王阁下，请立刻停下！呜、啊！」`);
      }
    }
    // CFLAG:652  = 1（变量语义：CFLAG 族，652）
    kojo.NTR_652 = 1;
  } else if (p === 3) {
    if (era.get(`talent:${target}:136`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「♪ 请您好好看着，被猎犬占有也能乐在其中的${sc()}吧。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`${maybe_opener('profile', target, 0.15)}「♪ 看着${sc()}在猎犬身下失态的模样，您可还满意呢？${heart(1)}」`);
      }
    } else if (
      era.get(`talent:${target}:76`) ||
      era.get(`talent:${target}:85`)
    ) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「竟落得这般田地……魔王大人，求您救救我……」`);
      } else {
        await era.printAndWait(`「魔王大人……请快些来救救${sc()}……这种屈辱我实在承受不住了……」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「别看过来……求你们别看！腰……腰自己停不下来了……啊！」`,
        );
      } else {
        await era.printAndWait(`「请移开视线……${sc()}此刻的神情一定难看极了……啊！」`);
      }
    }
    // CFLAG:653  = 1（变量语义：CFLAG 族，653）
    kojo.NTR_653 = 1;
  } else if (p === 4) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `「被狂王大人这般粗暴地占有，竟意外地令人舒畅呢。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(`「好深……狂王大人，${sc()}已经快要招架不住了。${heart(1)}」`);
      }
    } else {
      if (rand_n(2) === 0) {
        await era.printAndWait(
          `${maybe_opener('breath', target, 0.15)}「狂王大人，请再重一些……请更加尽兴地占有${sc()}吧♪」`,
        );
      } else {
        await era.printAndWait(`「狂王大人，还不够……请再多疼爱${sc()}一些吧♪」`);
      }
    }
    // CFLAG:654  = 1（变量语义：CFLAG 族，654）
    kojo.NTR_654 = 1;
  } else if (p === 5) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      await era.printAndWait(
        `「诸位请莫要客气，无论前面还是后面，${sc()}都会一一侍奉周全的。${heart(1)}」`,
      );
    } else {
      await era.printAndWait(
        `「这般放荡的场面……唔啊！后庭实在太敏感了，受不了了♪」`,
      );
    }
    // CFLAG:655  = 1（变量语义：CFLAG 族，655）
    kojo.NTR_655 = 1;
  } else if (p === 6) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      await era.printAndWait(
        `「唔、咕……多谢各位赐下的浓浆♪${'\u3000'}请连花穴深处也一并灌满吧。${heart(1)}」`,
      );
    } else {
      await era.printAndWait(
        `「是的，${sc()}的身子今日任由各位免费取用，不论多少都尽管留下吧♪」`,
      );
    }
    // CFLAG:656  = 1（变量语义：CFLAG 族，656）
    kojo.NTR_656 = 1;
  } else if (p === 7) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      await era.printAndWait(
        `「请恕罪，魔王大人……${sc()}此刻正枕在狂王大人怀中承欢呢♪」`,
      );
      await era.printAndWait(
        `「我已经成了狂王大人的贴身侍女了呢……${heart(1)} 往后定会更加尽心地侍奉狂王大人。${heart(1)}」`,
      );
      await era.printAndWait(
        `话音未落，${target_name}便重新俯下身，专注地继续侍奉起狂王来。`,
      );
    } else {
      await era.printAndWait(
        `「狂王大人，这般侍奉可还合您心意？呵呵，${sc()}定会让狂王大人更加快活的♪」`,
      );
    }
    // CFLAG:657  = 1（变量语义：CFLAG 族，657）
    kojo.NTR_657 = 1;
  } else if (p === 20) {
    if (era.get(`talent:${target}:76`) || era.get(`talent:${target}:85`)) {
      if (chara(target).event.妊娠相手 === 1) {
        await era.printAndWait(`「住手！那是那位大人的骨肉！求你们快退下！」`);
      } else {
        await era.printAndWait(`「遭受了这等折辱，${sc()}实在无颜再面对大人了……呜。」`);
      }
    } else {
      await era.printAndWait(
        `「${sc()}如今从里到外，连腹中都彻彻底底归狂王大人所有了呢♪」`,
      );
    }
  }
  return 0;
}

async function exucution_koujo_k3(rand) {
  // 处刑四档各补两层：A 同处多变体（原句固定第 1 支）；B 关系追加。原句未动。
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const sc = () => self_call(target);
  const mark2 = era.get(`mark:${target}:2`) || 0;

  if (game.event.犬射精或处刑口上 === 4) {
    // A：肉便器刑
    if (rand_n(4) === 0) {
      await era.printAndWait(
        `「要${sc()}沦为魔物们的泄欲玩物……别开玩笑了，绝不允许！」`,
      );
    } else if (rand_n(3) === 0) {
      await era.printAndWait(`「竟要把我关进那种污秽之地？真是荒唐透顶！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「${sc()}恪守至今的体面与骄傲……难道都要毁于一旦了吗！」`);
    } else {
      await era.printAndWait(`「大人，请您看着${sc()}……即便落到这步田地，我也不会丢了仪态。」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「若这是大人的决断，${sc()}便咬牙受着，绝无怨言。」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(
        `「身子竟已自己发热起来……这副模样，真是羞耻得无地自容。」`,
      );
    } else if (mark2 >= 3) {
      await era.printAndWait(`「既已无路可逃，那便悉听尊便吧。」`);
    } else {
      await era.printAndWait(
        `「住手！你们休想用这种下作手段践踏${sc()}！」`,
      );
    }
  } else if (game.event.犬射精或处刑口上 === 5) {
    // A：士兵化
    if (rand_n(4) === 0) {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「不对劲……${sc()}的意识正在一点点剥离……」`);
    } else if (rand_n(3) === 0) {
      await era.printAndWait(`「快停下！别抹去${sc()}的名字，别夺走${sc()}的心智！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「脑海里的念头正被一层层剥空……好冷，好空……」`);
    } else {
      await era.printAndWait(`「大人……您还能听见${sc()}的声音吗？」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「大人，请您记住${sc()}曾存在过……哪怕只留下一声呼唤也好。」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「服从……是的，绝对服从……这副身子早已铭记于心。」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「谨遵钧命，${sc()}绝无二心。」`);
    } else {
      await era.printAndWait(`「不要……${sc()}是活生生的人，绝非任你摆布的傀儡！」`);
    }
  } else if (game.event.犬射精或处刑口上 === 6) {
    // A：示众
    if (rand_n(4) === 0) {
      await era.printAndWait(`「只要咬牙撑过这场示众，您当真会信守承诺放过${sc()}吗？」`);
    } else if (rand_n(3) === 0) {
      await era.printAndWait(`${maybe_opener('cheek', target, 0.15)}「要看便看个痛快吧，我倒要瞧瞧你们能看出什么花样。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「体面与颜面，今日竟被这般高高悬在众人眼前了呢。」`);
    } else {
      await era.printAndWait(`「今日台下每一张看热闹的嘴脸，${sc()}都会牢牢记在账上。」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(`「大人，请放心，${sc()}定会挺直脊背撑到最后一刻。」`);
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「被这么多视线扫过，身子竟隐隐发烫……实在太难堪了。」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「尽管看吧，${sc()}绝不会向你们低半寸头颅。」`);
    } else {
      await era.printAndWait(`「卑劣之徒，竟敢令${sc()}蒙受如此羞辱！」`);
    }
  } else if (game.event.犬射精或处刑口上 === 7) {
    // A：消去记忆后释放
    if (rand_n(4) === 0) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「要抹去我的全部记忆？请等等，那连同与大人共度的时日也会一并消散吗……」`);
    } else if (rand_n(3) === 0) {
      await era.printAndWait(`「全部忘却？难道连${sc()}自己的姓名也要一并抹掉吗？」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「若连记忆都荡然无存，那${sc()}岂不成了行尸走肉？」`);
    } else {
      await era.printAndWait(`「罢了，如今的${sc()}，本也没什么值得留恋的过往了。」`);
    }
    // B：关系追加
    if (era.get(`talent:${target}:85`) === 1) {
      await era.printAndWait(
        `「大人，求您把${sc()}仰慕您的这份心意，留到最后再抹去吧。」`,
      );
    } else if (era.get(`talent:${target}:76`) === 1) {
      await era.printAndWait(`「忘得干干净净倒也好，如此一来，便能再以崭新之身承蒙大人拥抱了吧？」`);
    } else if (mark2 >= 3) {
      await era.printAndWait(`「抹去吧……${sc()}早已厌倦背负这一切了。」`);
    } else {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「住手！请把属于${sc()}的一切还回来！」`);
    }
  }
}

async function museum_koujo_k3(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const sc = () => self_call(target);

  if (game.event.博物馆口上 === 0) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「将${sc()}化作石像充作摆设，您的趣味未免太过恶劣了。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「把我当作庭院里的石雕？这般庸俗的品味，实在令人发笑。」`);
    } else {
      await era.printAndWait(`「就算化作坚石无法动弹，这份傲骨也不是你能轻易折断的。」`);
    }
  } else if (game.event.博物馆口上 === 1) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「我远道而来，可不是为了沦为墙上的标本！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「制成剥制标本？你们竟敢对我的身躯动这种念头，真是胆大包天。」`);
    } else {
      await era.printAndWait(`「高悬在展厅墙面，供那些粗俗之辈品头论足……何等荒唐。」`);
    }
  } else if (game.event.博物馆口上 === 2) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「蜡像？请立刻停手，滚烫的蜡液沾在身上黏腻不堪，实在有碍观瞻！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`${maybe_opener('gaze', target, 0.15)}「这股刺鼻的蜡油味真是俗不可耐，我可不是任人摆弄的蜡烛。」`);
    } else {
      await era.printAndWait(`「神情被永久定格也好，正好让后人记住我这副冷眼相看的样子。」`);
    }
  } else if (game.event.博物馆口上 === 3) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「这副模样实在令人羞愤难当……快些结束这场荒唐的闹剧吧！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「摆出这等毫无体面的姿态，究竟是打算展示给谁看？」`);
    } else {
      await era.printAndWait(`「冰冷廉价的塑胶外壳……你们竟敢将我的血肉换成这等俗物。」`);
    }
  } else if (game.event.博物馆口上 === 4) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「把${sc()}改造成任人牵线的人偶……一定是哪里弄错了，快停下来……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「球形关节转动的咯吱声清清楚楚地传进耳里……真是滑稽又难堪。」`);
    } else {
      await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「连四肢该如何摆放都要任由他人摆布吗，真是可悲的境遇。」`);
    }
  } else if (game.event.博物馆口上 === 5) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「铸成金属？连血管里都结了寒意，这副身子要彻底变得冰冷坚硬了吗……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「化作金属也好……至少这副容颜永远不会腐朽凋零。」`);
    } else {
      await era.printAndWait(`「连跳动的脉搏都变成了冰冷的铸铁，这样的我还算活着吗……」`);
    }
  } else if (game.event.博物馆口上 === 6) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「好冷……寒气钻进骨缝里，连呼吸都要凝固了。」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「太冷了，呼出的白气全凝在玻璃罩上了。」`);
    } else {
      await era.printAndWait(`「罩外的看客们驻足凝视了这么久，也不怕折了自己的福分。」`);
    }
  } else if (game.event.博物馆口上 === 7) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「竟将我化作晶莹剔透的宝石……莫非这也算另一种光荣？」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「宝石的质地倒算相称，只是这般通透，连心底的秘密都藏不住了。」`);
    } else {
      await era.printAndWait(`「被安放在展厅最中央的位置，总算没有委屈了我的身价。」`);
    }
  } else if (game.event.博物馆口上 === 8) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「改造成家具？请饶了我吧，我可不是供人落座的器具！」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「要我充当座椅？真是奇耻大辱，快些住手！」`);
    } else {
      await era.printAndWait(`「整座大厅里最为昂贵的一张座椅……哼，倒也算保全了颜面。」`);
    }
  } else if (game.event.博物馆口上 === 9) {
    if (rand_n(3) === 0) {
      await era.printAndWait(`「封进画框之中……往后我便再也无法开口言语了吗……」`);
    } else if (rand_n(2) === 0) {
      await era.printAndWait(`「被永封于画布之上，从此容颜永驻，倒也省去了衰老的烦恼。」`);
    } else {
      await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「画师，落笔时请务必将我的眼神描绘得凛然些，切莫画出了半分怯意。」`);
    }
  }
}

async function banishment_koujo_k3(rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));
  const target = era_flag.target;
  const target_name = chara_callname(target); // %SAVESTR:TARGET%
  const sc = () => self_call(target);

  // 【D 批】流放口上：76 淫乱 / 85 爱慕 / 兜底 三档，各档内 2-3 支变体，
  // 原句固定在兜底支的第一支。腔调不变：拖长音的「~」与「不体面」的自觉。

  if (game.event.流放口上 === 0) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「力量尽失也无妨，这副身子依然是您的玩物，请随时取用吧。」`);
      } else {
        await era.printAndWait(`「呵呵，失了力量的我，往后便只能仰仗这副身子博您欢心了。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「请别这样……若没了力量，我还有什么资格留在您身侧呢？」`);
      } else {
        await era.printAndWait(`「力量尽数拿去也无所谓，只求您仍肯将我留在身边。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「${sc()}体内的力量……竟然荡然无存了……」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「指尖全然使不上劲，怕是连一柄折扇都握不稳了。」`);
      } else {
        await era.printAndWait(`「如此狼狈不堪，实在太有失体面了……请您别看过来。」`);
      }
    }
    await era.printAndWait(`封印落成的那一刻，${target_name}只是将手轻按在胸前，脊背依旧挺得笔直。`);
  } else if (game.event.流放口上 === 1) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「换作男子的身躯吗……如此一来，倒更能反过来狠狠疼爱您了呢。」`);
      } else {
        await era.printAndWait(`「既已成了男儿身，大人可要做好准备，好好承接我的爱意哟。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「请不要这样……变成这副模样，我就再也不能被您抱在怀里了啊。」`);
      } else {
        await era.printAndWait(`「这副身子是您亲手雕琢出来的，求您别将它改成别的模样。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「要将我变成男子？这副身躯竟要变得那般粗犷生硬吗……绝不要！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「胸前的弧度正在一点点平复……这种异样的感觉实在令人发慌。」`);
      } else {
        await era.printAndWait(`「粗鲁与蛮力从来与我格格不入，快停下这种荒唐的术法！」`);
      }
    }
    await era.printAndWait(`她的嗓音率先沉了下去，紧接着，原本纤细的肩线也一点点拉宽变厚。`);
  } else if (game.event.流放口上 === 2) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「忘却了也无妨，届时再劳烦您手把手教过一遍便是，我向来学得很快。」`);
      } else {
        await era.printAndWait(`「即便脑海一片空白，这副身子也绝不会忘记您的味道，您最清楚不过了。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「请稍等片刻！与您相伴的那些光阴，是我此生唯一的珍宝啊。」`);
      } else {
        await era.printAndWait(`「若连关于您的记忆也一并剥去，那我便当真一无所有了。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「要抹去我迄今为止的全部记忆？请住手，那样一来我便不再是我了！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「那些被您拥入怀中的夜晚，难道都要化作一张白纸吗……」`);
      } else {
        await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「往事正在飞快地褪色……我在遗忘，快住手！」`);
      }
    }
    await era.printAndWait(`${target_name}双手死死按住太阳穴，顾不得仪态，无力地蹲伏在了地上。`);
  } else if (game.event.流放口上 === 3) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「化作小巧的宠物倒也不错，如此便能整日蜷在您的膝头撒娇了。」`);
      } else {
        await era.printAndWait(`「若成了猫咪，往后便用软糯的叫声来侍奉您吧……喵，您听见了吗？」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「请别这样……我还想用人的嗓音，清清楚楚地唤您的名字啊。」`);
      } else {
        await era.printAndWait(`「变成那样的话，我就再也无法亲口向您诉说心意了。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「变成小动物？别开玩笑了，这副模样实在太过失态！」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「我的双手……手指竟然缩成了毛茸茸的爪子！」`);
      } else {
        await era.printAndWait(`「耳朵不受控制地抖动起来了……请别看过来，实在太难为情了。」`);
      }
    }
    await era.printAndWait(`她蜷伏在冰凉的地面上，最后抬起头望向你时，那双眼睛已圆润得全然不像人类了。`);
  } else if (game.event.流放口上 === 4) {
    if (era.get(`talent:${target}:76`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`「送我回去也无妨，只是您亲手养熟的这副身子，我可就一并带走了哟。」`);
      } else {
        await era.printAndWait(`「从前的日子吗……那时的我，可还从未尝过这般销魂的滋味呢。」`);
      }
    } else if (era.get(`talent:${target}:85`)) {
      if (rand_n(2) === 0) {
        await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「昔日的生活我早已记不清了，是您亲手让我忘掉那些过往的啊。」`);
      } else {
        await era.printAndWait(`「若是回到从前，便再也见不到您了……这种事，我怎么受得了。」`);
      }
    } else {
      if (rand_n(3) === 0) {
        await era.printAndWait(`「回到踏上讨伐之路前的平淡日子？那样的安稳，如今的我还能回去吗？」`);
      } else if (rand_n(2) === 0) {
        await era.printAndWait(`「那座旧宅，我曾立誓此生再不踏足半步。」`);
      } else {
        await era.printAndWait(`「昔日的勇者？呵呵，事到如今，我早已彻头彻尾是您的所有物了。」`);
      }
    }
    await era.printAndWait(`话音落尽时，${target_name}唇角仍维持着端庄的笑意，眼眶却已悄然泛红。`);
  }
}

async function public_exucution_koujo_k3(rand) {
  void rand;
  const target = era_flag.target;
  const sc = () => self_call(target);

  if (game.event.公开处刑口上 === 0) {
    await era.printAndWait(
      `「眼前全黑了……四肢已经感觉不到痛楚……${sc()}的喉咙……咳、咳……」`,
    );
  } else if (game.event.公开处刑口上 === 1) {
    await era.printAndWait(`「如此一来，总算能够彻底解脱了呢。」`);
  } else if (game.event.公开处刑口上 === 2) {
    await era.printAndWait(`${maybe_opener('lashes', target, 0.15)}「连魂魄也要被碾作尘埃了吗……也好，往后便什么都无须挂怀了。」`);
  }
}

async function grotesque_koujo_k3(rand) {
  void rand;
  if (game.event.猎奇处刑口上 === 0) {
    await era.printAndWait('');
  } else if (game.event.猎奇处刑口上 === 1) {
    await era.printAndWait('');
  } else if (game.event.猎奇处刑口上 === 2) {
    await era.printAndWait('');
  } else if (game.event.猎奇处刑口上 === 3) {
    await era.printAndWait('');
  } else if (game.event.猎奇处刑口上 === 4) {
    await era.printAndWait('');
  } else if (game.event.猎奇处刑口上 === 5) {
    await era.printAndWait('');
  } else if (game.event.猎奇处刑口上 === 6) {
    await era.printAndWait('');
  }
}

async function enterenemy_koujo_k3(rand) {
  void rand;
  const a = era_flag.target;

  if (era.get(`talent:${a}:21`) === 1 || era.get(`talent:${a}:22`) === 1) {
    await era.printAndWait(`「${self_call(a)}此行定会亲手讨伐魔王。」`);
  } else if (
    era.get(`talent:${a}:11`) === 1 ||
    era.get(`talent:${a}:12`) === 1 ||
    era.get(`talent:${a}:15`) === 1 ||
    era.get(`talent:${a}:30`) === 1 ||
    era.get(`talent:${a}:34`) === 1
  ) {
    await era.printAndWait(
      `「呵呵，区区魔王，${self_call(a)}单手便足以将其制服！」`,
    );
  } else if (
    era.get(`talent:${a}:10`) === 1 ||
    era.get(`talent:${a}:26`) === 1
  ) {
    await era.printAndWait(
      `「${self_call_first(a)}、单凭${self_call(a)}一人之力，当真能胜过魔王吗……」`,
    );
  } else {
    await era.printAndWait(`「${self_call(a)}绝不会向魔王之流屈服半步！」`);
  }
}

async function gohoubi_request_koujo_k3(rand) {
  void rand;
  const a = era_flag.target;

  if (chara(a).stronghold.要求奖赏 === 0) {
    await era.printAndWait(`「若蒙赏赐，${self_call(a)}想讨一笔赏金作为酬劳。」`);
  } else if (
    chara(a).stronghold.要求奖赏 === 1 ||
    chara(a).stronghold.要求奖赏 === 2 ||
    chara(a).stronghold.要求奖赏 === 3
  ) {
    // 同一行输出：无后缀 PRINTFORM 链，
    // 是三选一的野兽名，PRINTFORMW 收行（#623）
    const beast =
      chara(a).stronghold.要求奖赏 === 1
        ? `狗`
        : chara(a).stronghold.要求奖赏 === 2
          ? `猪`
          : `马`;
    await era.printAndWait(
      `「${self_call(a)}在凯旋之后，满心渴望着能与` +
        beast +
        `尽情交欢，实在按捺不住了！」`,
    );
  } else if (chara(a).stronghold.要求奖赏 === 4) {
    await era.printAndWait(
      `「倘若此战顺利击退勇者，便请大人赐给${self_call(a)}一个吻作为奖赏吧。」`,
    );
  } else if (chara(a).stronghold.要求奖赏 === 5) {
    await era.printAndWait(
      `「归来之时，请您务必亲手平息${self_call(a)}这副燥热难耐的身子。」`,
    );
  } else if (chara(a).stronghold.要求奖赏 === 6) {
    await era.printAndWait(`${maybe_opener('shoulder', target, 0.15)}「请您务必替${self_call(a)}攒下充沛的浓浆，静候我凯旋吧。」`);
  } else if (chara(a).stronghold.要求奖赏 === 7) {
    await era.printAndWait(
      `「${self_call(a)}正满心期待着您为我筹备的那场纵情夜宴呢。」`,
    );
  } else if (chara(a).stronghold.要求奖赏 === 8) {
    await era.printAndWait(
      `「能平息${self_call(a)}战后干渴的，唯有魔王大人赐下的圣水了。」`,
    );
  } else if (chara(a).stronghold.要求奖赏 === 9) {
    await era.printAndWait(`「拿未谙世事的童男作为胜战的奖赏，大人不觉得别有一番雅趣吗？」`);
  }
}

async function gohoubi_after_koujo_k3(rand, cid, choice) {
  void rand;
  void cid;
  const a = era_flag.target;

  if (choice === 0) {
    await era.printAndWait(`「难得${self_call(a)}满心期盼……罢了，没什么，请大人不必挂心。」`);
  } else if (choice === 1) {
    await era.printAndWait(
      `「呵呵，不知究竟要攒足多少枚勋章，大人方肯赏赐${self_call(a)}呢？」`,
    );
  } else if (choice === 2) {
    if (chara(a).stronghold.要求奖赏 === 0) {
      await era.printAndWait(
        `「万分感谢大人恩赏。只是……这笔钱，能否容${self_call(a)}寄回故乡安顿家中？」`,
      );
    } else if (chara(a).stronghold.要求奖赏 === 1) {
      if (era.get(`talent:${a}:0`) === 1) {
        await era.printAndWait(
          `「${self_call(a)}就是沉迷于被猎犬开发后庭的堕落女子呢。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「${self_call(a)}就是贪恋与猎犬交欢的不知廉耻之徒呢。${heart(1)}」`,
        );
      }
    } else if (chara(a).stronghold.要求奖赏 === 2) {
      if (era.get(`talent:${a}:0`) === 1) {
        await era.printAndWait(
          `「${self_call(a)}就是偏爱被野猪侵犯后庭的放荡女子呢。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「${self_call(a)}就是甘愿在野猪身下承欢的堕落女子呢。${heart(1)}」`,
        );
      }
    } else if (chara(a).stronghold.要求奖赏 === 3) {
      if (era.get(`talent:${a}:0`) === 1) {
        await era.printAndWait(
          `「${self_call(a)}就是迷恋被骏马贯穿后庭的放浪女子呢。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「${self_call(a)}就是渴望被骏马彻底填满的堕落女子呢。${heart(1)}」`,
        );
      }
    } else if (chara(a).stronghold.要求奖赏 === 4) {
      await era.printAndWait(`「今夜的吻比往日更为甘甜，多谢大人厚爱。」`);
    } else if (chara(a).stronghold.要求奖赏 === 5) {
      if (era.get(`abl:${a}:2`) > era.get(`abl:${a}:3`)) {
        await era.printAndWait(
          `「作为奖赏的欢爱真是妙不可言……唔啊，请再多赐给${self_call(a)}一些吧！」`,
        );
      } else {
        await era.printAndWait(
          `「后庭的奖赏实在令人销魂，舒服得腰都软了。${heart(1)}」`,
        );
      }
    } else if (chara(a).stronghold.要求奖赏 === 6) {
      await era.printAndWait(
        `「大人赐下的浓浆，对${self_call(a)}而言便是最好的嘉奖。${heart(1)}」`,
      );
    } else if (chara(a).stronghold.要求奖赏 === 7) {
      if (era.get(`talent:${a}:0`) === 1) {
        await era.printAndWait(
          `「这般纵情声色的盛大夜宴，真是令人流连忘返呢。${heart(1)}」`,
        );
      } else {
        await era.printAndWait(
          `「如此酣畅淋漓的欢宴，实在叫人欲罢不能呢。${heart(1)}」`,
        );
      }
    } else if (chara(a).stronghold.要求奖赏 === 8) {
      await era.printAndWait(
        `「咕、咕……多谢魔王大人赏赐，您的圣水果然甘醇无比♪」`,
      );
    } else if (chara(a).stronghold.要求奖赏 === 9) {
      if (era.get(`abl:${a}:2`) > era.get(`abl:${a}:3`)) {
        await era.printAndWait(`「采撷青涩童男的滋味，怕是要成了我的新癖好呢♪」`);
      } else {
        await era.printAndWait(
          `「呵呵，瞧你急着想进前面呢？${'\u3000'}真可惜，那里可是魔王大人的专属领地哟♪」`,
        );
      }
    } else {
      /* empty — ELSE 无输出 */
    }
  }
}

async function osioski_koujo_k3(rand, cid, choice) {
  void rand;
  void cid;
  const a = era_flag.target;

  if (choice === 0) {
    await era.printAndWait(`${maybe_opener('breath', target, 0.15)}「承蒙大人高抬贵手……总算逃过一劫。」`);
  } else if (choice === 1) {
    if (era.get(`abl:${a}:21`) >= 3) {
      await era.printAndWait(`「酥麻得浑身都在发抖……啊、哈啊！这股电流实在太销魂了！${heart(1)}」`);
    } else {
      await era.printAndWait(`「请住手！绝不要再通电了……啊、好痛！」`);
    }
  } else if (choice === 2) {
    if (era.get(`abl:${a}:17`) >= 4) {
      await era.printAndWait(
        `「请诸位赏脸看着${self_call(a)}自慰助兴吧♪${'\u3000'}不过切记，只许看不许动手动脚哟。」`,
      );
    } else {
      await era.printAndWait(
        `「当着这么多人的面自我抚慰……羞耻得连耳根都要烧起来了。」`,
      );
    }
  } else if (choice === 3) {
    if (era.get(`abl:${a}:17`) >= 6) {
      await era.printAndWait(
        `「呵呵，在众人炽热的注视下取悦自己，竟让人如此心潮澎湃。${heart(1)}」`,
      );
    } else {
      await era.printAndWait(
        `「竟说我『空有一副好皮囊，气味却难闻得很』……何等刻薄的羞辱！」`,
      );
    }
  } else if (choice === 4) {
    if (era.get(`abl:${a}:21`) >= 3) {
      await era.printAndWait(
        `「请您挥起长鞭，狠狠责打${self_call(a)}直至我晕厥过去吧。${heart(1)}」`,
      );
    } else {
      await era.printAndWait(`「求您住手！别再抽打我了，实在疼得受不了了！」`);
    }
  } else if (choice === 5) {
    if (era.get(`talent:${a}:88`) === 1 || era.get(`talent:${a}:76`) === 1) {
      await era.printAndWait(
        `「呵呵，听说大人的圣水最能养颜润肤，请尽管淋在${self_call(a)}脸颊上吧♪」`,
      );
    } else {
      await era.printAndWait(`「唔、咳……呛得喘不过气了……求您别再淋下来了……」`);
    }
  } else if (choice === 6) {
    await era.printAndWait(`「为何偏偏要逼${self_call(a)}承受这般有失体面的责罚……」`);
  } else if (choice === 7) {
    await era.printAndWait(`「连饭食都要断绝，教我往后哪还有气力侍奉呢……」`);
  } else if (choice === 8) {
    await era.printAndWait(
      `「实在煎熬不住了！求求各位，不管是谁都好，请快来抱抱我吧！」`,
    );
  } else if (choice === 9) {
    await era.printAndWait(`「请立刻住手！这等毫无分寸的折辱实在太过分了！」`);
  }
}
// #570 起返回语尾文字、不打印（PRINT 不换行，由调用方拼进同一行）。
// 形参序修正为 (arg_0, rand)：#403 起曾写反成 (rand, arg_0 = 0)，族实参
// [arg0, rand] 反接后真调用即 TypeError（当时登记的
// GOBI_KOUJO 行，随这张工单修正）。
function gobi_koujo_k3(arg_0, rand) {
  const rand_n = rand ?? ((n) => Math.floor(Math.random() * n));

  if (arg_0 === 1) {
    return `呢♪`;
  } else if (arg_0 === 2) {
    return `呀！`;
  } else if (arg_0 === 3) {
    return `呢……`;
  } else if (arg_0 === 4) {
    return `的呢。`;
  } else if (arg_0 === 5) {
    return `呢……呜。`;
  } else {
    if (rand_n(3) === 0) {
      return `呢。`;
    } else if (rand_n(2) === 0) {
      return `哟。`;
    } else {
      return `的呢。`;
    }
  }
}

// 注册进分发族（TRYCALLFORM KOJO_MESSAGE_COM_3 的等价物；重复注册抛错）
kojo_message_com_family.register(3, kojo_message_com_3);
kojo_append_after_family.register(3, kojo_append_after_3);
self_kojo_family.register(3, self_kojo_k3);
kojo_message_palamcng_family.register(3, kojo_message_palamcng_3);
kojo_message_markcng_family.register(3, kojo_message_markcng_3);
gohoubi_after_koujo_family.register(3, (cid, choice) =>
  gohoubi_after_koujo_k3(undefined, cid, choice),
);
osioski_koujo_family.register(3, (cid, choice) =>
  osioski_koujo_k3(undefined, cid, choice),
);
gohoubi_request_koujo_family.register(3, () => gohoubi_request_koujo_k3());
ryouzyoku_kojo_family.register(3, dungeon_ryouzyoku_k3);
ryouzyoku_after_kojo_family.register(3, dungeon_ryouzyoku_after_k3);
gobi_koujo_family.register(3, gobi_koujo_k3);
benki_koujo_family.register(3, benki_koujo_k3);
enterenemy_koujo_family.register(3, enterenemy_koujo_k3);
dungeon_victory_family.register(3, dungeon_victory_k3);
dungeon_attack_family.register(3, dungeon_attack_k3);
ntr_koujo_family.register(3, ntr_koujo_k3);
exucution_koujo_family.register(3, exucution_koujo_k3);
museum_koujo_family.register(3, museum_koujo_k3);
banishment_koujo_family.register(3, banishment_koujo_k3);
public_exucution_koujo_family.register(3, public_exucution_koujo_k3);
grotesque_koujo_family.register(3, grotesque_koujo_k3);

module.exports = {
  kojo_message_com_3,
  dog_kojo_3,
  colosseum_kojo_3,
  k3_kojo2,
};
