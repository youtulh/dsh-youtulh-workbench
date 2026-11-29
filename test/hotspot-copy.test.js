import assert from 'node:assert/strict'
import { test } from 'node:test'
import { naturalizeHotspotCopy } from '../src/hotspots.js'

test('口播不念来源报告标题', () => {
  const hotspot = { title: '2025至2026学年度通常学期化学期中考试考情分析' }
  const out = naturalizeHotspotCopy('2025至2026学年度通常学期化学期中考试考情分析里也提到，离子反应丢分集中。', hotspot)
  assert.doesNotMatch(out, /学年度|考情分析/)
  assert.match(out, /这次期中看下来|这次期中/)
})
