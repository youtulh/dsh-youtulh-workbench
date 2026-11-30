import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isNaturalTitle, pickNaturalTitle } from '../src/title-rules.js'

test('用户给的三个怪标题全部拒绝', () => {
  const bad = [
    '孩子一听离子反应就发呆，初三那几页方程式还没捡起来',
    '孩子说上课能跟上，一翻氧化还原的练习本就合上',
    '期中卷子发下来，丢分的题先别讲，翻回上一章看看',
  ]
  for (const title of bad) assert.equal(isNaturalTitle(title), false, title)
})

test('像家长会说的话的标题通过', () => {
  const good = [
    '高一化学，离子反应上课听懂了，作业还是不会',
    '期中57分，丢分集中在离子反应这一章',
    '氧化还原配平，孩子总在哪一步丢分',
    '期中卷子发下来，家长先看哪一道题',
  ]
  for (const title of good) assert.equal(isNaturalTitle(title), true, title)
})

test('候选中优先选自然标题', () => {
  const picked = pickNaturalTitle(['孩子一听就发呆，一翻练习本就合上', '期中57分，丢分集中在离子反应'], '')
  assert.equal(picked, '期中57分，丢分集中在离子反应')
})

test('标题科目不能和选题冲突', async () => {
  const { titleMatchesTopic } = await import('../src/title-rules.js')
  assert.equal(titleMatchesTopic('初三物理二十多分，丢分集中在电学', '期中化学考得很烂'), false)
  assert.equal(titleMatchesTopic('期中化学考得很烂，先补哪一章', '期中化学考得很烂'), true)
})
