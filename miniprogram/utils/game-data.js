let _cache = null
let _cacheTime = 0
let _cacheOpenid = ''
let _version = 0
let _invalidated = false
const _inFlight = new Map()
const CACHE_TTL = 30000
// 本地持久快照保留 30 天供冷启动 0ms 首屏直出，后台静默按摘要增量校准
const STALE_CACHE_TTL = 30 * 24 * 60 * 60 * 1000
const SNAPSHOT_STORE_KEY = 'stax_game_snapshots_v1'
const SNAPSHOT_TTL = 2 * 24 * 60 * 60 * 1000
const SNAPSHOT_LIMIT = 12
let _snapshotMem = null
let _snapshotSaveTimer = null

function _storageKey(openid) {
  return `stax_games_${openid}`
}

function _wxStorage() {
  return typeof wx !== 'undefined' && wx.getStorageSync ? wx : null
}

function _loadSnapshots() {
  if (_snapshotMem) return _snapshotMem
  const store = _wxStorage()
  if (!store) return {}
  try {
    _snapshotMem = store.getStorageSync(SNAPSHOT_STORE_KEY) || {}
  } catch (_) {
    _snapshotMem = {}
  }
  return _snapshotMem
}

function _saveSnapshots() {
  const store = _wxStorage()
  if (!store) return
  const now = Date.now()
  const entries = Object.entries(_loadSnapshots())
    .filter(([, item]) => item && item.game && now - (item.ts || 0) <= SNAPSHOT_TTL)
    .sort(([, a], [, b]) => (b.ts || 0) - (a.ts || 0))
    .slice(0, SNAPSHOT_LIMIT)
  _snapshotMem = {}
  entries.forEach(([id, item]) => {
    _snapshotMem[id] = item
  })
  try {
    store.setStorageSync(SNAPSHOT_STORE_KEY, _snapshotMem)
  } catch (err) {
    console.warn('[game snapshot persist]', err)
  }
}

function _scheduleSnapshotSave() {
  clearTimeout(_snapshotSaveTimer)
  _snapshotSaveTimer = setTimeout(() => {
    _snapshotSaveTimer = null
    _saveSnapshots()
  }, 120)
}

function cacheGame(game) {
  if (!game || !game._id) return
  const snapshots = _loadSnapshots()
  const previous = snapshots[game._id]
  if (previous && Number(previous.game.stateRevision || 0) > Number(game.stateRevision || 0)) return
  snapshots[game._id] = { ts: Date.now(), game }
  _scheduleSnapshotSave()
}

function getCachedGameEntry(gameId, maxAge = SNAPSHOT_TTL) {
  if (!gameId) return null
  const item = _loadSnapshots()[gameId]
  const inHistory = _cache && _cache.find(game => game._id === gameId)
  if (inHistory && Date.now() - _cacheTime <= maxAge && (!item || Number(inHistory.stateRevision || 0) > Number(item.game.stateRevision || 0))) {
    return { game: inHistory, age: Math.max(0, Date.now() - _cacheTime) }
  }
  if (!item || !item.game || Date.now() - (item.ts || 0) > maxAge) return null
  return { game: item.game, age: Math.max(0, Date.now() - (item.ts || 0)) }
}

function getCachedGame(gameId, maxAge = SNAPSHOT_TTL) {
  return getCachedGameEntry(gameId, maxAge)?.game || null
}

function removeCachedGame(gameId) {
  if (!gameId) return
  const snapshots = _loadSnapshots()
  if (!snapshots[gameId]) return
  delete snapshots[gameId]
  _scheduleSnapshotSave()
}

function getCachedAvatarFileIDs(limit = 50) {
  const ids = []
  const seen = {}
  Object.values(_loadSnapshots()).forEach(item => {
    ;(item?.game?.players || []).forEach(player => {
      const fileID = player.avatar
      if (!fileID || !fileID.startsWith('cloud://') || seen[fileID] || ids.length >= limit) return
      seen[fileID] = true
      ids.push(fileID)
    })
  })
  return ids
}

function _persist(openid, games) {
  const store = _wxStorage()
  if (!store || !openid) return
  try {
    store.setStorageSync(_storageKey(openid), { ts: Date.now(), games })
  } catch (err) {
    console.warn('[game-data persist]', err)
  }
}

