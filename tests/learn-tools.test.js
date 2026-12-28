const assert = require('assert')
const fs = require('fs')
const path = require('path')
const vm = require('vm')
const { createRequire } = require('module')
const { PRESETS, evaluate, simulate } = require('../miniprogram/packageLearn/pages/learn-odds/learn-odds.js')

function loadPage(relative) {
  const file = path.resolve(__dirname, '../miniprogram', relative)
  let def
  let dbCalls = 0
  const toasts = []
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    require: createRequire(file),
    Page: d => {
      def = d
    },
    wx: {
      getStorageSync: () => null,
      setStorageSync() {},
      showToast: t => toasts.push(t),
      showLoading() {},
      hideLoading() {},
      cloud: {
        database() {
          dbCalls++
          throw new Error('should not query cloud db for static hand chart')
        }
      }
    },
    module: { exports: {} },
    exports: {},
    console,
    setTimeout,
    clearTimeout
  })
  const instance = {
    ...def,
    _toasts: toasts,
    _getDbCalls: () => dbCalls,
    data: structuredClone(def.data),
    setData(patch) {
      Object.assign(this.data, patch)
    }
  }
  return instance
}

// === 1. 起手参考（蓝墨实战版）校验 ===
const chart = loadPage('packageLearn/pages/learn-hand-chart/learn-hand-chart.js')
chart.onLoad()
assert.strictEqual(chart._getDbCalls(), 0, '起手参考应零云数据库请求秒开')
assert.strictEqual(chart.data.matrix.length, 13)
assert.strictEqual(chart.data.matrix[0].length, 13)

const legendLabels = chart.data.legend.map(x => x.label)
assert.deepStrictEqual(legendLabels, ['核心强牌', '主力开池', '顺位可玩', '位置投机', '建议弃牌'])

// 全矩阵 169 手牌文案与标签一致性核验（无涉钱词、无旧热梗）
const allHands = new Set()
chart.data.matrix.forEach(row => {
  row.forEach(cell => {
    allHands.add(cell.hand)
    assert(legendLabels.includes(cell.tierLabel), `未知标签: ${cell.tierLabel}`)
    assert(!/送钱|赢钱|拉完了|人上人|无脑冲|NPC/.test(cell.advice + cell.tierLabel))
  })
})
assert.strictEqual(allHands.size, 169, '应覆盖全部 169 种起手牌')

// 位置纪律校验：同为 8 人桌，UTG 入池率 < CO 入池率 < BTN 入池率
chart.onPositionChange({ currentTarget: { dataset: { pos: 'UTG' } } })
const utgRatio = Number(chart.data.openRatio)
chart.onPositionChange({ currentTarget: { dataset: { pos: 'CO' } } })
const coRatio = Number(chart.data.openRatio)
chart.onPositionChange({ currentTarget: { dataset: { pos: 'BTN' } } })
const btnRatio = Number(chart.data.openRatio)
assert(utgRatio < coRatio && coRatio < btnRatio, `位置渐宽异常: UTG=${utgRatio}, CO=${coRatio}, BTN=${btnRatio}`)

// 切换人数时，若当前位置不存在（如 MP 切到 4 人桌），自动回退到 BTN
chart.onPositionChange({ currentTarget: { dataset: { pos: 'MP' } } })
chart.onPlayerCountChange({ currentTarget: { dataset: { n: 4 } } })
assert.strictEqual(chart.data.position, 'BTN')

chart.onCellTap({ currentTarget: { dataset: { ri: 0, ci: 0 } } })
assert.strictEqual(chart.data.picked.hand, 'AA')
assert.strictEqual(chart.data.picked.tierLabel, '核心强牌')
chart.onClosePicked()
assert.strictEqual(chart.data.picked, null)

chart.onTabChange({ currentTarget: { dataset: { tab: 'guide' } } })
assert.strictEqual(chart.data.tab, 'guide')
assert.strictEqual(chart.data.equityNotes.length, 5)
assert.strictEqual(chart.data.defenseRules.length, 4)

// === 2. 概率计算器牌力评估器与蒙特卡洛精度校验 ===
assert(
  evaluate(['A♠', 'K♠', 'Q♠', 'J♠', 'T♠', '2♦', '3♣']) >
    evaluate(['9♠', '8♠', '7♠', '6♠', '5♠', 'A♦', 'K♣']),
  '皇家同花顺 > 普通同花顺'
)
assert(
  evaluate(['A♠', '2♠', '3♠', '4♠', '5♠', 'K♦', 'Q♣']) >
    evaluate(['A♣', 'A♦', 'A♥', 'K♠', 'K♥', '2♦', '3♣']),
  'A-5 小同花顺 > 四条'
)
assert(
  evaluate(['A♠', 'A♥', 'A♦', 'A♣', '2♠', '3♥', '4♦']) >
    evaluate(['K♠', 'K♥', 'K♦', 'Q♠', 'Q♥', 'J♦', 'T♣']),
  '四条 > 葫芦'
)
// 三对场景踢脚回归：KK + QQ + 55 + A 的最佳五张为 KKQQA，应击败 KK + QQ + 55 + J
assert(
  evaluate(['K♠', 'K♥', 'Q♦', 'Q♣', '5♠', '5♥', 'A♦']) >
    evaluate(['K♣', 'K♦', 'Q♠', 'Q♥', '5♣', '5♦', 'J♠']),
  '三对并存时应取剩余最大单张作为第五张踢脚'
)

const eqDominated = simulate(['A♠', 'K♦'], [], 1, ['A♥', 'Q♣'], 4000)
assert(Number(eqDominated.winRate) > 68 && Number(eqDominated.winRate) < 80, `AKo vs AQo 胜率异常: ${eqDominated.winRate}`)

