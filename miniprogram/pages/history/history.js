const { formatDate, formatDuration, formatProfit, formatDimensionKey } = require('../../utils/format.js')
const {
  fetchAllGames,
  getCachedGames,
  invalidateGamesCache,
  getCacheVersion,
  cacheGame
} = require('../../utils/game-data.js')
const { computeGameStats, gameScore, sortDimensionRows, positionKey } = require('../../utils/stats.js')
const { buildTrendNote, buildTrendSignals } = require('../../utils/analytics.js')
const { resolveAnnualEntry } = require('../../utils/annual-report.js')
const app = getApp()
const { batchRender } = require('../../utils/render.js')

Page(require('../../utils/live-view.js').liveGamesPage({
  data: {
    games: [],
    stats: { totalGames: 0, totalProfit: 0, biggestWin: 0, biggestLoss: 0, winRate: 0 },
    points: [],
    loading: true,
    deleting: false,
    showChart: false,
    chartRange: 'r30',
    dim: 'players',
    dimData: [],
    aiExpanded: false,
    aiSummary: [],
    aiItems: [],
    annualArchive: { show: false, year: 0, label: '' }
  },

  onLoad() {
    try {
      const openid = app.globalData.openid || wx.getStorageSync('last_openid')
      const cached = openid && getCachedGames(openid)
      if (cached && cached.length) this._applyGames(openid, cached)
    } catch (_) {}
  },

  async onShow() {
    const ver = getCacheVersion()
    if (this._lastFetch && Date.now() - this._lastFetch < 30000 && this._cacheVer === ver) return
    this._cacheVer = ver
    await this._fetch()
  },

  async _fetch(force = false) {
    if (!this.data.games.length) this.setData({ loading: true })
    try {
      await app.globalData.openidReady
      const openid = app.globalData.openid
      if (!openid) {
        this.setData({ loading: false })
        return
      }
      const cached = !force ? getCachedGames(openid) : []
      if (cached.length) this._applyGames(openid, cached)
      const filtered = await fetchAllGames(openid, { force })
      this._applyGames(openid, filtered)
      this._lastFetch = Date.now()
    } catch (err) {
      console.error(err)
      this.setData({ loading: false })
    }
  },

  _applyGames(openid, filtered) {
    batchRender(this, () => this._renderGames(openid, filtered))
  },

  _renderGames(openid, filtered) {
    // 只保留列表渲染需要的字段，避免把完整 players 数组塞进 setData
    const games = filtered.map(g => {
      const dur = g.endedAt && g.startedAt ? new Date(g.endedAt) - new Date(g.startedAt) : 0
      const ratio = Number(g.scoreRatio) > 0 ? Number(g.scoreRatio) : 1
      const score = gameScore(g, openid) || 0
      return {
        _id: g._id,
        name: g.name,
        playerCount: (g.players || []).length,
        myProfit: score,
        myProfitFormatted: formatProfit(score),
        scoreRatio: ratio,
        dateStr: formatDate(g.endedAt || g.startedAt),
        durationStr: formatDuration(dur)
      }
    })
    this._rawGames = filtered
    const entry = resolveAnnualEntry({ games: filtered, openid })
    const annualArchive = entry.showHistoryArchive
      ? {
        show: true,
        year: entry.archiveYear,
        label:
            entry.volumeCount > 1
              ? `共 ${entry.volumeCount} 卷 · ${entry.archiveYear} 卷`
              : `${entry.archiveYear} 卷`
      }
      : { show: false, year: 0, label: '' }
    this.setData({ games, loading: false, annualArchive })
    this._computeChart(openid, filtered)
    // The complete source snapshot drives every section in the same render.
    this._computeStats(openid, filtered)
    this._computeDim(openid)
    this._computeAiSummary(filtered, openid)
  },

  // 服务端聚合：stats/dimensions/trend/note 由 getMyAnalytics 一次性返回
  async _fetchAnalytics() {
    try {
      const res = await wx.cloud.callFunction({ name: 'getMyAnalytics', data: {
        noteVariation: this._noteVisit?.variation || 0
      } })
      const r = res && res.result
      if (!r || !r.ok) return
      this._analyticsApplied = true
      this._analyticsDims = r.dimensions || {}
      this.setData({ stats: r.stats })
      this._applyAnalyticsDim()
      if (r.note && r.note.enough) {
        const aiItems = Array.isArray(r.note.items) && r.note.items.length
          ? r.note.items
          : [
            r.note.observation && { tag: '走势', text: r.note.observation },
            r.note.perspective && { tag: '结构', text: r.note.perspective },
            r.note.action && { tag: '焦点', text: r.note.action }
          ].filter(Boolean)
        this.setData({
          aiItems,
          aiSummary: aiItems.map(item => item.text)
        })
      }
    } catch (_) {}
  },

  _applyAnalyticsDim() {
    const rows = (this._analyticsDims && this._analyticsDims[this.data.dim]) || []
    this.setData({
      dimData: rows.map(g => ({
        ...g,
        displayKey: formatDimensionKey(g.key, this.data.dim),
        avg: g.games ? Math.round((g.profit || 0) / g.games) : 0,
        winRate: g.games ? Math.round(((g.wins || 0) * 1000) / g.games) / 10 : 0,
        profitStr: formatProfit(g.profit || 0)
      }))
    })
  },

  _computeStats(openid, games) {
    this.setData({ stats: computeGameStats(games, openid) })
  },

  _computeChart(openid, games) {
    const sorted = games
      .slice()
      .sort((a, b) => new Date(a.endedAt || a.startedAt) - new Date(b.endedAt || b.startedAt))
    this._allSorted = sorted
    this._chartOpenid = openid
    this._applyChartRange(sorted, openid)
  },

  _applyChartRange(sorted, openid) {
    const range = this.data.chartRange
    let filtered = sorted
    if (range === 'r10') {
      filtered = sorted.slice(-10)
    } else if (range === 'r30') {
      filtered = sorted.slice(-30)
    } else if (range === 'm3') {
      const cutoff = new Date()
      cutoff.setMonth(cutoff.getMonth() - 3)
      filtered = sorted.filter(g => new Date(g.endedAt || g.startedAt) >= cutoff)
    }
    let cum = 0
    const points = filtered.map(g => {
      const me = (g.players || []).find(p => p.openid === openid)
      const ratio = Number(g.scoreRatio) > 0 ? Number(g.scoreRatio) : 1
      const score = Math.round((me?.finalProfit ?? me?.profit ?? 0) / ratio)
      cum += score
      return { x: formatDate(g.endedAt || g.startedAt).slice(5), y: cum, delta: score }
    })
    this.setData({ points })
    if (this._chartInitialized !== true) {
      this._chartInitialized = true
      if (points.length > 0) this.setData({ showChart: true })
    }
  },

  onChartRangeChange(e) {
    this.setData({ chartRange: e.currentTarget.dataset.k }, () => {
      if (this._allSorted && this._chartOpenid) {
        this._applyChartRange(this._allSorted, this._chartOpenid)
      }
    })
  },

  onToggleChart() {
    this.setData({ showChart: !this.data.showChart })
  },

  _computeDim(openid) {
    // 必须用原始数据：列表里的 games 已裁剪掉 players/endedAt 等字段
    const source = this._rawGames || []
    const groups = {}
    source.forEach(g => {
      const me = (g.players || []).find(p => p.openid === openid)
      if (!me) return
      const ratio = Number(g.scoreRatio) > 0 ? Number(g.scoreRatio) : 1
      const profit = Math.round((me.finalProfit ?? me.profit ?? 0) / ratio)
      let keys = []
      const dim = this.data.dim
      if (dim === 'players') {
        keys = [String(g.players.length) + ' 人']
      } else if (dim === 'rebuys') {
        keys = [me.buyInCount === 1 ? '1 次' : me.buyInCount === 2 ? '2 次' : '3+ 次']
      } else if (dim === 'weekday') {
        const wd = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
        keys = [wd[new Date(g.endedAt || g.startedAt).getDay()]]
      } else if (dim === 'position') {
        keys = [positionKey(me)]
      }
      // 对手维度已下线（记账数据不含对局细节，分析价值有限）；服务端字段保留兼容老前端。
      keys.forEach(k => {
        if (!groups[k]) groups[k] = { key: k, games: 0, profit: 0, wins: 0 }
        groups[k].games++
        groups[k].profit += profit
        if (profit > 0) groups[k].wins++
      })
    })
    const dimData = sortDimensionRows(
      Object.values(groups).map(g => ({
        ...g,
        displayKey: formatDimensionKey(g.key, this.data.dim),
        avg: g.games ? Math.round(g.profit / g.games) : 0,
        winRate: g.games ? Math.round((g.wins * 1000) / g.games) / 10 : 0,
        profitStr: formatProfit(g.profit)
      })),
      this.data.dim
    )
    this.setData({ dimData })
  },

  _computeAiSummary(games, openid) {
    const note = buildTrendNote(buildTrendSignals(games, openid))
    const aiItems = note.enough ? note.items || [] : []
    this.setData({
      aiItems,
      aiSummary: aiItems.map(item => item.text)
    })
  },

  onDimChange(e) {
    this.setData({ dim: e.currentTarget.dataset.k }, () => {
      if (this._analyticsApplied) {
        this._applyAnalyticsDim()
      } else {
        this._computeDim(app.globalData.openid)
      }
    })
  },

  onToggleAi() {
    this.setData({ aiExpanded: !this.data.aiExpanded })
  },

  onOpenAnnualArchive() {
    const year = this.data.annualArchive.year
    wx.navigateTo({
      url: `/packageLearn/pages/annual-report/annual-report${year ? `?year=${year}` : ''}`
    })
  },

  onOpenGame(e) {
    const id = e.currentTarget.dataset.id
    const game = (this._rawGames || []).find(item => item._id === id)
    if (game) cacheGame(game)
    wx.navigateTo({ url: '/pages/game-detail/game-detail?id=' + id })
  },

  onDeleteRecord(e) {
    const id = e.currentTarget.dataset.id
    const name = e.currentTarget.dataset.name || '这场记录'
    wx.showModal({
      title: '删除战绩',
      content: `从你的战绩中移除「${name}」？该操作仅对你可见，不影响其他玩家。`,
      confirmText: '删除',
      confirmColor: '#C8102E',
      success: async r => {
        if (!r.confirm) return
        this.setData({ deleting: true })
        wx.showLoading({ title: '删除中…' })
        try {
          const res = await wx.cloud.callFunction({
            name: 'deleteGameRecord',
            data: { gameId: id }
          })
          wx.hideLoading()
          if (!res.result?.ok) {
            wx.showToast({ title: require('../../utils/errors.js').errorMessage(res.result?.error), icon: 'none' })
            return
          }
          wx.showToast({ title: '已删除' })
          invalidateGamesCache()
          this._lastFetch = 0
          await this._fetch(true)
        } catch (err) {
          wx.hideLoading()
          wx.showToast({ title: '网络异常', icon: 'none' })
        } finally {
          this.setData({ deleting: false })
        }
      }
    })
  },

  onShareAppMessage() {
    return require('../../utils/share.js').safeShare()
  }
}, function () { return this._fetch(true) }))
