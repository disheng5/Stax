// cloudfunctions/termAi/index.js — 术语 AI 深度解释
// 同 aiReview 的策略：
//   - 默认走「本地规则模板」，给出比基础释义更口语化的"1 句话懂 + 1 个生动例子"
//   - 预留 hunyuan / cloudbase 真模型接入
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

const PROVIDER = process.env.STAX_AI_PROVIDER || 'template'

exports.main = async event => {
  const { termId, termEn } = event
  if (!termId && !termEn) return { ok: false, error: 'INVALID_PARAMS' }

  // 加载术语
  let term
  try {
    if (termId) {
      const r = await db.collection('terms').doc(termId).get()
      term = r.data
    } else {
      const r = await db.collection('terms').where({ termEn }).limit(1).get()
      term = r.data[0]
    }
  } catch (err) {
    return { ok: false, error: 'TERM_NOT_FOUND' }
  }
  if (!term) return { ok: false, error: 'TERM_NOT_FOUND' }

  let aiText
  try {
    if (PROVIDER === 'hunyuan') aiText = await callHunyuan(term)
    else if (PROVIDER === 'cloudbase') aiText = await callCloudbase(term)
    else aiText = templateAi(term)
  } catch (err) {
    console.error('[termAi] fallback to template:', err.message)
    aiText = templateAi(term)
  }

  return { ok: true, term, aiText, provider: PROVIDER }
}

// ===== 规则模板：场景化口语化释义 =====
function templateAi(term) {
  const cat = term.category
  const en = term.termEn
  const cn = term.termCn

  // 场景化前缀
  const scenarios = {
    rule:     `🎴 「${en} / ${cn}」一句话懂：`,
    action:   `🃏 「${en} / ${cn}」实战时机：`,
    position: `📍 「${en} / ${cn}」位置体感：`,
    hand:     `🂠 「${en} / ${cn}」拿到这手怎么打：`,
    concept:  `💡 「${en} / ${cn}」内功心法：`
  }
  const prefix = scenarios[cat] || `📖 「${en} / ${cn}」：`

  // 类别专属场景化解读（中性合规表述）
  const insights = {
    rule:     `${term.definition}\n\n💬 通俗讲，这是桌面流转的基础刻度。先把阶段次序与比牌逻辑理顺，观察整局推演就会非常清晰。${term.example ? `\n\n🎯 场景示例：${term.example}` : ''}`,
    action:   `${term.definition}\n\n💬 每个表态动作都在权衡顺位、人数与公共牌面结构，三者结合才能保持稳健节奏。${term.example ? `\n\n🎯 场景示例：${term.example}` : ''}`,
    position: `${term.definition}\n\n💬 行动次序决定了你能先观察到多少公开信息——越靠后表态，判断的依据往往越充分。${term.example ? `\n\n🎯 场景示例：${term.example}` : ''}`,
    hand:     `${term.definition}\n\n💬 看一手组合不只看当下点数，更要看它在公共牌展开后的连接上限与次张强弱。${term.example ? `\n\n🎯 场景示例：${term.example}` : ''}`,
    concept:  `${term.definition}\n\n💬 短期一两局看偶然，长期复盘看概率与范围。理解背后的组合数学，心态自然更平和从容。${term.example ? `\n\n🎯 场景示例：${term.example}` : ''}`
  }

  return prefix + (insights[cat] || term.definition)
}

async function callHunyuan() {
  throw new Error('HUNYUAN_NOT_CONFIGURED')
}
async function callCloudbase() {
  throw new Error('CLOUDBASE_AI_NOT_CONFIGURED')
}
