const assert = require('assert')
const fs = require('fs')
const path = require('path')
const vm = require('vm')
const { createRequire } = require('module')
const { PRESETS, evaluate, simulate } = require('../miniprogram/packageLearn/pages/learn-odds/learn-odds.js')
const {
  TERMS_LIST,
  getTermById,
  buildVividTermNote
} = require('../miniprogram/packageLearn/utils/terms-data.js')

const FORBIDDEN_32_RE = /赌|赔率|下注|加注|跟注|押注|底池|筹码|买码|补码|开池|入池|3-Bet|3-bet|4-Bet|4-bet|All-in|all-in|跑马|投机|赚钱|盈利|利润|奖金|金钱|赢钱|送钱|博暗三|深筹|短码|打光|梭哈|拉完了|人上人|无脑冲|NPC/

function loadPage(relative) {
  const file = path.resolve(__dirname, '../miniprogram', relative)
  let def
  let dbCalls = 0
  let fnCalls = 0
  const toasts = []
  let navUrl = ''
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    require: createRequire(file),
    Page: d => {
      def = d
    },
    wx: {
      getStorageSync: () => null,
      setStorageSync() {},
      showToast: t => toasts.push(t),
      setClipboardData: ({ success }) => success && success(),
      navigateTo: ({ url }) => {
        navUrl = url
      },
      showLoading() {},
      hideLoading() {},
      cloud: {
        database() {
          dbCalls++
          throw new Error('should not query cloud db for static learn pages')
        },
        callFunction() {
          fnCalls++
          throw new Error('should not call cloud function for static learn pages')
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
    _getFnCalls: () => fnCalls,
    _getNavUrl: () => navUrl,
    data: structuredClone(def.data),
    setData(patch) {
      Object.assign(this.data, patch)
    }
  }
  return instance
}

// === 1. 起手参考（蓝墨合规矩阵版）校验 ===
const chart = loadPage('packageLearn/pages/learn-hand-chart/learn-hand-chart.js')
chart.onLoad()
assert.strictEqual(chart._getDbCalls(), 0, '起手参考应零云数据库请求秒开')
assert.strictEqual(chart.data.matrix.length, 13)
assert.strictEqual(chart.data.matrix[0].length, 13)
assert.strictEqual(chart.data.tab, undefined, '已移除高风险第二页签')

const legendLabels = chart.data.legend.map(x => x.label)
assert.deepStrictEqual(legendLabels, ['核心强牌', '主力优选', '顺位可选', '后位观察', '建议放弃'])

// 全矩阵 169 手牌文案与标签合规性核验（无违规词、无旧热梗）
const allHands = new Set()
chart.data.matrix.forEach(row => {
  row.forEach(cell => {
    allHands.add(cell.hand)
    assert(legendLabels.includes(cell.tierLabel), `未知标签: ${cell.tierLabel}`)
    assert(
      !FORBIDDEN_32_RE.test(`${cell.tierLabel} ${cell.feature} ${cell.posHint} ${cell.advice}`),
      `起手参考命中敏感词 (${cell.hand}): ${cell.advice}`
    )
  })
})
assert.strictEqual(allHands.size, 169, '应覆盖全部 169 种起手牌')

// 顺位纪律校验：同为 8 人桌，UTG 选用率 < CO 选用率 < BTN 选用率
chart.onPositionChange({ currentTarget: { dataset: { pos: 'UTG' } } })
const utgRatio = Number(chart.data.openRatio)
chart.onPositionChange({ currentTarget: { dataset: { pos: 'CO' } } })
const coRatio = Number(chart.data.openRatio)
chart.onPositionChange({ currentTarget: { dataset: { pos: 'BTN' } } })
const btnRatio = Number(chart.data.openRatio)
assert(utgRatio < coRatio && coRatio < btnRatio, `顺位渐宽异常: UTG=${utgRatio}, CO=${coRatio}, BTN=${btnRatio}`)

// 切换人数时，若当前顺位不存在（如 MP 切到 4 人桌），自动回退到 BTN
chart.onPositionChange({ currentTarget: { dataset: { pos: 'MP' } } })
chart.onPlayerCountChange({ currentTarget: { dataset: { n: 4 } } })
assert.strictEqual(chart.data.position, 'BTN')

chart.onCellTap({ currentTarget: { dataset: { ri: 0, ci: 0 } } })
assert.strictEqual(chart.data.picked.hand, 'AA')
assert.strictEqual(chart.data.picked.tierLabel, '核心强牌')
chart.onClosePicked()
assert.strictEqual(chart.data.picked, null)

// === 2. 术语词典、术语详情与规则速览本地纯净合规核验 ===
assert.strictEqual(TERMS_LIST.length, 50, '本地术语词典应包含 50 条完整词条')
TERMS_LIST.forEach(term => {
  const fullText = [
    term.termEn,
    term.termCn,
    term.definition,
    term.example,
    buildVividTermNote(term, 0),
    buildVividTermNote(term, 1)
  ].join(' ')
  assert(!FORBIDDEN_32_RE.test(fullText), `术语词典命中敏感词 (${term.termEn}): ${fullText}`)
})

const termsPage = loadPage('packageLearn/pages/learn-terms/learn-terms.js')
termsPage.onLoad()
assert.strictEqual(termsPage._getDbCalls(), 0, '术语词典应零云数据库读取，杜绝线上旧脏数据漏出')
assert.strictEqual(termsPage.data.filtered.length, 50)
termsPage.onCategory({ currentTarget: { dataset: { k: 'concept' } } })
assert(termsPage.data.filtered.length >= 8 && termsPage.data.filtered.every(t => t.category === 'concept'))
termsPage.onSearch({ detail: { value: '四二' } })
assert.strictEqual(termsPage.data.filtered.length, 1)
termsPage.onOpen({ currentTarget: { dataset: { id: termsPage.data.filtered[0]._id } } })
assert(termsPage._getNavUrl().includes('learn-term-detail?id=term_'))

const detailPage = loadPage('packageLearn/pages/learn-term-detail/learn-term-detail.js')
detailPage.onLoad({ id: 'term_1' })
assert.strictEqual(detailPage._getDbCalls(), 0)
assert.strictEqual(detailPage.data.term._id, getTermById('term_1')._id)
detailPage.onAskAi()
assert.strictEqual(detailPage._getFnCalls(), 0, '术语解读应本地零延迟生成')
const firstVivid = detailPage.data.aiText
assert(firstVivid.length > 20)
detailPage.onAskAi()
assert.notStrictEqual(detailPage.data.aiText, firstVivid, '点击换一段应切换第二视角解读')

const rulesPage = loadPage('packageLearn/pages/learn-rules/learn-rules.js')
assert.strictEqual(rulesPage.data.sections.length, 6)
rulesPage.data.sections.forEach(sec => {
  const joined = `${sec.title} ${sec.body.join(' ')}`
  assert(!FORBIDDEN_32_RE.test(joined), `规则速览命中敏感词: ${joined}`)
})

PRESETS.forEach(p => {
  assert(!FORBIDDEN_32_RE.test(`${p.label} ${p.desc}`), `概率计算器预设命中敏感词: ${p.label} ${p.desc}`)
})

// === 3. 概率计算器牌力评估器与蒙特卡洛精度校验 ===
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
assert(Number(eqCombo.winRate) < 52 && Number(eqCombo.winRate) > 40, `顶对 vs 15outs 双听应略处下风: ${eqCombo.winRate}`)

// === 4. 概率计算器连续选牌、红黑花色、清除对手手牌与预设速算回归 ===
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

// === 5. 云函数超时配置加固核验 ===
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
