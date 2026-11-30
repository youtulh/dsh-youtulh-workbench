import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hotspotBlock, hotspotQueries, summarizeHotspots } from '../src/hotspots.js'

test('热点查询：带城市、年级、节点和学校', () => {
  const queries = hotspotQueries({ district: '海淀', school: '人大附中', timeNode: '期中' }, { city: '北京', grade: '高一', subject: '化学' })
  assert.ok(queries.some(q => q.includes('北京') && q.includes('高一')))
  assert.ok(queries.some(q => q.includes('人大附中')))
})

test('热点筛选：保留本地期中安排，丢掉无关百科', () => {
  const items = [
    { title: '北京市_百度百科', summary: '北京是首都', url: 'https://baike.baidu.com/x' },
    { title: '北京海淀高一期中考试时间安排', summary: '海淀区高一期中安排在 11 月 12 日', url: 'https://www.bjeea.cn/x', publishedAt: '2026-11-20' },
  ]
  const list = summarizeHotspots(items, { city: '北京', grade: '高一' })
  assert.equal(list.length, 1)
  assert.match(list[0].title, /期中/)
  assert.match(hotspotBlock(list[0]), /北京海淀/)
})

test('不填节点也能自动推断', async () => {
  const { inferTimeNode } = await import('../src/hotspots.js')
  assert.match(inferTimeNode(new Date('2026-11-28T00:00:00+08:00')), /期中/)
  assert.match(inferTimeNode(new Date('2026-06-10T00:00:00+08:00')), /期末|高考/)
})

test('单条稿记录是否用了热点', async () => {
  const { normalizeSingle, localSingle } = await import('../src/topics.js')
  assert.equal(normalizeSingle({ title: 'x', script: 'y', hotspotUsed: true }).hotspotUsed, true)
  assert.equal(localSingle({ positioning: {} }, 'x').hotspotUsed, false)
})

test('城市写法不同也能提出干净城市名', async () => {
  const { normalizeCity, hotspotQueries } = await import('../src/hotspots.js')
  assert.equal(normalizeCity('深圳线上小班'), '深圳')
  assert.equal(normalizeCity('广州一对一'), '广州')
  assert.equal(normalizeCity('北京线上3-6人小班'), '北京')
  assert.match(hotspotQueries({ timeNode: '期中' }, { city: '深圳小班', grade: '初二', subject: '数学' })[0], /^深圳 /)
})

test('考后 14 天窗口：11 月底借期中，12 月中过期', async () => {
  const { hotspotPhase } = await import('../src/exam-window.js')
  const now = hotspotPhase(new Date('2026-11-29T00:00:00+08:00'))
  assert.equal(now.node, '期中')
  assert.equal(now.phase, 'post')
  assert.ok(now.ageDays >= 1)
  assert.equal(hotspotPhase(new Date('2026-12-10T00:00:00+08:00')), null)
})

test('考前搜时间，考后搜分析', async () => {
  const { hotspotQueries } = await import('../src/hotspots.js')
  const pre = hotspotQueries({}, { city: '北京', grade: '高一', subject: '化学' }, new Date('2026-10-15T00:00:00+08:00'))
  const post = hotspotQueries({}, { city: '北京', grade: '高一', subject: '化学' }, new Date('2026-11-29T00:00:00+08:00'))
  assert.ok(pre.join(' ').includes('时间'))
  assert.ok(post.join(' ').includes('试卷分析'))
})

test('热点跨科目不采用：化学老师不拿物理分析', async () => {
  const { summarizeHotspots, isHotspotRelevant } = await import('../src/hotspots.js')
  const items = [{ title: '2026年北京海淀初三期中数学、物理考情分析', summary: '物理电学失分最重', url: 'https://x' }]
  assert.equal(summarizeHotspots(items, { city: '北京', grade: '初三', subject: '化学', date: new Date('2026-11-30') }).length, 0)
  assert.equal(isHotspotRelevant({ title: '初三物理考情', summary: '电学' }, { grade: '初三', subject: '化学' }), false)
})
