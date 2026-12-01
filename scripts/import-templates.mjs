// 把「通透物理-视频文案」里的 116 份 txt 转成 assets/templates.json。
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, basename } from 'node:path'
import { createHash } from 'node:crypto'

const dir = join(process.cwd(), '通透物理', '通透物理-视频文案')
const files = readdirSync(dir).filter(name => name.endsWith('.txt')).sort()
const rows = files.map((name) => {
  const raw = readFileSync(join(dir, name), 'utf8')
  const section = (label) => {
    const re = new RegExp(`${label}：\\s*([\\s\\S]*?)(?=\\n(?:视频标题|视频标签|封面页文字|口播文案)：|$)`)
    return (re.exec(raw)?.[1] ?? '').trim()
  }
  const rawTitle = section('视频标题')
  const fileTitle = basename(name, '.txt').replace(/^\d+[_、\s-]*/, '')
  const title = (!rawTitle || /^（.*）$/.test(rawTitle)) ? fileTitle : rawTitle
  const tags = (section('视频标签').match(/#[^\s#]+/g) ?? []).map(tag => tag.replace(/^#+/, '').trim()).filter(Boolean)
  const coverText = section('封面页文字')
  let script = section('口播文案')
  if (!script) script = raw.replace(/^[\s\S]*?口播文案：\s*/, '').trim()
  const grade = /初三|九年级/.test(raw) ? '初三' : /初二|八年级/.test(raw) ? '初二' : /初一|七年级/.test(raw) ? '初一' : /高一/.test(raw) ? '高一' : /高二/.test(raw) ? '高二' : /高三/.test(raw) ? '高三' : ''
  return {
    id: `tpl-${createHash('sha1').update(name).digest('hex').slice(0, 12)}`,
    source: 'mou',
    title: title.slice(0, 80),
    coverText: coverText.slice(0, 120),
    tags: [...new Set(tags)].slice(0, 10),
    script,
    subject: '物理',
    region: '北京',
    grade,
    file: name,
  }
}).filter(row => row.title && row.script)

writeFileSync(join(process.cwd(), 'assets', 'templates.json'), JSON.stringify({ version: 1, importedAt: new Date().toISOString(), items: rows }, null, 2))
console.log(`imported ${rows.length} templates`)
