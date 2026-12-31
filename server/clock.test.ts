import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clockParts } from '../src/clock.ts'

const at = (time: string) => new Date(`2026-12-31T${time}Z`)

test('Clock: seconds only appear when switched on', () => {
  assert.equal(clockParts(at('09:05:07'), { clock24: false, showSeconds: true }).seconds, '07')
  assert.equal(clockParts(at('09:05:07'), { clock24: false, showSeconds: false }).seconds, '')
  assert.equal(clockParts(at('09:05:07'), { clock24: true, showSeconds: false }).seconds, '')
})

test('Clock: midnight, noon and 24-hour time', () => {
  const twelveHour = { clock24: false, showSeconds: false }
  assert.deepEqual(clockParts(at('00:00:00'), twelveHour), { time: '12:00', seconds: '', suffix: 'AM' })
  assert.deepEqual(clockParts(at('12:30:00'), twelveHour), { time: '12:30', seconds: '', suffix: 'PM' })
  assert.deepEqual(clockParts(at('23:59:59'), twelveHour), { time: '11:59', seconds: '', suffix: 'PM' })
  assert.deepEqual(clockParts(at('00:05:00'), { clock24: true, showSeconds: false }), { time: '00:05', seconds: '', suffix: '' })
})
