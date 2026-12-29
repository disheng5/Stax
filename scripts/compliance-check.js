#!/usr/bin/env node
// scripts/compliance-check.js — 合规扫描（微信小程序 3.2 涉赌/竞猜/赔率与封建迷信占卜敏感词拦截）
const fs = require('fs')
const path = require('path')

const BLACKLIST = [
  '赌博',
  '赢钱',
  '送钱',
  '赌资',
  '虚拟筹码买卖',
  '赔率',
  '下注',
  '加注',
  '跟注',
  '押注',
  '底池',
  '筹码',
  '买码',
  '补码',
  '开池',
  '入池',
  '3-Bet',
  '3-bet',
  '4-Bet',
  '4-bet',
  '跑马',
  '赚钱',
  '奖金',
  '博暗三',
  '深筹',
  '短码',
  '打光',
  '梭哈',
  '算卦',
  '算命',
  '占卜',
  '起卦',
  '摇卦',
  '排盘',
  '解签',
  '测吉凶',
  '大吉',
  '大凶',
  '财运',
  '牌运',
  '改运'
]

// 出现在反向声明、输入拦截正则、历史发版归档或合规负向测试的允许位置（白名单）
// 命中规则：文件路径完全匹配 + 当前行包含 context 之一
const ALLOW = [
  { file: 'README.md', contexts: ['严禁用于任何形式的赌博活动'] },
  { file: 'docs/PRIVACY.md', contexts: ['严禁用于任何形式的赌博活动'] },
  { file: 'docs/DEPLOY.md', contexts: ['全代码搜索', 'grep -RIn'] },
  { file: 'docs/RELEASE_CHECKLIST.md', contexts: ['grep -RIn', '反向声明', '严禁用于赌博活动'] },
  { file: 'docs/RELEASE_0.3.7.md', contexts: ['主力开池', '入池范围', '3-Bet 与常见胜率', '对子跑马'] },
  { file: 'docs/RELEASE_0.3.8.md', contexts: ['补码逆风翻盘'] },
  { file: 'miniprogram/app.js', contexts: ['严禁用于任何形式的赌博活动'] },
  { file: 'miniprogram/packageLearn/pages/about/about.wxml', contexts: ['严禁用于任何形式的赌博活动'] },
  { file: 'miniprogram/utils/game-name.js', contexts: ['虚拟\\s*筹码\\s*买卖'] },
  { file: 'cloudfunctions/createGame/game-name.js', contexts: ['虚拟\\s*筹码\\s*买卖'] },
  { file: 'tests/game-name.test.js', contexts: ['今晚赢钱', '!/(聚会|交友|社交|赌|牌|筹码'] },
  { file: 'tests/daily-word.test.js', contexts: ["'大吉'", "'大凶'", "'算卦'", "'占卜'", "'财运'", "'牌运'"] },
  { file: 'scripts/gen-images.js', contexts: ['圆形=筹码', '中央筹码', '三个筹码叠加'] },
  { file: 'tests/learn-tools.test.js', contexts: ['FORBIDDEN_32_RE'] }
]

function walk(dir, acc = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === '.git' || ent.name === 'node_modules' || ent.name === '.neeko') continue
    const full = path.join(dir, ent.name)
    if (ent.isDirectory()) walk(full, acc)
    else if (/\.(js|wxml|wxss|json|md)$/.test(ent.name)) acc.push(full)
  }
  return acc
}

const root = path.resolve(__dirname, '..')
const files = walk(root)
const hits = []
for (const f of files) {
  const rel = path.relative(root, f)
  if (rel.startsWith('scripts/compliance-check.js')) continue // 跳过自身
  const lines = fs.readFileSync(f, 'utf8').split('\n')
  lines.forEach((line, i) => {
    for (const word of BLACKLIST) {
      if (!line.includes(word)) continue
      const allowed = ALLOW.some(a => rel === a.file && a.contexts.some(ctx => line.includes(ctx)))
      if (!allowed) hits.push({ file: rel, line: i + 1, word, text: line.trim().slice(0, 120) })
    }
  })
}

if (hits.length === 0) {
  console.log('✓ 合规扫描通过：无可疑敏感词')
  process.exit(0)
}
console.error('✗ 合规扫描失败，发现以下命中：')
hits.forEach(h => console.error(`  ${h.file}:${h.line}  [${h.word}]  ${h.text}`))
process.exit(1)
