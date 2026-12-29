// utils/annual-report.js —— 个人年度手记（纯本地同步计算、多年度分卷、客观理性善意）
// 融合「全员年度年鉴 & 强度分析」核心高价值维度：
// 1. 年度首尾时光胶囊（初局与收官局名称、跨越日夜数、累计总手数）
// 2. 牌局强度指数（常态基准 50：人均手数 35% + 盈亏标准差 35% + 补码速率 20% + 首尾极差 10%）、登场均强度与亲历巅峰战
// 3. 个人 1—9 号黄金座次实测谱（各号位胜率、夺冠数与个人天选宝座）
// 4. 桌边硬核单项印记（一手取胜、夺魁效率、现役/最长连胜、跨凌晨场次、补码逆风翻盘、单手续航、精准平局、主理组局）
// 5. 水上收官 / 水下蓄力温润水位定调与三维度理性复盘（含高低烈度大局适应力对比）

const { WORDS } = require('./dailyWord.js')
const { gameScore } = require('./stats.js')

const GENERIC_NICKNAMES = new Set(['玩家', '庄家', '微信用户', '未设置昵称', '我'])
const WEEKDAY_NAMES = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const WORD_BY_CHAR = Object.fromEntries(WORDS.map(item => [item.word, item]))

// 与《游戏战绩与强度分析》严格一致的四因子常态基准中位数（无量纲买入份数比，跨盲注级别通用，常态 = 50）
const INTENSITY_BASELINES = [6.0, 4.161672, 0.85141, 8.432]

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
  return new Date(raw).getTime()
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

