// 文案库：116 份小牟老师模板 + 老师点「用这个」存下来的待定稿 + 采用/不采用。
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { LAYOUT, ensureLayout } from './workspace.js'

const fileOf = root => join(root, LAYOUT.data, '文案库.json')
const hash = value => createHash('sha1').update(String(value ?? '')).digest('hex').slice(0, 12)
const clean = (value, max = 2000) => String(value ?? '').trim().slice(0, max)
const normTags = (tags) => [...new Set((Array.isArray(tags) ? tags : []).map(tag => clean(tag, 30).replace(/^#+/, '')).filter(Boolean))].slice(0, 10)

function readRaw(root) {
  const file = fileOf(root)
  if (!existsSync(file)) return { version: 1, templates: [], pending: [], rejected: [] }
  try {
    const data = JSON.parse(readFileSync(file, 'utf8'))
    return { version: 1, templates: [], pending: [], rejected: [], ...data }
  } catch { return { version: 1, templates: [], pending: [], rejected: [] } }
}

function writeRaw(root, data) {
  ensureLayout(root)
  const file = fileOf(root)
  const tmp = `${file}.${process.pid}.tmp`
  writeFileSync(tmp, JSON.stringify(data, null, 2))
  renameSync(tmp, file)
}

/** 首次运行把 116 份基线模板补进来；已有模板不重复。 */
export function ensureLibrary(root, baseline = []) {
  const data = readRaw(root)
  const known = new Set(data.templates.map(row => row.id || hash(`${row.title}|${row.script}`)))
  let changed = false
  for (const row of baseline) {
    const id = row.id || `tpl-${hash(`${row.title}|${row.script}`)}`
    if (known.has(id)) continue
    data.templates.push({ ...row, id, source: row.source || 'mou' })
    known.add(id)
    changed = true
  }
  if (changed || data.templates.length) writeRaw(root, data)
  return data
}

export function libraryView(root, baseline = []) {
  const data = ensureLibrary(root, baseline)
  return {
    pending: data.pending,
    pendingCount: data.pending.length,
    templateCount: data.templates.length,
    templates: data.templates.slice(0, 6),
  }
}

export function addPending(root, draft = {}, baseline = []) {
  const data = ensureLibrary(root, baseline)
  const row = {
    id: `draft-${hash(`${draft.title}|${draft.script}`)}`,
    title: clean(draft.title, 120),
    coverText: clean(draft.coverText, 200),
    tags: normTags(draft.tags),
    script: clean(draft.script, 6000),
    topic: clean(draft.topic, 160),
    createdAt: new Date().toISOString(),
  }
  if (!row.title || !row.script) throw new Error('没有可保存的文案')
  if (data.pending.some(item => item.id === row.id) || data.templates.some(item => item.id === row.id)) return { row: data.pending.find(item => item.id === row.id) || null, duplicated: true }
  data.pending.unshift(row)
  writeRaw(root, data)
  return { row, duplicated: false }
}

export function decidePending(root, id, decision, baseline = []) {
  const data = ensureLibrary(root, baseline)
  const index = data.pending.findIndex(row => row.id === id)
  if (index < 0) return null
  const [row] = data.pending.splice(index, 1)
  if (decision === 'adopt') {
    const tpl = { ...row, id: `tpl-${hash(`${row.title}|${row.script}`)}`, source: 'adopted', adoptedAt: new Date().toISOString() }
    if (!data.templates.some(item => item.id === tpl.id || (item.title === tpl.title && item.script === tpl.script))) data.templates.unshift(tpl)
  } else {
    data.rejected.unshift({ ...row, rejectedAt: new Date().toISOString() })
    data.rejected = data.rejected.slice(0, 300)
  }
  writeRaw(root, data)
  return { decision, templateCount: data.templates.length, pendingCount: data.pending.length }
}

/** 按科目/地区/选题选 3–5 份模板；只用于学结构。 */
export function selectTemplates(root, { subject = '', region = '', topic = '', count = 4 } = {}, baseline = []) {
  const data = ensureLibrary(root, baseline)
  const topicText = String(topic)
  const regionKey = String(region).split(/线上|网课|全国|小班|一对一/)[0].trim()
  const score = row => {
    let n = 0
    if (subject && row.subject === subject) n += 5
    if (regionKey && String(row.region ?? '').includes(regionKey)) n += 3
    if (topicText && String(row.title ?? '').split('').some(ch => topicText.includes(ch))) n += 1
    if (/方法|思维|学习|规划|复盘|考试|期中|期末|分数/.test(`${row.title} ${row.coverText}`)) n += 1
    return n
  }
  return [...data.templates].sort((a, b) => score(b) - score(a)).slice(0, Math.max(3, Math.min(5, count)))
}

export function templatePromptBlock(rows = []) {
  if (!rows.length) return ''
  return `\n参考案例（只学标题/封面/开头的写法，不要抄事实、案例和原句）：\n${rows.map((row, i) => `${i + 1}. 标题：${row.title}\n   封面：${row.coverText || '（无）'}\n   开头：${String(row.script ?? '').split('\n').slice(0, 2).join(' ').slice(0, 80)}`).join('\n')}`
}
