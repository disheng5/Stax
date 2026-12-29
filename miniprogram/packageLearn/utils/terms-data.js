// packageLearn/utils/terms-data.js — 纯本地合规术语词典（50 条中英词条 + 零延迟场景化解读）
const RAW_TERMS = [
  // 规则（rule）
  {
    termEn: 'Community Cards',
    termCn: '公共牌',
    category: 'rule',
    definition: '桌面中央依次翻开的五张共享牌，所有在局参与者均可将其与私有手牌组合。',
    example: '公共牌分翻牌（3 张）、转牌（1 张）、河牌（1 张）三个阶段亮出。'
  },
  {
    termEn: 'Hand',
    termCn: '一手牌 / 最终牌型',
    category: 'rule',
    definition: '既指从发牌到比牌的一完整小局，也指由七张可用牌中选出的最佳五张组合。',
    example: '比牌时只取最强的五张构成最终牌型，其余两张不参与比较。'
  },
  {
    termEn: 'Pre-flop',
    termCn: '翻牌前阶段',
    category: 'rule',
    definition: '每人拿到两张私有手牌、尚未翻开任何公共牌时的第一轮表态阶段。',
    example: '翻牌前的信息主要来自各自的行动顺位与表态节奏。'
  },
  {
    termEn: 'Flop',
    termCn: '翻牌阶段',
    category: 'rule',
    definition: '第一轮表态结束后，桌面一次性同时翻开的前三张公共牌。',
    example: '翻牌亮出后，7 张总牌面已揭晓 5 张，组合轮廓初步显现。'
  },
  {
    termEn: 'Turn',
    termCn: '转牌阶段',
    category: 'rule',
    definition: '翻牌阶段结束后翻开的第四张公共牌，也称第四街。',
    example: '转牌阶段只剩最后一张未知公共牌，听牌成牌率约为补牌数乘以 2%。'
  },
  {
    termEn: 'River',
    termCn: '河牌阶段',
    category: 'rule',
    definition: '桌面翻开的第五张、也是最后一张公共牌，所有牌面自此完全确定。',
    example: '河牌落定后不再有补牌空间，胜负纯粹取决于双方现有五张最佳组合。'
  },
  {
    termEn: 'Showdown',
    termCn: '亮牌比对',
    category: 'rule',
    definition: '最后一轮表态完成后，仍在局内的参与者亮出手牌，按牌型等级判定胜负。',
    example: '亮牌比对时先比主牌型等级，同等级再依次比较关键点数与次张。'
  },
  {
    termEn: 'Kicker',
    termCn: '踢脚 / 次张',
    category: 'rule',
    definition: '五张最佳牌型中不直接构成对子或三条、但在同牌型时用于打破平局的辅助大牌。',
    example: '同样命中一对 A 时，AK 的 K 次张优于 AQ 的 Q 次张。'
  },
  {
    termEn: 'Split / Tie',
    termCn: '平局均分',
    category: 'rule',
    definition: '亮牌时双方最佳五张牌型的等级与五张点数完全一致（花色不分高低），本轮记分均分。',
    example: '若桌面五张公共牌本身已是场上最大顺子，在局双方握手言和。'
  },
  {
    termEn: 'Clockwise Order',
    termCn: '顺时针次序',
    category: 'rule',
    definition: '发牌、按钮移动与每阶段表态均严格遵循顺时针方向依次进行。',
    example: '轮到自己前先观察不抢话，是桌边最基础的协作礼仪。'
  },

  // 位置（position）
  {
    termEn: 'Button (BTN)',
    termCn: '按钮位',
    category: 'position',
    definition: '标记每局起始基准的圆牌位置；翻牌后各阶段均排在最后一位表态，视野最完整。',
    example: '每结束一局，按钮标记按顺时针移交给下一位参与者，确保绝对公平。'
  },
  {
    termEn: 'Early Position (EP)',
    termCn: '早期顺位 / 前位',
    category: 'position',
    definition: '每轮最先表态的若干席位，由于后面尚有多人未表态，选用起手组合最为谨慎。',
    example: '前位信息最少，通常只选用高对或高张连接度极佳的组合。'
  },
  {
    termEn: 'Under the Gun (UTG)',
    termCn: '首行动前位',
    category: 'position',
    definition: '翻牌前第一位表态的席位，身后所有人都尚未行动，对起手质量要求最高。',
    example: '9 人满桌时 UTG 身后还有 8 人待表态，宜坚持高标准筛选。'
  },
  {
    termEn: 'Middle Position (MP)',
    termCn: '中间顺位 / 中位',
    category: 'position',
    definition: '介于前位与后位之间的过渡席位，可根据前序动向适度拓展可选组合。',
    example: '前序无人参与时，中位可逐步纳入中等口袋对与优质同花高牌。'
  },
  {
    termEn: 'Hijack (HJ)',
    termCn: '中后顺位',
    category: 'position',
    definition: '位于关煞位（CO）右侧的一席，已接近后位区间，灵活性明显提升。',
    example: 'HJ 身后仅剩寥寥数人，同花连张与同花 A 的可用空间开始打开。'
  },
  {
    termEn: 'Cutoff (CO)',
    termCn: '关煞位 / 后位次席',
    category: 'position',
    definition: '紧邻按钮位右侧的席位，顺位优势仅次于按钮位。',
    example: '若按钮位选择放弃，CO 在翻牌后即可获得最后表态的信息优势。'
  },
  {
    termEn: 'Late Position (LP)',
    termCn: '晚期顺位 / 后位',
    category: 'position',
    definition: '以 CO 和 BTN 为代表的末段表态席位，能先看清前序动向再做决策。',
    example: '同样一手同花连张，在后位比在前位更容易看清局势走向。'
  },
  {
    termEn: 'In Position (IP)',
    termCn: '有位置优势',
    category: 'position',
    definition: '在翻牌后的每一轮表态中都排在对手之后行动，掌握观察与收尾主动权。',
    example: '处于 IP 的一方总能多看一步对手的表态再做权衡。'
  },
  {
    termEn: 'Out of Position (OOP)',
    termCn: '失位 / 先手受制',
    category: 'position',
    definition: '在翻牌后每一轮都必须先于对手表态，信息相对被动。',
    example: 'OOP 面对多条街判断时难度更高，更需要清晰的成牌结构支撑。'
  },

  // 动作（action）
  {
    termEn: 'Fold',
    termCn: '放弃 / 盖牌',
    category: 'action',
    definition: '主动退出当前这一小局，交回手牌并等待下一局开始。',
    example: '果断放弃无连接度的散牌，是保持长期稳定发挥的第一步。'
  },
  {
    termEn: 'Check',
    termCn: '观望 / 过牌',
    category: 'action',
    definition: '当前阶段前序无人发起推进时，选择不追加积分并把表态权顺延给下一位。',
    example: '翻牌面结构复杂时，先过牌观察对手反应是常见的稳健选择。'
  },
  {
    termEn: 'Call',
    termCn: '跟进',
    category: 'action',
    definition: '匹配当前轮次的参与积分，继续留在局内迎接下一张公共牌或最终亮牌。',
    example: '持有强听牌且补牌充裕时，可选择跟进看下一阶段变化。'
  },
  {
    termEn: 'Initiative',
    termCn: '主动推进',
    category: 'action',
    definition: '在当前轮次率先发起或上调参与额度，掌握牌局节奏与叙事主导权。',
    example: '强成牌主动推进可压缩多人同场的不确定性，明确对手范围。'
  },
  {
    termEn: 'Continuation (C-Move)',
    termCn: '延续施压',
    category: 'action',
    definition: '翻牌前掌握主动的一方，在翻牌亮出后继续保持进攻姿态的连贯动作。',
    example: '在干燥高张翻牌面上，延续推进往往能直接厘清对手的真实牌力。'
  },
  {
    termEn: 'Check-Advance',
    termCn: '观望后反制',
    category: 'action',
    definition: '先在失位选择观望，待后位对手主动推进后再行反制，通常代表极强成牌或强听牌。',
    example: '翻牌击中三条或顺花强听牌时，观望后反制极具策略纵深。'
  },
  {
    termEn: ' Pot Control / Pace Control',
    termCn: '节奏控制',
    category: 'action',
    definition: '持有中等强度成牌（如弱踢脚顶对或中对）时，通过温和观望避免对抗过度升级。',
    example: '牌力比上不足比下有余时，控制对抗规模比盲目激进更从容。'
  },

  // 牌型（hand）
  {
    termEn: 'Hole Cards',
    termCn: '私有手牌 / 起手牌',
    category: 'hand',
    definition: '开局发给每位参与者的两张牌面朝下的专属底牌。',
    example: '1326 种具体两张牌组合可按花色对称归纳为 169 种标准起手类型。'
  },
  {
    termEn: 'Pocket Pair',
    termCn: '口袋对子',
    category: 'hand',
    definition: '两张私有手牌点数相同，开局即自带一对基础牌力。',
    example: '口袋对子在翻牌阶段提升为三条或以上的概率约为 11.8%。'
  },
  {
    termEn: 'Suited',
    termCn: '同花起手（s）',
    category: 'hand',
    definition: '两张起手牌花色一致（矩阵中以后缀 s 标示），共有 4 种具体花色组合。',
    example: 'AKs 代表同花色 A 与 K，比杂色 AKo 多出约 2.5%～3% 的综合胜率。'
  },
  {
    termEn: 'Offsuit',
    termCn: '杂色起手（o）',
    category: 'hand',
    definition: '两张起手牌花色不同（矩阵中以后缀 o 标示），每种包含 12 种具体花色组合。',
    example: '由于杂色组合数是同花的 3 倍，收紧弱杂色牌能显著提升整体起手质量。'
  },
  {
    termEn: 'Suited Connectors',
    termCn: '同花连张',
    category: 'hand',
    definition: '花色相同且点数紧密相邻的两张起手牌，兼具顺子与同花双重发展方向。',
    example: 'JTs、98s、87s 是最具代表性的同花连张组合。'
  },
  {
    termEn: 'Top Pair',
    termCn: '顶对',
    category: 'hand',
    definition: '手牌中的一张与当前公共牌里点数最大的那张配成一对。',
    example: '公共牌为 K-8-3、手牌持 A-K 时，即构成顶对配最大次张（TPTK）。'
  },
  {
    termEn: 'Overpair',
    termCn: '超对',
    category: 'hand',
    definition: '手中的口袋对子点数高于桌面上目前已翻出的所有公共牌。',
    example: '公共牌 J-7-2 时，手中的 QQ、KK 或 AA 均属于超对。'
  },
  {
    termEn: 'Two Pair',
    termCn: '两对',
    category: 'hand',
    definition: '由两组不同点数的对子外加一张单牌组成的五张牌型。',
    example: '比较两对大小时，先比大对点数，相同再比小对，最后比第五张次张。'
  },
  {
    termEn: 'Set / Trips',
    termCn: '三条（暗三 / 明三）',
    category: 'hand',
    definition: '三张同点数牌配两张单牌；口袋对配一张公共牌称暗三（Set），隐蔽性远高于明三（Trips）。',
    example: '77 在 K-9-7 牌面组成的暗三条往往很难被对手提前预判。'
  },
  {
    termEn: 'Straight',
    termCn: '顺子',
    category: 'hand',
    definition: '五张点数连续但花色不全相同的牌；A 既可接在 K 后作顶顺，也可在 A-2-3-4-5 中作 1 使用。',
    example: 'T-J-Q-K-A 是最大顺子，A-2-3-4-5 是最小顺子（5 高顺）。'
  },
  {
    termEn: 'Flush',
    termCn: '同花',
    category: 'hand',
    definition: '五张花色完全相同、点数无需连续的组合，等级高于顺子、低于葫芦。',
    example: '双方同为同花时，按各自同花中最高那张牌的点数依次向下比大小。'
  },
  {
    termEn: 'Full House',
    termCn: '葫芦（满堂红）',
    category: 'hand',
    definition: '由三张同点数牌加另外两张同点数对子共同构成的五张强成牌。',
    example: '两个葫芦比较大小时，优先比较三条部分的点数高低。'
  },
  {
    termEn: 'Quads (Four of a Kind)',
    termCn: '四条（金刚）',
    category: 'hand',
    definition: '四张全部相同点数的牌加任意一张第五牌，仅次于同花顺。',
    example: '手持口袋对并在公共牌再遇两张同点时，即成极罕见的四条。'
  },
  {
    termEn: 'Straight Flush',
    termCn: '同花顺',
    category: 'hand',
    definition: '五张花色完全一致且点数连续的极强牌型。',
    example: '6♥7♥8♥9♥T♥ 即为红桃十高同花顺。'
  },
  {
    termEn: 'Royal Flush',
    termCn: '皇家同花顺',
    category: 'hand',
    definition: '同一花色的 T-J-Q-K-A 五张组合，是纸牌规则中不可被击败的最高牌型。',
    example: '五张随机牌自然发出皇家同花顺的概率仅约六十五万分之一。'
  },

  // 概念（concept）
  {
    termEn: 'Equity',
    termCn: '牌面胜率 / 权益占比',
    category: 'concept',
    definition: '在假定后续公共牌全部随机发完的前提下，当前手牌最终胜出（含平分）的理论概率百分比。',
    example: '翻牌前 AA 面对 KK 的理论胜率约为 81% 对 19%。'
  },
  {
    termEn: 'Outs',
    termCn: '补牌 / 出路牌',
    category: 'concept',
    definition: '未知牌堆中一旦在转牌或河牌翻出，就能将你当前手牌提升为领先成牌的牌张数。',
    example: '四张同花色牌还差一张成同花时，牌堆剩余 9 张该花色即为 9 张补牌。'
  },
  {
    termEn: 'Rule of 4 and 2',
    termCn: '四二速算法则',
    category: 'concept',
    definition: '桌面心算成牌率的经典近似公式：翻牌看河牌乘 4%，转牌看河牌乘 2%。',
    example: '两头顺子听牌有 8 张补牌：翻牌到河牌约 32%，转牌到河牌约 16%。'
  },
  {
    termEn: 'Domination',
    termCn: '同顶张压制',
    category: 'concept',
    definition: '两手牌共用同一张大牌、但其中一方的次张明显更强，导致弱次张一方仅剩约三张直接反超补牌。',
    example: 'AK 面对 AQ 时拥有约 74% 的胜率，即使双方同时击中一对 A 仍由 AK 胜出。'
  },
  {
    termEn: 'Blockers',
    termCn: '阻断张效应',
    category: 'concept',
    definition: '由于你手中持有了某张特定花色或点数的关键牌，从组合数学上减少了对手凑成特定强牌的可能组合数。',
    example: '桌面三张黑桃时，手中持有 A♠ 即确定任何对手都不可能拥有 A 高最大同花。'
  },
  {
    termEn: 'Range',
    termCn: '组合范围思维',
    category: 'concept',
    definition: '不猜测对手唯一确定的两张牌，而是根据其顺位与各阶段动作推演其可能持有的所有手牌集合。',
    example: '随着翻牌、转牌、河牌逐步推进，对手的合理组合范围会像漏斗一样逐层收敛。'
  },
  {
    termEn: 'Board Texture',
    termCn: '公共牌面结构（干/湿）',
    category: 'concept',
    definition: '描述公共牌之间的花色与顺子连接程度：散落无连称“干燥面”，多同花多连张称“湿润面”。',
    example: 'K♠-7♦-2♣ 属于典型干燥面；J♠-T♠-9♦ 则是连接度极高的湿润牌面。'
  },
  {
    termEn: 'Bluff / Semi-Bluff',
    termCn: '虚实策略与听牌进攻',
    category: 'concept',
    definition: '持有尚未成牌但带补牌潜力的强听牌主动进攻（半虚招），兼具当下拿下主动与后程自然成牌两套出路。',
    example: '顺花双听（15 张补牌）在翻牌阶段即使被跟进，仍有超过五成的后程反超率。'
  },
  {
    termEn: 'Variance',
    termCn: '随机波动 / 样本方差',
    category: 'concept',
    definition: '由于发牌随机性导致的短期结果偏离长期数学期望的自然统计现象。',
    example: '80% 胜率的领先牌平均每 5 次也会失利 1 次；理性区分决策质量与单次运气尤为重要。'
  }
]