const eqCombo = simulate(['A♣', 'K♦'], ['K♠', 'Q♠', '4♥'], 1, ['J♠', 'T♠'], 4000)
assert(Number(eqCombo.winRate) < 52 && Number(eqCombo.winRate) > 40, `顶对 vs 15outs 双抽应略处下风: ${eqCombo.winRate}`)

// === 3. 概率计算器连续选牌、红黑花色、清除对手手牌与预设速算回归 ===
const odds = loadPage('packageLearn/pages/learn-odds/learn-odds.js')
assert.strictEqual(PRESETS.length, 5)

// 手牌 2 张连选自动跳槽并在选满后收起
odds.onPickCard({ currentTarget: { dataset: { slot: 'my', idx: '0' } } })
assert.strictEqual(odds.data.showPicker, true)
assert.strictEqual(odds.data.pickerIdx, 0)
odds.onSelectCard({ currentTarget: { dataset: { card: 'A♥' } } })
assert.strictEqual(odds.data.showPicker, true, '选完第 1 张手牌应保持弹层并自动跳第 2 张')
assert.strictEqual(odds.data.pickerIdx, 1)
assert.strictEqual(odds.data.redMap['A♥'], true, '红桃应标记红色')
odds.onSelectCard({ currentTarget: { dataset: { card: 'K♠' } } })
assert.strictEqual(odds.data.showPicker, false, '第 2 张手牌选满后自动关闭弹层')
assert.strictEqual(odds.data.canCalc, true)
assert(!odds.data.redMap['K♠'], '黑桃不标红')

// 翻牌 3 张连选
odds.onPickCard({ currentTarget: { dataset: { slot: 'board', idx: '0' } } })
odds.onSelectCard({ currentTarget: { dataset: { card: 'Q♠' } } })
assert.strictEqual(odds.data.showPicker, true)
assert.strictEqual(odds.data.pickerIdx, 1)
odds.onSelectCard({ currentTarget: { dataset: { card: 'J♦' } } })
assert.strictEqual(odds.data.showPicker, true)
assert.strictEqual(odds.data.pickerIdx, 2)
odds.onSelectCard({ currentTarget: { dataset: { card: '2♣' } } })
assert.strictEqual(odds.data.showPicker, false, '三张翻牌选满后自动关闭')

// 对手手牌连选 + 单独清空对手手牌绝不误清己方手牌和公共牌
odds.onPickCard({ currentTarget: { dataset: { slot: 'opp', idx: '0' } } })
odds.onSelectCard({ currentTarget: { dataset: { card: 'Q♥' } } })
odds.onSelectCard({ currentTarget: { dataset: { card: 'Q♣' } } })
assert.deepStrictEqual(Array.from(odds.data.oppCards), ['Q♥', 'Q♣'])
odds.onClearOpp()
assert.deepStrictEqual(Array.from(odds.data.oppCards), ['', ''])
assert.deepStrictEqual(Array.from(odds.data.myCards), ['A♥', 'K♠'], '清空对手手牌不应误删己方手牌')
assert.deepStrictEqual(Array.from(odds.data.board.slice(0, 3)), ['Q♠', 'J♦', '2♣'], '清空对手手牌不应误删公共牌')

// 一键预设带入并立即出结果
odds.onApplyPreset({ currentTarget: { dataset: { key: 'set_vs_twopair' } } })
assert.strictEqual(odds.data.activePreset, 'set_vs_twopair')
assert(odds.data.result && Number(odds.data.result.winRate) > 75)

// === 4. 云函数超时配置加固核验 ===
const expectedTimeouts = {
  settleGame: 20,
  settleSeason: 20,
  calcSeasonScore: 20,
  deleteGameRecord: 20,
  resetSeason: 20,
  excludeGame: 20,
  seedTerms: 20,
  getMyAnalytics: 15,
  getSeasonView: 15,
  getGameView: 15,
  createGame: 10,
  joinGame: 10,
  recordTransaction: 10
}
for (const [fn, minTimeout] of Object.entries(expectedTimeouts)) {
  const cfgPath = path.resolve(__dirname, `../cloudfunctions/${fn}/config.json`)
  assert(fs.existsSync(cfgPath), `${fn} 缺少 config.json`)
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'))
  assert(cfg.timeout >= minTimeout, `${fn} timeout 应 >= ${minTimeout}s，当前为 ${cfg.timeout}`)
}
const settleCfg = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../cloudfunctions/settleGame/config.json'), 'utf8')
)
assert.strictEqual(settleCfg.triggers[0].name, 'retryDerivedStats', 'settleGame 定时触发器不可丢失')
const seasonCfg = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../cloudfunctions/settleSeason/config.json'), 'utf8')
)
assert.strictEqual(seasonCfg.triggers[0].name, 'settleExpiredSeasons', 'settleSeason 定时触发器不可丢失')

// Nodejs16.13 运行时兼容锁核验：防止 wx-server-sdk 间接拉取要求 Node>=22 的 sax@2.x 导致 145 启动崩溃
const cfRoot = path.resolve(__dirname, '../cloudfunctions')
for (const fn of fs.readdirSync(cfRoot)) {
  const pkgFile = path.join(cfRoot, fn, 'package.json')
  if (!fs.existsSync(pkgFile)) continue
  const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'))
  assert(
    pkg.dependencies && /^1\./.test(pkg.dependencies.sax || ''),
    `${fn}/package.json 必须在 dependencies 中锁定 sax 1.x 以兼容云端 Nodejs16.13`
  )
}

console.log('learn-tools.test.js passed')
