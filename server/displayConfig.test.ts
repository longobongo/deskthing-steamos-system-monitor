import { test } from 'node:test'
import assert from 'node:assert/strict'
import { displayConfig } from './displayConfig.ts'

test('Display config: Claude sign-in details never leave the server', () => {
  const cfg = { theme: 'steam', claudeSessionKey: 'fake-key', claudeCredPath: '~/.claude/.credentials.json' }
  assert.deepEqual(displayConfig(cfg), { theme: 'steam' })
  assert.equal(cfg.claudeSessionKey, 'fake-key', 'the server keeps its own copy')
})
