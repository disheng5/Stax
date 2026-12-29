// pages/learn-terms/learn-terms.js — 术语词典（纯本地零延迟合规词库）
const { TERM_CATEGORIES } = require('../../../utils/constants.js')
const { TERMS_LIST } = require('../../utils/terms-data.js')

const CATEGORY_LABEL = {
  rule: '规则',
  action: '动作',
  position: '位置',
  hand: '牌型',
  concept: '概念'
}

Page({
  data: {
    keyword: '',
    category: '',
    categories: TERM_CATEGORIES,
    categoryLabel: CATEGORY_LABEL,
    terms: TERMS_LIST,
    filtered: TERMS_LIST,
    loading: false
  },

  onLoad() {
    this._filter()
  },

  _filter() {
    const kw = (this.data.keyword || '').trim().toLowerCase()
    const cat = this.data.category
    const filtered = this.data.terms.filter(t => {
      if (cat && t.category !== cat) return false
      if (!kw) return true
      return (
        (t.termEn || '').toLowerCase().includes(kw) ||
        (t.termCn || '').toLowerCase().includes(kw) ||
        (t.definition || '').toLowerCase().includes(kw)
      )
    })
    this.setData({ filtered })
  },

  onSearch(e) {
    this.setData({ keyword: e.detail.value })
    this._filter()
  },

  onCategory(e) {
    this.setData({ category: e.currentTarget.dataset.k })
    this._filter()
  },

  onOpen(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({
      url: '/packageLearn/pages/learn-term-detail/learn-term-detail?id=' + encodeURIComponent(id)
    })
  }
})
