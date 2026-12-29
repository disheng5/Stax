// pages/learn-odds/learn-odds.js — 概率计算器（连续选牌 + 经典牌局速算 + 高速蒙特卡洛模拟）
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A']
const SUITS = ['♠', '♥', '♦', '♣']
const SIM_COUNT = 10000

const PRESETS = [
  {
    key: 'coinflip',
    label: '对子对高张',
    desc: 'QQ vs AKs（经典近五五开概率分布）',
    myCards: ['Q♠', 'Q♥'],
    oppCards: ['A♠', 'K♠'],
    board: ['', '', '', '', ''],
    opponents: 1
  },
  {
    key: 'dominated',
    label: '次张压制',
    desc: 'AKo vs AQo（共用顶张时的次张差距）',
    myCards: ['A♠', 'K♦'],
    oppCards: ['A♥', 'Q♣'],
    board: ['', '', '', '', ''],
    opponents: 1
  },
  {
    key: 'top_vs_fd',
    label: '顶对 vs 同花听',
    desc: '顶对强次张面对 9 张同花补牌',
    myCards: ['A♥', 'K♣'],
    oppCards: ['Q♠', 'J♠'],
    board: ['K♠', '7♠', '2♦', '', ''],
    opponents: 1
  },
  {
    key: 'top_vs_combo',
    label: '顶对 vs 顺花双听',
    desc: '15 张补牌的顺花组合在翻牌阶段略占优',
    myCards: ['A♣', 'K♦'],
    oppCards: ['J♠', 'T♠'],
    board: ['K♠', 'Q♠', '4♥', '', ''],
    opponents: 1
  },
  {
    key: 'set_vs_twopair',
    label: '三条 vs 顶两对',
    desc: '经典成牌对比：三条明显领先顶两对',
    myCards: ['7♠', '7♥'],
    oppCards: ['A♠', 'K♦'],
    board: ['A♦', 'K♣', '7♣', '', ''],
    opponents: 1
  }
]

function parseCardId(card) {
  const r = RANKS.indexOf(card[0])
  const s = SUITS.indexOf(card[card.length - 1])
  if (r < 0 || s < 0) return -1
  return s * 13 + r
}

function highestStraight(mask) {
  for (let top = 12; top >= 4; top--) {
    if (((mask >> (top - 4)) & 0x1f) === 0x1f) return top
  }
  if ((mask & 0x100f) === 0x100f) return 3
  return -1
}