function _hydrate(openid, maxAge = CACHE_TTL) {
  if (!openid) return null
  if (_cache && _cacheOpenid === openid && Date.now() - _cacheTime < maxAge) return _cache
  const store = _wxStorage()
  if (!store) return null
  try {
    const saved = store.getStorageSync(_storageKey(openid))
    if (!saved || !Array.isArray(saved.games)) return null
    if (Date.now() - (saved.ts || 0) > maxAge) return null
    _cache = saved.games
    _cacheTime = saved.ts || Date.now()
    _cacheOpenid = openid
    return _cache
  } catch (err) {
    console.warn('[game-data hydrate]', err)
    return null
  }
}

// 结算/删除等写操作后调用；版本号递增让各页面的 onShow 守卫立刻失效
function _invalidate() {
  _invalidated = true
  _version++
}

function getCacheVersion() {
  return _version
}

// 进行中牌局新增/加入只需让列表页重新拉取，无需清空已结束战绩缓存。
function markGamesChanged() {
  _version++
}

function clearGamesCache() {
  _invalidate()
  _cache = null
  _cacheTime = 0
  _cacheOpenid = ''
  clearTimeout(_snapshotSaveTimer)
  _snapshotSaveTimer = null
  _snapshotMem = {}
  const store = _wxStorage()
  if (store) {
    try {
      store.removeStorageSync(SNAPSHOT_STORE_KEY)
    } catch (_) {}
  }
}

const MANIFEST_FIELDS = {
  _id: true,
  name: true,
  startedAt: true,
  endedAt: true,
  deletedAt: true,
  hiddenForOpenids: true,
  excludeFromSeason: true,
  stateRevision: true,
  txRevision: true,
  extraCost: true,
  expenseMode: true,
  aaMode: true,
  scoreRatio: true
}

function _isVisibleForPlayer(game, openid) {
  return (
    !!game &&
    !game.deletedAt &&
    !(Array.isArray(game.hiddenForOpenids) && game.hiddenForOpenids.includes(openid)) &&
    (game.players || []).some(p => p.openid === openid && !p.eliminatedAt)
  )
}

function _isHeaderHidden(header, openid) {
  return (
    !header ||
    !!header.deletedAt ||
    (Array.isArray(header.hiddenForOpenids) && header.hiddenForOpenids.includes(openid))
  )
}

function _sameGameRevision(cached, header) {
  if (!cached || !header || !Array.isArray(cached.players)) return false
  return (
    String(cached.name || '') === String(header.name || '') &&
    Number(cached.stateRevision ?? cached.txRevision ?? 0) ===
      Number(header.stateRevision ?? header.txRevision ?? 0) &&
    Number(cached.extraCost ?? 0) === Number(header.extraCost ?? 0) &&
    String(cached.expenseMode || cached.aaMode || '') ===
      String(header.expenseMode || header.aaMode || '') &&
    Number(cached.scoreRatio || 1) === Number(header.scoreRatio || 1) &&
    Boolean(cached.excludeFromSeason) === Boolean(header.excludeFromSeason)
  )
}

function _readBaseMap(openid) {
  const list =
    _cache && _cacheOpenid === openid && Array.isArray(_cache)
      ? _cache
      : _hydrate(openid, STALE_CACHE_TTL) || []
  const map = new Map()
  list.forEach(g => {
    if (g && g._id && Array.isArray(g.players)) map.set(g._id, g)
  })
  return map
}

async function _paginateQuery(buildQuery, pageSize, totalHint) {
  const out = []
  if (typeof totalHint === 'number' && totalHint > pageSize) {
    for (let skip = pageSize; skip < totalHint; skip += pageSize * 5) {
      const fetches = []
      for (let s = skip; s < Math.min(skip + pageSize * 5, totalHint); s += pageSize) {
        fetches.push(buildQuery().skip(s).limit(pageSize).get())
      }
      const results = await Promise.all(fetches)
      results.forEach(r => {
        out.push(...(r.data || []))
      })
    }
  } else {
    for (let skip = pageSize; ; skip += pageSize) {
      const page = await buildQuery().skip(skip).limit(pageSize).get()
      const data = page.data || []
      out.push(...data)
      if (data.length < pageSize) break
    }
  }
  return out
}

