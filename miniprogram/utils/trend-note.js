const { gameScore } = require('./stats.js')

const MIN_NOTE_SAMPLE = 5
const LONG_GAME_MS = 3.5 * 3600 * 1000

function _round(value) {
  return Math.round(Number(value) || 0)
}

function _fmt(value) {
  const n = _round(value)
  return `${n >= 0 ? '+' : ''}${n}`
}

function _durationMs(game) {
  if (!game || !game.startedAt || !game.endedAt) return null
  const ms = new Date(game.endedAt) - new Date(game.startedAt)
  return Number.isFinite(ms) && ms > 0 ? ms : null
}

function buildTrendSignals(games, openid) {
  const ordered = (games || [])
    .filter(g => g.status === 'ended' && gameScore(g, openid) !== null)
    .slice()
    .sort(
      (a, b) =>
        new Date(a.endedAt || a.startedAt) - new Date(b.endedAt || b.startedAt) ||
        String(a._id || '').localeCompare(String(b._id || ''))
    )

  const entries = ordered.map(g => {
    const score = gameScore(g, openid)
    const activePlayers = (g.players || []).filter(p => !p.eliminatedAt)
    const me = activePlayers.find(p => p.openid === openid) || (g.players || []).find(p => p.openid === openid) || {}
    return {
      score,
      hands: Math.max(1, Number(me.buyInCount) || 1),
      durationMs: _durationMs(g),
      playerCount: activePlayers.length || (g.players || []).length || 0
    }
  })

  const scores = entries.map(e => e.score)
  const recent = scores.slice(-5)
  const previous = scores.slice(-10, -5)
  const sum = values => values.reduce((total, value) => total + value, 0)
  const totalSum = sum(scores)
  const recentSum = sum(recent)
  const prevSum = sum(previous)

  let lossStreak = 0
  for (let i = scores.length - 1; i >= 0 && scores[i] < 0; i--) lossStreak++

  const wins = scores.filter(s => s > 0)
  const losses = scores.filter(s => s < 0)
  const totalLossAbs = Math.abs(sum(losses))
  const avgWin = wins.length ? _round(sum(wins) / wins.length) : 0
  const avgLoss = losses.length ? _round(totalLossAbs / losses.length) : 0
  const payoffRatio = avgWin > 0 && avgLoss > 0 ? Math.round((avgWin / avgLoss) * 100) / 100 : null
  const best = scores.length ? Math.max(...scores) : 0
  const worst = scores.length ? Math.min(...scores) : 0

  const shallow = entries.filter(e => e.hands <= 2)
  const deep = entries.filter(e => e.hands >= 3)
  const oneHandCount = entries.filter(e => e.hands === 1).length
  const deepLossAbs = Math.abs(sum(deep.filter(e => e.score < 0).map(e => e.score)))

  const shortGames = entries.filter(e => e.durationMs !== null && e.durationMs < LONG_GAME_MS)
  const longGames = entries.filter(e => e.durationMs !== null && e.durationMs >= LONG_GAME_MS)

  const smallTables = entries.filter(e => e.playerCount > 0 && e.playerCount <= 6)
  const largeTables = entries.filter(e => e.playerCount >= 7)

  return {
    sampleCount: scores.length,
    totalSum,
    overallAvg: scores.length ? _round(totalSum / scores.length) : 0,
    winCount: wins.length,
    lossCount: losses.length,
    winRate: scores.length ? Math.round((wins.length * 1000) / scores.length) / 10 : 0,
    avgWin,
    avgLoss,
    payoffRatio,
    best,
    worst,
    netWithoutBest: scores.length > 1 ? totalSum - best : 0,
    recentSum,
    prevSum,
    direction: recentSum > prevSum ? 'up' : recentSum < prevSum ? 'down' : 'flat',
    recentWins: recent.filter(score => score > 0).length,
    recentLosses: recent.filter(score => score < 0).length,
    recentBest: recent.length ? Math.max(...recent) : 0,
    recentWorst: recent.length ? Math.min(...recent) : 0,
    lossStreak,
    oneHandCount,
    shallowCount: shallow.length,
    shallowAvg: shallow.length ? _round(sum(shallow.map(e => e.score)) / shallow.length) : 0,
    shallowWins: shallow.filter(e => e.score > 0).length,
    deepCount: deep.length,
    deepAvg: deep.length ? _round(sum(deep.map(e => e.score)) / deep.length) : 0,
    deepWins: deep.filter(e => e.score > 0).length,
    deepLossShare: totalLossAbs > 0 ? Math.round((deepLossAbs * 100) / totalLossAbs) : 0,
    shortCount: shortGames.length,
    shortAvg: shortGames.length ? _round(sum(shortGames.map(e => e.score)) / shortGames.length) : 0,
    longCount: longGames.length,
    longAvg: longGames.length ? _round(sum(longGames.map(e => e.score)) / longGames.length) : 0,
    smallTableCount: smallTables.length,
    smallTableAvg: smallTables.length ? _round(sum(smallTables.map(e => e.score)) / smallTables.length) : 0,
    largeTableCount: largeTables.length,
    largeTableAvg: largeTables.length ? _round(sum(largeTables.map(e => e.score)) / largeTables.length) : 0
  }
}