// 将 7 张牌编码为单一整型分值，直接用数值大小比较强弱，零对象分配
function evaluate7Ids(ids) {
  const freq = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  const suitMask = [0, 0, 0, 0]
  const suitCnt = [0, 0, 0, 0]
  let rankMask = 0

  for (let i = 0; i < ids.length; i++) {
    const id = ids[i]
    const r = id % 13
    const s = (id / 13) | 0
    freq[r]++
    const bit = 1 << r
    rankMask |= bit
    suitMask[s] |= bit
    suitCnt[s]++
  }

  let flushSuit = -1
  for (let s = 0; s < 4; s++) {
    if (suitCnt[s] >= 5) {
      flushSuit = s
      break
    }
  }

  if (flushSuit >= 0) {
    const sf = highestStraight(suitMask[flushSuit])
    if (sf >= 0) return 8 * 1000000 + sf
  }

  let quad = -1
  const trips = []
  const pairs = []
  const singles = []
  for (let r = 12; r >= 0; r--) {
    const c = freq[r]
    if (c === 4) quad = r
    else if (c === 3) trips.push(r)
    else if (c === 2) pairs.push(r)
    else if (c === 1) singles.push(r)
  }

  if (quad >= 0) {
    let kicker = -1
    for (let r = 12; r >= 0; r--) {
      if (r !== quad && freq[r] > 0) {
        kicker = r
        break
      }
    }
    return 7 * 1000000 + quad * 13 + kicker
  }

  if (trips.length > 0 && (trips.length >= 2 || pairs.length > 0)) {
    const t = trips[0]
    const p = trips.length >= 2 ? trips[1] : pairs[0]
    return 6 * 1000000 + t * 13 + p
  }

  if (flushSuit >= 0) {
    const fm = suitMask[flushSuit]
    let score = 0
    let picked = 0
    for (let r = 12; r >= 0 && picked < 5; r--) {
      if (fm & (1 << r)) {
        score = score * 13 + r
        picked++
      }
    }
    return 5 * 1000000 + score
  }

  const st = highestStraight(rankMask)
  if (st >= 0) return 4 * 1000000 + st

  if (trips.length > 0) {
    const t = trips[0]
    let k1 = -1
    let k2 = -1
    for (let r = 12; r >= 0; r--) {
      if (r !== t && freq[r] > 0) {
        if (k1 < 0) k1 = r
        else {
          k2 = r
          break
        }
      }
    }
    return 3 * 1000000 + t * 169 + k1 * 13 + k2
  }

  if (pairs.length >= 2) {
    const p1 = pairs[0]
    const p2 = pairs[1]
    // 三对场景下，第五张单牌应取剩余所有牌中的最大点数（修复旧版三对踢脚取错的问题）
    let kicker = -1
    for (let r = 12; r >= 0; r--) {
      if (r !== p1 && r !== p2 && freq[r] > 0) {
        kicker = r
        break
      }
    }
    return 2 * 1000000 + p1 * 169 + p2 * 13 + kicker
  }

  if (pairs.length === 1) {
    const p = pairs[0]
    return 1 * 1000000 + p * 2197 + singles[0] * 169 + singles[1] * 13 + singles[2]
  }

  return (
    singles[0] * 28561 + singles[1] * 2197 + singles[2] * 169 + singles[3] * 13 + singles[4]
  )
}

function evaluate(cards) {
  return evaluate7Ids(cards.map(parseCardId))
}

function simulate(myCards, board, opponents, knownOppCards, count = SIM_COUNT) {
  const myIds = myCards.map(parseCardId)
  const boardIds = board.map(parseCardId)
  const hasKnown = knownOppCards && knownOppCards.length === 2
  const knownOppIds = hasKnown ? knownOppCards.map(parseCardId) : []
  const excluded = new Set([...myIds, ...boardIds, ...knownOppIds])
  const baseDeck = []
  for (let id = 0; id < 52; id++) {
    if (!excluded.has(id)) baseDeck.push(id)
  }

  const neededBoard = 5 - boardIds.length
  const randomOpps = Math.max(0, opponents - (hasKnown ? 1 : 0))
  const totalDraws = neededBoard + randomOpps * 2
  const deck = baseDeck.slice()
  const n = deck.length

  let wins = 0
  let ties = 0
  let losses = 0
  const mySeven = [myIds[0], myIds[1], 0, 0, 0, 0, 0]
  const oppSeven = [0, 0, 0, 0, 0, 0, 0]

  for (let iter = 0; iter < count; iter++) {
    // 仅对本轮需要抽取的牌位数做局部 Fisher-Yates 洗牌
    for (let k = 0; k < totalDraws; k++) {
      const j = k + ((Math.random() * (n - k)) | 0)
      const tmp = deck[k]
      deck[k] = deck[j]
      deck[j] = tmp
    }

    let drawIdx = 0
    for (let b = 0; b < 5; b++) {
      const cardId = b < boardIds.length ? boardIds[b] : deck[drawIdx++]
      mySeven[2 + b] = cardId
      oppSeven[2 + b] = cardId
    }

    const myScore = evaluate7Ids(mySeven)
    let outcome = -1 // -1: win, 0: tie, 1: loss

    if (hasKnown) {
      oppSeven[0] = knownOppIds[0]
      oppSeven[1] = knownOppIds[1]
      const s = evaluate7Ids(oppSeven)
      if (s > myScore) outcome = 1
      else if (s === myScore) outcome = 0
    }

    if (outcome !== 1) {
      for (let o = 0; o < randomOpps; o++) {
        oppSeven[0] = deck[drawIdx++]
        oppSeven[1] = deck[drawIdx++]
        const s = evaluate7Ids(oppSeven)
        if (s > myScore) {
          outcome = 1
          break
        }
        if (s === myScore && outcome < 0) outcome = 0
      }
    }

    if (outcome === 1) losses++
    else if (outcome === 0) ties++
    else wins++
  }

  return {
    winRate: ((wins / count) * 100).toFixed(1),
    tieRate: ((ties / count) * 100).toFixed(1),
    loseRate: ((losses / count) * 100).toFixed(1)
  }
}

