// utils/annual-report.js —— 个人年度手记（纯本地同步计算、多年度分卷、客观理性善意）
// 设计原则：
// 1. 零网络依赖：完全基于本人本地已结束战绩计算，耗时 < 5ms。
// 2. 严格隐私红线：同桌老友仅统计同场次数与陪伴时长，绝不计算或展示他人盈亏、胜负关系。
// 3. 客观、理性、善意：深挖 12 个月轨迹、前后半程演化、当场头名(MVP)、逆风翻盘、单手续航时长、最晚散场记忆与结构归因。
// 4. 分级退隐生命周期：12.25~次年1.15 为岁末迎新窗口（1.1~1.15 自动指向刚结束的上一年）；一年最多温和邀约 1 次，阅后首页退隐，战绩页永久归档可查。

const { WORDS } = require('./dailyWord.js')
const { gameScore } = require('./stats.js')

const GENERIC_NICKNAMES = new Set(['玩家', '庄家', '微信用户', '未设置昵称', '我'])
const WEEKDAY_NAMES = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

const WORD_BY_CHAR = Object.fromEntries(WORDS.map(item => [item.word, item]))

function _wxStorage() {
  return typeof wx !== 'undefined' && wx && typeof wx.getStorageSync === 'function' ? wx : null
}

function _promptKey(openid, year) {
  return `stax_annual_prompted_${year}_${openid}`
}

function _viewKey(openid, year) {
  return `stax_annual_viewed_${year}_${openid}`
}

function hasPromptedAnnual(openid, year) {
  const store = _wxStorage()
  if (!store || !openid || !year) return false
  try {
    return Boolean(store.getStorageSync(_promptKey(openid, year)))
  } catch (_) {
    return false
  }
}

function markAnnualPrompted(openid, year) {
  const store = _wxStorage()
  if (!store || !openid || !year) return
  try {
    store.setStorageSync(_promptKey(openid, year), Date.now())
  } catch (_) {}
}

function hasViewedAnnual(openid, year) {
  const store = _wxStorage()
  if (!store || !openid || !year) return false
  try {
    return Boolean(store.getStorageSync(_viewKey(openid, year)))
  } catch (_) {
    return false
  }
}

function markAnnualViewed(openid, year) {
  const store = _wxStorage()
  if (!store || !openid || !year) return
  try {
    store.setStorageSync(_viewKey(openid, year), Date.now())
  } catch (_) {}
}

// 岁末迎新窗口：12月25日~12月31日看当年；次年1月1日~1月15日自动回指刚结束的上一年
function getAnnualWindowState(now = new Date()) {
  const d = now instanceof Date ? now : new Date(now)
  const year = d.getFullYear()
  const month = d.getMonth() + 1
  const day = d.getDate()
  if (month === 12 && day >= 25) {
    return { inSeasonWindow: true, targetYear: year }
  }
  if (month === 1 && day <= 15) {
    return { inSeasonWindow: true, targetYear: year - 1 }
  }
  return { inSeasonWindow: false, targetYear: year }
}

function _gameTimestamp(game) {
  const raw = game && (game.endedAt || game.startedAt)
  if (!raw) return NaN
  const d = new Date(raw)
  return d.getTime()
}

function _gameLocalYear(game) {
  const ts = _gameTimestamp(game)
  if (!Number.isFinite(ts)) return null
  return new Date(ts).getFullYear()
}

function _isVisibleEndedGame(game, openid) {
  if (!game || !openid) return false
  if (game.status && game.status !== 'ended') return false
  if (game.deletedAt) return false
  if (Array.isArray(game.hiddenForOpenids) && game.hiddenForOpenids.includes(openid)) return false
  return (game.players || []).some(p => p && p.openid === openid && !p.eliminatedAt)
}

function listAvailableYears(games, openid) {
  const years = new Set()
  ;(games || []).forEach(g => {
    if (!_isVisibleEndedGame(g, openid)) return
    const y = _gameLocalYear(g)
    if (Number.isInteger(y) && y >= 2020 && y <= 2100) years.add(y)
  })
  return [...years].sort((a, b) => b - a)
}

function countGamesInYear(games, openid, year) {
  if (!year) return 0
  let count = 0
  ;(games || []).forEach(g => {
    if (_isVisibleEndedGame(g, openid) && _gameLocalYear(g) === Number(year)) count++
  })
  return count
}

