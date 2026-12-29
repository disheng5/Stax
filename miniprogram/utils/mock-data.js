// utils/mock-data.js — Demo 模式的内存种子数据
// 当 envId 未配置时使用；模拟"你 + Bob + Carol 三人"已经打了 5 局历史 + 1 局正在进行

const MY_OPENID = 'mock_me'
const NOW = Date.now()
const day = 24 * 3600 * 1000

// 当前用户档案
const me = {
  _id: 'user_me',
  _openid: MY_OPENID,
  nickname: 'Demo 玩家',
  avatar: '',
  createdAt: new Date(NOW - 30 * day),
  stats: {
    totalGames: 5,
    totalProfit: 230,
    biggestWin: 180,
    biggestLoss: -90,
    wins: 3
  }
}

const players3 = [
  { openid: MY_OPENID,    nickname: 'Demo 玩家', avatar: '' },
  { openid: 'mock_bob',   nickname: 'Bob',       avatar: '' },
  { openid: 'mock_carol', nickname: 'Carol',     avatar: '' }
]

function makeBlindStructure(sb, bb) {
  const out = []; let curSb = sb, curBb = bb
  for (let i = 0; i < 12; i++) {
    out.push({ sb: curSb, bb: curBb, ante: i >= 4 ? Math.floor(curBb / 4) : 0 })
    if (i % 2 === 1) { curSb *= 2; curBb *= 2 } else { curSb = Math.floor(curSb * 1.5); curBb = Math.floor(curBb * 1.5) }
  }
  return out
}

function endedGame(idx, daysAgo, profits) {
  const startedAt = new Date(NOW - daysAgo * day - 2 * 3600 * 1000)
  const endedAt = new Date(NOW - daysAgo * day)
  const playersWithProfit = players3.map((p, i) => {
    const profit = profits[i]
    const totalBuyIn = 100 + (i === 0 ? Math.abs(Math.min(0, profit)) : 0)
    return {
      ...p,
      buyInCount: 1 + (i === 0 ? 1 : 0),
      totalBuyIn,
      currentStack: totalBuyIn + profit,
      finalStack: totalBuyIn + profit,
      profit,
      finalProfit: profit,
      share: 0,
      joinedAt: startedAt,
      eliminatedAt: profit <= -100 ? endedAt : null
    }
  })
  return {
    _id: 'game_hist_' + idx,
    hostOpenid: MY_OPENID,
    name: `Demo 牌局 #${idx + 1}`,
    status: 'ended',
    buyIn: 100,
    smallBlind: 10,
    bigBlind: 20,
    blindUpMinutes: 20,
    blindStructure: makeBlindStructure(10, 20),
    currentLevel: 0,
    levelStartedAt: startedAt,
    paused: false,
    pausedAt: null,
    pausedAccumMs: 0,
    startedAt,
    endedAt,
    inviteCode: 'DEMO0' + (idx + 1),
    players: playersWithProfit,
    totalPot: playersWithProfit.reduce((s, p) => s + p.totalBuyIn, 0),
    extraCost: idx === 0 ? 30 : 0,
    aaMode: idx === 0 ? 'winnerByRatio' : 'none',
    shareTotal: 0
  }
}

const historyGames = [
  endedGame(0, 1,  [ 180, -90, -90 ]),
  endedGame(1, 4,  [ -50, 100, -50 ]),
  endedGame(2, 7,  [ 60, -30, -30 ]),
  endedGame(3, 12, [ 120, -60, -60 ]),
  endedGame(4, 18, [ -80, 40, 40 ])
]

// 当前正在进行的牌局
const ongoingGame = {
  _id: 'game_live_demo',
  hostOpenid: MY_OPENID,
  name: '今晚的 Demo 局',
  status: 'ongoing',
  buyIn: 100,
  smallBlind: 10,
  bigBlind: 20,
  blindUpMinutes: 20,
  blindStructure: makeBlindStructure(10, 20),
  currentLevel: 1,
  levelStartedAt: new Date(NOW - 8 * 60 * 1000),  // 8 分钟前
  paused: false,
  pausedAt: null,
  pausedAccumMs: 0,
  startedAt: new Date(NOW - 25 * 60 * 1000),
  endedAt: null,
  inviteCode: 'DEMO99',
  players: [
    { openid: MY_OPENID,    nickname: 'Demo 玩家', avatar: '', buyInCount: 1, totalBuyIn: 100, currentStack: 150, finalStack: null, profit: 0, joinedAt: new Date(NOW - 25 * 60 * 1000), eliminatedAt: null, seat: 3 },
    { openid: 'mock_bob',   nickname: 'Bob',       avatar: '', buyInCount: 2, totalBuyIn: 200, currentStack: 80,  finalStack: null, profit: 0, joinedAt: new Date(NOW - 24 * 60 * 1000), eliminatedAt: null, seat: 5 },
    { openid: 'mock_carol', nickname: 'Carol',     avatar: '', buyInCount: 1, totalBuyIn: 100, currentStack: 70,  finalStack: null, profit: 0, joinedAt: new Date(NOW - 22 * 60 * 1000), eliminatedAt: null, seat: 8 }
  ],
  totalPot: 400
}

// 流水
const transactions = [
  { _id: 'tx_1', gameId: 'game_live_demo', type: 'buyIn', playerOpenid: MY_OPENID,    amount: 100, operatorOpenid: MY_OPENID,    byHost: true,  revoked: false, timestamp: new Date(NOW - 25 * 60 * 1000) },
  { _id: 'tx_2', gameId: 'game_live_demo', type: 'buyIn', playerOpenid: 'mock_bob',   amount: 100, operatorOpenid: 'mock_bob',   byHost: false, revoked: false, timestamp: new Date(NOW - 24 * 60 * 1000) },
  { _id: 'tx_3', gameId: 'game_live_demo', type: 'buyIn', playerOpenid: 'mock_carol', amount: 100, operatorOpenid: 'mock_carol', byHost: false, revoked: false, timestamp: new Date(NOW - 22 * 60 * 1000) },
  { _id: 'tx_4', gameId: 'game_live_demo', type: 'rebuy', playerOpenid: 'mock_bob',   amount: 100, operatorOpenid: 'mock_bob',   byHost: false, revoked: false, timestamp: new Date(NOW - 8 * 60 * 1000) }
]