function isRedCard(card) {
  if (!card) return false
  const s = card[card.length - 1]
  return s === '♥' || s === '♦'
}

function buildSlotTitle(slot, idx) {
  if (slot === 'my') return `我的手牌 · 第 ${idx + 1} 张`
  if (slot === 'opp') return `对手手牌 · 第 ${idx + 1} 张`
  const labels = ['翻牌 1', '翻牌 2', '翻牌 3', '转牌', '河牌']
  return `公共牌 · ${labels[idx] || ''}`
}

function findNextSlot(slot, idx, state) {
  if (slot === 'my') {
    const other = idx === 0 ? 1 : 0
    return !state.myCards[other] ? { slot: 'my', idx: other } : null
  }
  if (slot === 'opp') {
    const other = idx === 0 ? 1 : 0
    return !state.oppCards[other] ? { slot: 'opp', idx: other } : null
  }
  if (slot === 'board' && idx <= 2) {
    for (let i = 0; i <= 2; i++) {
      if (!state.board[i]) return { slot: 'board', idx: i }
    }
    return null
  }
  return null
}

function computeUsedAndColors(myCards, board, oppCards) {
  const usedMap = {}
  const redMap = {}
  ;[...myCards, ...board, ...oppCards].forEach(c => {
    if (c) {
      usedMap[c] = true
      if (isRedCard(c)) redMap[c] = true
    }
  })
  return { usedMap, redMap }
}

