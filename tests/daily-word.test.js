const assert = require('assert')
const fs = require('fs')
const path = require('path')
const vm = require('vm')
const { createRequire } = require('module')
const { TRIGRAMS, WORDS, getDailyWord, getYesterdayWord } = require('../miniprogram/utils/dailyWord.js')
const { hasForbiddenWording } = require('../miniprogram/utils/wording.js')

// === 1. 64 字 ↔ 周易 64 象严格 1:1 双射校验 ===
assert.strictEqual(WORDS.length, 64, '应恰好包含 64 个每日一字')

const seenWords = new Set()
const seenVerses = new Set()
const seenNos = new Set()
const seenHexNames = new Set()
const seenPairs = new Set()
const trigramKeys = Object.keys(TRIGRAMS)
assert.strictEqual(trigramKeys.length, 8, '应包含八经卦')

const UNLUCKY_OR_SENSITIVE = [
  '羽化',
  '沉舟',
  '夕死',
  '不胜悲',
  '缓死',
  '丧过乎哀',
  '折狱',
  '致刑',
  '用刑',
  '立庙',
  '大吉',
  '大凶',
  '吉凶',
  '算卦',
  '占卜',
  '财运',
  '牌运'
]

WORDS.forEach((entry, idx) => {
  assert.strictEqual(typeof entry.word, 'string')
  assert.strictEqual([...entry.word].length, 1, `第 ${idx} 项 word 应为单字`)
  assert(!seenWords.has(entry.word), `单字重复: ${entry.word}`)
  seenWords.add(entry.word)

  assert.strictEqual(entry.note, undefined, `${entry.word} 不应再保留生硬的 note 字段`)
  assert(entry.verse && entry.verse.length >= 5, `${entry.word} 的 verse 不可为空`)
  assert(
    Array.isArray(entry.verseLines) && entry.verseLines.length >= 1 && entry.verseLines.length <= 2,
    `${entry.word} 的 verseLines 应拆分为 1~2 行诗句`
  )
  entry.verseLines.forEach(line => {
    assert(line.length >= 3 && line.length <= 11, `${entry.word} 单行诗句长度应控制在 11 字内以便大字号排版: ${line}`)
  })
  assert(!seenVerses.has(entry.verse), `正面诗句重复: ${entry.verse}`)
  seenVerses.add(entry.verse)

  const hex = entry.hexagram
  assert(hex && typeof hex === 'object', `${entry.word} 缺少 hexagram`)
  assert(Number.isInteger(hex.no) && hex.no >= 1 && hex.no <= 64, `${entry.word} 卦序越界: ${hex.no}`)
  assert(!seenNos.has(hex.no), `卦序重复: ${hex.no}`)
  seenNos.add(hex.no)
  assert.strictEqual(hex.noStr, String(hex.no).padStart(2, '0'))

  assert(!seenHexNames.has(hex.name), `卦名重复: ${hex.name}`)
  seenHexNames.add(hex.name)

  const upperTri = TRIGRAMS[hex.upper]
  const lowerTri = TRIGRAMS[hex.lower]
  assert(upperTri && lowerTri, `${hex.name} 上下卦键无效`)
  const pairKey = `${hex.upper}:${hex.lower}`
  assert(!seenPairs.has(pairKey), `上下经卦组合重复: ${pairKey}`)
  seenPairs.add(pairKey)

  // 卦名与上下卦自然意象一致性校验（杜绝上下卦颠倒）
  if (hex.upper === hex.lower) {
    assert.strictEqual(hex.name, `${upperTri.name}为${upperTri.nature}`, `${hex.name} 纯卦命名应匹配`)
  } else {
    assert(
      hex.name.startsWith(`${upperTri.nature}${lowerTri.nature}`),
      `${hex.name} 应以「${upperTri.nature}${lowerTri.nature}」开头，防止上下卦颠倒`
    )
  }

  // 六爻顺序：lines 自下而上（初爻 -> 上爻），displayLines 自上而下渲染但 step 仍为初爻=1 -> 上爻=6
  assert.deepStrictEqual(hex.lines, [...lowerTri.lines, ...upperTri.lines])
  assert.strictEqual(hex.displayLines.length, 6)
  assert.strictEqual(hex.displayLines[0].pos, 6, '顶部首行应为上爻')
  assert.strictEqual(hex.displayLines[0].step, 6, '顶部上爻最后浮现')
  assert.strictEqual(hex.displayLines[5].pos, 1, '底部末行应为初爻')
  assert.strictEqual(hex.displayLines[5].step, 1, '底部初爻最先浮现')
  hex.displayLines.forEach(d => {
    assert.strictEqual(d.yang, hex.lines[d.pos - 1] === 1)
  })

  // 核心金句与心境质量校验
  assert(/^.{2} · .{2}$/.test(hex.tag), `${hex.name} tag 格式应为「XX · XX」: ${hex.tag}`)
  assert(['象曰', '彖曰', '易曰'].includes(hex.sourceLabel), `${hex.name} sourceLabel 异常`)
  assert(hex.image && hex.image.length >= 3, `${hex.name} image 不可为空`)
  assert(hex.maxim && hex.maxim.length >= 4, `${hex.name} 核心金句不可为空`)
  assert(
    hex.insight && hex.insight.length >= 20 && hex.insight.length <= 48,
    `${hex.name} 心境解读应精炼易读 (20~48字): 当前 ${hex.insight && hex.insight.length} 字`
  )
  assert(!entry.verse.includes(hex.maxim), `${entry.word} 正面诗句不应与背面核心金句重复`)

  const combined = [entry.word, entry.note, entry.verse, hex.name, hex.tag, hex.image, hex.maxim, hex.insight].join(' ')
  assert.strictEqual(hasForbiddenWording(combined), false, `${entry.word} 含禁用文案`)
  UNLUCKY_OR_SENSITIVE.forEach(bad => {
    assert(!combined.includes(bad), `${entry.word}/${hex.name} 不应包含敏感或忌讳词「${bad}」`)
  })
})