// 术语词典子集（10 条用于 demo，与 packageLearn/utils/terms-data.js 保持合规口径一致）
const terms = [
  { _id: 'term_1', termEn: 'Community Cards', termCn: '公共牌',     category: 'rule',     definition: '桌面中央依次翻开的五张共享牌，所有在局参与者均可将其与私有手牌组合。', example: '公共牌分翻牌（3 张）、转牌（1 张）、河牌（1 张）三个阶段亮出。' },
  { _id: 'term_2', termEn: 'Pre-flop',        termCn: '翻牌前阶段', category: 'rule',     definition: '每人拿到两张私有手牌、尚未翻开任何公共牌时的第一轮表态阶段。',         example: '翻牌前的信息主要来自各自的行动顺位与表态节奏。' },
  { _id: 'term_3', termEn: 'Button (BTN)',    termCn: '按钮位',     category: 'position', definition: '标记每局起始基准的圆牌位置；翻牌后各阶段均排在最后一位表态，视野最完整。', example: '每结束一局，按钮标记按顺时针移交给下一位参与者。' },
  { _id: 'term_4', termEn: 'UTG',             termCn: '首行动前位', category: 'position', definition: '翻牌前第一位表态的席位，身后所有人都尚未行动，对起手质量要求最高。',   example: '满桌时首行动前位宜坚持高标准筛选。' },
  { _id: 'term_5', termEn: 'Flop',            termCn: '翻牌阶段',   category: 'rule',     definition: '第一轮表态结束后，桌面一次性同时翻开的前三张公共牌。',                 example: '翻牌亮出后组合轮廓初步显现。' },
  { _id: 'term_6', termEn: 'Check',           termCn: '观望 / 过牌', category: 'action',  definition: '当前阶段前序无人发起推进时，选择不追加积分并把表态权顺延给下一位。',   example: '翻牌面结构复杂时，先过牌观察是常见的稳健选择。' },
  { _id: 'term_7', termEn: 'Initiative',      termCn: '主动推进',   category: 'action',   definition: '在当前轮次率先发起或上调参与额度，掌握对局节奏与叙事主导权。',         example: '强成牌主动推进可明确对手范围。' },
  { _id: 'term_8', termEn: 'Pocket Pair',     termCn: '口袋对子',   category: 'hand',     definition: '两张私有手牌点数相同，开局即自带一对基础牌力。',                       example: '口袋对子在翻牌阶段提升为三条的概率约为 11.8%。' },
  { _id: 'term_9', termEn: 'Rule of 4 and 2', termCn: '四二速算法则', category: 'concept', definition: '桌面心算成牌率的经典近似公式：翻牌看河牌乘 4%，转牌看河牌乘 2%。',    example: '9 张同花补牌翻牌到河牌成牌率约 36%。' },
  { _id: 'term_10', termEn: 'Equity',         termCn: '牌面胜率',   category: 'concept',  definition: '在假定后续公共牌全部随机发完的前提下，当前手牌最终胜出的理论概率百分比。', example: '翻牌前 AA 面对 KK 的理论胜率约为 81% 对 19%。' }
]

// 169 起手牌（同 seed/handRanks.json 的生成规则）
function genHandRanks() {
  const ranks = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2']
  function tier(i, j) {
    if (i === j) {
      if (i <= 1) return 'premium'
      if (i <= 3) return 'strong'
      if (i <= 6) return 'playable'
      return 'marginal'
    }
    const hi = Math.min(i, j), lo = Math.max(i, j), suited = i < j
    if (suited) {
      if (hi === 0 && lo <= 4) return 'premium'
      if (hi === 0) return 'strong'
      if (hi === 1 && lo <= 4) return 'strong'
      if (hi === 1 && lo <= 7) return 'playable'
      if (hi === 2 && lo <= 5) return 'playable'
      if (hi === 3 && lo <= 5) return 'playable'
      if (lo - hi === 1 && hi <= 7) return 'playable'
      if (lo - hi === 2 && hi <= 7) return 'marginal'
      return 'trash'
    }
    if (hi === 0 && lo === 1) return 'premium'
    if (hi === 0 && lo <= 3) return 'strong'
    if (hi === 0 && lo === 4) return 'playable'
    if (hi === 0) return 'marginal'
    if (hi === 1 && lo <= 3) return 'strong'
    if (hi === 1 && lo === 4) return 'playable'
    if (hi === 2 && lo === 3) return 'playable'
    if (hi === 1) return 'marginal'
    if (hi === 2 || hi === 3) return 'marginal'
    return 'trash'
  }
  const out = []; let id = 1
  for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++) {
    let hand
    if (i === j) hand = ranks[i] + ranks[j]
    else if (i < j) hand = ranks[i] + ranks[j] + 's'
    else hand = ranks[j] + ranks[i] + 'o'
    out.push({ _id: 'hr_' + id++, hand, tier: tier(i, j), position: 'any', recommendation: '' })
  }
  return out
}

function buildSeed() {
  return {
    MY_OPENID,
    users: [me],
    games: [...historyGames, ongoingGame],
    transactions: transactions.slice(),
    terms: terms.slice(),
    handRanks: genHandRanks()
  }
}

module.exports = { buildSeed, MY_OPENID }
