import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pickDiverseTopics, topicAnchors } from '../src/topic-variety.js'

test('识别分数/时间/模块这类重复锚点', () => {
  const anchors = topicAnchors('期中57分，晚上10点半后还在补第四五模块')
  assert.ok(anchors.includes('57分'))
  assert.ok(anchors.includes('10点半'))
})

test('最近用过的分数和时间不再进下一批', () => {
  const history = [{ topic: '期中57分，先补第四五模块', at: new Date().toISOString() }]
  const picked = pickDiverseTopics([
    { topic: '期中57分，晚上10点半后还在补' },
    { topic: '孩子上课听懂了，一做题就不会' },
    { topic: '家长越催，孩子越不想学' },
  ], history, 3)
  assert.ok(!picked.some(row => row.topic.includes('57分')))
  assert.ok(picked.length >= 2)
})