assert.strictEqual(seenPairs.size, 64, '8x8 六十四种上下卦组合应全覆盖无遗漏')

// === 2. 代表性字象对应与核心金句核验 ===
const byWord = Object.fromEntries(WORDS.map(x => [x.word, x]))
assert.strictEqual(byWord['健'].hexagram.name, '乾为天')
assert.strictEqual(byWord['健'].hexagram.maxim, '君子以自强不息')
assert.strictEqual(byWord['厚'].hexagram.name, '坤为地')
assert.strictEqual(byWord['厚'].hexagram.maxim, '君子以厚德载物')
assert.strictEqual(byWord['谦'].hexagram.name, '地山谦')
assert.strictEqual(byWord['谦'].hexagram.maxim, '君子以裒多益寡，称物平施')
assert.strictEqual(byWord['待'].hexagram.name, '水天需')
assert.strictEqual(byWord['待'].hexagram.maxim, '君子以饮食宴乐')
assert.strictEqual(byWord['忍'].hexagram.name, '山泽损')
assert.strictEqual(byWord['忍'].hexagram.maxim, '君子以惩忿窒欲')
assert.strictEqual(byWord['和'].hexagram.name, '兑为泽')
assert.strictEqual(byWord['和'].hexagram.maxim, '君子以朋友讲习')

// === 3. 一日一定（不可重摇）与多账号差异性 ===
const d1 = getDailyWord('openid-alice', '2026-12-28')
const d2 = getDailyWord('openid-alice', '2026-12-28')
assert.deepStrictEqual(d1, d2, '同一用户同一天多次打开应固定同一字与同一象')

const sampleOpenids = Array.from({ length: 16 }, (_, i) => `player_${i}`)
const distinctToday = new Set(sampleOpenids.map(id => getDailyWord(id, '2026-12-28').hexagram.no))
assert(distinctToday.size >= 8, '同桌不同朋友同日应分布到不同卦象')

const yd = getYesterdayWord('openid-alice', '2026-12-27')
assert.strictEqual(yd.date, '2026-12-27')
assert(yd.hexagram && yd.hexagram.maxim)

// === 4. 首页弹窗翻面交互与无多余跳转回归 ===
let vibrated = 0
const indexFile = path.resolve(__dirname, '../miniprogram/pages/index/index.js')
let pageDef
vm.runInNewContext(fs.readFileSync(indexFile, 'utf8'), {
  require: createRequire(indexFile),
  getApp: () => ({ globalData: { openid: 'openid-alice', openidReady: Promise.resolve() } }),
  Page: def => {
    pageDef = def
  },
  wx: {
    getStorageSync: () => null,
    setStorageSync() {},
    removeStorageSync() {},
    vibrateShort() {
      vibrated++
    }
  },
  console,
  setTimeout,
  clearTimeout
})

const page = {
  ...pageDef,
  data: structuredClone(pageDef.data),
  setData(patch) {
    Object.assign(this.data, patch)
  }
}

page._loadDailyWord()
assert(page.data.dailyWord.word, '应加载每日一字')
assert(page.data.dailyWord.hexagram && page.data.dailyWord.hexagram.maxim, '应同步携带对应卦象与核心金句')

page.onTapDailyWord()
assert.strictEqual(page.data.showWordPopup, true)
assert.strictEqual(page.data.popupFace, 'word')
assert.strictEqual(page.data.hexAnimating, false)

page.onFlipWordPopup()
assert.strictEqual(page.data.popupFace, 'hexagram')
assert.strictEqual(page.data.hexAnimating, true)
assert.strictEqual(vibrated, 1, '翻至观象面触发一次轻触反馈')

page.onFlipWordPopup()
assert.strictEqual(page.data.popupFace, 'word')
assert.strictEqual(page.data.hexAnimating, false)
assert.strictEqual(vibrated, 1, '返回一字面不重复震动')

page.onFlipWordPopup()
page.onHideWordPopup()
assert.strictEqual(page.data.showWordPopup, false)
assert.strictEqual(page.data.popupFace, 'word')

const indexWxml = fs.readFileSync(path.resolve(__dirname, '../miniprogram/pages/index/index.wxml'), 'utf8')
assert(indexWxml.includes('>观象<'), '首页弹窗正面按钮应精简为「观象」')
assert(indexWxml.includes('dailyWord.hexagram.maxim'), '观象面应展示原典金句')
assert(
  indexWxml.indexOf('dailyWord.hexagram.insight') < indexWxml.indexOf('dailyWord.hexagram.maxim'),
  '现代白话心境解读应排在原典金句之前，先懂其意再品其句'
)
assert(!indexWxml.includes('六十四象全览') && !indexWxml.includes('packageLearn'), '弹窗内不提供多余的图鉴跳转入口')

console.log('daily-word.test.js passed')
