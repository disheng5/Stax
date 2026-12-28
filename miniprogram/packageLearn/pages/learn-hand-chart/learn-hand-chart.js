// pages/learn-hand-chart/learn-hand-chart.js — 起手参考（蓝墨实战版：13×13 位置动态矩阵 + 应对与胜率速记）
const RANKS = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2']

const HAND_SCORES = {}
;(function buildScores() {
  // 依据 8-9 人桌位置纪律精细分级（与桌边手记 UTG -> MP/HJ -> CO -> BTN 范围对齐）
  const bands = [
    [6.0, ['AA', 'KK', 'QQ', 'AKs']],
    [5.0, ['JJ', 'TT', '99', 'AQs', 'AJs', 'ATs', 'KQs', 'AKo']],
    [4.2, ['88', '77', 'KJs', 'QJs', 'JTs', 'A5s', 'A4s', 'AQo']],
    [3.7, ['66', 'A9s', 'A8s', 'A3s', 'A2s', 'KTs', 'QTs', 'T9s', 'AJo', 'KQo']],
    [3.2, ['55', 'A7s', 'A6s', 'K9s', 'Q9s', 'J9s', '98s', '87s', 'ATo', 'KJo', 'QJo']],
    [
      2.6,
      [
        '44',
        '33',
        '22',
        'K8s',
        'K7s',
        'Q8s',
        'J8s',
        'T8s',
        '97s',
        '86s',
        '76s',
        '65s',
        '54s',
        'A9o',
        'KTo',
        'QTo',
        'JTo'
      ]
    ],
    [
      2.1,
      [
        'K6s',
        'K5s',
        'K4s',
        'K3s',
        'K2s',
        'Q7s',
        'Q6s',
        'J7s',
        'T7s',
        '96s',
        '75s',
        'A8o',
        'A7o',
        'K9o',
        'T9o',
        '98o'
      ]
    ]
  ]
  bands.forEach(([score, list]) => {
    list.forEach(h => {
      HAND_SCORES[h] = score
    })
  })
})()

