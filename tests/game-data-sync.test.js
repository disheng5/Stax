const assert = require('assert')

// === 战绩持久快照 + 轻量摘要增量同步测试 ===
;(async () => {
  const storage = new Map()
  let fullFetchCount = 0
  let manifestFetchCount = 0
  let dirtyBatchFetchCount = 0

  // 构造 28 场已结束历史牌局（超过首屏 PAGE_SIZE=20，覆盖首屏 + 历史尾部 8 场）
  const me = 'openid_sync_me'
  const makeGame = (idx, extra = {}) => {
    const day = String(28 - idx).padStart(2, '0')
    return {
      _id: `g_${idx}`,
      name: `测试局_${idx}`,
      status: 'ended',
      startedAt: `2026-11-${day}T12:00:00.000Z`,
      endedAt: `2026-11-${day}T16:00:00.000Z`,
      stateRevision: 1,
      txRevision: 1,
      extraCost: 0,
      expenseMode: 'winner',
      scoreRatio: 1,
      hiddenForOpenids: [],
      players: [
        { openid: me, nickname: '我', buyInCount: 1, totalBuyIn: 1000, finalStack: 1200, profit: 200, finalProfit: 200 },
        { openid: 'p2', nickname: '老友', buyInCount: 1, totalBuyIn: 1000, finalStack: 800, profit: -200, finalProfit: -200 }
      ],
      ...extra
    }
  }

  let remoteGames = Array.from({ length: 28 }, (_, i) => makeGame(i))

  function projectFields(doc, fields) {
    if (!fields) return structuredClone(doc)
    const out = {}
    Object.keys(fields).forEach(k => {
      if (fields[k] && doc[k] !== undefined) out[k] = structuredClone(doc[k])
    })
    return out
  }

  global.wx = {
    getStorageSync(key) {
      return storage.has(key) ? structuredClone(storage.get(key)) : ''
    },
    setStorageSync(key, val) {
      storage.set(key, structuredClone(val))
    },
    removeStorageSync(key) {
      storage.delete(key)
    },
    cloud: {
      database() {
        return {
          command: {
            elemMatch: v => ({ __type: 'elemMatch', v }),
            in: list => ({ __type: 'in', list })
          },
          collection(name) {
            assert.strictEqual(name, 'games')
            const state = { where: null, fields: null, skip: 0, limit: 20 }
            const q = {
              where(w) {
                state.where = w
                return q
              },
              field(f) {
                state.fields = f
                return q
              },
              orderBy() {
                return q
              },
              skip(n) {
                state.skip = n
                return q
              },
              limit(n) {
                state.limit = n
                return q
              },
              async count() {
                return { total: remoteGames.length }
              },
              async get() {
                if (state.where && state.where._id && state.where._id.__type === 'in') {
                  dirtyBatchFetchCount++
                  const wanted = new Set(state.where._id.list)
                  return {
                    data: remoteGames.filter(g => wanted.has(g._id)).map(g => structuredClone(g))
                  }
                }
                const slice = remoteGames.slice(state.skip, state.skip + state.limit)
                if (state.fields) {
                  manifestFetchCount++
                  return { data: slice.map(g => projectFields(g, state.fields)) }
                }
                fullFetchCount++
                return { data: slice.map(g => structuredClone(g)) }
              }
            }
            return q
          }
        }
      }
    }
  }

  delete require.cache[require.resolve('../miniprogram/utils/game-data.js')]
  const gameData = require('../miniprogram/utils/game-data.js')

  // 1. 首次冷拉取（无本地缓存）：走全量分页拉取并落盘持久快照
  const firstRun = await gameData.fetchAllGames(me)
  assert.strictEqual(firstRun.length, 28)
  assert.strictEqual(fullFetchCount, 2, '首次无缓存应全量拉取 2 页')
  assert.strictEqual(manifestFetchCount, 0)

  // 2. 模拟超过 2 小时后冷启动读持久快照：应 0ms 命中本地快照而非因旧 10 分钟限制丢弃
  const saved = storage.get(`stax_games_${me}`)
  assert(saved && Array.isArray(saved.games) && saved.games.length === 28)
  saved.ts = Date.now() - 2 * 60 * 60 * 1000
  storage.set(`stax_games_${me}`, saved)

  delete require.cache[require.resolve('../miniprogram/utils/game-data.js')]
  const coldGameData = require('../miniprogram/utils/game-data.js')
  const instantSnap = coldGameData.getCachedGames(me)
  assert.strictEqual(instantSnap.length, 28, '隔数小时冷启动仍应 0ms 返回持久快照供首帧渲染')

  // 3. 后台静默重验（历史尾部无变化）：历史尾部只查轻量摘要，0 次重拉完整 players 文档
  fullFetchCount = 0
  manifestFetchCount = 0
  dirtyBatchFetchCount = 0
  const secondRun = await coldGameData.fetchAllGames(me, { force: true })
  assert.strictEqual(secondRun.length, 28)
  assert.strictEqual(fullFetchCount, 1, '仅首屏最新 20 场拉完整文档')
  assert.strictEqual(manifestFetchCount, 1, '第 21~28 场仅拉轻量摘要头')
  assert.strictEqual(dirtyBatchFetchCount, 0, '历史无变更时不重拉任何尾部完整文档')
  assert(Array.isArray(secondRun[25].players) && secondRun[25].players.length === 2, '复用快照仍保留完整 players 数据')

  // 4. 远端隐藏一局老记录（g_24）并修改另一局老记录费用（g_22）：增量重验必须精准剔除与更新
  remoteGames = remoteGames.map(g => {
    if (g._id === 'g_24') return { ...g, hiddenForOpenids: [me] }
    if (g._id === 'g_22') return { ...g, extraCost: 180, stateRevision: 2 }
    return g
  })

  fullFetchCount = 0
  manifestFetchCount = 0
  dirtyBatchFetchCount = 0
  coldGameData.invalidateGamesCache()
  const thirdRun = await coldGameData.fetchAllGames(me)
  assert.strictEqual(thirdRun.length, 27, '被隐藏的早期记录 g_24 必须立即剔除')
  assert(!thirdRun.some(g => g._id === 'g_24'))
  assert.strictEqual(thirdRun.find(g => g._id === 'g_22').extraCost, 180, '被修改费用的早期记录 g_22 必须按摘要差异重拉更新')
  assert.strictEqual(dirtyBatchFetchCount, 1, '仅针对发生变更的 g_22 发起一次按需拉取')

  console.log('game-data-sync.test.js passed')
})().catch(err => {
  console.error(err)
  process.exitCode = 1
})