function _formatDotDate(ts) {
  const d = new Date(ts)
  return `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
}

function _cleanGameTitle(name) {
  const raw = String(name || '朋友局记录').trim()
  // 去掉末尾常见的“（12-26）”重复日期括号让叙事行更精炼
  const stripped = raw.replace(/[（(]\d{1,2}-\d{1,2}[)）]$/, '').trim()
  return stripped || raw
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

function _quantileLinear(sortedArr, q) {
  if (!sortedArr.length) return 0
  if (sortedArr.length === 1) return sortedArr[0]
  const pos = (sortedArr.length - 1) * q
  const lo = Math.floor(pos)
  const hi = Math.ceil(pos)
  return sortedArr[lo] + (pos - lo) * (sortedArr[hi] - sortedArr[lo])
}

// 计算单场对局强度指数（常态基准 = 50）
function computeGameIntensity(game, activePlayers, durMs) {
  const n = activePlayers.length
  if (n < 2) return null
  const rawBuyIn = Number(game.buyIn)
  const inferredBuyIn =
    rawBuyIn > 0
      ? rawBuyIn
      : (() => {
        const sample = activePlayers.find(p => Number(p.totalBuyIn) > 0 && Number(p.buyInCount) > 0)
        return sample ? Number(sample.totalBuyIn) / Number(sample.buyInCount) : 500
      })()
  const buyIn = Math.max(1, inferredBuyIn)
  const totalHandsOnTable = activePlayers.reduce(
    (s, p) => s + Math.max(1, Number(p.buyInCount) || 1),
    0
  )
  const rawPot = Number(game.totalPot)
  const pot = rawPot > 0 ? rawPot : totalHandsOnTable * buyIn

  const profits = activePlayers.map(p => Number(p.finalProfit ?? p.profit) || 0)
  if (!profits.some(v => v !== 0) && totalHandsOnTable <= n) return 28

  const mean = profits.reduce((s, v) => s + v, 0) / n
  const variance = profits.reduce((s, v) => s + (v - mean) * (v - mean), 0) / n
  const sd = Math.sqrt(variance) / buyIn

  const avgHands = pot / buyIn / n
  const durHours = durMs > 0 ? Math.max(0.5, durMs / 3600000) : 4.0
  const rebuyPace = Math.max(0, avgHands - 1.0) / durHours

  const sortedProfits = profits.slice().sort((a, b) => a - b)
  const qSpread = (_quantileLinear(sortedProfits, 0.9) - _quantileLinear(sortedProfits, 0.1)) / buyIn

  const [b0, b1, b2, b3] = INTENSITY_BASELINES
  const rawScore =
    50.0 *
    (0.35 * (avgHands / b0) +
      0.35 * (sd / b1) +
      0.20 * (rebuyPace / b2) +
      0.10 * (qSpread / b3))
  return Math.max(15, Math.min(260, Math.round(rawScore)))
}

function getIntensityTier(score) {
  if (!Number.isFinite(score) || score <= 0) return '常态'
  if (score < 35) return '平稳'
  if (score <= 54) return '常态'
  if (score <= 79) return '激烈'
  if (score <= 99) return '高强度'
  return '巅峰烈度'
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
    deepRecoverRate,
    comebackWins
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
  } else if (comebackWins >= 3 || (deepGames >= 2 && deepRecoverRate >= 45)) {
    archetype = 'resilient'
    personaTitle = '逆风执炬'
    personaSub = '被动不乱阵脚，善于后程翻盘'
    pool = ['韧', '明', '活', '破', '觉', '锐']
    reason = '多次在补码被动局面下稳住心神打回水上，逆风里更见硬朗韧劲。'
  } else {
    archetype = 'poised'
    personaTitle = '暮松守志'
    personaSub = '风浪里看清边界，水下蓄力待新局'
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
    const startTs = g.startedAt ? new Date(g.startedAt).getTime() : NaN
    const endedTs = g.endedAt ? new Date(g.endedAt).getTime() : NaN
    const ts = Number.isFinite(endedTs) ? endedTs : Number.isFinite(startTs) ? startTs : 0
    const activePlayers = (g.players || []).filter(p => p && !p.eliminatedAt)
    const me = activePlayers.find(p => p.openid === openid)
    const hands = Math.max(1, Number(me?.buyInCount) || 1)
    const seat = Number(me?.seat) >= 1 && Number(me?.seat) <= 9 ? Number(me.seat) : 0
    const meRawProfit = Number(me?.finalProfit ?? me?.profit) || 0
    const maxRawProfit = activePlayers.length
      ? Math.max(...activePlayers.map(p => Number(p.finalProfit ?? p.profit) || 0))
      : 0
    const isMvp = activePlayers.length >= 2 && maxRawProfit > 0 && meRawProfit === maxRawProfit
    const isHost = Boolean(g.hostOpenid && g.hostOpenid === openid)
    const tableHands = activePlayers.reduce((s, p) => s + Math.max(1, Number(p.buyInCount) || 1), 0)

    let durMs = 0
    if (Number.isFinite(startTs) && Number.isFinite(endedTs)) {
      const diff = endedTs - startTs
      if (diff > 0 && diff < 48 * 3600000) durMs = diff
    }

    const intensity = computeGameIntensity(g, activePlayers, durMs)

    yearRecords.push({
      _id: g._id,
      name: g.name || '朋友局记录',
      cleanName: _cleanGameTitle(g.name),
      ts,
      startTs: Number.isFinite(startTs) ? startTs : ts,
      endedTs: Number.isFinite(endedTs) ? endedTs : 0,
      score,
      hands,
      tableHands,
      seat,
      durMs,
      intensity,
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
      deepRecoverRate: 0,
      comebackWins: 0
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

  // === 1. 首尾时光胶囊、深夜与牌桌强度轨迹 ===
  const firstRec = yearRecords[0]
  const lastRec = yearRecords[yearRecords.length - 1]
  const spanDays =
    totalGames > 1 && firstRec.startTs > 0 && lastRec.ts >= firstRec.startTs
      ? Math.max(1, Math.round((lastRec.ts - firstRec.startTs) / (24 * 3600000)) + 1)
      : 1
  const journeyCapsule =
    totalGames > 1 && firstRec.startTs > 0 && lastRec.ts > 0
      ? `${_formatDotDate(firstRec.startTs)}「${firstRec.cleanName}」至 ${_formatDotDate(lastRec.ts)}「${lastRec.cleanName}」 · 跨越 ${spanDays} 个日夜`
      : firstRec.ts > 0
        ? `${_formatDotDate(firstRec.ts)}「${firstRec.cleanName}」 · 年度首席存档`
        : ''

  let totalDurationMs = 0
  let longestRecord = null
  let latestNightRecord = null
  let latestNightScore = -1
  let afterMidnightCount = 0
  let totalHands = 0
  let totalSeats = 0
  let mvpCount = 0
  let hostCount = 0
  let comebackWins = 0
  let oneBulletWins = 0
  let oneBulletMvps = 0
  let intensitySum = 0
  let intensityCount = 0
  let peakIntensityRec = null

  const monthBuckets = Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    games: 0,
    wins: 0,
    netScore: 0,
    intensitySum: 0,
    intensityCount: 0
  }))
  const weekdayCounts = [0, 0, 0, 0, 0, 0, 0]
  const companionMap = new Map()
  const uniquePeerIds = new Set()
  const seatStats = Array.from({ length: 9 }, (_, idx) => ({
    seat: idx + 1,
    games: 0,
    wins: 0,
    mvps: 0,
    netScore: 0
  }))

  yearRecords.forEach(rec => {
    totalDurationMs += rec.durMs
    totalHands += rec.hands
    totalSeats += rec.playerCount
    if (rec.isMvp) mvpCount++
    if (rec.isHost) hostCount++
    if (rec.hands >= 2 && rec.score > 0) comebackWins++
    if (rec.hands === 1 && rec.score > 0) {
      oneBulletWins++
      if (rec.isMvp) oneBulletMvps++
    }

    if (Number.isFinite(rec.intensity)) {
      intensitySum += rec.intensity
      intensityCount++
      if (!peakIntensityRec || rec.intensity > peakIntensityRec.intensity) {
        peakIntensityRec = rec
      }
    }

    if (rec.seat >= 1 && rec.seat <= 9) {
      const sb = seatStats[rec.seat - 1]
      sb.games++
      sb.netScore += rec.score
      if (rec.score > 0) sb.wins++
      if (rec.isMvp) sb.mvps++
    }

    if (!longestRecord || rec.durMs > longestRecord.durMs) longestRecord = rec

    if (rec.endedTs > 0) {
      const ed = new Date(rec.endedTs)
      const h = ed.getHours()
      if (h >= 0 && h < 7) afterMidnightCount++
      const nightMin = (h < 7 ? h + 24 : h) * 60 + ed.getMinutes()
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
      if (Number.isFinite(rec.intensity)) {
        monthBuckets[mIdx].intensitySum += rec.intensity
        monthBuckets[mIdx].intensityCount++
      }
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

  const avgIntensity =
    intensityCount > 0 ? Math.round((intensitySum / intensityCount) * 10) / 10 : 50
  const intensityTier = getIntensityTier(avgIntensity)

  const maxMonthGames = Math.max(1, ...monthBuckets.map(m => m.games))
  const activeMonths = monthBuckets.filter(m => m.games > 0).length
  const peakMonth = monthBuckets.slice().sort((a, b) => b.games - a.games || b.wins - a.wins)[0]
  const peakMonthNo = peakMonth && peakMonth.games > 0 ? peakMonth.month : 0
  const monthlyBars = monthBuckets.map(m => ({
    month: m.month,
    games: m.games,
    avgIntensity: m.intensityCount > 0 ? Math.round(m.intensitySum / m.intensityCount) : 0,
    isPeak: m.month === peakMonthNo && m.games > 0,
    heightPct: m.games === 0 ? 10 : Math.max(24, Math.round((m.games / maxMonthGames) * 100)),
    tone: m.games === 0 ? 'empty' : m.netScore >= 0 ? 'pos' : 'neg'
  }))

  const peakMonthText =
    peakMonth && peakMonth.games >= 2
      ? `${peakMonth.month}月最密集（${peakMonth.games}场）`
      : `跨越 ${activeMonths || 1} 个月份`

  let evolutionText = ''
  if (totalGames >= 6) {
    const mid = Math.floor(totalGames / 2)
    const firstHalf = yearRecords.slice(0, mid)
    const secondHalf = yearRecords.slice(mid)
    const firstWr = Math.round((firstHalf.filter(r => r.score > 0).length * 100) / firstHalf.length)
    const secondWr = Math.round((secondHalf.filter(r => r.score > 0).length * 100) / secondHalf.length)
    const firstInt = Math.round(
      firstHalf.reduce((s, r) => s + (r.intensity || 50), 0) / firstHalf.length
    )
    const secondInt = Math.round(
      secondHalf.reduce((s, r) => s + (r.intensity || 50), 0) / secondHalf.length
    )
    if (secondWr - firstWr >= 12) {
      evolutionText = `下半程胜率升至 ${secondWr}%（+${secondWr - firstWr}%），对局均强度 ${firstInt} → ${secondInt}`
    } else if (secondInt - firstInt >= 12) {
      evolutionText = `牌桌温度从上半程 ${firstInt} 升至下半程 ${secondInt}，烈度明显升级`
    } else {
      evolutionText = `上下半程胜率稳定（${firstWr}% → ${secondWr}%），登场均强度 ${avgIntensity}`
    }
  } else {
    evolutionText = `登场对局均强度 ${avgIntensity}（常态基准 50 · ${intensityTier}档）`
  }

  const peakBattleText =
    peakIntensityRec && peakIntensityRec.intensity >= 55
      ? `亲历最烈巅峰战：${_formatDotDate(peakIntensityRec.ts)}「${peakIntensityRec.cleanName}」（强度 ${peakIntensityRec.intensity} · 全桌 ${peakIntensityRec.tableHands} 手${peakIntensityRec.isMvp ? ' · ★ 巅峰夺魁' : peakIntensityRec.score > 0 ? ' · 水上胜出' : ''}）`
      : ''

  const timeline = {
    monthlyBars,
    activeMonths,
    avgIntensity,
    intensityTier,
    peakMonthText,
    evolutionText,
    peakBattleText
  }

  // === 2. 同席知己与 1—9 号黄金座次谱 ===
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

  const hoursPerHandNum =
    totalDurationMs >= 1800000 && totalHands > 0
      ? Math.round((totalDurationMs / 3600000 / totalHands) * 100) / 100
      : 0
  const hoursPerHandText =
    hoursPerHandNum > 0
      ? `${hoursPerHandNum.toFixed(2)}h/手`
      : `${(totalHands / totalGames).toFixed(1)}手/场`

  const nightHook = latestNightRecord
    ? {
      lead: `还记得 ${_formatMonthDay(latestNightRecord.endedTs)} 那一晚吗？散场已是`,
      hero: _formatLateClock(latestNightRecord.endedTs),
      sub:
          afterMidnightCount >= 2
            ? `全年共有 ${afterMidnightCount} 场奋战跨过零点 · 最晚一战「${latestNightRecord.cleanName}」`
            : `那是今年收官最晚的一局（「${latestNightRecord.cleanName}」）`
    }
    : longestRecord && longestRecord.durMs >= 30 * 60000
      ? {
        lead: `今年最投入的一次并肩，留在 ${_formatMonthDay(longestRecord.ts)}`,
        hero: _formatDurationText(longestRecord.durMs),
        sub: `${longestRecord.playerCount} 人同席切磋（「${longestRecord.cleanName}」）`
      }
      : {
        lead: '这一年，大家最默契的开局日是',
        hero: WEEKDAY_NAMES[bestWeekdayIdx],
        sub: `全年共有 ${weekdayCounts[bestWeekdayIdx]} 场选在这一天相聚`
      }

  // 1—9 号座位谱与个人天选宝座
  const totalSeatedGames = seatStats.reduce((s, x) => s + x.games, 0)
  const minSeatSample = totalSeatedGames >= 9 ? 2 : 1
  const candidateBestSeats = seatStats
    .filter(s => s.games >= minSeatSample)
    .map(s => ({
      ...s,
      winRate: Math.round((s.wins * 100) / s.games)
    }))
    .sort(
      (a, b) =>
        b.winRate - a.winRate ||
        b.mvps - a.mvps ||
        b.netScore - a.netScore ||
        b.games - a.games
    )
  const bestSeatObj = candidateBestSeats[0] || null
  const seatSpectrum =
    totalSeatedGames >= 3 && bestSeatObj
      ? {
        hasData: true,
        bestSeat: bestSeatObj.seat,
        bestCaption: `${bestSeatObj.seat}号位天选宝座（${bestSeatObj.games}战${bestSeatObj.wins}胜 · 胜率 ${bestSeatObj.winRate}%${bestSeatObj.mvps > 0 ? ` · ${bestSeatObj.mvps}冠` : ''}）`,
        list: seatStats.map(s => ({
          seat: s.seat,
          games: s.games,
          mvps: s.mvps,
          winRateText: s.games > 0 ? `${Math.round((s.wins * 100) / s.games)}%` : '—',
          isBest: s.seat === bestSeatObj.seat
        }))
      }
      : { hasData: false, bestSeat: 0, bestCaption: '', list: [] }

  const companionship = {
    totalGames,
    totalHands,
    spanDays,
    journeyCapsule,
    totalHoursNum: _formatHoursNumber(totalDurationMs),
    hasDuration: totalDurationMs > 0,
    activeMonths,
    afterMidnightCount,
    uniqueFriendsCount: uniquePeerIds.size,
    hostCount,
    avgPlayers: Math.round((totalSeats / totalGames) * 10) / 10,
    favoriteDayName: WEEKDAY_NAMES[bestWeekdayIdx],
    favoriteDayCount: weekdayCounts[bestWeekdayIdx],
    favoriteDayText,
    hoursPerHandText,
    nightHook,
    longestGame:
      longestRecord && longestRecord.durMs >= 30 * 60000
        ? {
          name: longestRecord.cleanName,
          dateStr: longestRecord.ts ? _formatMonthDay(longestRecord.ts) : '',
          durationText: _formatDurationText(longestRecord.durMs),
          playerCount: longestRecord.playerCount
        }
        : null,
    seatSpectrum,
    topCompanion: topCompanions[0] || null,
    topCompanions
  }

  // === 3. 牌风画像、单项高光勋章与代表局 ===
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

  // 现役收官连胜（从最后一场往前倒推连续正分场次）
  let activeWinStreak = 0
  for (let i = yearRecords.length - 1; i >= 0; i--) {
    if (yearRecords[i].score > 0) activeWinStreak++
    else break
  }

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
      name: bestWinRecord.cleanName,
      dateStr: bestWinRecord.ts ? _formatMonthDay(bestWinRecord.ts) : '',
      valueText: _formatSigned(bestWinRecord.score),
      maskedValueText: bestWinRecord.isMvp ? '当场头名夺魁' : `${bestWinRecord.playerCount}人局高光`,
      metaText: [
        bestWinRecord.ts ? _formatDotDate(bestWinRecord.ts) : '',
        `${bestWinRecord.playerCount} 人`,
        bestWinRecord.durMs ? _formatDurationText(bestWinRecord.durMs) : '',
        Number.isFinite(bestWinRecord.intensity) ? `强度 ${bestWinRecord.intensity}` : ''
      ]
        .filter(Boolean)
        .join(' · ')
    }
    : steadiestRecord
      ? {
        kind: '年度稳守局',
        name: steadiestRecord.cleanName,
        dateStr: steadiestRecord.ts ? _formatMonthDay(steadiestRecord.ts) : '',
        valueText: _formatSigned(steadiestRecord.score),
        maskedValueText: '克制稳守',
        metaText: `${steadiestRecord.hands} 手克制完赛`
      }
      : null

  // 提炼参考《全员年度年鉴》风格的个人桌边荣誉勋章（客观真实，按亮点优先级取前 3~4 项）
  const personalBadges = []
  if (activeWinStreak >= 3) {
    personalBadges.push(`现役 ${activeWinStreak} 连胜收官未断`)
  } else if (maxWinStreak >= 3) {
    personalBadges.push(`最长 ${maxWinStreak} 连胜`)
  }
  if (oneBulletWins >= 2) {
    personalBadges.push(
      oneBulletMvps >= 1
        ? `${oneBulletWins} 次一手取胜（${oneBulletMvps} 次一手夺冠）`
        : `${oneBulletWins} 次仅靠 1 手取胜`
    )
  } else if (oneBulletWins === 1 && oneBulletMvps === 1) {
    personalBadges.push('1 次仅靠 1 手初始买入夺冠')
  }
  if (mvpCount >= 2) {
    const perMvp = (totalGames / mvpCount).toFixed(1)
    const mvpPct = Math.round((mvpCount * 100) / totalGames)
    personalBadges.push(
      mvpPct >= 25 ? `夺魁率 ${mvpPct}%（每 ${perMvp} 场 1 冠）` : `全年 ${mvpCount} 次斩获头名`
    )
  }
  if (comebackWins >= 2) {
    personalBadges.push(`${comebackWins} 次补码逆风翻盘`)
  }
  if (hostCount >= 3) {
    personalBadges.push(`组局主理 ${hostCount} 场`)
  }
  if (afterMidnightCount >= 5) {
    personalBadges.push(`${afterMidnightCount} 场跨凌晨收官`)
  }
  if (evens >= 2) {
    personalBadges.push(`${evens} 次一分不差平局`)
  }
  if (avgIntensity >= 75 && totalGames >= 3) {
    personalBadges.push(`登场均强度 ${avgIntensity}（出场即硬仗）`)
  }
  if (hoursPerHandNum >= 1.2 && personalBadges.length < 4) {
    personalBadges.push(`单手续航 ${hoursPerHandNum.toFixed(2)}h`)
  }
  if (!personalBadges.length) {
    if (maxWinStreak >= 2) personalBadges.push(`最长 ${maxWinStreak} 连胜`)
    personalBadges.push(`${lowHandRate}% 场次 2 手内轻装完赛`)
  }

  const topBadges = personalBadges.slice(0, 4)
  // 终章藏书签上的一句话个人桌边印记（参考全员总榜“年度桌边印记”列）
  const signatureParts = topBadges.slice(0, 2)
  if (seatSpectrum.hasData && signatureParts.length < 3) {
    signatureParts.push(`天选 ${seatSpectrum.bestSeat} 号位`)
  }
  const signatureImprint = signatureParts.join(' · ')

  const waterState = totalProfit > 0 ? 'up' : totalProfit === 0 ? 'even' : 'down'
  const maskedStateStr =
    totalProfit > 0 ? '水上收官' : totalProfit === 0 ? '持平收官' : '水下蓄力'

  const highlights = {
    totalGames,
    wins,
    losses,
    evens,
    winRate,
    mvpCount,
    oneBulletWins,
    comebackWins,
    maxWinStreak,
    activeWinStreak,
    avgHandsNum,
    lowHandRate,
    totalProfit,
    totalProfitStr: _formatSigned(totalProfit),
    waterState,
    waterBadgeText: totalProfit > 0 ? '水上' : totalProfit === 0 ? '持平' : '水下蓄力',
    maskedStateStr,
    highlightGame,
    comfortZone,
    personalBadges: topBadges,
    signatureImprint,
    featLine: topBadges.slice(0, 2).join(' · '),
    rhythmBadge: topBadges[0]
  }

  // === 4. 理性复盘镜（融合高低烈度对局适应力对比） ===
  const mirror = []
  const isLite = totalGames < 3

  if (isLite) {
    mirror.push({
      tag: '样本',
      text: `本年度共记录 ${totalGames} 场，样本尚在起步阶段。随着场次累积，这里会自动拆解你的盈亏比、手数边界与不同强度牌局的适应力。`,
      maskedText: `本年度共记录 ${totalGames} 场，样本尚在起步阶段。随着场次累积，这里会自动拆解你的盈亏比、手数边界与不同强度牌局的适应力。`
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
      } else if (winRate >= 50 && avgLoss > avgWin) {
        mirror.push({
          tag: '结构',
          text: `全年胜率高达 ${winRate}%（赢场多于输场），水下蓄力主要源于负分场均（-${avgLoss}）高于正分场均（+${avgWin}），收窄少数深水大回撤即可立竿见影扭转净值。`,
          maskedText: `全年胜率高达 ${winRate}%（赢场多于输场），回撤主要因单场负向波动幅度大于正向场均（盈亏比 ${payoffRatio.toFixed(2)}x），收窄深水回撤即可扭转曲线。`
        })
      } else {
        const ratioPart = avgWin > 0 && avgLoss > 0 ? `（盈亏比 ${payoffRatio.toFixed(2)}x）` : ''
        mirror.push({
          tag: '结构',
          text: `全年正分场均 +${avgWin}、负分场均 -${avgLoss}${ratioPart}。短期净值起伏属正常样本方差，聚焦减少高回撤场景比纠结总分更有效。`,
          maskedText: `全年胜率 ${winRate}%${ratioPart}。短期净值起伏属正常样本方差，聚焦减少高回撤场景比纠结结果更有效。`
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
        text: `你在 1~2 手常规局（${lowHandRecords.length} 场）不败率达 ${lowRecoverRate}%；而 ${deepHandRecords.length} 场 3+ 手深水局占了全年负分总量的 ${deepLossShare}%。守住单场手数边界是新一年最清晰的抓手。`,
        maskedText: `你在 1~2 手常规局（${lowHandRecords.length} 场）不败率达 ${lowRecoverRate}%；而 ${deepHandRecords.length} 场 3+ 手深水局占了全年回撤总量的 ${deepLossShare}%。守住单场手数边界是新一年最清晰的抓手。`
      })
    } else if (deepHandRecords.length >= 2 && deepRecoverRate >= 50) {
      mirror.push({
        tag: '定力',
        text: `在 ${deepHandRecords.length} 场 3 手以上的深水局里，你有 ${deepRecoverRate}% 最终打回水上或持平，落后局面的韧性与心态调整亮眼。`,
        maskedText: `在 ${deepHandRecords.length} 场 3 手以上的深水局里，你有 ${deepRecoverRate}% 最终打回水上或持平，落后局面的韧性与心态调整亮眼。`
      })
    } else {
      mirror.push({
        tag: '定力',
        text: `全年累计投入 ${totalHands} 手（场均 ${avgHands.toFixed(1)} 手），其中 1~2 手局不败率 ${lowRecoverRate}%，轻装节奏下发挥更稳。`,
        maskedText: `全年累计投入 ${totalHands} 手（场均 ${avgHands.toFixed(1)} 手），其中 1~2 手局不败率 ${lowRecoverRate}%，轻装节奏下发挥更稳。`
      })
    }

    // 第 3 条：优先看高低强度局（阈值 75）或超长局（4.5h）显著分化
    const calmGames = yearRecords.filter(r => Number.isFinite(r.intensity) && r.intensity < 75)
    const fierceGames = yearRecords.filter(r => Number.isFinite(r.intensity) && r.intensity >= 75)
    const calmWr = calmGames.length
      ? Math.round((calmGames.filter(r => r.score > 0).length * 100) / calmGames.length)
      : 0
    const fierceWr = fierceGames.length
      ? Math.round((fierceGames.filter(r => r.score > 0).length * 100) / fierceGames.length)
      : 0

    const shortGames = yearRecords.filter(r => r.durMs > 0 && r.durMs < 4.5 * 3600000)
    const longGames = yearRecords.filter(r => r.durMs >= 4.5 * 3600000)
    const shortWr = shortGames.length
      ? Math.round((shortGames.filter(r => r.score > 0).length * 100) / shortGames.length)
      : 0
    const longWr = longGames.length
      ? Math.round((longGames.filter(r => r.score > 0).length * 100) / longGames.length)
      : 0

    if (calmGames.length >= 2 && fierceGames.length >= 2 && calmWr - fierceWr >= 18) {
      const note = `常规强度局（<75）你胜率达 ${calmWr}%，而在强度 75+ 的深水激战局降至 ${fierceWr}%；桌面大幅膨胀时更宜避开边缘高波动对抗。`
      mirror.push({ tag: '烈度', text: note, maskedText: note })
    } else if (calmGames.length >= 2 && fierceGames.length >= 2 && fierceWr - calmWr >= 15) {
      const note = `强度 75+ 的高烈度硬仗你胜率达 ${fierceWr}%（高于常规局的 ${calmWr}%），大底池博弈时的抗压与价值判断是你的强项。`
      mirror.push({ tag: '烈度', text: note, maskedText: note })
    } else if (shortGames.length >= 2 && longGames.length >= 2 && shortWr - longWr >= 18) {
      const note = `4.5 小时内场次胜率 ${shortWr}%，而超 4.5 小时持久局降至 ${longWr}%；后半夜精力下降时建议主动收紧起手范围。`
      mirror.push({ tag: '节律', text: note, maskedText: note })
    } else if (shortGames.length >= 2 && longGames.length >= 2 && longWr - shortWr >= 15) {
      const note = `超 4.5 小时的持久局胜率达 ${longWr}%（高于中短局的 ${shortWr}%），长线耐心与后程读牌是你的明显长板。`
      mirror.push({ tag: '节律', text: note, maskedText: note })
    } else {
      const avgHours = totalDurationMs > 0 ? (totalDurationMs / totalGames / 3600000).toFixed(1) : null
      const note = avgHours
        ? `全年登场均强度 ${avgIntensity}（${intensityTier}档），场均同桌 ${avgHours} 小时，在熟悉的节奏与位置纪律内发挥最为从容。`
        : `全年登场均强度 ${avgIntensity}（${intensityTier}档），保持位置纪律与稳定出手节奏最为关键。`
      mirror.push({ tag: '节律', text: note, maskedText: note })
    }
  }

  // === 5. 岁末一字 ===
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
      : 0,
    comebackWins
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
  computeGameIntensity,
  getIntensityTier,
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
