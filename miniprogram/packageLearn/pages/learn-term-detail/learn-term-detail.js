// pages/learn-term-detail/learn-term-detail.js — 术语详情（本地零延迟场景解读）
const { getTermById, buildVividTermNote } = require('../../utils/terms-data.js')

const CATEGORY_LABEL = {
  rule: '规则',
  action: '动作',
  position: '位置',
  hand: '牌型',
  concept: '概念'
}

Page({
  data: {
    term: null,
    loading: false,
    categoryLabel: CATEGORY_LABEL,
    aiText: '',
    aiLoading: false,
    aiError: ''
  },

  onLoad(options = {}) {
    this._variantIdx = 0
    const id = options.id ? decodeURIComponent(options.id) : ''
    const term = getTermById(id)
    this.setData({ term, loading: false })
  },

  onAskAi() {
    if (!this.data.term) return
    const nextIdx = this.data.aiText ? (this._variantIdx || 0) + 1 : 0
    this._variantIdx = nextIdx
    const aiText = buildVividTermNote(this.data.term, nextIdx)
    this.setData({
      aiText,
      aiLoading: false,
      aiError: ''
    })
  },

  onCopyAi() {
    wx.setClipboardData({
      data: this.data.aiText,
      success: () => wx.showToast({ title: '已复制' })
    })
  }
})