const TERMS_LIST = RAW_TERMS.map((item, idx) => ({
  _id: `term_${idx + 1}`,
  ...item,
  termEn: item.termEn.trim()
}))

function getTermById(id) {
  if (!id) return null
  return TERMS_LIST.find(t => t._id === id) || null
}

function getTermByEn(termEn) {
  if (!termEn) return null
  const key = String(termEn).trim().toLowerCase()
  return TERMS_LIST.find(t => t.termEn.toLowerCase() === key) || null
}

function buildVividTermNote(term, variantIndex = 0) {
  if (!term) return ''
  const cat = term.category
  const v = Number(variantIndex) % 2
  const headerMap = {
    rule: `🎴 「${term.termEn} · ${term.termCn}」通俗拆解：`,
    position: `📍 「${term.termEn} · ${term.termCn}」顺位视角：`,
    action: `🃏 「${term.termEn} · ${term.termCn}」节奏理解：`,
    hand: `🂠 「${term.termEn} · ${term.termCn}」组合特征：`,
    concept: `💡 「${term.termEn} · ${term.termCn}」数理心法：`
  }
  const angleA = {
    rule: '这是桌面运转的基础刻度。先把阶段次序和比牌逻辑理顺，观察整局推演就会非常清晰。',
    position: '行动次序决定了你能先看到多少公开信息——越靠后表态，判断的确定性往往越充分。',
    action: '每一个动作都是在用最小的不确定性交换更多桌面信息，顺位、人数与牌面结构三者缺一不可。',
    hand: '看一手牌不只看当下点数，更要看它在五张公共牌展开后的连接上限与次张强弱。',
    concept: '短期一两局看偶然，长期复盘看概率与范围。理解背后的组合数学，心态自然更平和从容。'
  }
  const angleB = {
    rule: '把它当作桌边的共同语言：规则边界越清楚，朋友同桌切磋时的节奏就越丝滑顺畅。',
    position: '好牌在失位时也需谨慎行事，普通连接牌在末位反而游刃有余——这就是顺位带来的视野差。',
    action: '高手极少孤立地决定某一步，而是提前想好“如果下一张牌改变牌面结构，后续该如何衔接”。',
    hand: '记住它在 10 级牌型阶梯里的相对坐标，遇到湿润协调牌面时不盲目乐观，遇到干燥牌面时不轻易动摇。',
    concept: '真正拉开复盘深度的，往往是把模糊的“凭感觉”转化为可量化的补牌张数与组合占比。'
  }
  const commentary = (v === 0 ? angleA : angleB)[cat] || angleA.concept
  const ex = term.example ? `\n\n🎯 场景示例：${term.example}` : ''
  return `${headerMap[cat] || `📖 「${term.termCn}」：`}\n${term.definition}\n\n💬 ${commentary}${ex}`
}

module.exports = {
  TERMS_LIST,
  getTermById,
  getTermByEn,
  buildVividTermNote
}