function getCachedGames(openid, maxAge = STALE_CACHE_TTL) {
  return _hydrate(openid, maxAge) || []
}

async function readAllGames(openid, opts = {}) {
  const force = opts.force || false
  const full = opts.full || false
  // 先读出已持久化的本地快照供超过首屏 20 场后的历史分页增量复用（必须在 _hydrate 改写 _cache 前也可安全读取）
  const baseMap = !full ? _readBaseMap(openid) : new Map()
  const cached = !force && !_invalidated ? _hydrate(openid, CACHE_TTL) : null
  if (cached) return cached
  const version = _version

  const db = wx.cloud.database()
  const _ = db.command
  const PAGE_SIZE = 20
  const baseWhere = { status: 'ended', players: _.elemMatch({ openid }) }
  const fullQuery = () =>
    db
      .collection('games')
      .where(baseWhere)
      .orderBy('endedAt', 'desc')
  const first = await fullQuery().limit(PAGE_SIZE).get()

  let all = first.data || []
  if ((first.data || []).length === PAGE_SIZE) {
    const countRes = await db
      .collection('games')
      .where(baseWhere)
      .count()
      .catch(() => null)
    const total = countRes && typeof countRes.total === 'number' ? countRes.total : null

    if (baseMap.size > 0 && _ && typeof _.in === 'function') {
      try {
        const manifestQuery = () => {
          const q = fullQuery()
          return typeof q.field === 'function' ? q.field(MANIFEST_FIELDS) : q
        }
        const tailHeaders = await _paginateQuery(manifestQuery, PAGE_SIZE, total)
        const visibleHeaders = tailHeaders.filter(h => !_isHeaderHidden(h, openid))
        const dirtyIds = []
        visibleHeaders.forEach(h => {
          if (!_sameGameRevision(baseMap.get(h._id), h)) dirtyIds.push(h._id)
        })

        const fetchedDirty = new Map()
        for (let i = 0; i < dirtyIds.length; i += PAGE_SIZE) {
          const batchIds = dirtyIds.slice(i, i + PAGE_SIZE)
          const res = await db
            .collection('games')
            .where({ _id: _.in(batchIds) })
            .limit(PAGE_SIZE)
            .get()
          ;(res.data || []).forEach(doc => {
            if (doc && doc._id) fetchedDirty.set(doc._id, doc)
          })
        }

        const tailDocs = visibleHeaders
          .map(h => (fetchedDirty.has(h._id) ? fetchedDirty.get(h._id) : baseMap.get(h._id)))
          .filter(Boolean)
        all = all.concat(tailDocs)
      } catch (err) {
        console.warn('[game-data incremental fallback]', err)
        const tailFull = await _paginateQuery(fullQuery, PAGE_SIZE, total)
        all = all.concat(tailFull)
      }
    } else {
      const tailFull = await _paginateQuery(fullQuery, PAGE_SIZE, total)
      all = all.concat(tailFull)
    }
  }

  const filtered = [...new Map(all.map(g => [g._id, g])).values()].filter(g =>
    _isVisibleForPlayer(g, openid)
  )

  if (version !== _version) return readAllGames(openid, { force: true })
  _invalidated = false
  _cache = filtered
  _cacheTime = Date.now()
  _cacheOpenid = openid
  _persist(openid, filtered)
  filtered.slice(0, SNAPSHOT_LIMIT).forEach(game => {
    cacheGame(game)
  })
  _scheduleSnapshotSave()
  return filtered
}

function fetchAllGames(openid, opts = {}) {
  if (_inFlight.has(openid)) return _inFlight.get(openid)
  const task = readAllGames(openid, opts).finally(() => _inFlight.delete(openid))
  _inFlight.set(openid, task)
  return task
}

module.exports = {
  fetchAllGames,
  getCachedGames,
  invalidateGamesCache: _invalidate,
  markGamesChanged,
  getCacheVersion,
  clearGamesCache,
  cacheGame,
  getCachedGame,
  getCachedGameEntry,
  removeCachedGame,
  getCachedAvatarFileIDs
}
