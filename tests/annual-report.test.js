const assert = require('assert')
const {
  getAnnualWindowState,
  listAvailableYears,
  resolveAnnualEntry,
  markAnnualPrompted,
  markAnnualViewed,
  buildAnnualReport
} = require('../miniprogram/utils/annual-report.js')
const { hasForbiddenWording } = require('../miniprogram/utils/wording.js')

const storage = new Map()
global.wx = {
  getStorageSync(k) {
    return storage.has(k) ? storage.get(k) : ''
  },
  setStorageSync(k, v) {
    storage.set(k, v)
  },
  removeStorageSync(k) {
    storage.delete(k)
  }
}

const ME = 'openid_me'

function makeGame({
  id,
  name,
  start,
  end,
  myProfit,
  myHands = 1,
  mySeat = 6,
  buyIn = 500,
  peers = [
    { openid: 'p_liushu', nickname: '六叔', profit: -myProfit, seat: 1 },
    { openid: 'p_meimei', nickname: 'L美美', profit: 500, seat: 2 },
    { openid: 'p_erzuo', nickname: '王二佐', profit: -500, seat: 3 }
  ],
  hiddenForOpenids = []
}) {
  return {
    _id: id,
    name,
    status: 'ended',
    buyIn,
    startedAt: start,
    endedAt: end,
    scoreRatio: 1,
    hiddenForOpenids,
    players: [
      { openid: ME, nickname: '我', seat: mySeat, buyInCount: myHands, totalBuyIn: myHands * buyIn, finalProfit: myProfit, profit: myProfit },
      ...peers.map((p, i) => ({
        openid: p.openid,
        nickname: p.nickname,
        seat: p.seat || i + 1,
        buyInCount: 2,
        totalBuyIn: 2 * buyIn,
        finalProfit: p.profit,
        profit: p.profit
      }))
    ]
  }
}

// === 1. 岁末迎新时间窗口与元旦跨年回指校验 ===
assert.deepStrictEqual(getAnnualWindowState(new Date(2026, 11, 29, 10, 0)), {
  inSeasonWindow: true,
  targetYear: 2026
})
assert.deepStrictEqual(
  getAnnualWindowState(new Date(2027, 0, 5, 20, 0)),
  { inSeasonWindow: true, targetYear: 2026 },
  '元旦至 1 月 15 日应自动回指刚结束的 2026 年，避免变成空白的 2027'
)
assert.deepStrictEqual(getAnnualWindowState(new Date(2027, 3, 10, 12, 0)), {
  inSeasonWindow: false,
  targetYear: 2027
})

// === 2. 多年度分卷、三级退隐与进行中牌局避让 ===
const games = [
  makeGame({ id: 'g25_1', name: '去年局', start: '2025-10-10T12:00:00Z', end: '2025-10-10T16:00:00Z', myProfit: 800 }),
  makeGame({ id: 'g26_1', name: '周五局1', start: '2026-03-06T12:00:00Z', end: '2026-03-06T16:00:00Z', myProfit: 1200, myHands: 1 }),
  makeGame({ id: 'g26_2', name: '周五局2', start: '2026-05-08T12:00:00Z', end: '2026-05-08T15:30:00Z', myProfit: 600, myHands: 2 }),
  makeGame({ id: 'g26_3', name: '深水长局1', start: '2026-08-14T12:00:00Z', end: '2026-08-14T19:54:00Z', myProfit: -2800, myHands: 4 }),
  makeGame({ id: 'g26_4', name: '周五局3', start: '2026-10-16T12:00:00Z', end: '2026-10-16T16:00:00Z', myProfit: 900, myHands: 1 }),
  makeGame({ id: 'g26_5', name: '深水长局2', start: '2026-12-18T12:00:00Z', end: '2026-12-18T19:30:00Z', myProfit: -1700, myHands: 3 }),
  makeGame({ id: 'g26_hidden', name: '已删局', start: '2026-12-20T12:00:00Z', end: '2026-12-20T16:00:00Z', myProfit: 9999, hiddenForOpenids: [ME] })
]

assert.deepStrictEqual(listAvailableYears(games, ME), [2026, 2025])

// 有进行中牌局时绝不弹窗拦路
const ongoingEntry = resolveAnnualEntry({
  games,
  openid: ME,
  hasOngoingGame: true,
  now: new Date(2026, 11, 29, 20, 0)
})
assert.strictEqual(ongoingEntry.shouldAutoPopup, false, '有进行中牌局时不得弹出年度邀约遮罩')
assert.strictEqual(ongoingEntry.showHomeBanner, true, '未读时保留轻量横条')

// 无进行中牌局且满 3 场：首次允许弹出 1 次
const idleEntry = resolveAnnualEntry({
  games,
  openid: ME,
  hasOngoingGame: false,
  now: new Date(2026, 11, 29, 20, 0)
})
assert.strictEqual(idleEntry.shouldAutoPopup, true)
assert.strictEqual(idleEntry.showProfileEntry, true)
assert.strictEqual(idleEntry.showHistoryArchive, true)

// 点“稍后再看”后：不再二次弹窗，但首页轻横条仍在
markAnnualPrompted(ME, 2026)
const afterDismiss = resolveAnnualEntry({
  games,
  openid: ME,
  hasOngoingGame: false,
  now: new Date(2026, 11, 29, 20, 5)
})
assert.strictEqual(afterDismiss.shouldAutoPopup, false, '一年最多弹 1 次')
assert.strictEqual(afterDismiss.showHomeBanner, true, '未读前首页横条仍在')