function resolveAnnualEntry(input = {}) {
  const { games = [], openid = '', hasOngoingGame = false, now = new Date() } = input
  const availableYears = listAvailableYears(games, openid)
  const windowState = getAnnualWindowState(now)
  const targetYear = windowState.targetYear
  const targetYearGames = countGamesInYear(games, openid, targetYear)
  const viewed = hasViewedAnnual(openid, targetYear)
  const prompted = hasPromptedAnnual(openid, targetYear)

  const shouldAutoPopup = Boolean(
    openid &&
      windowState.inSeasonWindow &&
      !hasOngoingGame &&
      targetYearGames >= 3 &&
      !prompted &&
      !viewed
  )

  const showHomeBanner = Boolean(
    openid && windowState.inSeasonWindow && targetYearGames >= 1 && !viewed
  )

  const showProfileEntry = Boolean(
    openid && windowState.inSeasonWindow && targetYearGames >= 1
  )

  const archiveYear =
    windowState.inSeasonWindow && targetYearGames >= 1
      ? targetYear
      : availableYears[0] || null

  return {
    inSeasonWindow: windowState.inSeasonWindow,
    targetYear,
    targetYearGames,
    availableYears,
    archiveYear,
    volumeCount: availableYears.length,
    viewed,
    prompted,
    shouldAutoPopup,
    showHomeBanner,
    showProfileEntry,
    showHistoryArchive: availableYears.length >= 1
  }
}

function _hash(str) {
  let h = 5381
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h + str.charCodeAt(i)) & 0xffffffff
  }
  return Math.abs(h)
}

function _formatSigned(n) {
  const v = Math.round(Number(n) || 0)
  return v > 0 ? `+${v}` : `${v}`
}

function _formatMonthDay(ts) {
  const d = new Date(ts)
  return `${d.getMonth() + 1}月${d.getDate()}日`
}

function _formatDurationText(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return ''
  const totalMin = Math.round(ms / 60000)
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  if (h <= 0) return `${totalMin} 分钟`
  if (m === 0) return `${h} 小时`
  return `${h}h ${m}m`
}

