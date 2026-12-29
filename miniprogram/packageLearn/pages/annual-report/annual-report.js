const app = getApp()
const { fetchAllGames, getCachedGames } = require('../../../utils/game-data.js')
const avatarCache = require('../../../utils/avatar.js')
const { readLocalProfile, isMeaningfulNickname } = require('../../../utils/user.js')
const {
  buildAnnualReport,
  markAnnualViewed,
  markAnnualPrompted,
  getAnnualWindowState
} = require('../../../utils/annual-report.js')

Page({
  data: {
    loading: true,
    nickname: '',
    selectedYear: 0,
    availableYears: [],
    hideNumbers: false,
    report: null
  },

  async onLoad(options) {
    const requestedYear = Number(options?.year) || 0
    const localProfile = readLocalProfile() || {}
    const nickname = isMeaningfulNickname(localProfile.nickname) ? localProfile.nickname.trim() : ''
    if (nickname) this.setData({ nickname })

    // 首帧同步直出：若本地已有持久战绩快照，0ms 直接完成渲染，无加载闪烁
    const fastOpenid = app.globalData.openid || localProfile.openid || wx.getStorageSync('last_openid') || ''
    if (fastOpenid) {
      const cached = getCachedGames(fastOpenid)
      if (cached && cached.length) {
        this._rawGames = cached
        this._applyReport(fastOpenid, cached, requestedYear)
      }
    }

    try {
      await app.globalData.openidReady
      const openid = app.globalData.openid || fastOpenid
      if (!openid) {
        this.setData({ loading: false })
        return
      }
      const userDoc = app.globalData.userDoc || {}
      if (!this.data.nickname && isMeaningfulNickname(userDoc.nickname)) {
        this.setData({ nickname: userDoc.nickname.trim() })
      }
      const freshGames = await fetchAllGames(openid)
      this._rawGames = freshGames
      this._applyReport(openid, freshGames, this.data.selectedYear || requestedYear)
    } catch (err) {
      console.error('[annual-report]', err)
      this.setData({ loading: false })
    }
  },

  _applyReport(openid, games, targetYear) {
    const report = buildAnnualReport(games, openid, {
      year: targetYear || undefined,
      resolveNickname: peerOpenid => {
        const c = avatarCache.cached(peerOpenid)
        return c && c.nickname ? c.nickname : ''
      }
    })

    // 记录已阅：看过的年份不再在首页重复出现迎新横条或弹窗
    const windowState = getAnnualWindowState()
    markAnnualViewed(openid, report.year)
    markAnnualPrompted(openid, report.year)
    if (windowState.inSeasonWindow && windowState.targetYear) {
      markAnnualViewed(openid, windowState.targetYear)
      markAnnualPrompted(openid, windowState.targetYear)
    }

    wx.setNavigationBarTitle({ title: `${report.year} 年度手记` })
    this.setData({
      loading: false,
      selectedYear: report.year,
      availableYears: report.availableYears,
      report
    })
  },

  onSelectYear(e) {
    const year = Number(e.currentTarget.dataset.year)
    if (!year || year === this.data.selectedYear) return
    const openid = app.globalData.openid || wx.getStorageSync('last_openid') || ''
    if (!openid || !this._rawGames) return
    this._applyReport(openid, this._rawGames, year)
  },

  onToggleHideNumbers() {
    this.setData({ hideNumbers: !this.data.hideNumbers })
  },

  onShareAppMessage() {
    return require('../../../utils/share.js').safeShare()
  }
})
