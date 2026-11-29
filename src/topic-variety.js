// 防选题重复：记住最近用过的题目和“57分/10点半”这类标志性细节，下一批不许再用。
const normalize = text => String(text ?? '').replace(/[，。！？、；：""''（）()\s]/g, '')

const ANCHOR = [
  /\d+\s*分/g,
  /\d+\s*点(?:半)?/g,
  /第[一二三四五六七八九十\d]+[章节模块单元]/g,
  /(?:晚上|早上|凌晨)\s*\d+\s*点(?:半)?/g,
]

export function topicAnchors(text) {
  const value = String(text ?? '')
  const out = []
  for (const re of ANCHOR) for (const match of value.matchAll(re)) out.push(match[0].replace(/\s/g, ''))
  return [...new Set(out)]
}

function bigrams(text) {
  const value = normalize(text)
  const out = new Set()
  for (let i = 0; i < value.length - 1; i += 1) out.add(value.slice(i, i + 2))
  return out
}

export function topicSimilar(a, b) {
  if (!a || !b) return false
  const left = bigrams(a)
  const right = bigrams(b)
  if (!left.size || !right.size) return false
  let hit = 0
  for (const item of left) if (right.has(item)) hit += 1
  return hit / Math.min(left.size, right.size) >= 0.62
}

export function recentAnchors(history = [], days = 14) {
  const cutoff = Date.now() - days * 86400000
  const out = new Set()
  for (const row of history) {
    if (Date.parse(row.at ?? '') && Date.parse(row.at) < cutoff) continue
    for (const anchor of topicAnchors(row.topic)) out.add(anchor)
  }
  return out
}

/** 从候选里挑不重复、不撞旧细节、不和旧题换皮的。 */
export function pickDiverseTopics(candidates = [], history = [], count = 3) {
  const old = (history ?? []).map(row => row.topic).filter(Boolean)
  const banned = recentAnchors(history)
  const picked = []
  for (const row of candidates) {
    const topic = String(row.topic ?? '').trim()
    if (!topic) continue
    if (old.some(prev => topicSimilar(topic, prev))) continue
    if (picked.some(prev => topicSimilar(topic, prev.topic))) continue
    const anchors = topicAnchors(topic)
    if (anchors.some(anchor => banned.has(anchor))) continue
    picked.push(row)
    if (picked.length >= count) break
  }
  return picked
}