function buildTrendNote(signals) {
  if (!signals || (signals.sampleCount || 0) < MIN_NOTE_SAMPLE) return { enough: false }

  const sampleCount = signals.sampleCount
  const recentSum = _round(signals.recentSum)
  const prevSum = _round(signals.prevSum)
  const recentAvg = _round(recentSum / 5)
  const overallAvg = Number.isFinite(signals.overallAvg) ? _round(signals.overallAvg) : recentAvg
  const recentWins = Number.isInteger(signals.recentWins) ? signals.recentWins : null
  const recentLosses = Number.isInteger(signals.recentLosses) ? signals.recentLosses : null
  const lossStreak = Number(signals.lossStreak) || 0

  // 1. 走势：近期动量与历史场均对比（一行纯数据，无套话）
  let observation
  const recordPart =
    recentWins !== null && recentLosses !== null ? `${recentWins} 正 ${recentLosses} 负，` : ''
  if (lossStreak >= 3) {
    observation = `近期连续 ${lossStreak} 场为负；近 5 场合计 ${_fmt(recentSum)}（场均 ${_fmt(recentAvg)}，总场均 ${_fmt(overallAvg)}）。`
  } else if (sampleCount >= 10) {
    const cmp =
      recentSum > prevSum
        ? `高于前 5 场（${_fmt(prevSum)}）`
        : recentSum < prevSum
          ? `低于前 5 场（${_fmt(prevSum)}）`
          : `与前 5 场（${_fmt(prevSum)}）持平`
    observation = `近 5 场 ${recordPart}合计 ${_fmt(recentSum)}，${cmp}，总场均 ${_fmt(overallAvg)}。`
  } else {
    const span =
      Number.isFinite(signals.recentWorst) && Number.isFinite(signals.recentBest)
        ? `，单场区间 ${_fmt(signals.recentWorst)} 至 ${_fmt(signals.recentBest)}`
        : ''
    observation = `近 5 场 ${recordPart}合计 ${_fmt(recentSum)}（场均 ${_fmt(recentAvg)}${span}）。`
  }

  // 2. 结构：胜负场均盈亏比 & 极值依赖度
  let perspective
  const winCount = Number(signals.winCount)
  const lossCount = Number(signals.lossCount)
  if (Number.isFinite(winCount) && Number.isFinite(lossCount)) {
    if (winCount > 0 && lossCount > 0) {
      const avgWin = _round(signals.avgWin)
      const avgLoss = _round(signals.avgLoss)
      const ratio = signals.payoffRatio || Math.round((avgWin / Math.max(1, avgLoss)) * 100) / 100
      let suffix = '，正负单场幅度大体相当。'
      if (signals.totalSum > 0 && signals.netWithoutBest < 0 && sampleCount >= 6) {
        suffix = `；剔除最高单场（+${_round(signals.best)}）后其余合计 ${_fmt(signals.netWithoutBest)}，总分依赖单场峰值。`
      } else if (ratio < 0.75) {
        suffix = '，负分场次平均回撤大于正分产出，小胜易被单场大亏抵消。'
      } else if (ratio >= 1.35) {
        suffix = '，正分场次平均产出明显高于负分回撤，得分结构稳健。'
      }
      perspective = `正分场均 +${avgWin} / 负分场均 -${avgLoss}（盈亏比 ${ratio.toFixed(2)}）${suffix}`
    } else if (lossCount === 0) {
      perspective = `${sampleCount} 场记录均未出现负分，场均 ${_fmt(overallAvg)}，单场最高 +${_round(signals.best)}。`
    } else {
      perspective = `${sampleCount} 场记录暂未出现正分，场均 ${_fmt(overallAvg)}，最大单场回撤 ${_fmt(signals.worst)}。`
    }
  } else {
    perspective = `当前累计 ${sampleCount} 场有效记录，近期单场最高 ${_fmt(signals.recentBest || 0)}、最低 ${_fmt(signals.recentWorst || 0)}。`
  }

  // 3. 深水（投入份数分水岭）
  const items = [
    { tag: '走势', text: observation },
    { tag: '结构', text: perspective }
  ]

  let deepLine = ''
  if (Number.isInteger(signals.deepCount) && Number.isInteger(signals.shallowCount)) {
    if (signals.deepCount > 0 && signals.shallowCount > 0) {
      const shareTail =
        signals.deepAvg < 0 && signals.deepLossShare >= 45
          ? `，占全部负分的 ${signals.deepLossShare}%`
          : ''
      deepLine = `1–2 手局（${signals.shallowCount} 场）场均 ${_fmt(signals.shallowAvg)}；3+ 手局（${signals.deepCount} 场）回正 ${signals.deepWins} 场、场均 ${_fmt(signals.deepAvg)}${shareTail}。`
    } else if (signals.deepCount === 0) {
      deepLine = `全部 ${sampleCount} 场均控制在 2 手以内（1 手 ${signals.oneHandCount || 0} 场），无 3+ 手深水透支。`
    } else {
      deepLine = `全部 ${sampleCount} 场均为 3+ 手深水局（回正 ${signals.deepWins} 场，场均 ${_fmt(signals.deepAvg)}）。`
    }
    items.push({ tag: '手数', text: deepLine })
  }

  // 4. 场景分化（时长耐力 vs 桌型人数，仅在双侧均有样本且存在实质分化时输出，不凑废话）
  let contextItem = null
  const durGap =
    signals.shortCount >= 2 && signals.longCount >= 2
      ? Math.abs(signals.longAvg - signals.shortAvg)
      : 0
  const tableGap =
    signals.smallTableCount >= 2 && signals.largeTableCount >= 2
      ? Math.abs(signals.largeTableAvg - signals.smallTableAvg)
      : 0
  const minMeaningfulGap = Math.max(20, Math.round(Math.abs(overallAvg) * 0.35))

  if (durGap >= tableGap && durGap >= minMeaningfulGap) {
    const verdict = signals.longAvg < signals.shortAvg ? '长局后程回撤偏大' : '持久局表现更稳'
    contextItem = {
      tag: '时长',
      text: `3.5 小时内（${signals.shortCount} 场）场均 ${_fmt(signals.shortAvg)}；超 3.5 小时（${signals.longCount} 场）场均 ${_fmt(signals.longAvg)}，${verdict}。`
    }
  } else if (tableGap > durGap && tableGap >= minMeaningfulGap) {
    const verdict =
      signals.largeTableAvg < signals.smallTableAvg ? '多人满桌回撤偏大' : '多人桌适应度更佳'
    contextItem = {
      tag: '桌型',
      text: `6 人及以下（${signals.smallTableCount} 场）场均 ${_fmt(signals.smallTableAvg)}；7 人以上（${signals.largeTableCount} 场）场均 ${_fmt(signals.largeTableAvg)}，${verdict}。`
    }
  }

  if (contextItem) items.push(contextItem)

  const action = (contextItem && contextItem.text) || deepLine || perspective

  return {
    enough: true,
    observation,
    perspective,
    action,
    items
  }
}

module.exports = {
  buildTrendSignals,
  buildTrendNote,
  MIN_NOTE_SAMPLE
}
