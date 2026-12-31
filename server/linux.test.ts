import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { listDrives, readAmdGpu, readDisk, readHwmon, readNetCounters, sdCardName, watchDrives } from './linux.ts'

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

const MOUNTS = [
  '/dev/nvme0n1p8 /home ext4 rw 0 0',
  '/dev/mmcblk0p1 /run/media/deck/Games ext4 rw 0 0',
  '/dev/sda1 /run/media/deck/My\\040Drive exfat rw 0 0',
  'tmpfs /run tmpfs rw 0 0'
].join('\n')

test('Disks: SD cards and external drives are listed by where they are mounted', (t) => {
  const root = fakeRoot(t, { 'proc/mounts': MOUNTS, 'run/media/deck/Games/file': 'x' })
  assert.deepEqual(listDrives(root), ['/home', '/run/media/deck/Games', '/run/media/deck/My Drive'])
})

test('Disks: a leftover folder of an unplugged drive is not measured', (t) => {
  const root = fakeRoot(t, { 'home/file': 'x', 'proc/mounts': MOUNTS, 'run/media/deck/Games/file': 'x', 'run/media/deck/Old/file': 'x' })
  assert.ok(readDisk('/run/media/deck/Games', root))
  assert.equal(readDisk('/run/media/deck/Old', root), null)
})

test('Disks: a saved "/" tile shows /home', (t) => {
  assert.ok(readDisk('/', fakeRoot(t, { 'home/file': 'x' })))
  // no /home here, so falling back to the system partition would be wrong
  assert.equal(readDisk('/', fakeRoot(t, {})), null)
})

test('Disks: plugging in or removing a card is noticed once', (t) => {
  const root = fakeRoot(t, { 'proc/mounts': '/dev/nvme0n1p8 /home ext4 rw 0 0' })
  const drivesChanged = watchDrives(root)
  assert.equal(drivesChanged(), false)
  fs.writeFileSync(path.join(root, 'proc/mounts'), MOUNTS)
  assert.equal(drivesChanged(), true, 'plugged in')
  assert.equal(drivesChanged(), false, 'no change since')
  fs.writeFileSync(path.join(root, 'proc/mounts'), '')
  assert.equal(drivesChanged(), true, 'removed')
})

test('Disks: an SD card is called "SD card", other drives keep their name', (t) => {
  const reader = fakeRoot(t, {
    'proc/mounts': '/dev/sda1 /run/media/deck/Switch exfat rw 0 0\n/dev/sdb1 /run/media/deck/Backup ext4 rw 0 0',
    'sys/block/sda/device/model': 'SD/MMC CRW',
    'sys/block/sdb/device/model': 'Portable SSD T7'
  })
  assert.equal(sdCardName('/run/media/deck/Switch', reader), 'SD card')
  assert.equal(sdCardName('/run/media/deck/Backup', reader), null)
  assert.equal(sdCardName('/home', reader), null)
  assert.equal(sdCardName('/run/media/deck/Games', fakeRoot(t, { 'proc/mounts': MOUNTS })), 'SD card', 'built-in slot')
})

test('Disks: two SD cards go by their own names, so they can be told apart', (t) => {
  const root = fakeRoot(t, { 'proc/mounts': '/dev/mmcblk0p1 /run/media/deck/A ext4 rw 0 0\n/dev/mmcblk1p1 /run/media/deck/B ext4 rw 0 0' })
  assert.equal(sdCardName('/run/media/deck/A', root), null)
})
