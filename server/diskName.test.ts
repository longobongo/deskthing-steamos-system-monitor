import { test } from 'node:test'
import assert from 'node:assert/strict'
import { diskHeading, diskName, diskSize } from '../src/diskName.ts'

test('Disk names: home, removable drives and Windows letters', () => {
  assert.equal(diskName('/'), 'Disk /home')
  assert.equal(diskName('/home'), 'Disk /home')
  assert.equal(diskName('/run/media/deck/My Drive'), 'Disk My Drive')
  assert.equal(diskName('C'), 'Disk C:')
})

test('Disk headings: short enough to leave room for the size', () => {
  assert.equal(diskHeading('/'), 'Home')
  assert.equal(diskHeading('/home'), 'Home')
  assert.equal(diskHeading('/run/media/deck/Games'), 'Games')
  // unnamed SD cards are mounted under a long ID
  assert.equal(diskHeading('/run/media/deck/0a1b2c3d-1111-2222-3333-444455556666'), '0a1b2c3…')
  assert.equal(diskHeading('C'), 'Disk C:')
})

test('Disk sizes: terabytes from 1000 GB up', () => {
  assert.equal(diskSize(2030382411776), '1.8 TB')
  assert.equal(diskSize(500e9), '466 GB')
  assert.equal(diskSize(1000 * 1024 ** 3), '1.0 TB')
  assert.equal(diskSize(16e9), '15 GB')
})