function _formatHoursNumber(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return '0'
  const hours = ms / 3600000
  if (hours < 1) return (Math.round(hours * 10) / 10).toFixed(1)
  const rounded = Math.round(hours * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}

function _formatLateClock(ts) {
  const d = new Date(ts)
  const h = d.getHours()
  const m = String(d.getMinutes()).padStart(2, '0')
  const hh = String(h).padStart(2, '0')
  if (h < 6) return `凌晨 ${hh}:${m}`
  if (h < 7) return `清晨 ${hh}:${m}`
  return `深夜 ${hh}:${m}`
}

function _isMeaningfulName(name) {
  const s = typeof name === 'string' ? name.trim() : ''
  return !!s && !GENERIC_NICKNAMES.has(s)
}

function _pickAnnualWord(ctx) {
  const {
    year,
    openid,
    totalGames,
    totalProfit,
    winRate,
    payoffRatio,
    deepGames,
    avgHands,
    avgHours,
    deepRecoverRate
  } = ctx

  let archetype = 'steady'
  let personaTitle = '静水深流'
  let personaSub = '克制少补，进退皆有尺度'
  let pool = ['稳', '静', '清', '恒', '素', '安']
  let reason = '这一年你起手克制、步履有度，不争一时短长而自有章法。'

  if (totalGames < 3) {
    archetype = 'fresh'
    personaTitle = '初试锋芒'
    personaSub = '新席落座，好局刚刚开场'
    pool = ['清', '舒', '和', '朗']
    reason = '牌桌如茶席，初聚不争快慢，澄心落座便是好时光。'
  } else if (deepGames === 0 || (avgHands <= 1.35 && winRate >= 50)) {
    archetype = 'disciplined'
    personaTitle = '静水深流'
    personaSub = '严守边界，定力是最稳的底牌'
    pool = ['稳', '静', '恒', '清', '素', '安']
    reason = `全年场均仅 ${avgHands.toFixed(1)} 手，克制少补、进退有据，定力是你最稳的底牌。`
  } else if (totalProfit > 0 && (winRate >= 56 || payoffRatio >= 1.35)) {
    archetype = 'leading'
    personaTitle = '乘风破浪'
    personaSub = '顺势敢拿价值，节奏清醒果决'
    pool = ['健', '朗', '通', '达', '宽', '容', '正']
    reason = '顺势时敢于拿足价值，起落间保持清醒节律，格局与执行兼备。'
  } else if (avgHours >= 4.5 && totalProfit >= 0) {
    archetype = 'endurance'
    personaTitle = '长夜定海'
    personaSub = '越到后半程，越见耐心与读牌功底'
    pool = ['厚', '深', '笃', '缓', '润', '凝']
    reason = `场均同桌 ${avgHours.toFixed(1)} 小时仍能稳住后程判断，耐力与定力皆自厚积而来。`
  } else if (totalGames >= 12 && totalProfit >= 0) {
    archetype = 'companion'
    personaTitle = '满座生春'
    personaSub = '高频赴约，牌桌因你更显从容'
    pool = ['和', '畅', '融', '舒', '诚', '顺']
    reason = '良友同席、高频相聚，在轻松和悦的切磋里收获了稳健一季。'
  } else if (deepGames >= 2 && deepRecoverRate >= 45) {
    archetype = 'resilient'
    personaTitle = '逆风执炬'
    personaSub = '被动不乱阵脚，善于后程翻盘'
    pool = ['韧', '明', '活', '破', '觉', '锐']
    reason = '多次在被动局面下稳住心神打回节奏，逆风里更见韧劲。'
  } else {
    archetype = 'poised'
    personaTitle = '暮松守志'
    personaSub = '风浪里看清边界，蓄力下一程'
    pool = ['定', '守', '待', '敛', '悟', '谦', '简', '忍']
    reason = '顺境易谈从容，波动方验本心。看清回撤边界、守住章法，新岁自有转机。'
  }

  const chosenChar = pool[_hash(`${year}:${openid}:${archetype}`) % pool.length]
  const entry = WORD_BY_CHAR[chosenChar] || WORDS[0]
  return {
    word: entry.word,
    verse: entry.verse,
    verseLines: entry.verseLines,
    hexagram: entry.hexagram,
    reason,
    personaTitle,
    personaSub
  }
}

function buildAnnualReport(games, openid, options = {}) {
  const availableYears = listAvailableYears(games, openid)
  const windowState = getAnnualWindowState(options.now || new Date())
  const year = Number(options.year) || availableYears[0] || windowState.targetYear
  const resolveNickname = typeof options.resolveNickname === 'function' ? options.resolveNickname : null

  const yearRecords = []
  ;(games || []).forEach(g => {
    if (!_isVisibleEndedGame(g, openid)) return
    if (_gameLocalYear(g) !== year) return
    const score = gameScore(g, openid)
    if (score === null) return
    const ts = _gameTimestamp(g)
    const endedTs = g.endedAt ? new Date(g.endedAt).getTime() : NaN
    const activePlayers = (g.players || []).filter(p => p && !p.eliminatedAt)
    const me = activePlayers.find(p => p.openid === openid)
    const hands = Math.max(1, Number(me?.buyInCount) || 1)
    const meRawProfit = Number(me?.finalProfit ?? me?.profit) || 0
    const maxRawProfit = activePlayers.length
      ? Math.max(...activePlayers.map(p => Number(p.finalProfit ?? p.profit) || 0))
      : 0
    const isMvp = activePlayers.length >= 2 && maxRawProfit > 0 && meRawProfit === maxRawProfit
    const isHost = Boolean(g.hostOpenid && g.hostOpenid === openid)

    let durMs = 0
    if (g.startedAt && g.endedAt) {
      const diff = new Date(g.endedAt) - new Date(g.startedAt)
      if (Number.isFinite(diff) && diff > 0 && diff < 48 * 3600000) durMs = diff
    }
    yearRecords.push({
      _id: g._id,
      name: g.name || '朋友局记录',
      ts: Number.isFinite(ts) ? ts : 0,
      endedTs: Number.isFinite(endedTs) ? endedTs : 0,
      score,
      hands,
      durMs,
      isMvp,
      isHost,
      playerCount: activePlayers.length,
      activePlayers
    })
  })

  yearRecords.sort((a, b) => a.ts - b.ts)

  const totalGames = yearRecords.length
  if (totalGames === 0) {
    const emptyWord = _pickAnnualWord({
      year,
      openid,
      totalGames: 0,
      totalProfit: 0,
      winRate: 0,
      payoffRatio: 1,
      deepGames: 0,
      avgHands: 1,
      avgHours: 0,
      deepRecoverRate: 0
    })
    return {
      year,
      availableYears,
      isEmpty: true,
      isLite: true,
      totalGames: 0,
      annualWord: emptyWord
    }
  }

  // === 1. 同桌时光与 12 个月轨迹统计 ===
  let totalDurationMs = 0
  let longestRecord = null
  let latestNightRecord = null
  let latestNightScore = -1
  let totalHands = 0
  let totalSeats = 0
  let mvpCount = 0
  let hostCount = 0
  let comebackWins = 0

  const monthBuckets = Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    games: 0,
    wins: 0,
    netScore: 0
  }))
  const weekdayCounts = [0, 0, 0, 0, 0, 0, 0]
  const companionMap = new Map()
  const uniquePeerIds = new Set()

  yearRecords.forEach(rec => {
    totalDurationMs += rec.durMs
    totalHands += rec.hands
    totalSeats += rec.playerCount
    if (rec.isMvp) mvpCount++
    if (rec.isHost) hostCount++
    if (rec.hands >= 2 && rec.score > 0) comebackWins++

    if (!longestRecord || rec.durMs > longestRecord.durMs) longestRecord = rec

    if (rec.endedTs > 0) {
      const ed = new Date(rec.endedTs)
      const h = ed.getHours()
      const nightMin = (h < 7 ? h + 24 : h) * 60 + ed.getMinutes()
      // 21:00 至次日 06:59 视为夜场散场记忆
      if (nightMin >= 21 * 60 && nightMin > latestNightScore) {
        latestNightScore = nightMin
        latestNightRecord = rec
      }
    }

    if (rec.ts > 0) {
      const d = new Date(rec.ts)
      const mIdx = d.getMonth()
      monthBuckets[mIdx].games++
      monthBuckets[mIdx].netScore += rec.score
      if (rec.score > 0) monthBuckets[mIdx].wins++
      weekdayCounts[d.getDay()]++
    }

    rec.activePlayers.forEach(p => {
      if (!p.openid || p.openid === openid) return
      uniquePeerIds.add(p.openid)
      const prev = companionMap.get(p.openid) || { openid: p.openid, nickname: '', games: 0, durMs: 0 }
      prev.games++
      prev.durMs += rec.durMs
      const resolved = resolveNickname ? resolveNickname(p.openid) : ''
      if (_isMeaningfulName(resolved)) prev.nickname = resolved.trim()
      else if (_isMeaningfulName(p.nickname)) prev.nickname = p.nickname.trim()
      companionMap.set(p.openid, prev)
    })
  })

  // 12 个月微缩柱图与年度轨迹提炼
  const maxMonthGames = Math.max(1, ...monthBuckets.map(m => m.games))
  const activeMonths = monthBuckets.filter(m => m.games > 0).length
  const peakMonth = monthBuckets.slice().sort((a, b) => b.games - a.games || b.wins - a.wins)[0]
  const peakMonthNo = peakMonth && peakMonth.games > 0 ? peakMonth.month : 0
  const monthlyBars = monthBuckets.map(m => ({
    month: m.month,
    games: m.games,
    isPeak: m.month === peakMonthNo && m.games > 0,
    heightPct: m.games === 0 ? 10 : Math.max(24, Math.round((m.games / maxMonthGames) * 100)),
    tone: m.games === 0 ? 'empty' : m.netScore >= 0 ? 'pos' : 'neg'
  }))

  const peakMonthText =
    peakMonth && peakMonth.games >= 2
      ? `${peakMonth.month}月最密集（${peakMonth.games} 场）`
      : `全年跨越 ${activeMonths || 1} 个月份`

  let evolutionText = ''
  if (totalGames >= 6) {
    const mid = Math.floor(totalGames / 2)
    const firstHalf = yearRecords.slice(0, mid)
    const secondHalf = yearRecords.slice(mid)
    const firstWr = Math.round((firstHalf.filter(r => r.score > 0).length * 100) / firstHalf.length)
    const secondWr = Math.round((secondHalf.filter(r => r.score > 0).length * 100) / secondHalf.length)
    if (secondWr - firstWr >= 12) {
      evolutionText = `下半程胜率升至 ${secondWr}%（较上半程 +${secondWr - firstWr}%），渐入佳境`
    } else if (firstWr - secondWr >= 12) {
      evolutionText = `上半程胜率 ${firstWr}% 开局亮眼，下半程转入蓄力期`
    } else {
      evolutionText = `上下半程胜率稳定（${firstWr}% → ${secondWr}%），发挥匀称`
    }
  } else {
    evolutionText = `共在 ${activeMonths || 1} 个月份留下牌桌足迹`
  }

  const timeline = {
    monthlyBars,
    activeMonths,
    peakMonthText,
    evolutionText
  }

  const topCompanions = [...companionMap.values()]
    .filter(c => _isMeaningfulName(c.nickname))
    .sort((a, b) => b.games - a.games || b.durMs - a.durMs || a.openid.localeCompare(b.openid))
    .slice(0, 3)
    .map(c => ({
      openid: c.openid,
      nickname: c.nickname,
      games: c.games,
      hoursText: c.durMs >= 3600000 ? `${_formatHoursNumber(c.durMs)}h` : ''
    }))

  let bestWeekdayIdx = 0
  weekdayCounts.forEach((cnt, idx) => {
    if (cnt > weekdayCounts[bestWeekdayIdx]) bestWeekdayIdx = idx
  })
  const favoriteDayText =
    weekdayCounts[bestWeekdayIdx] > 0
      ? `${WEEKDAY_NAMES[bestWeekdayIdx]}最多（${weekdayCounts[bestWeekdayIdx]} 场）`
      : '--'

  // 单手平均续航时长（总同桌时长 / 总手数）：极其善意且客观的桌面生存力指标
  const hoursPerHandText =
    totalDurationMs >= 3600000 && totalHands > 0
      ? `${(totalDurationMs / 3600000 / totalHands).toFixed(1)} 小时/手`
      : `${(totalHands / totalGames).toFixed(1)} 手/场`

  const latestNightText = latestNightRecord
    ? `${_formatLateClock(latestNightRecord.endedTs)}（${_formatMonthDay(latestNightRecord.endedTs)}）`
    : hostCount > 0
      ? `作为房主发起 ${hostCount} 场`
      : `场均 ${Math.round((totalSeats / totalGames) * 10) / 10} 人同席`

  const nightHook = latestNightRecord
    ? {
      lead: `还记得 ${_formatMonthDay(latestNightRecord.endedTs)} 那一晚吗？散场已是`,
      hero: _formatLateClock(latestNightRecord.endedTs),
      sub: `那是今年收官最晚的一局（${latestNightRecord.name}）`
    }
    : longestRecord && longestRecord.durMs >= 30 * 60000
      ? {
        lead: `今年最投入的一次并肩，留在 ${_formatMonthDay(longestRecord.ts)}`,
        hero: _formatDurationText(longestRecord.durMs),
        sub: `${longestRecord.playerCount} 人同席切磋（${longestRecord.name}）`
      }
      : {
        lead: '这一年，大家最默契的开局日是',
        hero: WEEKDAY_NAMES[bestWeekdayIdx],
        sub: `全年共有 ${weekdayCounts[bestWeekdayIdx]} 场选在这一天相聚`
      }

  const companionship = {
    totalGames,
    totalHoursNum: _formatHoursNumber(totalDurationMs),
    hasDuration: totalDurationMs > 0,
    activeMonths,
    uniqueFriendsCount: uniquePeerIds.size,
    hostCount,
    avgPlayers: Math.round((totalSeats / totalGames) * 10) / 10,
    favoriteDayName: WEEKDAY_NAMES[bestWeekdayIdx],
    favoriteDayCount: weekdayCounts[bestWeekdayIdx],
    favoriteDayText,
    hoursPerHandText,
    nightHook,
    latestNightLabel: latestNightRecord ? '最晚收官' : hostCount > 0 ? '东道主印记' : '常规桌型',
    latestNightText,
    longestGame:
      longestRecord && longestRecord.durMs >= 30 * 60000
        ? {
          name: longestRecord.name,
          dateStr: longestRecord.ts ? _formatMonthDay(longestRecord.ts) : '',
          durationText: _formatDurationText(longestRecord.durMs),
          playerCount: longestRecord.playerCount
        }
        : null,
    topCompanion: topCompanions[0] || null,
    topCompanions
  }

  // === 2. 年度高光与实力画像 ===
  let totalProfit = 0
  let wins = 0
  let losses = 0
  let evens = 0
  let winSum = 0
  let lossAbsSum = 0
  let curWinStreak = 0
  let maxWinStreak = 0
  let bestWinRecord = null
  let steadiestRecord = null

  yearRecords.forEach(rec => {
    totalProfit += rec.score
    if (rec.score > 0) {
      wins++
      winSum += rec.score
      curWinStreak++
      if (curWinStreak > maxWinStreak) maxWinStreak = curWinStreak
      if (!bestWinRecord || rec.score > bestWinRecord.score) bestWinRecord = rec
    } else {
      curWinStreak = 0
      if (rec.score < 0) {
        losses++
        lossAbsSum += Math.abs(rec.score)
      } else {
        evens++
      }
    }
    if (
      !steadiestRecord ||
      Math.abs(rec.score) < Math.abs(steadiestRecord.score) ||
      (Math.abs(rec.score) === Math.abs(steadiestRecord.score) && rec.durMs > steadiestRecord.durMs)
    ) {
      steadiestRecord = rec
    }
  })

  const winRate = Math.round((wins * 1000) / totalGames) / 10
  const avgWin = wins > 0 ? Math.round(winSum / wins) : 0
  const avgLoss = losses > 0 ? Math.round(lossAbsSum / losses) : 0
  const payoffRatio = avgWin > 0 && avgLoss > 0 ? Math.round((avgWin / avgLoss) * 100) / 100 : avgWin > 0 ? 2 : 0

  const minBucketGames = totalGames >= 8 ? 3 : 2
  const candidateBuckets = [
    {
      label: '4-5人精简桌',
      list: yearRecords.filter(r => r.playerCount >= 2 && r.playerCount <= 5)
    },
    {
      label: '6-7人标准桌',
      list: yearRecords.filter(r => r.playerCount >= 6 && r.playerCount <= 7)
    },
    {
      label: '8人+满员桌',
      list: yearRecords.filter(r => r.playerCount >= 8)
    },
    {
      label: '1-2手轻装局',
      list: yearRecords.filter(r => r.hands <= 2)
    },
    {
      label: '4小时内中短局',
      list: yearRecords.filter(r => r.durMs > 0 && r.durMs < 4 * 3600000)
    },
    {
      label: '4小时+持久局',
      list: yearRecords.filter(r => r.durMs >= 4 * 3600000)
    }
  ]
    .filter(b => b.list.length >= minBucketGames)
    .map(b => {
      const bWins = b.list.filter(r => r.score > 0).length
      const bNonLoss = b.list.filter(r => r.score >= 0).length
      const bNet = b.list.reduce((s, r) => s + r.score, 0)
      return {
        label: b.label,
        games: b.list.length,
        winRate: Math.round((bWins * 100) / b.list.length),
        nonLossRate: Math.round((bNonLoss * 100) / b.list.length),
        avgScore: Math.round(bNet / b.list.length)
      }
    })
    .sort((a, b) => b.winRate - a.winRate || b.nonLossRate - a.nonLossRate || b.avgScore - a.avgScore || b.games - a.games)

  const topBucket = candidateBuckets[0] || null
  const comfortZone = topBucket
    ? {
      label: topBucket.label,
      detail:
          topBucket.winRate >= 50
            ? `${topBucket.games} 场 · 胜率 ${topBucket.winRate}%`
            : `${topBucket.games} 场 · 不败率 ${topBucket.nonLossRate}%`
    }
    : null

  const lowHandRecords = yearRecords.filter(r => r.hands <= 2)
  const deepHandRecords = yearRecords.filter(r => r.hands >= 3)
  const lowHandRate = Math.round((lowHandRecords.length * 100) / totalGames)
  const avgHandsNum = (totalHands / totalGames).toFixed(1)

  const highlightGame = bestWinRecord
    ? {
      kind: '年度代表局',
      name: bestWinRecord.name,
      dateStr: bestWinRecord.ts ? _formatMonthDay(bestWinRecord.ts) : '',
      valueText: _formatSigned(bestWinRecord.score),
      maskedValueText: `${bestWinRecord.playerCount}人局高光`,
      metaText: [
        bestWinRecord.ts ? _formatMonthDay(bestWinRecord.ts) : '',
        `${bestWinRecord.playerCount} 人`,
        bestWinRecord.durMs ? _formatDurationText(bestWinRecord.durMs) : ''
      ]
        .filter(Boolean)
        .join(' · ')
    }
    : steadiestRecord
      ? {
        kind: '年度稳守局',
        name: steadiestRecord.name,
        dateStr: steadiestRecord.ts ? _formatMonthDay(steadiestRecord.ts) : '',
        valueText: _formatSigned(steadiestRecord.score),
        maskedValueText: '克制稳守',
        metaText: `${steadiestRecord.hands} 手克制完赛`
      }
      : null

  const featParts = []
  if (mvpCount > 0) featParts.push(`${mvpCount} 次全场头名`)
  if (comebackWins > 0) featParts.push(`${comebackWins} 次补码逆转`)
  else if (maxWinStreak >= 2) featParts.push(`最长 ${maxWinStreak} 连胜`)
  if (hostCount >= 2 && featParts.length < 2) featParts.push(`发起组局 ${hostCount} 场`)
  if (!featParts.length) featParts.push(`${lowHandRate}% 场次 2 手内完赛`)

  const highlights = {
    totalGames,
    wins,
    losses,
    evens,
    winRate,
    mvpCount,
    comebackWins,
    maxWinStreak,
    avgHandsNum,
    lowHandRate,
    totalProfit,
    totalProfitStr: _formatSigned(totalProfit),
    maskedStateStr: totalProfit > 0 ? '水上收官' : totalProfit === 0 ? '持平收官' : '平实历练',
    highlightGame,
    comfortZone,
    featLine: featParts.join(' · '),
    rhythmBadge: featParts[0]
  }

  // === 3. 理性复盘镜 ===
  const mirror = []
  const isLite = totalGames < 3

  if (isLite) {
    mirror.push({
      tag: '样本',
      text: `本年度共记录 ${totalGames} 场，样本尚在起步阶段。随着场次累积，这里会自动拆解你的盈亏比、手数止损边界与最适配桌型。`,
      maskedText: `本年度共记录 ${totalGames} 场，样本尚在起步阶段。随着场次累积，这里会自动拆解你的盈亏比、手数止损边界与最适配桌型。`
    })
  } else {
    if (totalProfit > 0) {
      const bestScore = bestWinRecord ? bestWinRecord.score : 0
      const withoutBest = totalProfit - bestScore
      const ratioStr = avgLoss > 0 ? `（盈亏比 ${payoffRatio.toFixed(2)}x）` : ''
      const tail =
        withoutBest >= 0
          ? '剔除最高单场后全年仍处水上，优势来自持续稳定的正期望选择。'
          : '全年净胜主要由高光大局拉开差距，顺风局扩大战果的能力突出。'
      mirror.push({
        tag: '结构',
        text:
          avgLoss > 0
            ? `正分场均 +${avgWin}、负分场均 -${avgLoss}${ratioStr}。${tail}`
            : `全年 ${wins} 胜 0 负，保持全胜零回撤收官。`,
        maskedText:
          avgLoss > 0
            ? `全年胜率 ${winRate}%，正负场均盈亏比 ${payoffRatio.toFixed(2)}x。${tail}`
            : `全年 ${wins} 胜 0 负，保持全胜零回撤收官。`
      })
    } else {
      const sortedLosses = yearRecords
        .filter(r => r.score < 0)
        .map(r => Math.abs(r.score))
        .sort((a, b) => b - a)
      const topLossCount = Math.min(2, sortedLosses.length)
      const topLossSum = sortedLosses.slice(0, topLossCount).reduce((s, v) => s + v, 0)
      const topLossShare = lossAbsSum > 0 ? Math.round((topLossSum * 100) / lossAbsSum) : 0
      const restNet = totalProfit + topLossSum

      if (totalGames >= 5 && topLossCount > 0 && topLossShare >= 58 && restNet >= 0) {
        mirror.push({
          tag: '结构',
          text: `全年 ${topLossShare}% 的负分集中在波动最大的 ${topLossCount} 场局；其余 ${totalGames - topLossCount} 场合计 ${_formatSigned(restNet)}，常规状态下的基本盘其实很稳。`,
          maskedText: `全年 ${topLossShare}% 的回撤集中在波动最大的 ${topLossCount} 场局，其余 ${totalGames - topLossCount} 场整体处在水上或持平——常规基本盘其实很稳。`
        })
      } else if (winRate >= 48 && avgLoss > avgWin) {
        mirror.push({
          tag: '结构',
          text: `全年胜率达 ${winRate}%（赢场并不吃亏），总分回撤主要因负分场均（-${avgLoss}）高于正分场均（+${avgWin}），收窄单场大额回撤即可扭转曲线。`,
          maskedText: `全年胜率达 ${winRate}%（赢场并不吃亏），回撤主要因单场负向波动幅度大于正向场均（盈亏比 ${payoffRatio.toFixed(2)}x），收窄深水回撤即可扭转曲线。`
        })
      } else {
        const ratioPart = avgWin > 0 && avgLoss > 0 ? `（盈亏比 ${payoffRatio.toFixed(2)}x）` : ''
        mirror.push({
          tag: '结构',
          text: `全年正分场均 +${avgWin}、负分场均 -${avgLoss}${ratioPart}。短期净值起伏属正常样本波动，聚焦减少高回撤场景比纠结总分更有效。`,
          maskedText: `全年胜率 ${winRate}%${ratioPart}。短期净值起伏属正常样本波动，聚焦减少高回撤场景比纠结结果更有效。`
        })
      }
    }

    const avgHands = totalHands / totalGames
    const lowNonLoss = lowHandRecords.filter(r => r.score >= 0).length
    const lowRecoverRate = lowHandRecords.length
      ? Math.round((lowNonLoss * 100) / lowHandRecords.length)
      : 0
    const deepNonLoss = deepHandRecords.filter(r => r.score >= 0).length
    const deepRecoverRate = deepHandRecords.length
      ? Math.round((deepNonLoss * 100) / deepHandRecords.length)
      : 0
    const deepLossAbs = deepHandRecords
      .filter(r => r.score < 0)
      .reduce((s, r) => s + Math.abs(r.score), 0)
    const deepLossShare = lossAbsSum > 0 ? Math.round((deepLossAbs * 100) / lossAbsSum) : 0

    if (deepHandRecords.length === 0) {
      mirror.push({
        tag: '定力',
        text: `全年 ${totalGames} 场全部控制在 2 手以内完赛（不败率 ${lowRecoverRate}%），零深水失控局，止损纪律非常扎实。`,
        maskedText: `全年 ${totalGames} 场全部控制在 2 手以内完赛（不败率 ${lowRecoverRate}%），零深水失控局，止损纪律非常扎实。`
      })
    } else if (deepLossShare >= 50 && lowHandRecords.length >= 2) {
      mirror.push({
        tag: '定力',
        text: `你在 1~2 手常规局（${lowHandRecords.length} 场）不败率达 ${lowRecoverRate}%；而 ${deepHandRecords.length} 场 3+ 手深水局占了全年负分总量的 ${deepLossShare}%。守住单场 2 手边界是新一年最清晰的抓手。`,
        maskedText: `你在 1~2 手常规局（${lowHandRecords.length} 场）不败率达 ${lowRecoverRate}%；而 ${deepHandRecords.length} 场 3+ 手深水局占了全年回撤总量的 ${deepLossShare}%。守住单场 2 手边界是新一年最清晰的抓手。`
      })
    } else if (deepHandRecords.length >= 2 && deepRecoverRate >= 50) {
      mirror.push({
        tag: '定力',
        text: `在 ${deepHandRecords.length} 场 3 手以上的被动局里，你有 ${deepRecoverRate}% 最终打回水上或持平，逆风局的心态稳定性亮眼。`,
        maskedText: `在 ${deepHandRecords.length} 场 3 手以上的被动局里，你有 ${deepRecoverRate}% 最终打回水上或持平，逆风局的心态稳定性亮眼。`
      })
    } else {
      mirror.push({
        tag: '定力',
        text: `全年场均投入 ${avgHands.toFixed(1)} 手，其中 1~2 手局（${lowHandRecords.length} 场）不败率 ${lowRecoverRate}%，轻装节奏下发挥更稳。`,
        maskedText: `全年场均投入 ${avgHands.toFixed(1)} 手，其中 1~2 手局（${lowHandRecords.length} 场）不败率 ${lowRecoverRate}%，轻装节奏下发挥更稳。`
      })
    }

    const shortGames = yearRecords.filter(r => r.durMs > 0 && r.durMs < 4.5 * 3600000)
    const longGames = yearRecords.filter(r => r.durMs >= 4.5 * 3600000)
    const shortWr = shortGames.length
      ? Math.round((shortGames.filter(r => r.score > 0).length * 100) / shortGames.length)
      : 0
    const longWr = longGames.length
      ? Math.round((longGames.filter(r => r.score > 0).length * 100) / longGames.length)
      : 0

    const midTable = yearRecords.filter(r => r.playerCount > 0 && r.playerCount <= 7)
    const fullTable = yearRecords.filter(r => r.playerCount >= 8)
    const midWr = midTable.length
      ? Math.round((midTable.filter(r => r.score > 0).length * 100) / midTable.length)
      : 0
    const fullWr = fullTable.length
      ? Math.round((fullTable.filter(r => r.score > 0).length * 100) / fullTable.length)
      : 0

    if (shortGames.length >= 2 && longGames.length >= 2 && shortWr - longWr >= 18) {
      const note = `4.5 小时内场次胜率 ${shortWr}%，而超 4.5 小时持久局降至 ${longWr}%；后半程精力下降时建议主动收紧边缘起手。`
      mirror.push({ tag: '节律', text: note, maskedText: note })
    } else if (shortGames.length >= 2 && longGames.length >= 2 && longWr - shortWr >= 15) {
      const note = `超 4.5 小时的持久局胜率达 ${longWr}%（高于中短局的 ${shortWr}%），长线耐心与后程读牌是你的明显长板。`
      mirror.push({ tag: '节律', text: note, maskedText: note })
    } else if (midTable.length >= 2 && fullTable.length >= 2 && Math.abs(midWr - fullWr) >= 18) {
      const better =
        fullWr > midWr
          ? `8 人以上满员桌胜率 ${fullWr}%（高于 7 人内桌的 ${midWr}%），多人底池的成牌价值把握更稳。`
          : `7 人以内桌型胜率 ${midWr}%（高于 8 人+满桌的 ${fullWr}%），满员桌前位可再收紧一档入池率。`
      mirror.push({ tag: '桌型', text: better, maskedText: better })
    } else {
      const avgHours = totalDurationMs > 0 ? (totalDurationMs / totalGames / 3600000).toFixed(1) : null
      const note = avgHours
        ? `全年场均同桌 ${avgHours} 小时、场均 ${companionship.avgPlayers} 人同席，在熟悉的节奏与位置纪律内发挥最为从容。`
        : `全年场均 ${companionship.avgPlayers} 人同席，保持位置纪律与稳定出手节奏最为关键。`
      mirror.push({ tag: '节律', text: note, maskedText: note })
    }
  }

  // === 4. 岁末一字 ===
  const deepNonLossCount = deepHandRecords.filter(r => r.score >= 0).length
  const annualWord = _pickAnnualWord({
    year,
    openid,
    totalGames,
    totalProfit,
    winRate,
    payoffRatio,
    deepGames: deepHandRecords.length,
    avgHands: totalHands / totalGames,
    avgHours: totalDurationMs > 0 ? totalDurationMs / totalGames / 3600000 : 0,
    deepRecoverRate: deepHandRecords.length
      ? Math.round((deepNonLossCount * 100) / deepHandRecords.length)
      : 0
  })

  return {
    year,
    availableYears,
    isEmpty: false,
    isLite,
    totalGames,
    timeline,
    companionship,
    highlights,
    mirror,
    annualWord
  }
}

module.exports = {
  getAnnualWindowState,
  listAvailableYears,
  countGamesInYear,
  resolveAnnualEntry,
  hasPromptedAnnual,
  markAnnualPrompted,
  hasViewedAnnual,
  markAnnualViewed,
  buildAnnualReport
}
