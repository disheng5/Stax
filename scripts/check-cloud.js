#!/usr/bin/env node
// scripts/check-cloud.js —— 云函数部署前静态预检
// 校验范围：
// 1. 所有云函数 package.json / config.json JSON 合法性及 timeout (1~60s) 区间
// 2. 声明 wx-server-sdk 的云函数必须锁定 sax@1.6.1（dependencies + overrides），杜绝 Nodejs16.13 启动期 exit 145
// 3. 若本地存在 node_modules/sax，禁止落入不兼容的 >=2.x 版本
// 4. 所有云函数本地 .js 文件通过 Node VM 语法编译校验
// 5. 前后端同构镜像文件（trend-note.js）逐字节一致
const assert = require('assert')
const fs = require('fs')
const path = require('path')
const vm = require('vm')

const ROOT = path.resolve(__dirname, '..')
const CLOUD_DIR = path.join(ROOT, 'cloudfunctions')

function collectJsFiles(dir, out = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) collectJsFiles(full, out)
    else if (entry.isFile() && entry.name.endsWith('.js')) out.push(full)
  }
  return out
}

const dirs = fs
  .readdirSync(CLOUD_DIR, { withFileTypes: true })
  .filter(d => d.isDirectory() && !d.name.startsWith('.'))
  .map(d => d.name)
  .sort()

let checkedFunctions = 0

for (const fnName of dirs) {
  const fnDir = path.join(CLOUD_DIR, fnName)
  const entryPath = path.join(fnDir, 'index.js')
  if (!fs.existsSync(entryPath)) continue
  checkedFunctions++

  const pkgPath = path.join(fnDir, 'package.json')
  assert(fs.existsSync(pkgPath), `[check:cloud] ${fnName} 缺少 package.json`)
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))

  const deps = pkg.dependencies || {}
  if (deps['wx-server-sdk']) {
    assert.strictEqual(
      deps.sax,
      '1.6.1',
      `[check:cloud] ${fnName}/package.json 必须在 dependencies 中锁定 "sax": "1.6.1" 以兼容云端 Nodejs16.13`
    )
    assert.strictEqual(
      pkg.overrides && pkg.overrides.sax,
      '1.6.1',
      `[check:cloud] ${fnName}/package.json 必须在 overrides 中锁定 "sax": "1.6.1"`
    )
  }

  const installedSaxPkg = path.join(fnDir, 'node_modules', 'sax', 'package.json')
  if (fs.existsSync(installedSaxPkg)) {
    const saxMeta = JSON.parse(fs.readFileSync(installedSaxPkg, 'utf8'))
    assert(
      String(saxMeta.version || '').startsWith('1.'),
      `[check:cloud] ${fnName}/node_modules/sax 版本异常 (${saxMeta.version})，需要 1.x`
    )
  }

  const cfgPath = path.join(fnDir, 'config.json')
  if (fs.existsSync(cfgPath)) {
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'))
    if (cfg.timeout !== undefined) {
      assert(
        Number.isInteger(cfg.timeout) && cfg.timeout >= 1 && cfg.timeout <= 60,
        `[check:cloud] ${fnName}/config.json timeout 越界: ${cfg.timeout}`
      )
    }
  }

  for (const jsFile of collectJsFiles(fnDir)) {
    const src = fs.readFileSync(jsFile, 'utf8')
    new vm.Script(src, { filename: path.relative(ROOT, jsFile) })
  }
}

assert(checkedFunctions >= 20, `[check:cloud] 云函数扫描数量异常: ${checkedFunctions}`)

// 前后端逐字节同构镜像校验
const frontTrend = fs.readFileSync(path.join(ROOT, 'miniprogram/utils/trend-note.js'), 'utf8')
const cloudTrend = fs.readFileSync(path.join(ROOT, 'cloudfunctions/getMyAnalytics/trend-note.js'), 'utf8')
assert.strictEqual(frontTrend, cloudTrend, '[check:cloud] trend-note.js 前后端镜像不一致')

console.log(`✓ 云函数部署预检通过（共核验 ${checkedFunctions} 个云函数与同构镜像）`)