const pageSpec = {
  data: {
    presets: PRESETS,
    activePreset: '',
    presetDesc: '',
    myCards: ['', ''],
    board: ['', '', '', '', ''],
    oppCards: ['', ''],
    opponents: 1,
    result: null,
    simCount: SIM_COUNT,
    showPicker: false,
    pickerSlot: '',
    pickerIdx: 0,
    pickerTitle: '选择一张牌',
    pickerCurrentCard: '',
    ranks: RANKS.slice().reverse(),
    suits: SUITS.map(s => ({ s })),
    canCalc: false,
    usedMap: {},
    redMap: {}
  },

  _getSlotCard(slot, idx) {
    if (slot === 'my') return this.data.myCards[idx] || ''
    if (slot === 'opp') return this.data.oppCards[idx] || ''
    return this.data.board[idx] || ''
  },

  _syncDerivedState(extra = {}) {
    const myCards = extra.myCards || this.data.myCards
    const board = extra.board || this.data.board
    const oppCards = extra.oppCards || this.data.oppCards
    const canCalc = !!(myCards[0] && myCards[1])
    const { usedMap, redMap } = computeUsedAndColors(myCards, board, oppCards)
    this.setData({
      ...extra,
      canCalc,
      usedMap,
      redMap
    })
  },

  onPickCard(e) {
    const { slot } = e.currentTarget.dataset
    const idx = Number(e.currentTarget.dataset.idx)
    this._syncDerivedState({
      showPicker: true,
      pickerSlot: slot,
      pickerIdx: idx,
      pickerTitle: buildSlotTitle(slot, idx),
      pickerCurrentCard: this._getSlotCard(slot, idx)
    })
  },

  onClosePicker() {
    this.setData({ showPicker: false })
  },

  onClearCurrentSlot() {
    const { pickerSlot, pickerIdx } = this.data
    const myCards = [...this.data.myCards]
    const board = [...this.data.board]
    const oppCards = [...this.data.oppCards]
    if (pickerSlot === 'my') myCards[pickerIdx] = ''
    else if (pickerSlot === 'opp') oppCards[pickerIdx] = ''
    else if (pickerSlot === 'board') board[pickerIdx] = ''
    this._syncDerivedState({
      myCards,
      board,
      oppCards,
      activePreset: '',
      presetDesc: '',
      result: null,
      pickerCurrentCard: ''
    })
  },

  onSelectCard(e) {
    const card = e.currentTarget.dataset.card
    const { pickerSlot, pickerIdx } = this.data
    if (this.data.usedMap[card] && this._getSlotCard(pickerSlot, pickerIdx) !== card) return

    const myCards = [...this.data.myCards]
    const board = [...this.data.board]
    const oppCards = [...this.data.oppCards]
    if (pickerSlot === 'my') myCards[pickerIdx] = card
    else if (pickerSlot === 'opp') oppCards[pickerIdx] = card
    else board[pickerIdx] = card

    const next = findNextSlot(pickerSlot, pickerIdx, { myCards, board, oppCards })
    if (next) {
      this._syncDerivedState({
        myCards,
        board,
        oppCards,
        activePreset: '',
        presetDesc: '',
        result: null,
        showPicker: true,
        pickerSlot: next.slot,
        pickerIdx: next.idx,
        pickerTitle: buildSlotTitle(next.slot, next.idx),
        pickerCurrentCard: ''
      })
    } else {
      this._syncDerivedState({
        myCards,
        board,
        oppCards,
        activePreset: '',
        presetDesc: '',
        result: null,
        showPicker: false
      })
    }
  },

  onApplyPreset(e) {
    const key = e.currentTarget.dataset.key
    const preset = PRESETS.find(item => item.key === key)
    if (!preset) return
    const myCards = [...preset.myCards]
    const oppCards = [...preset.oppCards]
    const board = [...preset.board]
    const cleanBoard = board.filter(Boolean)
    const result = simulate(myCards, cleanBoard, preset.opponents, oppCards, SIM_COUNT)
    this._syncDerivedState({
      activePreset: preset.key,
      presetDesc: preset.desc,
      myCards,
      oppCards,
      board,
      opponents: preset.opponents,
      showPicker: false,
      result
    })
  },

  onClearOpp() {
    this._syncDerivedState({
      oppCards: ['', ''],
      activePreset: '',
      presetDesc: '',
      result: null
    })
  },

  onClearBoard() {
    this._syncDerivedState({
      board: ['', '', '', '', ''],
      activePreset: '',
      presetDesc: '',
      result: null
    })
  },

  onOppChange(e) {
    this.setData({
      opponents: Number(e.currentTarget.dataset.n),
      activePreset: '',
      result: null
    })
  },

  onCalc() {
    if (!this.data.canCalc) return
    const board = this.data.board.filter(Boolean)
    const opp = this.data.oppCards.filter(Boolean)
    if (opp.length === 1) {
      wx.showToast({ title: '对手手牌请选满 2 张或清空', icon: 'none' })
      return
    }
    const knownOppCards = opp.length === 2 ? opp : []
    const result = simulate(this.data.myCards, board, this.data.opponents, knownOppCards, SIM_COUNT)
    this.setData({ result })
  },

  onReset() {
    this.setData({
      activePreset: '',
      presetDesc: '',
      myCards: ['', ''],
      board: ['', '', '', '', ''],
      oppCards: ['', ''],
      result: null,
      canCalc: false,
      usedMap: {},
      redMap: {}
    })
  },

  noop() {}
}

if (typeof Page === 'function') {
  Page(pageSpec)
}

module.exports = {
  PRESETS,
  evaluate,
  simulate
}