// 点进去看完 1 次后：首页横条立刻自动退隐，「我的」页跨年季仍在，战绩页永久归档仍在
markAnnualViewed(ME, 2026)
const afterViewed = resolveAnnualEntry({
  games,
  openid: ME,
  hasOngoingGame: false,
  now: new Date(2026, 11, 29, 20, 10)
})
assert.strictEqual(afterViewed.showHomeBanner, false, '阅后首页横条立即自动退隐')
assert.strictEqual(afterViewed.showProfileEntry, true, '跨年季期间我的页仍保留回顾入口')
assert.strictEqual(afterViewed.showHistoryArchive, true, '战绩页永久归档常驻')

// 过了 1 月 15 日平日：首页与我的页均收起，唯战绩页永久可查
const ordinaryDay = resolveAnnualEntry({
  games,
  openid: ME,
  hasOngoingGame: false,
  now: new Date(2027, 4, 1, 12, 0)
})
assert.strictEqual(ordinaryDay.showHomeBanner, false)
assert.strictEqual(ordinaryDay.showProfileEntry, false, '平日我的页自动收起年度入口')
assert.strictEqual(ordinaryDay.showHistoryArchive, true, '平日仍可从战绩页随时翻阅历年手记')

// === 3. 水下玩家理性善意归因、高价值指标深挖、隐私保护与脱敏模式核验 ===
const report2026 = buildAnnualReport(games, ME, { year: 2026 })
assert.strictEqual(report2026.year, 2026)
assert.strictEqual(report2026.totalGames, 5, '已删除记录不得计入年度手记')
assert.strictEqual(report2026.highlights.totalProfit, -1800)
assert.strictEqual(report2026.highlights.highlightGame.valueText, '+1200', '即使全年总分水下也能提取个人高光代表局')
assert.strictEqual(report2026.highlights.mvpCount, 3, '应准确统计当场最高正分头名(MVP)次数')
assert.strictEqual(report2026.highlights.comebackWins, 1, '应统计补码(>=2手)后逆转收正的场次')
assert.strictEqual(report2026.companionship.uniqueFriendsCount, 3, '应统计全年同席不同好友人数')
assert(report2026.companionship.hoursPerHandText.includes('h/手'), '应提炼单手平均桌面续航时长')
assert.strictEqual(report2026.timeline.monthlyBars.length, 12, '应生成完整 12 个月轨迹柱图数据')
assert(report2026.timeline.monthlyBars.every(b => b.heightPct >= 10 && b.heightPct <= 100))
assert(report2026.annualWord.personaTitle && report2026.annualWord.personaSub, '应生成四字年度牌风画像称号')
assert(report2026.companionship.nightHook && report2026.companionship.nightHook.hero, '应生成时间叙事大字焦点')
assert(
  ['六叔', 'L美美', '王二佐'].includes(report2026.companionship.topCompanion.nickname) &&
    report2026.companionship.topCompanion.games === 5,
  '应提取头号同桌老友供全屏叙事页展示'
)
assert(report2026.companionship.journeyCapsule.includes('跨越'), '应生成首尾场次与跨越日夜胶囊')
assert.strictEqual(report2026.companionship.totalHands, 11, '应统计全年累计投入总手数')
assert(Number.isFinite(report2026.timeline.avgIntensity) && report2026.timeline.avgIntensity > 0, '应按四因子模型计算登场对局均强度')
assert.strictEqual(report2026.companionship.seatSpectrum.hasData, true, '应生成 1-9 号黄金座次实测谱')
assert.strictEqual(report2026.companionship.seatSpectrum.bestSeat, 6, '应准确识别个人天选宝座号位')
assert.strictEqual(report2026.highlights.oneBulletWins, 2, '应统计仅靠 1 手初始买入取胜次数')
assert.strictEqual(report2026.highlights.maskedStateStr, '水下蓄力', '水下状态应采用温润的「水下蓄力」表述')
assert(report2026.highlights.signatureImprint.length > 0, '终章藏书签应包含个人年度桌边印记')

// 同桌老友隐私校验：仅含昵称、场次、时长，绝不暴露他人盈亏
assert.strictEqual(report2026.companionship.topCompanions.length, 3)
report2026.companionship.topCompanions.forEach(c => {
  assert.strictEqual(c.profit, undefined)
  assert.strictEqual(c.rawProfit, undefined)
})

// 理性复盘镜：准确识别“常规 1~2 手局其实稳、负分集中在 2 场 3+ 手深水长局”，且脱敏文本不含具体积分金额
assert.strictEqual(report2026.mirror.length, 3)
const allMirrorText = report2026.mirror.map(m => `${m.text} ${m.maskedText}`).join(' ')
assert.strictEqual(hasForbiddenWording(allMirrorText), false, '年度复盘不得含禁用贬损词')
assert(
  report2026.mirror.some(m => m.text.includes('1~2 手常规局') && m.text.includes('3+ 手深水局')),
  '应客观拆解轻装局与深水局差异，给出可执行抓手'
)
report2026.mirror.forEach(m => {
  assert(!m.maskedText.includes('2800') && !m.maskedText.includes('1800'), '脱敏模式不得暴露具体积分数值')
})

// 岁末一字确定性锁：同一账号同一年份多次打开永远是同一字与同一象
const reportAgain = buildAnnualReport(games, ME, { year: 2026 })
assert.strictEqual(report2026.annualWord.word, reportAgain.annualWord.word)
assert.strictEqual(report2026.annualWord.hexagram.no, reportAgain.annualWord.hexagram.no)

// 切换至 2025 卷（1 场轻量卷）正常渲染不报错
const report2025 = buildAnnualReport(games, ME, { year: 2025 })
assert.strictEqual(report2025.year, 2025)
assert.strictEqual(report2025.isLite, true)
assert.strictEqual(report2025.totalGames, 1)

console.log('annual-report.test.js passed')