const POSITIONS_BY_COUNT = {
  2: ['BTN', 'BB'],
  3: ['BTN', 'SB', 'BB'],
  4: ['UTG', 'BTN', 'SB', 'BB'],
  5: ['UTG', 'CO', 'BTN', 'SB', 'BB'],
  6: ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
  7: ['UTG', 'UTG+1', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
  8: ['UTG', 'UTG+1', 'MP', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
  9: ['UTG', 'UTG+1', 'MP', 'MP+1', 'HJ', 'CO', 'BTN', 'SB', 'BB']
}

const POS_NAMES = {
  UTG: '枪口前位（极严）',
  'UTG+1': '前位（紧守）',
  MP: '中前位（稳健）',
  'MP+1': '中位（渐宽）',
  HJ: '劫持位（展开）',
  CO: '关煞位（主动）',
  BTN: '按钮位（最佳位置）',
  SB: '小盲位（翻后先表态，少平跟）',
  BB: '大盲位（按赔率防守单次开池）'
}

const POS_THRESHOLD = {
  UTG: 4.2,
  'UTG+1': 4.0,
  MP: 3.7,
  'MP+1': 3.5,
  HJ: 3.4,
  CO: 3.1,
  BTN: 2.5,
  SB: 3.1,
  BB: 2.5
}

const TIER_META = {
  premium: {
    label: '核心强牌',
    advice: '全位置标准加注开池；面对 3-Bet 或深筹施压仍具核心竞争力，重在打足价值。'
  },
  strong: {
    label: '主力开池',
    advice: '全位置可主动加注；若遇前位紧范围 3-Bet 注意控池，对后位宽开可主动再加注。'
  },
  playable: {
    label: '顺位可玩',
    advice: '具备高牌、同花或连张潜力，当前位置适合加注进池；若遭后位大额 3-Bet 需审慎取舍。'
  },
  marginal: {
    label: '位置投机',
    advice: '仅宜在有利位置或盲注低成本防守；小对挖暗三需有效后手 ≥ 跟注额 10–12 倍。'
  },
  trash: {
    label: '建议弃牌',
    advice: '缺乏高牌压制、坚果同花与连张潜力，失位或多人池易受踢脚压制，果断弃牌守住纪律。'
  }
}

const LEGEND = [
  { tier: 'premium', label: '核心强牌' },
  { tier: 'strong', label: '主力开池' },
  { tier: 'playable', label: '顺位可玩' },
  { tier: 'marginal', label: '位置投机' },
  { tier: 'trash', label: '建议弃牌' }
]

const EQUITY_NOTES = [
  {
    title: '高对 vs 低对',
    sample: 'AA vs KK · QQ vs 88',
    ratio: '81% : 19%',
    note: '约四一开，低对基本只能靠约 11.8% 概率击中三条反超'
  },
  {
    title: '同级踢脚压制',
    sample: 'AK vs AQ · AQ vs AJ',
    ratio: '74% : 26%',
    note: '共用同一顶张时弱踢脚极易陷入反向赔率，遇再加注优先弃弱杂色高牌'
  },
  {
    title: '对子 vs 单高张',
    sample: 'TT vs A9s · JJ vs KQs',
    ratio: '70% : 30%',
    note: '仅一张高牌能直接反超对子，对子方占据明显主动'
  },
  {
    title: '两高张 vs 同花连张',
    sample: 'AKo vs JTs · AQo vs 98s',
    ratio: '62% : 38%',
    note: '未成对高牌虽领先，但同花连张仍保有近四成成牌空间'
  },
  {
    title: '对子 vs 两高张（跑马）',
    sample: 'QQ vs AKo · 88 vs AKs',
    ratio: '54% : 46%',
    note: '经典接近五五开；深筹翻前不宜盲目打光，短码则视池底赔率决断'
  }
]

const DEFENSE_RULES = [
  {
    tag: '主动 3-Bet 尺度',
    action: '有位 3–3.5x · 失位 4x+',
    desc: '池内每多 1 名平跟者额外 +1x 开池额，压缩后位投机牌的入池赔率。'
  },
  {
    tag: '深筹（100BB+）遇 4-Bet',
    action: '聚焦 QQ+ / AK',
    desc: '深筹多轮重加注范围高度浓缩，中对（TT/JJ）与 AQo 宜及时收手，避免高位受制。'
  },
  {
    tag: '遇再加注防同级压制',
    action: '弃次级杂色高牌',
    desc: 'AJo / ATo / KQo 等杂色牌遇 3-Bet 缺乏同花反超潜力，命中顶对也常输踢脚。'
  },
  {
    tag: '小对博暗三前提',
    action: '有效后手 ≥ 10–12 倍',
    desc: '翻牌中暗三概率约 11.8%（约 8.5 次中 1 次），后手深度足够才具备隐含回报。'
  }
]

function getTier(hand, position, playerCount) {
  const score = HAND_SCORES[hand] || 1
  if (score <= 1) return 'trash'
  if (score >= 6) return 'premium'
  const baseCutoff = POS_THRESHOLD[position] || 3.1
  // 以 8 人桌为基准：人越少同位置略放宽，9 人满桌略收紧
  const cutoff = baseCutoff + (playerCount - 8) * 0.12
  if (score >= Math.max(cutoff + 0.8, 5)) return 'strong'
  if (score >= cutoff) return 'playable'
  if (score >= cutoff - 0.5) return 'marginal'
  return 'trash'
}

function buildHandDetail(hand, tier, position) {
  const isPair = hand.length === 2
  const isSuited = hand.endsWith('s')
  const r1 = hand[0]
  const r2 = hand[1]
  let feature = '杂色非连张'
  if (isPair) {
    feature = '口袋对子（169 手中占 6 种组合）'
  } else if (isSuited) {
    feature = '同花组合（4 种花色组合，成花潜力更佳）'
  } else {
    feature = '杂色组合（12 种花色组合，更重高牌踢脚）'
  }

  let extra = ''
  if (isPair && ['55', '44', '33', '22', '66', '77'].includes(hand)) {
    extra = '翻牌击中暗三条概率约 11.8%，跟注前确认有效后手不少于跟注额 10–12 倍。'
  } else if (isSuited && r1 === 'A' && ['5', '4', '3', '2'].includes(r2)) {
    extra = '兼具 A 阻断效应、小顺子连接性与坚果同花潜力，比 A7o–A2o 杂色牌更具可玩性。'
  } else if (!isPair && !isSuited && ['AJo', 'ATo', 'KQo', 'KJo', 'QJo'].includes(hand)) {
    extra = '单次开池可正常进攻；一旦遭遇紧手 3-Bet 再加注，谨防被更强踢脚同级压制。'
  } else if (isSuited && Math.abs(RANKS.indexOf(r1) - RANKS.indexOf(r2)) === 1) {
    extra = '同花连张适合在有位置、深后手时入池，借助花顺双抽在翻后掌握主动。'
  }

  const base = TIER_META[tier].advice
  return {
    feature,
    posHint: POS_NAMES[position] || position,
    advice: extra ? `${base}${extra}` : base
  }
}

function calcOpenRatio(matrix) {
  let combos = 0
  for (let i = 0; i < 13; i++) {
    for (let j = 0; j < 13; j++) {
      const cell = matrix[i][j]
      if (cell.tier === 'trash') continue
      const weight = i === j ? 6 : i < j ? 4 : 12
      combos += cell.tier === 'marginal' ? weight * 0.5 : weight
    }
  }
  return ((combos / 1326) * 100).toFixed(1)
}

Page({
  data: {
    tab: 'matrix',
    matrix: [],
    legend: LEGEND,
    picked: null,
    playerCount: 8,
    position: 'CO',
    posDesc: POS_NAMES.CO,
    openRatio: '0.0',
    positions: POSITIONS_BY_COUNT[8],
    playerCounts: [2, 3, 4, 5, 6, 7, 8, 9],
    equityNotes: EQUITY_NOTES,
    defenseRules: DEFENSE_RULES
  },

  onLoad() {
    this._buildMatrix()
  },

  onTabChange(e) {
    const tab = e.currentTarget.dataset.tab
    if (tab && tab !== this.data.tab) this.setData({ tab })
  },

  onPlayerCountChange(e) {
    const playerCount = Number(e.currentTarget.dataset.n)
    const positions = POSITIONS_BY_COUNT[playerCount] || POSITIONS_BY_COUNT[8]
    let position = this.data.position
    if (!positions.includes(position)) position = 'BTN'
    this.setData({
      playerCount,
      positions,
      position,
      posDesc: POS_NAMES[position] || position
    })
    this._buildMatrix()
  },

  onPositionChange(e) {
    const position = e.currentTarget.dataset.pos
    if (!position) return
    this.setData({
      position,
      posDesc: POS_NAMES[position] || position
    })
    this._buildMatrix()
  },

  _buildMatrix() {
    const { position, playerCount } = this.data
    const matrix = []
    for (let i = 0; i < 13; i++) {
      const row = []
      for (let j = 0; j < 13; j++) {
        let hand
        if (i === j) hand = RANKS[i] + RANKS[j]
        else if (i < j) hand = RANKS[i] + RANKS[j] + 's'
        else hand = RANKS[j] + RANKS[i] + 'o'
        const tier = getTier(hand, position, playerCount)
        const meta = TIER_META[tier]
        const detail = buildHandDetail(hand, tier, position)
        row.push({
          hand,
          tier,
          tierLabel: meta.label,
          feature: detail.feature,
          posHint: detail.posHint,
          advice: detail.advice
        })
      }
      matrix.push(row)
    }
    this.setData({
      matrix,
      openRatio: calcOpenRatio(matrix)
    })
  },

  onCellTap(e) {
    const { ri, ci } = e.currentTarget.dataset
    const cell = this.data.matrix[ri] && this.data.matrix[ri][ci]
    if (cell) this.setData({ picked: cell })
  },

  onClosePicked() {
    this.setData({ picked: null })
  },

  noop() {}
})
