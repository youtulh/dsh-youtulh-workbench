// 地区热点：用 Bing RSS 搜公开结果，过滤出跟本地考情/政策/学校安排有关的条目。
// 抓不到就返回空，让口播回到原逻辑；不编“内部消息”。
import { hotspotPhase } from './exam-window.js'

const clean = (value, max = 300) => String(value ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)

export function normalizeCity(value) {
  const raw = clean(value, 30)
  const stripped = raw.replace(/(线上|网课|全国|小班|大班|一对一|1对1|工作室|辅导班|辅导|补课|培训|教育|老师|家长|\d+\s*[-~—～]\s*\d+\s*人|[\d\s\-—~～+]+)/gi, '').trim()
  return stripped.slice(0, 10)
}

const decode = value => String(value ?? '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")


/** 不给老师加设置：按当前月份推断一个默认节点。 */
export function inferTimeNode(date = new Date()) {
  const month = date.getMonth() + 1
  if (month === 3 || month === 4) return '期中'
  if (month === 5 || month === 6) return '期末 高考'
  if (month === 9 || month === 10) return '月考 期中'
  if (month === 11) return '期中'
  if (month === 12 || month === 1) return '期末'
  return '期中 期末'
}

export function hotspotQueries(settings = {}, positioning = {}, date = new Date()) {
  const city = normalizeCity(positioning.city)
  const district = clean(settings.district, 20)
  const school = clean(settings.school, 30)
  const grade = clean(positioning.grade, 10)
  const subject = clean(positioning.subject, 10)
  const phase = hotspotPhase(date)
  const node = phase?.node || clean(settings.timeNode, 20) || '期中 期末'
  const year = date.getFullYear()
  const place = [city, district].filter(Boolean).join(' ')
  const base = `${place} ${grade} ${subject}`.trim()
  let list = []
  if (phase?.phase === 'pre') {
    list = [`${base} ${node} 考试时间 范围 安排 ${year}`, `${place} ${grade} ${node} 复习 重点 ${year}`]
  } else if (phase?.phase === 'during') {
    list = [`${base} ${node} 试卷 答案 难度 ${year}`, `${place} ${grade} ${node} 作文 压轴题 ${year}`]
  } else if (phase?.phase === 'post') {
    list = [`${base} ${node} 试卷分析 丢分 ${year}`, `${place} ${grade} ${node} 成绩 排名 家长 ${year}`, `${base} 下一步 怎么补 ${year}`]
  } else {
    list = [`${base} 考情 命题 ${year}`, `${place} ${year} 高考 政策 变化`]
  }
  if (school) list.push(`${school} ${node} 安排`)
  return [...new Set(list.filter(Boolean))].slice(0, 4)
}

async function searchSogou(query, fetchImpl = fetch) {
  const url = `https://www.sogou.com/web?query=${encodeURIComponent(query)}`
  const res = await fetchImpl(url, { headers: { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36' }, signal: AbortSignal.timeout(10000) })
  if (!res.ok) throw new Error(`搜索失败：${res.status}`)
  const html = await res.text()
  const items = []
  const re = /<h3[^>]*class="[^"]*vr-title[^"]*"[^>]*>[\s\S]*?<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g
  for (const match of html.matchAll(re)) {
    const link = decode(match[1])
    const title = decode(clean(match[2], 120))
    if (!title || !link || /sogou\.com\/web/.test(link)) continue
    const at = html.indexOf(match[0])
    const after = html.slice(at + match[0].length, at + match[0].length + 2000)
    const desc = decode(clean(/<div[^>]*class="[^"]*(?:base-ellipsis|summary)[^"]*"[^>]*>([\s\S]*?)<\/div>/.exec(after)?.[1], 300))
    items.push({ title, summary: desc, url: link, publishedAt: '', query })
    if (items.length >= 8) break
  }
  return items
}

async function searchBingFallback(query, fetchImpl) {
  const url = `https://www.bing.com/search?q=${encodeURIComponent(query)}&format=rss`
  const res = await fetchImpl(url, { headers: { 'user-agent': 'Mozilla/5.0 YoutulhWorkbench/1.0' }, signal: AbortSignal.timeout(8000) })
  if (!res.ok) throw new Error(`搜索失败：${res.status}`)
  const xml = await res.text()
  const items = []
  const blocks = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(match => match[1]).slice(0, 8)
  for (const block of blocks) {
    const title = decode(clean(/<title>([\s\S]*?)<\/title>/.exec(block)?.[1], 120))
    const link = decode(clean(/<link>([\s\S]*?)<\/link>/.exec(block)?.[1], 500))
    const desc = decode(clean(/<description>([\s\S]*?)<\/description>/.exec(block)?.[1], 300))
    const date = clean(/<pubDate>([\s\S]*?)<\/pubDate>/.exec(block)?.[1], 60)
    if (title && link) items.push({ title, summary: desc, url: link, publishedAt: date, query })
  }
  return items
}

export async function searchWeb(web, query, signal) {
  if (!web?.search) throw new Error('DSH web search 不可用')
  const res = await web.search({ query, maxResults: 8 }, signal ?? AbortSignal.timeout(20000))
  return (res?.sources ?? []).map(source => ({
    title: source.title || source.url,
    summary: source.snippet || source.summary || '',
    url: source.url,
    publishedAt: source.publishedAt || '',
    query,
  })).filter(row => row.title && row.url)
}

export async function searchBing(query, fetchImpl = fetch) {
  try {
    const items = await searchSogou(query, fetchImpl)
    if (items.length) return items
  } catch { /* 搜狗失败再试必应 */ }
  return searchBingFallback(query, fetchImpl)
}

const KIND = [
  ['考试安排', /期中|期末|月考|考试时间|一模|二模|统考/],
  ['政策', /高考|中考|政策|改革|选科|报名|录取|分数线/],
  ['学校安排', /学校|中学|附中|家长会|校历/],
  ['考情', /命题|难度|试卷|考情|平均分|排名/],
]

export function summarizeHotspots(items = [], { city = '', grade = '', subject = '', date = new Date() } = {}) {
  const localCity = normalizeCity(city)
  const phase = hotspotPhase(date)
  const out = []
  const seen = new Set()
  for (const item of items) {
    const title = clean(item.title, 100)
    if (!title || seen.has(title)) continue
    const hay = `${title} ${item.summary}`
    if (localCity && !hay.includes(localCity) && !/高考|中考|教育部|北京|上海|期中|期末|月考/.test(hay)) continue
    if (grade && !hay.includes(grade) && !/高考|中考|期中|期末|月考/.test(hay)) continue
    const subjects = ['数学', '语文', '英语', '物理', '化学', '生物', '历史', '地理', '政治']
    const mentioned = subjects.filter(name => hay.includes(name))
    if (subject && mentioned.length && !mentioned.includes(subject)) continue
    const kind = KIND.find(([, re]) => re.test(hay))?.[0] ?? '考情'
    const anxiety = kind === '考试安排'
      ? '家长怕时间提前、复习节奏被打乱'
      : kind === '政策'
        ? '家长怕政策变了、孩子白学'
        : kind === '学校安排'
          ? '家长怕学校安排和补课撞车'
          : '家长怕这次考难、名次掉下来'
    seen.add(title)
    out.push({
      id: `hot-${Buffer.from(title).toString('base64url').slice(0, 12)}`,
      title, summary: clean(item.summary, 220), kind, anxiety,
      region: city, grade, source: /\.gov\.cn|\.edu\.cn|bjeea|beijing/.test(item.url) ? '官方/学校' : '公开搜索结果',
      url: item.url, publishedAt: item.publishedAt,
    })
    if (out.length >= 5) break
  }
  return out
}

export function hotspotBlock(hotspot) {
  if (!hotspot) return ''
  const when = hotspot.freshness ? `，${hotspot.freshness}` : ''
  return `最近可用背景（只在相关时用，不要编）：${hotspot.title}（${hotspot.source}${when}${hotspot.publishedAt ? `，${hotspot.publishedAt}` : ''}）。家长焦虑点：${hotspot.anxiety}`
}


/** 口播里不要把来源标题/报告名念出来；来源只留在老师看的说明行。 */
export function naturalizeHotspotCopy(text, hotspot) {
  let value = String(text ?? '')
  if (hotspot?.title && hotspot.title.length >= 8) value = value.split(hotspot.title).join('这次期中')
  value = value.replace(/20\d{2}\s*[至到\-—]\s*20\d{2}\s*学年度[^，。；\n]{0,60}(?:分析|报告)[^，。；\n]{0,20}(?:提到|显示|指出)/g, '这次期中看下来')
  value = value.replace(/(?:考情分析|试卷分析|质量分析|分析报告)(?:里)?(?:也)?(?:提到|显示|指出)/g, '这次期中看下来')
  return value
}


export function isHotspotRelevant(hotspot, positioning = {}) {
  if (!hotspot) return false
  const hay = `${hotspot.title ?? ''} ${hotspot.summary ?? ''}`
  const subject = String(positioning.subject ?? '').trim()
  const subjects = ['数学', '语文', '英语', '物理', '化学', '生物', '历史', '地理', '政治']
  const mentioned = subjects.filter(name => hay.includes(name))
  if (subject && mentioned.length && !mentioned.includes(subject)) return false
  const grade = String(positioning.grade ?? '').trim()
  if (grade && hotspot.grade && grade !== hotspot.grade) return false
  return true
}
