import { test } from 'node:test'
import assert from 'node:assert/strict'
import { effectiveNetPeriod } from './netPeriod.ts'

test('Network totals: always "since boot" on Linux, whatever was saved', () => {
  assert.equal(effectiveNetPeriod('30d', false), 'boot')
  assert.equal(effectiveNetPeriod('boot', false), 'boot')
})

test('Network totals: Windows keeps the chosen period', () => {
  assert.equal(effectiveNetPeriod('30d', true), '30d')
})
