const TRIGRAMS = {
  qian: { name: '乾', nature: '天', symbol: '☰', lines: [1, 1, 1] },
  kun: { name: '坤', nature: '地', symbol: '☷', lines: [0, 0, 0] },
  zhen: { name: '震', nature: '雷', symbol: '☳', lines: [1, 0, 0] },
  xun: { name: '巽', nature: '风', symbol: '☴', lines: [0, 1, 1] },
  kan: { name: '坎', nature: '水', symbol: '☵', lines: [0, 1, 0] },
  li: { name: '离', nature: '火', symbol: '☲', lines: [1, 0, 1] },
  gen: { name: '艮', nature: '山', symbol: '☶', lines: [0, 0, 1] },
  dui: { name: '兑', nature: '泽', symbol: '☱', lines: [1, 1, 0] }
}

const RAW_WORDS = [
  {
    word: '稳',
    note: '如一座山',
    verse: '泰山崩于前而色不变',
    hexagram: {
      no: 52,
      name: '艮为山',
      upper: 'gen',
      lower: 'gen',
      tag: '止静 · 安位',
      sourceLabel: '象曰',
      image: '兼山，艮',
      maxim: '君子以思不出其位',
      insight: '重山并立，动静皆有法度。心安本分、不越边界，外境再乱亦难动摇。'
    }
  },
  {
    word: '锐',
    note: '如出鞘剑',
    verse: '长风破浪会有时',
    hexagram: {
      no: 43,
      name: '泽天夬',
      upper: 'dui',
      lower: 'qian',
      tag: '果决 · 不矜',
      sourceLabel: '象曰',
      image: '泽上于天，夬',
      maxim: '君子以施禄及下，居德则忌',
      insight: '势到当断则果敢决断。锋芒贵在看准时机，尤忌自满矜功。'
    }
  },
  {
    word: '静',
    note: '如深潭水',
    verse: '非淡泊无以明志，非宁静无以致远',
    hexagram: {
      no: 24,
      name: '地雷复',
      upper: 'kun',
      lower: 'zhen',
      tag: '归本 · 养机',
      sourceLabel: '象曰',
      image: '雷在地中，复',
      maxim: '先王以至日闭关',
      insight: '生机初复之时最宜安静蓄养。暂收杂念、回到本心，气力自会重聚。'
    }
  },
  {
    word: '柔',
    note: '如春日风',
    verse: '上善若水，水善利万物而不争',
    hexagram: {
      no: 57,
      name: '巽为风',
      upper: 'xun',
      lower: 'xun',
      tag: '柔顺 · 深入',
      sourceLabel: '象曰',
      image: '随风，巽',
      maxim: '君子以申命行事',
      insight: '长风相随，柔而不弱。不靠蛮力硬撞，循理顺势反而处处可入。'
    }
  },
  {
    word: '韧',
    note: '如老竹根',
    verse: '千磨万击还坚劲，任尔东西南北风',
    hexagram: {
      no: 3,
      name: '水雷屯',
      upper: 'kan',
      lower: 'zhen',
      tag: '盘根 · 经纶',
      sourceLabel: '象曰',
      image: '云雷，屯',
      maxim: '君子以经纶',
      insight: '万物破土之初难免胶着。耐住烦难、抽丝剥茧理顺头绪，生机就在其中。'
    }
  },
  {
    word: '清',
    note: '如月下溪',
    verse: '明月松间照，清泉石上流',
    hexagram: {
      no: 4,
      name: '山水蒙',
      upper: 'gen',
      lower: 'kan',
      tag: '澄心 · 果行',
      sourceLabel: '象曰',
      image: '山下出泉，蒙',
      maxim: '君子以果行育德',
      insight: '清泉初出山下，贵在澄澈不染。看不清全局时先踏实做好眼前一步。'
    }
  },
  {
    word: '准',
    note: '如老猎人',
    verse: '不鸣则已，一鸣惊人',
    hexagram: {
      no: 21,
      name: '火雷噬嗑',
      upper: 'li',
      lower: 'zhen',
      tag: '明察 · 破阻',
      sourceLabel: '象曰',
      image: '雷电，噬嗑',
      maxim: '先王以明罚敕法',
      insight: '电光既明，雷声随至。先看清症结所在，出手方能干净利落。'
    }
  },
  {
    word: '缓',
    note: '如天边云',
    verse: '莫听穿林打叶声，何妨吟啸且徐行',
    hexagram: {
      no: 53,
      name: '风山渐',
      upper: 'xun',
      lower: 'gen',
      tag: '循序 · 渐进',
      sourceLabel: '象曰',
      image: '山上有木，渐',
      maxim: '君子以居贤德善俗',
      insight: '山木生长从不争一时之快。步履从容、层层递进，根基才最牢靠。'
    }
  },
  {
    word: '聚',
    note: '如满弦弓',
    verse: '星星之火，可以燎原',
    hexagram: {
      no: 45,
      name: '泽地萃',
      upper: 'dui',
      lower: 'kun',
      tag: '聚势 · 备变',
      sourceLabel: '象曰',
      image: '泽上于地，萃',
      maxim: '君子以除戎器，戒不虞',
      insight: '众水汇泽而势成。人气与精力越是充沛之时，越要留心意外之变。'
    }
  },
  {
    word: '远',
    note: '如高飞雁',
    verse: '牢骚太盛防肠断，风物长宜放眼量',
    hexagram: {
      no: 54,
      name: '雷泽归妹',
      upper: 'zhen',
      lower: 'dui',
      tag: '知终 · 虑远',
      sourceLabel: '象曰',
      image: '泽上有雷，归妹',
      maxim: '君子以永终知敝',
      insight: '莫被一时兴致遮住视线。落子前先想清终局与弊端，方能行稳致远。'
    }
  },
  {
    word: '轻',
    note: '如顺水舟',
    verse: '轻舟已过万重山',
    hexagram: {
      no: 40,
      name: '雷水解',
      upper: 'zhen',
      lower: 'kan',
      tag: '释结 · 轻装',
      sourceLabel: '象曰',
      image: '雷雨作，解',
      maxim: '君子以赦过宥罪',
      insight: '春雷化雨，郁结自散。宽释已往的得失与小错，轻装才能走好下一程。'
    }
  },
  {
    word: '默',
    note: '如深夜雪',
    verse: '此时无声胜有声',
    hexagram: {
      no: 27,
      name: '山雷颐',
      upper: 'gen',
      lower: 'zhen',
      tag: '谨言 · 养气',
      sourceLabel: '象曰',
      image: '山下有雷，颐',
      maxim: '君子以慎言语，节饮食',
      insight: '外止如山，内动有节。少一分浮躁言语，便多一分清明定力。'
    }
  },
  {
    word: '坦',
    note: '如平湖水',
    verse: '仰不愧于天，俯不怍于人',
    hexagram: {
      no: 25,
      name: '天雷无妄',
      upper: 'qian',
      lower: 'zhen',
      tag: '赤诚 · 无妄',
      sourceLabel: '象曰',
      image: '天下雷行，物与无妄',
      maxim: '先王以茂对时，育万物',
      insight: '顺应时势而不存侥幸妄念。内心坦荡笃实，得失皆可泰然处之。'
    }
  },
  {
    word: '专',
    note: '如绣花针',
    verse: '锲而不舍，金石可镂',
    hexagram: {
      no: 10,
      name: '天泽履',
      upper: 'qian',
      lower: 'dui',
      tag: '明分 · 定志',
      sourceLabel: '象曰',
      image: '上天下泽，履',
      maxim: '君子以辨上下，定民志',
      insight: '天泽分明，步履有度。心志专一、清楚自己的尺度，涉险亦能从容。'
    }
  },
  {
    word: '退',
    note: '如退潮水',
    verse: '手把青秧插满田，退步原来是向前',
    hexagram: {
      no: 33,
      name: '天山遁',
      upper: 'qian',
      lower: 'gen',
      tag: '藏身 · 知退',
      sourceLabel: '象曰',
      image: '天下有山，遁',
      maxim: '君子以远小人，不恶而严',
      insight: '势不在己时，主动退一步并非示弱。不逞意气、守住底线即是高明。'
    }
  },
  {
    word: '进',
    note: '如初升日',
    verse: '雄关漫道真如铁，而今迈步从头越',
    hexagram: {
      no: 35,
      name: '火地晋',
      upper: 'li',
      lower: 'kun',
      tag: '旭日 · 昭明',
      sourceLabel: '象曰',
      image: '明出地上，晋',
      maxim: '君子以自昭明德',
      insight: '朝阳升于大地，光明渐盛。顺势进取之时，更靠清醒实力照亮前路。'
    }
  },
  {
    word: '凝',
    note: '如寒潭冰',
    verse: '胸有激雷而面如平湖',
    hexagram: {
      no: 50,
      name: '火风鼎',
      upper: 'li',
      lower: 'xun',
      tag: '端重 · 凝神',
      sourceLabel: '象曰',
      image: '木上有火，鼎',
      maxim: '君子以正位凝命',
      insight: '木火相生，三足稳立。端正姿态、收拢散乱心神，方能托起大局。'
    }
  },
  {
    word: '空',
    note: '如旷野风',
    verse: '清风徐来，水波不兴',
    hexagram: {
      no: 31,
      name: '泽山咸',
      upper: 'dui',
      lower: 'gen',
      tag: '虚怀 · 善感',
      sourceLabel: '象曰',
      image: '山上有泽，咸',
      maxim: '君子以虚受人',
      insight: '山泽通气，唯虚乃容。放下先入为主的成见，才能敏锐感知真实变化。'
    }
  },
  {
    word: '简',
    note: '如一笔画',
    verse: '删繁就简三秋树，领异标新二月花',
    hexagram: {
      no: 62,
      name: '雷山小过',
      upper: 'zhen',
      lower: 'gen',
      tag: '恭谨 · 从简',
      sourceLabel: '象曰',
      image: '山上有雷，小过',
      maxim: '君子以行过乎恭，用过乎俭',
      insight: '不宜大动干戈之时，宁可多一分谦恭与简省。小步微调胜过冒进。'
    }
  },
  {
    word: '深',
    note: '如老井水',
    verse: '水深则流缓，语迟则人贵',
    hexagram: {
      no: 48,
      name: '水风井',
      upper: 'kan',
      lower: 'xun',
      tag: '深泉 · 恒养',
      sourceLabel: '象曰',
      image: '木上有水，井',
      maxim: '君子以劳民劝相',
      insight: '古井深藏，不因外境迁移而改其清冽。内功深厚，自能久汲不竭。'
    }
  },
  {
    word: '观',
    note: '如山中客',
    verse: '不畏浮云遮望眼，自缘身在最高层',
    hexagram: {
      no: 20,
      name: '风地观',
      upper: 'xun',
      lower: 'kun',
      tag: '审势 · 省察',
      sourceLabel: '象曰',
      image: '风行地上，观',
      maxim: '先王以省方，观民设教',
      insight: '如清风拂过大地，周览全局。先沉心观察形势与人心，再定行止。'
    }
  },
  {
    word: '待',
    note: '如含苞梅',
    verse: '待到山花烂漫时，她在丛中笑',
    hexagram: {
      no: 5,
      name: '水天需',
      upper: 'kan',
      lower: 'qian',
      tag: '待时 · 守恒',
      sourceLabel: '象曰',
      image: '云上于天，需',
      maxim: '君子以饮食宴乐',
      insight: '云聚天际而雨未落，强求无益。时机未熟时从容安坐，定力即是优势。'
    }
  },
  {
    word: '隐',
    note: '如雾里灯',
    verse: '事了拂衣去，深藏身与名',
    hexagram: {
      no: 36,
      name: '地火明夷',
      upper: 'kun',
      lower: 'li',
      tag: '韬光 · 内明',
      sourceLabel: '象曰',
      image: '明入地中，明夷',
      maxim: '君子以莅众，用晦而明',
      insight: '火光隐入大地，外敛而内明。不必事事显露意图，心里透亮便好。'
    }
  },
  {
    word: '明',
    note: '如皓月光',
    verse: '山重水复疑无路，柳暗花明又一村',
    hexagram: {
      no: 30,
      name: '离为火',
      upper: 'li',
      lower: 'li',
      tag: '清明 · 继照',
      sourceLabel: '象曰',
      image: '明两作，离',
      maxim: '大人以继明照于四方',
      insight: '两火相续，光而不耀。保持持续清醒的判断，不为短暂波澜所眩。'
    }
  },
  {
    word: '逸',
    note: '如云间鹤',
    verse: '不管风吹浪打，胜似闲庭信步',
    hexagram: {
      no: 56,
      name: '火山旅',
      upper: 'li',
      lower: 'gen',
      tag: '超然 · 不滞',
      sourceLabel: '彖曰',
      image: '山上有火，旅',
      maxim: '柔得中乎外，止而丽乎明',
      insight: '山火掠过而不久留。把一时顺逆看作行旅风景，心不恋栈自得潇洒。'
    }
  },
  {
    word: '定',
    note: '如定海针',
    verse: '暮色苍茫看劲松，乱云飞渡仍从容',
    hexagram: {
      no: 47,
      name: '泽水困',
      upper: 'dui',
      lower: 'kan',
      tag: '守志 · 笃定',
      sourceLabel: '象曰',
      image: '泽无水，困',
      maxim: '君子以致命遂志',
      insight: '顺境易谈从容，逆风方显定力。局面受限之时守住章法，便是转机之始。'
    }
  },
  {
    word: '慎',
    note: '如夜行船',
    verse: '凡事预则立，不预则废',
    hexagram: {
      no: 64,
      name: '火水未济',
      upper: 'li',
      lower: 'kan',
      tag: '审辨 · 敬终',
      sourceLabel: '象曰',
      image: '火在水上，未济',
      maxim: '君子以慎辨物居方',
      insight: '事未终局，变数犹在。越是接近收官，越要审慎辨清位置与分寸。'
    }
  },
  {
    word: '舒',
    note: '如松间风',
    verse: '宠辱不惊，闲看庭前花开花落',
    hexagram: {
      no: 16,
      name: '雷地豫',
      upper: 'zhen',
      lower: 'kun',
      tag: '顺动 · 舒畅',
      sourceLabel: '象曰',
      image: '雷出地奋，豫',
      maxim: '先王以作乐崇德',
      insight: '春雷出地，万物舒展。有备而动则心神松弛，欢愉之中亦不失节度。'
    }
  },
  {
    word: '凛',
    note: '如冬夜星',
    verse: '已是悬崖百丈冰，犹有花枝俏',
    hexagram: {
      no: 28,
      name: '泽风大过',
      upper: 'dui',
      lower: 'xun',
      tag: '独立 · 不惧',
      sourceLabel: '象曰',
      image: '泽灭木，大过',
      maxim: '君子以独立不惧，遁世无闷',
      insight: '水涨没木，非常之局考验非常之志。能顶住压力独立判断，方见风骨。'
    }
  },
  {
    word: '和',
    note: '如温酒香',
    verse: '天时不如地利，地利不如人和',
    hexagram: {
      no: 58,
      name: '兑为泽',
      upper: 'dui',
      lower: 'dui',
      tag: '和悦 · 讲习',
      sourceLabel: '象曰',
      image: '丽泽，兑',
      maxim: '君子以朋友讲习',
      insight: '两泽相连，彼此滋养。良友同席切磋本为乐事，心怀和悦则满座生春。'
    }
  },
  {
    word: '沉',
    note: '如深海锚',
    verse: '每临大事有静气',
    hexagram: {
      no: 6,
      name: '天水讼',
      upper: 'qian',
      lower: 'kan',
      tag: '沉着 · 谋始',
      sourceLabel: '象曰',
      image: '天与水违行，讼',
      maxim: '君子以作事谋始',
      insight: '势有相违时最忌意气相争。起手前沉心想透开端，便省去九分纠缠。'
    }
  },
  {
    word: '正',
    note: '如崖上松',
    verse: '人间正道是沧桑',
    hexagram: {
      no: 34,
      name: '雷天大壮',
      upper: 'zhen',
      lower: 'qian',
      tag: '势盛 · 守正',
      sourceLabel: '象曰',
      image: '雷在天上，大壮',
      maxim: '君子以非礼弗履',
      insight: '真正的强盛不是肆意妄为。气势越盛越守规矩，一步不踏偏门。'
    }
  },
  {
    word: '润',
    note: '如春夜雨',
    verse: '随风潜入夜，润物细无声',
    hexagram: {
      no: 9,
      name: '风天小畜',
      upper: 'xun',
      lower: 'qian',
      tag: '蓄微 · 涵养',
      sourceLabel: '象曰',
      image: '风行天上，小畜',
      maxim: '君子以懿文德',
      insight: '微风行天，密云蓄而不骤。大事未发前，在细微处静心润养实力。'
    }
  },
  {
    word: '朗',
    note: '如秋日晴',
    verse: '晴空一鹤排云上，便引诗情到碧霄',
    hexagram: {
      no: 14,
      name: '火天大有',
      upper: 'li',
      lower: 'qian',
      tag: '日丽 · 恢弘',
      sourceLabel: '象曰',
      image: '火在天上，大有',
      maxim: '君子以遏恶扬善，顺天休命',
      insight: '晴日高悬，万里澄朗。胸襟开阔、去芜存菁，顺应正道自然丰盈。'
    }
  },
  {
    word: '厚',
    note: '如黄土地',
    verse: '博观而约取，厚积而薄发',
    hexagram: {
      no: 2,
      name: '坤为地',
      upper: 'kun',
      lower: 'kun',
      tag: '厚德 · 载物',
      sourceLabel: '象曰',
      image: '地势坤',
      maxim: '君子以厚德载物',
      insight: '大地广厚，万物皆可承载。底气越厚重宽容，越能接住起伏波澜。'
    }
  },
  {
    word: '通',
    note: '如活水泉',
    verse: '穷则变，变则通，通则久',
    hexagram: {
      no: 11,
      name: '地天泰',
      upper: 'kun',
      lower: 'qian',
      tag: '交泰 · 融通',
      sourceLabel: '象曰',
      image: '天地交，泰',
      maxim: '财成天地之道，辅相天地之宜',
      insight: '上下交感则百脉俱通。顺应客观规律因势利导，不逆理硬求。'
    }
  },
  {
    word: '圆',
    note: '如十五月',
    verse: '胆欲大而心欲小，智欲圆而行欲方',
    hexagram: {
      no: 38,
      name: '火泽睽',
      upper: 'li',
      lower: 'dui',
      tag: '存异 · 圆融',
      sourceLabel: '象曰',
      image: '上火下泽，睽',
      maxim: '君子以同而异',
      insight: '火升泽降，性向各殊。外圆内方、尊重差异而不盲从，方显成熟。'
    }
  },
  {
    word: '守',
    note: '如老城墙',
    verse: '谁无暴风劲雨时，守得云开见月明',
    hexagram: {
      no: 23,
      name: '山地剥',
      upper: 'gen',
      lower: 'kun',
      tag: '固本 · 安宅',
      sourceLabel: '象曰',
      image: '山附于地，剥',
      maxim: '上以厚下安宅',
      insight: '风浪剥蚀表层之时，最紧要是护住根基。守稳基本盘，静待新局。'
    }
  },
  {
    word: '破',
    note: '如破土笋',
    verse: '芳林新叶催陈叶，流水前波让后波',
    hexagram: {
      no: 49,
      name: '泽火革',
      upper: 'dui',
      lower: 'li',
      tag: '明时 · 革新',
      sourceLabel: '象曰',
      image: '泽中有火，革',
      maxim: '君子以治历明时',
      insight: '旧法不合新势便当果断变通。一切破局求变，皆以看准时节为前提。'
    }
  },
  {
    word: '收',
    note: '如归港舟',
    verse: '见好就收，能舍能得',
    hexagram: {
      no: 60,
      name: '水泽节',
      upper: 'kan',
      lower: 'dui',
      tag: '知度 · 有节',
      sourceLabel: '象曰',
      image: '泽上有水，节',
      maxim: '君子以制数度，议德行',
      insight: '泽水满溢则溃，唯节制可长久。心里有尺度、收放有边界，才是真自由。'
    }
  },
  {
    word: '散',
    note: '如风中烟',
    verse: '行到水穷处，坐看云起时',
    hexagram: {
      no: 59,
      name: '风水涣',
      upper: 'xun',
      lower: 'kan',
      tag: '涣然 · 释怀',
      sourceLabel: '彖曰',
      image: '风行水上，涣',
      maxim: '刚来而不穷，柔得位乎外',
      insight: '长风拂水，坚冰消散。吹散心头积攒的执念，内在刚健之力自会重现。'
    }
  },
  {
    word: '敛',
    note: '如匣中剑',
    verse: '韬光养晦，以待天时',
    hexagram: {
      no: 12,
      name: '天地否',
      upper: 'qian',
      lower: 'kun',
      tag: '敛德 · 远难',
      sourceLabel: '象曰',
      image: '天地不交，否',
      maxim: '君子以俭德辟难，不可荣以禄',
      insight: '局面不通畅时切忌强出风头。收敛欲求、爱惜羽毛，不被浮利诱入险处。'
    }
  },
  {
    word: '宽',
    note: '如无边海',
    verse: '海纳百川，有容乃大',
    hexagram: {
      no: 19,
      name: '地泽临',
      upper: 'kun',
      lower: 'dui',
      tag: '宽厚 · 临事',
      sourceLabel: '象曰',
      image: '泽上有地，临',
      maxim: '君子以教思无穷，容保民无疆',
      insight: '大地临泽，气象宽博。处顺风位时尤须心胸宽广、思虑深远。'
    }
  },
  {
    word: '实',
    note: '如压舱石',
    verse: '纸上得来终觉浅，绝知此事要躬行',
    hexagram: {
      no: 37,
      name: '风火家人',
      upper: 'xun',
      lower: 'li',
      tag: '务实 · 有恒',
      sourceLabel: '象曰',
      image: '风自火出，家人',
      maxim: '君子以言有物，而行有恒',
      insight: '火炽则风生，一切外在表现皆源内里。话有凭据、行有章法，最是扎实。'
    }
  },
  {
    word: '灵',
    note: '如林间鹿',
    verse: '心有灵犀一点通',
    hexagram: {
      no: 42,
      name: '风雷益',
      upper: 'xun',
      lower: 'zhen',
      tag: '敏锐 · 迁善',
      sourceLabel: '象曰',
      image: '风雷，益',
      maxim: '君子以见善则迁，有过则改',
      insight: '风助雷威，雷激风势。真正的灵动是不护短、不僵化，见好即学、知偏立纠。'
    }
  },
  {
    word: '笃',
    note: '如登山人',
    verse: '世上无难事，只要肯登攀',
    hexagram: {
      no: 46,
      name: '地风升',
      upper: 'kun',
      lower: 'xun',
      tag: '积小 · 成高',
      sourceLabel: '象曰',
      image: '地中生木，升',
      maxim: '君子以顺德，积小以高大',
      insight: '幼木破土成材，全凭寸积尺累。不贪一步登天，每次稳妥抉择都在垫高胜势。'
    }
  },
  {
    word: '达',
    note: '如过岭风',
    verse: '穷则独善其身，达则兼济天下',
    hexagram: {
      no: 26,
      name: '山天大畜',
      upper: 'gen',
      lower: 'qian',
      tag: '博蓄 · 通达',
      sourceLabel: '象曰',
      image: '天在山中，大畜',
      maxim: '君子以多识前言往行，以畜其德',
      insight: '大山藏天，气象豁达。平日多复盘过往经验与得失，临场自能游刃有余。'
    }
  },
  {
    word: '诚',
    note: '如无瑕玉',
    verse: '精诚所至，金石为开',
    hexagram: {
      no: 61,
      name: '风泽中孚',
      upper: 'xun',
      lower: 'dui',
      tag: '至诚 · 相感',
      sourceLabel: '易曰',
      image: '泽上有风，中孚',
      maxim: '鸣鹤在阴，其子和之',
      insight: '风拂泽面，至诚相孚。不欺人亦不自欺，真诚与清醒最能赢得同道默契。'
    }
  },
  {
    word: '畅',
    note: '如江上风',
    verse: '鹰击长空，鱼翔浅底，万类霜天竞自由',
    hexagram: {
      no: 8,
      name: '水地比',
      upper: 'kan',
      lower: 'kun',
      tag: '亲比 · 畅达',
      sourceLabel: '象曰',
      image: '地上有水，比',
      maxim: '先王以建万国，亲诸侯',
      insight: '水行大地，相依相润。与志趣相投的伙伴坦诚相聚，心气自然舒畅。'
    }
  },
  {
    word: '醒',
    note: '如破晓钟',
    verse: '悟已往之不谏，知来者之可追',
    hexagram: {
      no: 51,
      name: '震为雷',
      upper: 'zhen',
      lower: 'zhen',
      tag: '警醒 · 自省',
      sourceLabel: '象曰',
      image: '洊雷，震',
      maxim: '君子以恐惧修省',
      insight: '惊雷乍响最验心神。突发波动面前保持警醒与自省，手稳心更稳。'
    }
  },
  {
    word: '净',
    note: '如荷叶露',
    verse: '出淤泥而不染，濯清涟而不妖',
    hexagram: {
      no: 18,
      name: '山风蛊',
      upper: 'gen',
      lower: 'xun',
      tag: '涤弊 · 焕新',
      sourceLabel: '象曰',
      image: '山下有风，蛊',
      maxim: '君子以振民育德',
      insight: '山风吹拂，扫清沉积旧习。及时清理杂乱惯性，让判断恢复干净清爽。'
    }
  },
  {
    word: '融',
    note: '如春江水',
    verse: '各美其美，美美与共',
    hexagram: {
      no: 13,
      name: '天火同人',
      upper: 'qian',
      lower: 'li',
      tag: '和同 · 明辨',
      sourceLabel: '象曰',
      image: '天与火，同人',
      maxim: '君子以类族辨物',
      insight: '天高火明，同道相聚。既能融洽共处，又能清晰洞察各自风格与路数。'
    }
  },
  {
    word: '恒',
    note: '如北极星',
    verse: '不积跬步，无以至千里',
    hexagram: {
      no: 32,
      name: '雷风恒',
      upper: 'zhen',
      lower: 'xun',
      tag: '久道 · 不移',
      sourceLabel: '象曰',
      image: '雷风，恒',
      maxim: '君子以立不易方',
      insight: '雷风相伴，变中守常。真正的恒心不是死板，是不因一时结果轻改原则。'
    }
  },
  {
    word: '谦',
    note: '如熟稻穗',
    verse: '满招损，谦受益',
    hexagram: {
      no: 15,
      name: '地山谦',
      upper: 'kun',
      lower: 'gen',
      tag: '内高 · 谦冲',
      sourceLabel: '象曰',
      image: '地中有山，谦',
      maxim: '君子以裒多益寡，称物平施',
      insight: '崇山隐于大地之下，高而不显。越有实力越懂平心敬畏，六爻皆宜。'
    }
  },
  {
    word: '素',
    note: '如新落雪',
    verse: '人间有味是清欢',
    hexagram: {
      no: 22,
      name: '山火贲',
      upper: 'gen',
      lower: 'li',
      tag: '返璞 · 归素',
      sourceLabel: '彖曰',
      image: '山下有火，贲',
      maxim: '观乎人文，以化成天下',
      insight: '晚霞映山，终归本色。不被花哨表象迷惑，看透朴素本质方为高境。'
    }
  },
  {
    word: '健',
    note: '如千里马',
    verse: '踏遍青山人未老，风景这边独好',
    hexagram: {
      no: 1,
      name: '乾为天',
      upper: 'qian',
      lower: 'qian',
      tag: '刚健 · 不息',
      sourceLabel: '象曰',
      image: '天行健',
      maxim: '君子以自强不息',
      insight: '天道运行刚健无休。顺逆皆守自身节律，专注每一次取舍，不懈亦不躁。'
    }
  },
  {
    word: '忍',
    note: '如鞘中刀',
    verse: '小不忍则乱大谋',
    hexagram: {
      no: 41,
      name: '山泽损',
      upper: 'gen',
      lower: 'dui',
      tag: '制欲 · 平心',
      sourceLabel: '象曰',
      image: '山下有泽，损',
      maxim: '君子以惩忿窒欲',
      insight: '减损之道，首在修心。按住一时的情绪起伏与贪念，便已胜过半数对手。'
    }
  },
  {
    word: '悟',
    note: '如破晓光',
    verse: '不经一番寒彻骨，怎得梅花扑鼻香',
    hexagram: {
      no: 39,
      name: '水山蹇',
      upper: 'kan',
      lower: 'gen',
      tag: '反身 · 修省',
      sourceLabel: '象曰',
      image: '山上有水，蹇',
      maxim: '君子以反身修德',
      insight: '山高水险，行路遇阻。不抱怨外境顺逆，向内复盘自身得失便能豁然开朗。'
    }
  },
  {
    word: '安',
    note: '如归林鸟',
    verse: '此心安处是吾乡',
    hexagram: {
      no: 63,
      name: '水火既济',
      upper: 'kan',
      lower: 'li',
      tag: '既安 · 思预',
      sourceLabel: '象曰',
      image: '水在火上，既济',
      maxim: '君子以思患而预防之',
      insight: '水火相交，诸事妥帖归位。越是顺遂心安之时，越留一分清醒预防变故。'
    }
  },
  {
    word: '觉',
    note: '如早春风',
    verse: '竹外桃花三两枝，春江水暖鸭先知',
    hexagram: {
      no: 44,
      name: '天风姤',
      upper: 'qian',
      lower: 'xun',
      tag: '察微 · 知几',
      sourceLabel: '象曰',
      image: '天下有风，姤',
      maxim: '后以施命诰四方',
      insight: '风起青萍之末，变化常始于细微不经意处。早一步觉察苗头，便握主动。'
    }
  },
  {
    word: '容',
    note: '如万里天',
    verse: '海阔凭鱼跃，天高任鸟飞',
    hexagram: {
      no: 7,
      name: '地水师',
      upper: 'kun',
      lower: 'kan',
      tag: '宽容 · 统局',
      sourceLabel: '象曰',
      image: '地中有水，师',
      maxim: '君子以容民畜众',
      insight: '大地藏水，宽广而有纪律。胸怀容得下起伏与不同路数，格局自高一筹。'
    }
  },
  {
    word: '活',
    note: '如山涧水',
    verse: '问渠那得清如许，为有源头活水来',
    hexagram: {
      no: 29,
      name: '坎为水',
      upper: 'kan',
      lower: 'kan',
      tag: '穿险 · 常行',
      sourceLabel: '象曰',
      image: '水洊至，习坎',
      maxim: '君子以常德行，习教事',
      insight: '活水奔流，遇石能绕，遇谷能盈。无论顺逆皆保持稳定章法，终能穿险而出。'
    }
  },
  {
    word: '顺',
    note: '如顺风帆',
    verse: '好风凭借力，送我上青云',
    hexagram: {
      no: 17,
      name: '泽雷随',
      upper: 'dui',
      lower: 'zhen',
      tag: '随时 · 知息',
      sourceLabel: '象曰',
      image: '泽中有雷，随',
      maxim: '君子以向晦入宴息',
      insight: '雷藏泽中，动静随时。当行则顺势而行，当歇则安然收卷，不与时势较劲。'
    }
  },
  {
    word: '盈',
    note: '如八分茶',
    verse: '花看半开，酒饮微醺',
    hexagram: {
      no: 55,
      name: '雷火丰',
      upper: 'zhen',
      lower: 'li',
      tag: '戒满 · 顺时',
      sourceLabel: '彖曰',
      image: '雷电皆至，丰',
      maxim: '天地盈虚，与时消息',
      insight: '盈虚消长本是自然常理。丰盛时不贪满溢，知足知止方能长保清欢。'
    }
  }
]

