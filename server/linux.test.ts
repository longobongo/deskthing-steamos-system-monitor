import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { listDrives, readAmdGpu, readDisk, readHwmon, readNetCounters } from './linux.ts'

// Builds a throwaway folder of fake sensor files: { 'sys/class/…/name': 'k10temp' }
function fakeRoot(t: TestContext, files: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sysmon-test-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  for (const [name, content] of Object.entries(files)) {
    const file = path.join(root, name)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, `${content}\n`)
  }
  return root
}

const GPU = {
  'sys/class/drm/card0/device/gpu_busy_percent': '42',
  'sys/class/drm/card0/device/mem_info_vram_used': '1167552512',
  'sys/class/drm/card0/device/mem_info_vram_total': '8573157376',
  'sys/class/drm/card0/device/hwmon/hwmon4/temp1_input': '61000',
  'sys/class/drm/card0/device/hwmon/hwmon4/power1_average': '95000000'
}
const HWMON = {
  'proc/cpuinfo': 'processor : 0\ncpu MHz\t\t: 1400.000\nprocessor : 1\ncpu MHz\t\t: 3094.349',
  'sys/class/hwmon/hwmon1/name': 'steamdeck_hwmon',
  'sys/class/hwmon/hwmon1/fan1_input': '524',
  'sys/class/hwmon/hwmon3/name': 'k10temp',
  'sys/class/hwmon/hwmon3/temp1_input': '28875'
}

test('GPU: reads load, temperature and power', (t) => {
  const gpu = readAmdGpu(fakeRoot(t, GPU))
  assert.equal(gpu?.use, 42)
  assert.equal(gpu?.temp, 61)
  assert.equal(gpu?.power, 95)
})

test('GPU: found when it is not card0, and connector folders are ignored', (t) => {
  const root = fakeRoot(t, { 'sys/class/drm/card1-HDMI-A-1/status': 'connected', 'sys/class/drm/card1/device/gpu_busy_percent': '7' })
  assert.equal(readAmdGpu(root)?.use, 7)
})

test('GPU: null when missing, empty or malformed', (t) => {
  assert.equal(readAmdGpu(fakeRoot(t, {})), null)
  assert.equal(readAmdGpu(fakeRoot(t, { 'sys/class/drm/card0/device/gpu_busy_percent': '' })), null)
  assert.equal(readAmdGpu(fakeRoot(t, { 'sys/class/drm/card0/device/gpu_busy_percent': 'oops' })), null)
})

test('CPU and fan: reads temperature, fastest core clock and fan speed', (t) => {
  const hw = readHwmon(fakeRoot(t, HWMON))
  assert.equal(hw?.cpuTemp, 28.9)
  assert.equal(hw?.cpuTempSource, 'k10temp Tctl')
  assert.equal(hw?.cpuClock, 3094)
  assert.deepEqual(hw?.fans, [{ name: 'System Fan', rpm: 524 }])
})

test('CPU and fan: sensors are found by name, whatever their number', (t) => {
  const root = fakeRoot(t, { 'sys/class/hwmon/hwmon9/name': 'k10temp', 'sys/class/hwmon/hwmon9/temp1_input': '50000' })
  assert.equal(readHwmon(root)?.cpuTemp, 50)
})

test('CPU and fan: null when nothing is readable', (t) => {
  assert.equal(readHwmon(fakeRoot(t, {})), null)
  assert.equal(readHwmon(fakeRoot(t, { 'sys/class/hwmon/hwmon3/name': 'k10temp', 'sys/class/hwmon/hwmon3/temp1_input': 'oops' })), null)
})

test('Network: adds up real adapters and skips loopback and virtual ones', (t) => {
  const row = (name: string, rx: number, tx: number) => `${name}: ${rx} 1 0 0 0 0 0 0 ${tx} 1 0 0 0 0 0 0`
  const table = ['Inter-| Receive', ' face |bytes', row('lo', 999, 999), row('wlan0', 1000, 200), row('enp5s0', 30, 4), row('docker0', 999, 999)]
  assert.deepEqual(readNetCounters(fakeRoot(t, { 'proc/net/dev': table.join('\n') })), { rx: 1030, tx: 204 })
})

test('Network: null when the table is missing, bad rows are skipped', (t) => {
  assert.equal(readNetCounters(fakeRoot(t, {})), null)
  assert.deepEqual(readNetCounters(fakeRoot(t, { 'proc/net/dev': 'a\nb\nwlan0: 12 broken\nnonsense' })), { rx: 0, tx: 0 })
})

test('Disks: /home is always offered, and a missing drive reads as null', (t) => {
  const root = fakeRoot(t, { 'home/file': 'x' })
  assert.deepEqual(listDrives(root), ['/home'])
  assert.ok((readDisk('/home', root)?.total ?? 0) > 0)
  assert.equal(readDisk('/run/media/deck/gone', root), null)
})

test('GPU: video memory is sent in bytes, as the display expects', (t) => {
  const gpu = readAmdGpu(fakeRoot(t, GPU))
  assert.equal(gpu?.memUsed, 1167552512)
  assert.equal(gpu?.memTotal, 8573157376)
})

test('CPU power: unavailable rather than borrowed from the GPU', (t) => {
  const root = fakeRoot(t, { ...HWMON, 'sys/class/hwmon/hwmon4/name': 'amdgpu', 'sys/class/hwmon/hwmon4/power1_average': '6000000' })
  assert.equal(readHwmon(root)?.cpuPower, null)
})
