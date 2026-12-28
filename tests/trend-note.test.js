const assert = require('assert')
const fs = require('fs')
const path = require('path')
const vm = require('vm')
const { createRequire } = require('module')
const {
  buildTrendNote,
  buildTrendSignals,
  MIN_NOTE_SAMPLE
} = require('../miniprogram/utils/trend-note.js')
const cloudNotes = require('../cloudfunctions/getMyAnalytics/trend-note.js')
const { computeAnalytics } = require('../miniprogram/utils/analytics.js')
const { hasForbiddenWording } = require('../miniprogram/utils/wording.js')
const { createMockDb } = require('../miniprogram/utils/db-mock.js')
const loadHandler = require('./helpers/cloud-handler.js')

const makeGames = specs =>
  specs.map((spec, i) => {
    const item = typeof spec === 'number' ? { score: spec } : spec
    const hours = item.hours || 2.5
    const playerCount = item.players || 6
    const start = new Date(2026, 8, i + 1, 18, 0, 0)
    const end = new Date(start.getTime() + hours * 3600 * 1000)
    const others = Array.from({ length: Math.max(0, playerCount - 1) }, (_, idx) => ({
      openid: `p_${idx}`,
      seat: idx + 2,
      finalProfit: 0,
      buyInCount: 1
    }))
    return {
      _id: `g${i}`,
      status: 'ended',
      startedAt: start,
      endedAt: end,
      scoreRatio: 2,
      players: [
        {
          openid: 'me',
          seat: (i % 3) + 1,
          finalProfit: item.score * 2,
          buyInCount: item.hands || 1
        },
        ...others
      ]
    }
  })

// === 1. 核心信号计算、排序无关性与过滤排除校验 ===
const games = makeGames([
  { score: 300, hands: 1, hours: 2.5, players: 6 },
  { score: -900, hands: 4, hours: 5.0, players: 8 },
  { score: 240, hands: 1, hours: 2.0, players: 6 },
  { score: 260, hands: 2, hours: 3.0, players: 6 },
  { score: -800, hands: 3, hours: 4.5, players: 8 },
  { score: 200, hands: 1, hours: 2.5, players: 5 },
  { score: -100, hands: 2, hours: 2.5, players: 6 },
  { score: 220, hands: 1, hours: 3.0, players: 6 },
  { score: 0, hands: 1, hours: 2.0, players: 6 },
  { score: -600, hands: 3, hours: 4.5, players: 8 }
])

const signals = buildTrendSignals(games, 'me')
assert.strictEqual(signals.sampleCount, 10)
assert.strictEqual(signals.recentSum, -280)
assert.strictEqual(signals.prevSum, -900)
assert.strictEqual(signals.recentWins, 2)
assert.strictEqual(signals.recentLosses, 2)
assert.strictEqual(signals.deepCount, 3)
assert.strictEqual(signals.shallowCount, 7)
assert(signals.deepLossShare >= 90, '负分高度集中在 3+ 手深水局应被准确量化')
assert(signals.payoffRatio < 0.5, '小胜难抵大亏的盈亏比应被准确识别')
assert.deepStrictEqual(buildTrendSignals(games.slice().reverse(), 'me'), signals)

const excluded = makeGames([999, 999, 999, 999])
excluded[0].hiddenForOpenids = ['me']
excluded[1].deletedAt = new Date()
excluded[2].players[0].eliminatedAt = new Date()
excluded[3].status = 'ongoing'
assert.deepStrictEqual(buildTrendSignals([...games, ...excluded], 'me'), signals)

// === 2. 结构化诊断无鸡汤、确定性、前后端镜像一致性 ===
assert.strictEqual(
  fs.readFileSync(path.resolve(__dirname, '../miniprogram/utils/trend-note.js'), 'utf8'),
  fs.readFileSync(path.resolve(__dirname, '../cloudfunctions/getMyAnalytics/trend-note.js'), 'utf8'),
  '前后端 trend-note.js 必须逐字节一致'
)

assert.deepStrictEqual(buildTrendNote(buildTrendSignals(makeGames([10, 20, 30, 40]), 'me')), {
  enough: false
})
assert.strictEqual(MIN_NOTE_SAMPLE, 5)

