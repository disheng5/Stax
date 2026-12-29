const app = getApp()
const { formatProfit, formatDate } = require('../../utils/format.js')
const SUNZI = require('../../utils/sunzi.js')
const { warmRecentGames } = require('../../utils/game-view.js')
const { getDailyWord } = require('../../utils/dailyWord.js')
const {
  resolveAnnualEntry,
  markAnnualPrompted
} = require('../../utils/annual-report.js')
const {
  fetchAllGames,
  getCachedGames,
  getCacheVersion,
  cacheGame
} = require('../../utils/game-data.js')
const { computeGameStats, gameScore } = require('../../utils/stats.js')
const { isMeaningfulNickname, readLocalProfile } = require('../../utils/user.js')

Page(require('../../utils/live-view.js').liveGamesPage({
  data: {
    recentGames: [],
    loading: true,
    myStats: null,
    myOpenid: '',
    quote: { text: '', from: '' },
    dailyWord: { word: '', date: '', verse: '', verseLines: [], hexagram: null },
    showWordPopup: false,
    popupFace: 'word',
    hexAnimating: false,
    showAnnualInvite: false,
    annualBanner: { show: false, year: 0, games: 0 }
  },

  onLoad() {
    this.setData({ quote: SUNZI[Math.floor(Math.random() * SUNZI.length)] })
    // 上屏快照：同步渲染上次的最近记录，冷启动首帧即有内容（随后 onShow 拉取校正）
    try {
      const lastOpenid = wx.getStorageSync('last_openid')
      const snap = lastOpenid && wx.getStorageSync(`snap_recent_${lastOpenid}`)
      if (snap && Array.isArray(snap.recentGames) && snap.recentGames.length) {
        this.setData({ recentGames: snap.recentGames, myStats: snap.myStats || null, loading: false })
      }
    } catch (_) {}
  },

  async onShow() {
    // 返回首页时同步刷新年度手记已阅退隐状态（阅后 0ms 自动收起横条，无需等待网络节流）
    this._refreshAnnualFromCache()
    // 30s 内不重复拉取；但缓存版本变了（刚结算/删除）立即刷新
    const ver = getCacheVersion()
    if (this._lastFetch && Date.now() - this._lastFetch < 30000 && this._cacheVer === ver) return
    try {
      await app.globalData.openidReady
      const openid = app.globalData.openid
      if (openid) this.setData({ myOpenid: openid })
      this._loadDailyWord()
      await this._fetchRecent(openid)
      this._checkProfileGuide()
    } catch (err) {
      console.error('[onShow]', err)
    } finally {
      this.setData({ loading: false })
      this._lastFetch = Date.now()
      this._cacheVer = getCacheVersion()
    }
  },

  _loadDailyWord() {
    const openid = app.globalData.openid || ''
    this.setData({ dailyWord: getDailyWord(openid) })
  },

  _checkProfileGuide() {
    const hasProfile = isMeaningfulNickname(readLocalProfile(app.globalData.openid).nickname)
    const guided = wx.getStorageSync('profile_guided')
    if (!hasProfile && !guided) {
      wx.setStorageSync('profile_guided', true)
      wx.navigateTo({ url: '/pages/profile/profile?firstTime=1' })
    }
  },

  async _fetchRecent(openid) {
    if (!openid) return
    try {
      const db = wx.cloud.database()
      const _ = db.command
      const cachedEnded = getCachedGames(openid)
      // 中间态用已结束局缓存补首屏，但进行中局不在该缓存里，必须保留当前已展示的进行中局，
      // 否则会出现"先只剩已结束、网络返回后进行中再插回顶部"的两段闪刷（每次进首页都触发）。
      if (cachedEnded.length) {
        const shownOngoing = (this.data.recentGames || []).filter(g => g._status === 'ongoing')
        this._applyRecent(shownOngoing, cachedEnded)
      }
      // 已结束的局走共享缓存（与历史/我的 同源），战绩随结算实时更新
      const [ongoingRes, endedAll] = await Promise.all([
        db
          .collection('games')
          .where({ status: 'ongoing', players: _.elemMatch({ openid }) })
          .orderBy('startedAt', 'desc')
          .limit(5)
          .get(),
        fetchAllGames(openid)
      ])
      this._applyRecent(ongoingRes.data, endedAll, openid, { fromServer: true })
      warmRecentGames([...(ongoingRes.data || []), ...endedAll])
      // 回写快照供下次冷启动秒开
      try {
        wx.setStorageSync(`snap_recent_${openid}`, {
          recentGames: this.data.recentGames,
          myStats: this.data.myStats
        })
        wx.removeStorageSync('snap_recent')
      } catch (_) {}
    } catch (err) {
      console.error(err)
    }
  },

  _refreshAnnualFromCache() {
    const openid = this.data.myOpenid || app.globalData.openid || ''
    if (!openid || !this._endedAllSnapshot) return
    const hasOngoing = (this.data.recentGames || []).some(g => g._status === 'ongoing')
    this._syncAnnualEntry(openid, this._endedAllSnapshot, hasOngoing, false)
  },

  _syncAnnualEntry(openid, endedAll, hasOngoingGame, allowPopup) {
    if (!openid) return
    const entry = resolveAnnualEntry({
      games: endedAll || [],
      openid,
      hasOngoingGame: !!hasOngoingGame
    })
    const nextBanner = {
      show: entry.showHomeBanner,
      year: entry.targetYear,
      games: entry.targetYearGames
    }
    const patch = {}
    if (
      nextBanner.show !== this.data.annualBanner.show ||
      nextBanner.year !== this.data.annualBanner.year ||
      nextBanner.games !== this.data.annualBanner.games
    ) {
      patch.annualBanner = nextBanner
    }
    if (allowPopup && entry.shouldAutoPopup && !this.data.showWordPopup && !this.data.showAnnualInvite) {
      markAnnualPrompted(openid, entry.targetYear)
      patch.showAnnualInvite = true
    } else if (hasOngoingGame && this.data.showAnnualInvite) {
      patch.showAnnualInvite = false
    }
    if (Object.keys(patch).length) this.setData(patch)
  },

  _applyRecent(ongoingList, endedAll, openid = app.globalData.openid, opts = {}) {
    const ongoing = (ongoingList || []).map(g => ({ ...g, _status: 'ongoing' }))
    this._endedAllSnapshot = endedAll || []
    this._syncAnnualEntry(openid, endedAll || [], ongoing.length > 0, !!opts.fromServer)
    const ended = (endedAll || []).slice(0, 5).map(g => {
      const profit = gameScore(g, openid) || 0
      return {
        ...g,
        _status: 'ended',
        _profit: profit,
        _profitStr: formatProfit(profit),
        _dateStr: formatDate(g.endedAt || g.startedAt)
      }
    })
    const stats = computeGameStats(endedAll || [], openid)
    const recentGames = [...ongoing, ...ended].slice(0, 5)
    const myStats = stats.totalGames > 0 ? stats : null
    // 内容签名去重：中间态与网络回包内容一致时不再重复 setData，杜绝无谓的二次渲染
    const sig = JSON.stringify({ recentGames, myStats })
    if (sig === this._recentSig && !this.data.loading) return
    this._recentSig = sig
    this.setData({ recentGames, myStats, loading: false })
  },

  onCreate() {
    wx.navigateTo({ url: '/pages/game-create/game-create' })
  },
  onHistory() {
    wx.navigateTo({ url: '/pages/history/history' })
  },
  noop() {},
  onTapDailyWord() {
    this.setData({ showWordPopup: true, popupFace: 'word', hexAnimating: false })
  },
  onFlipWordPopup() {
    const toHex = this.data.popupFace !== 'hexagram'
    if (toHex && typeof wx !== 'undefined' && typeof wx.vibrateShort === 'function') {
      try {
        wx.vibrateShort({ type: 'light' })
      } catch (_) {}
    }
    this.setData({
      popupFace: toHex ? 'hexagram' : 'word',
      hexAnimating: toHex
    })
  },
  onHideWordPopup() {
    this.setData({ showWordPopup: false, popupFace: 'word', hexAnimating: false })
  },
  onDismissAnnualInvite() {
    const openid = this.data.myOpenid || app.globalData.openid || ''
    if (openid && this.data.annualBanner.year) {
      markAnnualPrompted(openid, this.data.annualBanner.year)
    }
    this.setData({ showAnnualInvite: false })
  },
  onOpenAnnualReport() {
    const year = this.data.annualBanner.year
    if (this.data.showAnnualInvite) this.setData({ showAnnualInvite: false })
    wx.navigateTo({
      url: `/packageLearn/pages/annual-report/annual-report${year ? `?year=${year}` : ''}`
    })
  },

  onOpenGame(e) {
    const id = e.currentTarget.dataset.id
    const game = this.data.recentGames.find(item => item._id === id)
    if (game) cacheGame(game)
    wx.navigateTo({ url: '/pages/game-detail/game-detail?id=' + id })
  },

  onShareAppMessage() {
    return require('../../utils/share.js').safeShare()
  }
}, function (openid) { return this._fetchRecent(openid) }))
