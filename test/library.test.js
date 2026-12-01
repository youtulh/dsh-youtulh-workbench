import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { addPending, decidePending, ensureLibrary, libraryView, selectTemplates } from '../src/library.js'

const baseline = JSON.parse(readFileSync(new URL('../assets/templates.json', import.meta.url), 'utf8')).items

test('首次打开会载入 116 份小牟老师模板', () => {
  const root = mkdtempSync(join(tmpdir(), 'lib-'))
  try {
    const view = libraryView(root, baseline)
    assert.ok(view.templateCount >= 116)
    assert.equal(view.pendingCount, 0)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('用这个 → 待定；采用进模板库，不采用不进', () => {
  const root = mkdtempSync(join(tmpdir(), 'lib-'))
  try {
    ensureLibrary(root, baseline)
    const draft = { title: '高一化学，离子反应上课听懂了，作业还是不会', coverText: '离子反应\n作业卡住', tags: ['高一化学'], script: '第一句\n第二句', topic: '离子反应' }
    const one = addPending(root, draft, baseline)
    assert.equal(one.duplicated, false)
    assert.equal(libraryView(root, baseline).pendingCount, 1)
    const result = decidePending(root, one.row.id, 'adopt', baseline)
    assert.equal(result.decision, 'adopt')
    assert.equal(libraryView(root, baseline).pendingCount, 0)
    assert.ok(libraryView(root, baseline).templateCount >= 117)
    const two = addPending(root, { ...draft, title: '另一条' }, baseline)
    decidePending(root, two.row.id, 'reject', baseline)
    assert.ok(libraryView(root, baseline).templateCount >= 117)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('模板选择优先同科目', () => {
  const root = mkdtempSync(join(tmpdir(), 'lib-'))
  try {
    const rows = selectTemplates(root, { subject: '物理', region: '北京', topic: '电路', count: 3 }, baseline)
    assert.equal(rows.length, 3)
    assert.ok(rows.every(row => row.subject === '物理'))
  } finally { rmSync(root, { recursive: true, force: true }) }
})
