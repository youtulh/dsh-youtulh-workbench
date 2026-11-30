// 标题不是文案金句：只写家长能确认的一个事实和一个疑问。
const clean = value => String(value ?? '').replace(/\s+/g, '').trim()

const FAKE_ACTION = /一(?:听|翻|合|推|扔|看|写|拿|问|说).{0,10}(?:就|便).{0,6}(?:发呆|合上|推开|不写|走神|哭|关|扔|放下|跑)/
const COMMAND = /先别|先不要|应该|必须|翻回|翻到|合上|把.{0,8}(?:翻|合|收|扔)|捡起来/
const STAGE = /一听就|一翻就|一合就|一推就|一扔就|一写就|一发呆/
const MULTI_ACTION = /翻|合上|推开|扔|捡起来|发呆|走神/g

export function isNaturalTitle(value) {
  const title = clean(value)
  if (title.length < 10 || title.length > 28) return false
  if ((title.match(/[，,]/g) ?? []).length > 2) return false
  if (FAKE_ACTION.test(title) || STAGE.test(title) || COMMAND.test(title)) return false
  // 一句话里塞了三个以上小动作，像在写剧本，不像家长说话
  const actions = title.match(MULTI_ACTION) ?? []
  if (actions.length >= 3) return false
  // 至少有一个具体对象，不能只是情绪金句
  if (!/(初[一二三]|高[一二三]|小学|期中|期末|月考|高考|中考|[一二三四五六七八九十\d]+\s*分|第[一二三四五六七八九十\d]+[章节模块]|离子|氧化|配平|方程式|作业|卷子|考试|上课)/.test(title)) return false
  return true
}

export function pickNaturalTitle(options = [], fallback = '') {
  const list = [...new Set([...(Array.isArray(options) ? options : []), fallback].map(clean).filter(Boolean))]
  return list.find(isNaturalTitle) ?? ''
}

export function fallbackTitle(positioning = {}) {
  const grade = String(positioning.grade ?? '').trim() || '孩子'
  const subject = String(positioning.subject ?? '').trim() || ''
  return `${grade}${subject}，这次考试卡在哪一章`.slice(0, 26)
}

const SUBJECTS = ['数学', '语文', '英语', '物理', '化学', '生物', '历史', '地理', '政治']
export function titleMatchesTopic(title, topic) {
  const inTitle = SUBJECTS.filter(name => String(title ?? '').includes(name))
  const inTopic = SUBJECTS.filter(name => String(topic ?? '').includes(name))
  return !(inTitle.length && inTopic.length && !inTitle.some(name => inTopic.includes(name)))
}
