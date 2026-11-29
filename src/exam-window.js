// 考试节点热度窗口：期中/期末考后 14 天，月考 7 天，政策 30 天。
// 窗口只决定“现在该搜考前、考中还是考后”，不向家长断言某校具体日期。
const DAY = 24 * 3600 * 1000
const startOfDay = (date = new Date()) => new Date(date.getFullYear(), date.getMonth(), date.getDate())
const addDays = (date, days) => new Date(startOfDay(date).getTime() + days * DAY)
const ymd = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const inYear = (date, month, day, year = date.getFullYear()) => new Date(year, month - 1, day)
const daysBetween = (a, b) => Math.floor((startOfDay(b) - startOfDay(a)) / DAY)

const WINDOWS = [
  { node: '期中', month: 10, day: 20, endMonth: 11, endDay: 20, validDays: 14 },
  { node: '期中', month: 4, day: 10, endMonth: 4, endDay: 30, validDays: 14 },
  { node: '期末', month: 1, day: 1, endMonth: 1, endDay: 20, validDays: 14 },
  { node: '期末', month: 6, day: 20, endMonth: 7, endDay: 5, validDays: 14 },
  { node: '高考', month: 6, day: 7, endMonth: 6, endDay: 10, validDays: 14 },
  { node: '中考', month: 6, day: 20, endMonth: 6, endDay: 25, validDays: 14 },
]

function monthly(date) {
  const start = inYear(date, date.getMonth() + 1, 20)
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0)
  return { node: '月考', start, end, validDays: 7, priority: 1 }
}

/** 当前/刚结束的节点窗口；找不到就是 null。 */
export function examWindow(date = new Date()) {
  const today = startOfDay(date)
  const candidates = []
  for (const row of WINDOWS) {
    for (const year of [today.getFullYear() - 1, today.getFullYear()]) {
      const start = inYear(today, row.month, row.day, year)
      const end = inYear(today, row.endMonth, row.endDay, year)
      if (today >= addDays(start, -7) && today <= addDays(end, row.validDays)) {
        candidates.push({ node: row.node, start, end, validDays: row.validDays, priority: 2 })
      }
    }
  }
  const month = monthly(today)
  if (today >= addDays(month.start, -3) && today <= addDays(month.end, month.validDays)) candidates.push(month)
  // 优先考试节点，其次月考；同类型取最近开始的
  candidates.sort((a, b) => (b.priority - a.priority) || (b.start - a.start))
  return candidates[0] ?? null
}

export function hotspotPhase(date = new Date()) {
  const win = examWindow(date)
  if (!win) return null
  const today = startOfDay(date)
  const phase = today < win.start ? 'pre' : today <= win.end ? 'during' : 'post'
  const ageDays = phase === 'post' ? Math.max(0, daysBetween(win.end, today)) : 0
  const expiresAt = ymd(addDays(win.end, win.validDays))
  const freshness = phase === 'pre' ? '考前' : phase === 'during' ? '考试中' : ageDays <= 3 ? '刚考完' : ageDays <= 7 ? '上周' : '这两周'
  return { node: win.node, phase, ageDays, start: ymd(win.start), end: ymd(win.end), validFrom: ymd(win.start), expiresAt, validDays: win.validDays, freshness }
}

export function nodeLabel(phase) {
  if (!phase) return '平时'
  return phase.phase === 'pre' ? `${phase.node}前` : phase.phase === 'during' ? `${phase.node}中` : `${phase.node}后`
}
