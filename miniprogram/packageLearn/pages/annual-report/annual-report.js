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

function computeNavMetrics() {
  let statusBarHeight = 44
  let windowWidth = 375
  try {
    const win = typeof wx.getWindowInfo === 'function' ? wx.getWindowInfo() : wx.getSystemInfoSync()
    if (win && win.statusBarHeight) statusBarHeight = win.statusBarHeight
    if (win && win.windowWidth) windowWidth = win.windowWidth
  } catch (_) {}

  let navTop = statusBarHeight + 6
  let navHeight = 32
  let rightClearance = 104
  try {
    if (typeof wx.getMenuButtonBoundingClientRect === 'function') {
      const rect = wx.getMenuButtonBoundingClientRect()
      if (rect && rect.top > 0 && rect.height > 0) {
        navTop = rect.top
        navHeight = rect.height
        rightClearance = Math.max(96, windowWidth - rect.left + 10)
      }
    }
  } catch (_) {}

  return {
    navTop,
    navHeight,
    rightClearance,
    slideTopPad: navTop + navHeight + 18
  }
}

Page({
  data: {
    loading: true,
    nickname: '',
    selectedYear: 0,
    availableYears: [],
    hideNumbers: false,
    currentSlide: 0,
    totalSlides: 6,
    navTop: 50,
    navHeight: 32,
    rightClearance: 104,
    slideTopPad: 100,
    report: null
  },

  async onLoad(options) {
    const metrics = computeNavMetrics()
    this.setData(metrics)

    const requestedYear = Number(options?.year) || 0
    const localProfile = readLocalProfile() || {}
    const nickname = isMeaningfulNickname(localProfile.nickname) ? localProfile.nickname.trim() : ''
    if (nickname) this.setData({ nickname })

    const fastOpenid =
      app.globalData.openid || localProfile.openid || wx.getStorageSync('last_openid') || ''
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

    const windowState = getAnnualWindowState()
    markAnnualViewed(openid, report.year)
    markAnnualPrompted(openid, report.year)
    if (windowState.inSeasonWindow && windowState.targetYear) {
      markAnnualViewed(openid, windowState.targetYear)
      markAnnualPrompted(openid, windowState.targetYear)
    }

    this.setData({
      loading: false,
      selectedYear: report.year,
      availableYears: report.availableYears,
      report
    })
  },

  onSlideChange(e) {
    const next = Number(e.detail?.current) || 0
    if (next === this.data.currentSlide) return
    this.setData({ currentSlide: next })
    if (typeof wx.vibrateShort === 'function') {
      try {
        wx.vibrateShort({ type: 'light' })
      } catch (_) {}
    }
  },

  onNextSlide() {
    if (this.data.currentSlide < this.data.totalSlides - 1) {
      this.setData({ currentSlide: this.data.currentSlide + 1 })
    }
  },

  onReplayFirst() {
    this.setData({ currentSlide: 0 })
  },

  onCycleYear() {
    const years = this.data.availableYears || []
    if (years.length <= 1) return
    const idx = years.indexOf(this.data.selectedYear)
    const nextYear = years[(idx + 1) % years.length]
    const openid = app.globalData.openid || wx.getStorageSync('last_openid') || ''
    if (!openid || !this._rawGames) return
    this.setData({ currentSlide: 0 })
    this._applyReport(openid, this._rawGames, nextYear)
  },

  onToggleHideNumbers() {
    this.setData({ hideNumbers: !this.data.hideNumbers })
  },

  onBack() {
    const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : []
    if (pages.length > 1) {
      wx.navigateBack()
    } else {
      wx.switchTab({ url: '/pages/index/index' })
    }
  },

  onShareAppMessage() {
    return require('../../../utils/share.js').safeShare()
  }
})
