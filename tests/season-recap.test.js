const assert = require('assert')
const { buildSeasonRecap } = require('../miniprogram/utils/season-recap.js')
const { hasForbiddenWording } = require('../miniprogram/utils/wording.js')

const sampleSeason = {
  _id: 's_winter_5',
  seasonName: '2026 · 冬之卷 · 第5回',
  startAt: '2026-11-28T00:00:00.000Z',
  endAt: '2027-01-09T00:00:00.000Z',
  rankings: [
    { openid: 'u1', nickname: '六叔', avatar: 'av1', rank: 1, games: 6, wins: 5, winRate: 83.3, profitBB: 420, rawProfit: 8400 },
    { openid: 'u2', nickname: 'L美美', avatar: 'av2', rank: 2, games: 7, wins: 4, winRate: 57.1, profitBB: 210, rawProfit: 4200 },
    { openid: 'u3', nickname: '王二佐', avatar: 'av3', rank: 3, games: 9, wins: 5, winRate: 55.6, profitBB: 130, rawProfit: 2600 },
    { openid: 'u4', nickname: '某牌友', avatar: 'av4', rank: 4, games: 8, wins: 3, winRate: 37.5, profitBB: -90, rawProfit: -1800 },
    { openid: 'u5', nickname: '未出场', avatar: 'av5', rank: 0, games: 0, wins: 0, winRate: 0, profitBB: 0, rawProfit: 0 }
  ],
  gameSummaries: [
    { _id: 'g1', playerCount: 9, startedAt: '2026-12-26T12:00:00Z', endedAt: '2026-12-26T19:00:00Z', excluded: false },
    { _id: 'g2', playerCount: 7, startedAt: '2026-12-25T13:00:00Z', endedAt: '2026-12-25T20:54:00Z', excluded: false },
    { _id: 'g3', playerCount: 6, startedAt: '2026-12-20T14:00:00Z', endedAt: '2026-12-20T18:00:00Z', excluded: true }
  ]
}

// 1. 以第 4 名成员视角查看收官纪要：可看自己战绩、三甲荣誉、同桌时长与出勤之星，绝不暴露他人盈亏或第 4 名外排名
const recap = buildSeasonRecap(sampleSeason, 'u4')
assert.strictEqual(recap.seasonName, '2026 · 冬之卷 · 第5回')
assert.strictEqual(recap.gamesCount, 2, '已排除局不应计入收官场次')
assert.strictEqual(recap.activePlayerCount, 4, '仅统计 games > 0 的参与成员')
assert.strictEqual(recap.totalDurationText, '14.9 小时')
assert.strictEqual(recap.champion.nickname, '六叔')
assert.strictEqual(recap.champion.rawProfit, undefined, '不得暴露冠军具体盈亏数值')
assert.strictEqual(recap.champion.profitBB, undefined, '不得暴露冠军 BB 盈亏')
assert.strictEqual(recap.runners.length, 2)
assert.strictEqual(recap.runners[0].rawProfit, undefined, '不得暴露亚季军盈亏数值')

// 出勤亮点与桌型亮点
assert(recap.highlights.some(h => h.includes('出勤最多：王二佐（9 局）')), '应提炼最高出勤成员')
assert(recap.highlights.some(h => h.includes('最久同桌 7h 54m') && h.includes('最高 9 人同场')), '应提炼最久单局与最高人数')
recap.highlights.forEach(h => {
  assert.strictEqual(hasForbiddenWording(h), false)
  assert(!h.includes('-1800') && !h.includes('8400'), '收官亮点不得泄露任何个人盈亏金额')
})

// 本人答卷正常可见
assert.deepStrictEqual(recap.me, {
  rank: 4,
  games: 8,
  winRate: 37.5,
  profit: -1800,
  profitStr: '-1800'
})

// 2. 兼容老赛季缺失 gameSummaries 的优雅降级
const legacyRecap = buildSeasonRecap({
  _id: 's_old',
  seasonName: '2025 · 春之卷 · 第1回',
  calculationMeta: { qualifiedCount: 5 },
  rankings: [{ openid: 'u1', nickname: '六叔', rank: 1, games: 5, wins: 3 }]
}, 'nobody')
assert.strictEqual(legacyRecap.gamesCount, 5)
assert.strictEqual(legacyRecap.totalDurationText, '')
assert.strictEqual(legacyRecap.me, null)

console.log('season-recap.test.js passed')
