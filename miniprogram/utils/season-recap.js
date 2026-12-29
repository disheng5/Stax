// utils/season-recap.js —— 已结账赛季收官纪要构建（纯函数、严格隐私裁剪）
// 设计原则：
// 1. 他人数据仅呈现前三名荣誉（rank 1~3）与中性陪伴事实（最高出勤场次），绝不暴露他人盈亏、胜率或后排排名。
// 2. 牌局摘要（gameSummaries）若有记录，提炼累计同桌时长、最久单局与最高同场人数；老赛季缺字段时自动优雅降级。
// 3. 本人数据仅对 viewerOpenid 本人生成本季答卷。

function _formatShortDate(value) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getMonth() + 1}.${d.getDate()}`
}

function _formatDurationBrief(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return ''
  const totalMin = Math.round(ms / 60000)
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  if (h <= 0) return `${totalMin}m`
  if (m === 0) return `${h}h`
  return `${h}h ${m}m`
}

function _formatTotalHours(totalMs) {
  if (!Number.isFinite(totalMs) || totalMs <= 0) return ''
  const hours = totalMs / 3600000
  if (hours < 1) return `${Math.max(1, Math.round(totalMs / 60000))} 分钟`
  const rounded = Math.round(hours * 10) / 10
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)} 小时`
}

function buildSeasonRecap(season, viewerOpenid = '', decorateProfile = null) {
  const s = season || {}
  const resolveProfile =
    typeof decorateProfile === 'function'
      ? decorateProfile
      : row => ({
        rank: row.rank,
        openid: row.openid,
        nickname: row.nickname || '玩家',
        avatar: row.avatar || '',
        displayAvatar: row.avatar && !String(row.avatar).startsWith('cloud://') ? row.avatar : ''
      })

  const rankings = Array.isArray(s.rankings) ? s.rankings : []
  const activeRankings = rankings.filter(r => (Number(r.games) || 0) > 0)
  const activePlayerCount = activeRankings.length

  const top3 = activeRankings
    .filter(r => r.rank > 0 && r.rank <= 3)
    .sort((a, b) => a.rank - b.rank)
    .map(r => {
      const p = resolveProfile(r)
      return {
        rank: r.rank,
        openid: p.openid,
        nickname: p.nickname || '玩家',
        avatar: p.avatar || '',
        displayAvatar: p.displayAvatar || ''
      }
    })

  const validSummaries = Array.isArray(s.gameSummaries)
    ? s.gameSummaries.filter(g => g && !g.excluded)
    : []

  const gamesCount = Array.isArray(s.gameSummaries)
    ? validSummaries.length
    : Number(s.calculationMeta?.qualifiedCount) || 0

  let totalDurationMs = 0
  let longestMs = 0
  let maxPlayers = 0
  validSummaries.forEach(g => {
    const pc = Number(g.playerCount) || 0
    if (pc > maxPlayers) maxPlayers = pc
    if (g.startedAt && g.endedAt) {
      const dur = new Date(g.endedAt) - new Date(g.startedAt)
      if (Number.isFinite(dur) && dur > 0 && dur < 48 * 3600000) {
        totalDurationMs += dur
        if (dur > longestMs) longestMs = dur
      }
    }
  })

  const totalDurationText = _formatTotalHours(totalDurationMs)

  // 出勤之星：仅统计有效场次 >= 2 的最高出勤者（最多并列展示 2 人），零盈亏暴露
  let attendanceNote = ''
  if (activeRankings.length > 0) {
    const maxGames = Math.max(...activeRankings.map(r => Number(r.games) || 0))
    if (maxGames >= 2) {
      const leaders = activeRankings
        .filter(r => (Number(r.games) || 0) === maxGames)
        .slice(0, 2)
        .map(r => resolveProfile(r).nickname || '玩家')
      attendanceNote =
        leaders.length > 1
          ? `出勤最多：${leaders.join('、')}（各 ${maxGames} 局）`
          : `出勤最多：${leaders[0]}（${maxGames} 局）`
    }
  }

  const tableNotes = []
  if (longestMs >= 30 * 60000) tableNotes.push(`最久同桌 ${_formatDurationBrief(longestMs)}`)
  if (maxPlayers >= 4) tableNotes.push(`最高 ${maxPlayers} 人同场`)
  const tableHighlight = tableNotes.join(' · ')

  const highlights = [attendanceNote, tableHighlight].filter(Boolean)

  const myRow = viewerOpenid ? activeRankings.find(r => r.openid === viewerOpenid) : null
  const me = myRow
    ? {
      rank: myRow.rank,
      games: myRow.games,
      winRate:
          typeof myRow.winRate === 'number'
            ? myRow.winRate
            : Math.round(((myRow.wins || 0) * 1000) / myRow.games) / 10,
      profit: typeof myRow.rawProfit === 'number' ? myRow.rawProfit : null,
      profitStr:
          typeof myRow.rawProfit === 'number'
            ? `${myRow.rawProfit > 0 ? '+' : ''}${myRow.rawProfit}`
            : ''
    }
    : null

  const startStr = _formatShortDate(s.startAt)
  const endStr = _formatShortDate(s.endAt)

  return {
    _id: s._id,
    seasonName: s.seasonName || '历史赛季',
    champion: top3.find(r => r.rank === 1) || null,
    runners: top3.filter(r => r.rank > 1),
    dateRange: startStr && endStr ? `${startStr} - ${endStr}` : '',
    gamesCount,
    activePlayerCount,
    totalDurationText,
    highlights,
    me
  }
}

module.exports = {
  buildSeasonRecap
}
