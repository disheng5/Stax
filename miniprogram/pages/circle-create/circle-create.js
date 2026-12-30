const CIRCLE_NAMES = [
  '清风明月',
  '高山流水',
  '云淡风轻',
  '春和景明',
  '静水深流',
  '朗月清风',
  '竹林清风',
  '烟雨江南',
  '踏雪寻梅',
  '听雨楼台',
  '松风竹露',
  '晴空万里'
]

const BATCH_SIZE = 6

function sliceBatch(batchIdx) {
  const start = (batchIdx * BATCH_SIZE) % CIRCLE_NAMES.length
  const out = []
  for (let i = 0; i < BATCH_SIZE; i++) {
    out.push(CIRCLE_NAMES[(start + i) % CIRCLE_NAMES.length])
  }
  return out
}

Page({
  data: {
    name: CIRCLE_NAMES[0],
    options: sliceBatch(0),
    batchIdx: 0,
    submitting: false
  },

  onLoad() {
    const batchIdx = Math.floor(Math.random() * 2)
    const options = sliceBatch(batchIdx)
    this.setData({
      batchIdx,
      options,
      name: options[0]
    })
  },

  onPickName(e) {
    const picked = e.currentTarget.dataset.name
    if (picked) this.setData({ name: picked })
  },

  onShuffleBatch() {
    const batchIdx = (this.data.batchIdx + 1) % 2
    const options = sliceBatch(batchIdx)
    this.setData({
      batchIdx,
      options,
      name: options[0]
    })
  },

  async onCreate() {
    const name = (this.data.name || '').trim()
    if (!name || name.length > 12) {
      wx.showToast({ title: '请选择积分榜名称', icon: 'none' })
      return
    }
    this.setData({ submitting: true })
    try {
      const res = await wx.cloud.callFunction({ name: 'createCircle', data: { name } })
      if (res.result?.ok) {
        wx.showToast({ title: '创建成功' })
        wx.redirectTo({ url: '/pages/circle-detail/circle-detail?id=' + res.result.circleId })
      } else {
        wx.showToast({
          title: require('../../utils/errors.js').errorMessage(res.result?.error),
          icon: 'none'
        })
      }
    } catch (err) {
      console.error('[createCircle]', err)
      wx.showToast({ title: '网络异常，请稍后重试', icon: 'none' })
    } finally {
      this.setData({ submitting: false })
    }
  }
})