const note = buildTrendNote(signals)
assert.strictEqual(note.enough, true)
assert.deepStrictEqual(note, cloudNotes.buildTrendNote(signals))
assert.deepStrictEqual(note, buildTrendNote(signals, { variation: 7 }), '不再依赖随机/轮换游标凑文案')
assert(Array.isArray(note.items) && note.items.length >= 3 && note.items.length <= 4)
assert.deepStrictEqual(
  note.items.map(x => x.tag).slice(0, 3),
  ['走势', '结构', '手数']
)
assert(note.perspective.includes('盈亏比'), '结构行应输出具体盈亏比')
assert(note.items[2].text.includes('占全部负分的'), '手数行应量化 3+ 手深水局失分占比')
assert(note.items[3] && note.items[3].tag === '时长', '长短局均值反差显著时应输出时长耐力分化')

note.items.forEach(item => {
  assert(!hasForbiddenWording(item.text), item.text)
  assert(!/温和一点|评语|证明什么|还.*太少|水平|漏洞/.test(item.text), `不应包含鸡汤或主观评判: ${item.text}`)
  assert(item.text.length <= 80, `单条诊断需简练克制: ${item.text}`)
})

// 极值依赖场景：总分为正，但剔除最高一场后转负
const outlierGames = makeGames([1500, -200, -180, -220, -150, -190])
const outlierNote = buildTrendNote(buildTrendSignals(outlierGames, 'me'))
assert(outlierNote.perspective.includes('剔除最高单场'), '应识别单场峰值依赖')

// 连负场景与不足 10 场不误做前 5 场对比
const streak = buildTrendSignals(makeGames([100, 100, -50, -60, -70]), 'me')
assert.strictEqual(streak.lossStreak, 3)
assert(buildTrendNote(streak).observation.includes('连续 3 场为负'))
assert(!buildTrendNote(streak).observation.includes('前 5 场'))

// === 3. 战绩页面一次完整渲染、零重绘与零多余网络请求 ===
let networkCalls = 0
global.wx = {
  getStorageSync: () => null,
  setStorageSync() {},
  cloud: {
    callFunction() {
      networkCalls++
      throw new Error('unexpected network call')
    }
  }
}

const file = path.resolve(__dirname, '../miniprogram/pages/history/history.js')
let definition
vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
  require: createRequire(file),
  Page: page => {
    definition = page
  },
  getApp: () => ({ globalData: { openid: 'me' } }),
  wx: global.wx,
  console
})
function makePage() {
  return {
    ...definition,
    data: structuredClone(definition.data),
    writes: 0,
    setData(patch, callback) {
      this.writes++
      Object.assign(this.data, patch)
      callback?.()
    }
  }
}

const page = makePage()
page._applyGames('me', games)
assert.strictEqual(page.writes, 1, '所有区块合并在同一次首帧渲染')
assert.strictEqual(page.data.aiItems.length, note.items.length)
page._applyGames('me', games)
assert.strictEqual(page.writes, 1, '相同快照返回不重绘')
page.onToggleAi()
assert.strictEqual(page.data.aiExpanded, true)
page.onDimChange({ currentTarget: { dataset: { k: 'position' } } })
assert.deepStrictEqual(
  JSON.parse(
    JSON.stringify(
      page.data.dimData.map(({ key, games: gCount, profit, wins }) => ({
        key,
        games: gCount,
        profit,
        wins
      }))
    )
  ),
  computeAnalytics(games, 'me').dimensions.position
)
assert.strictEqual(networkCalls, 0)

// === 4. getMyAnalytics 云函数向后兼容旧入参并返回新结构 ===
;(async () => {
  const handler = loadHandler('getMyAnalytics', createMockDb({ games }), { openid: 'me' })
  for (const noteVariation of [undefined, 1, 'legacy-value']) {
    const response = await handler({ noteVariation })
    assert(response.ok)
    assert.deepStrictEqual(response.note, buildTrendNote(signals))
    assert.strictEqual(typeof response.note.observation, 'string')
    assert.strictEqual(typeof response.note.perspective, 'string')
    assert.strictEqual(typeof response.note.action, 'string')
  }
  console.log('trend-note.test.js passed')
})().catch(error => {
  console.error(error)
  process.exitCode = 1
})