function _buildHexagram(raw) {
  const upperTri = TRIGRAMS[raw.upper]
  const lowerTri = TRIGRAMS[raw.lower]
  const lines = [...lowerTri.lines, ...upperTri.lines]
  const displayLines = []
  for (let i = 5; i >= 0; i--) {
    displayLines.push({
      pos: i + 1,
      step: i + 1,
      yang: lines[i] === 1
    })
  }
  return {
    ...raw,
    noStr: String(raw.no).padStart(2, '0'),
    upperLabel: `${upperTri.name}${upperTri.nature} ${upperTri.symbol}`,
    lowerLabel: `${lowerTri.name}${lowerTri.nature} ${lowerTri.symbol}`,
    structure: `上${upperTri.name}${upperTri.nature} · 下${lowerTri.name}${lowerTri.nature}`,
    lines,
    displayLines
  }
}

const WORDS = RAW_WORDS.map(item => ({
  ...item,
  hexagram: _buildHexagram(item.hexagram)
}))

function _formatLocalDate(d) {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function _hash(str) {
  let h = 5381
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h + str.charCodeAt(i)) & 0xffffffff
  }
  let g = 0
  for (let i = str.length - 1; i >= 0; i--) {
    g = (((g << 3) ^ g) + str.charCodeAt(i) * (i + 1)) & 0xffffffff
  }
  return Math.abs(h ^ g)
}

function getDailyWord(openid, dateOverride) {
  const date = dateOverride || _formatLocalDate(new Date())
  const idx = _hash(date + (openid || 'default')) % WORDS.length
  return { date, ...WORDS[idx] }
}

function getYesterdayWord(openid, dateOverride) {
  let date = dateOverride
  if (!date) {
    const d = new Date()
    d.setDate(d.getDate() - 1)
    date = _formatLocalDate(d)
  }
  const idx = _hash(date + (openid || 'default')) % WORDS.length
  return { date, ...WORDS[idx] }
}

module.exports = {
  TRIGRAMS,
  WORDS,
  getDailyWord,
  getYesterdayWord
}
