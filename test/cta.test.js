import assert from 'node:assert/strict'
import { test } from 'node:test'
import { naturalizeCta } from '../src/topics.js'

test('结尾不说发卷子，改成诊断/补漏清单', () => {
  const out = naturalizeCta('想知道卡在哪，把最近一张卷子发我，我帮你看一眼卷子。')
  assert.doesNotMatch(out, /把.*卷子发我|看.*卷子/)
  assert.match(out, /评论区说一声|补漏清单/)
})
