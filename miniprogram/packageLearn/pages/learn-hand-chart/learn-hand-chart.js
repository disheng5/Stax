// pages/learn-hand-chart/learn-hand-chart.js — 起手参考（蓝墨版：13×13 位置组合强度矩阵）
const RANKS = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2']

const HAND_SCORES = {}
;(function buildScores() {
  // 依据 8-9 人桌顺位次序精细分级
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
  UTG: '早期首位（极严）',
  'UTG+1': '早期次位（紧守）',
  MP: '中前顺位（稳健）',
  'MP+1': '中间顺位（渐宽）',
  HJ: '中后顺位（展开）',
  CO: '后位次席（主动）',
  BTN: '按钮末席（视野最佳）',
  SB: '起始前席（后程先表态，宜精简）',
  BB: '起始末席（首轮闭合表态）'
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
    advice: '全顺位优先选用；基础牌力扎实，后续公共牌阶段成牌结构清晰。'
  },
  strong: {
    label: '主力优选',
    advice: '多数顺位具备稳定竞争力；面对前位极紧范围时保持审慎判断。'
  },
  playable: {
    label: '顺位可选',
    advice: '具备高张、同花或连张组合潜力，适合在行动次序占优时参与。'
  },
  marginal: {
    label: '后位观察',
    advice: '仅宜在末位信息充分时灵活选用；前位或多人同场时优先舍弃。'
  },
  trash: {
    label: '建议放弃',
    advice: '缺乏高张优势、同花与连张连接度，后程易受次张差距制约，建议果断放弃。'
  }
}

const LEGEND = [
  { tier: 'premium', label: '核心强牌' },
  { tier: 'strong', label: '主力优选' },
  { tier: 'playable', label: '顺位可选' },
  { tier: 'marginal', label: '后位观察' },
  { tier: 'trash', label: '建议放弃' }
]

function getTier(hand, position, playerCount) {
  const score = HAND_SCORES[hand] || 1
  if (score <= 1) return 'trash'
  if (score >= 6) return 'premium'
  const baseCutoff = POS_THRESHOLD[position] || 3.1
  // 以 8 人桌为基准：人越少同顺位略放宽，9 人满桌略收紧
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
    feature = '口袋对子（169 种起手类型中占 6 种花色组合）'
  } else if (isSuited) {
    feature = '同花组合（4 种花色组合，同花连接度更佳）'
  } else {
    feature = '杂色组合（12 种花色组合，更依赖高张点数）'
  }

  let extra = ''
  if (isPair && ['55', '44', '33', '22', '66', '77'].includes(hand)) {
    extra = '翻牌组成三条的数学概率约 11.8%，未提升时牌面抗压较弱，宜看重顺位条件。'
  } else if (isSuited && r1 === 'A' && ['5', '4', '3', '2'].includes(r2)) {
    extra = '兼具 A 高张阻断、低顺连接性与最大同花潜力，结构优于 A7o–A2o 等弱杂色牌。'
  } else if (!isPair && !isSuited && ['AJo', 'ATo', 'KQo', 'KJo', 'QJo'].includes(hand)) {
    extra = '后位具备良好高张基础；若前位表现出极强牌力，需留意共用顶张时的次张差距。'
  } else if (isSuited && Math.abs(RANKS.indexOf(r1) - RANKS.indexOf(r2)) === 1) {
    extra = '同花连张适合在后位选用，依靠同花与顺子双重成牌路径拓展空间。'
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
    matrix: [],
    legend: LEGEND,
    picked: null,
    playerCount: 8,
    position: 'CO',
    posDesc: POS_NAMES.CO,
    openRatio: '0.0',
    positions: POSITIONS_BY_COUNT[8],
    playerCounts: [2, 3, 4, 5, 6, 7, 8, 9]
  },

  onLoad() {
    this._buildMatrix()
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
