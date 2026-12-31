// Sensor readings for Linux / SteamOS, taken from the kernel's /sys and /proc files.
// Every reader takes a root folder, so tests can point it at fake sensor files.
import fs from 'node:fs'
import path from 'node:path'

export type LinuxGpu = { name: string; use: number; temp: number; memUsed: number; memTotal: number; power: number | null }
export type LinuxHw = {
  cpuTemp: number | null
  cpuTempSource: string | null
  cpuPower: number | null
  cpuClock: number | null
  fans: { name: string; rpm: number }[]
}

function readText(file: string): string | null {
  try {
    return fs.readFileSync(file, 'utf8').trim()
  } catch {
    return null
  }
}

function readNumber(file: string): number | null {
  const text = readText(file)
  if (!text) return null
  const value = Number(text)
  return Number.isFinite(value) ? value : null
}

function listDir(dir: string): string[] {
  try {
    return fs.readdirSync(dir).sort()
  } catch {
    return []
  }
}

// ---------------------------------------------------------------- GPU (amdgpu driver)
export function readAmdGpu(root = '/'): LinuxGpu | null {
  const drm = path.join(root, 'sys/class/drm')
  for (const card of listDir(drm).filter((name) => /^card\d+$/.test(name))) {
    const device = path.join(drm, card, 'device')
    const use = readNumber(path.join(device, 'gpu_busy_percent'))
    if (use === null) continue

    const hwmonDir = path.join(device, 'hwmon')
    const sensors = path.join(hwmonDir, listDir(hwmonDir)[0] ?? '')
    const milliDegrees = readNumber(path.join(sensors, 'temp1_input'))
    const microWatts = readNumber(path.join(sensors, 'power1_average')) ?? readNumber(path.join(sensors, 'power1_input'))
    return {
      name: 'AMD Radeon',
      use,
      temp: Math.round((milliDegrees ?? 0) / 1000),
      memUsed: readNumber(path.join(device, 'mem_info_vram_used')) ?? 0,
      memTotal: readNumber(path.join(device, 'mem_info_vram_total')) ?? 0,
      power: microWatts === null ? null : Math.round(microWatts / 1e6)
    }
  }
  return null
}

// ---------------------------------------------------------------- CPU temperature, clock, power and fans
function readCpuClock(root: string): number | null {
  const cpuinfo = readText(path.join(root, 'proc/cpuinfo')) ?? ''
  const mhz = [...cpuinfo.matchAll(/^cpu MHz\s*:\s*([\d.]+)/gm)].map((match) => Number(match[1])).filter((value) => value > 0)
  return mhz.length ? Math.round(Math.max(...mhz)) : null
}

// The kernel exposes a running energy total, so power is the difference between two readings.
// SteamOS lets only root read it, so CPU power is normally unavailable there.
let lastEnergy: { microJoules: number; at: number } | null = null
function readCpuPower(root: string): number | null {
  const microJoules = readNumber(path.join(root, 'sys/class/powercap/intel-rapl:0/energy_uj'))
  if (microJoules === null) return null
  const at = Date.now()
  const previous = lastEnergy
  lastEnergy = { microJoules, at }
  if (!previous || at <= previous.at || microJoules < previous.microJoules) return null
  const watts = (microJoules - previous.microJoules) / 1e6 / ((at - previous.at) / 1000)
  return watts > 0 && watts < 300 ? Math.round(watts * 10) / 10 : null
}

export function readHwmon(root = '/'): LinuxHw | null {
  const hw: LinuxHw = { cpuTemp: null, cpuTempSource: null, cpuPower: readCpuPower(root), cpuClock: readCpuClock(root), fans: [] }
  const hwmon = path.join(root, 'sys/class/hwmon')
  // Look sensors up by name: the hwmon numbers can change between boots
  for (const dir of listDir(hwmon)) {
    const base = path.join(hwmon, dir)
    const name = readText(path.join(base, 'name'))
    if (name === 'k10temp' || name === 'zenpower') {
      const milliDegrees = readNumber(path.join(base, 'temp1_input'))
      if (milliDegrees !== null && milliDegrees > 0) {
        hw.cpuTemp = Math.round(milliDegrees / 100) / 10
        hw.cpuTempSource = `${name} Tctl`
      }
    } else if (name === 'steamdeck_hwmon') {
      const rpm = readNumber(path.join(base, 'fan1_input'))
      if (rpm !== null && rpm > 0) hw.fans.push({ name: 'System Fan', rpm })
    }
  }
  if (hw.cpuTemp === null && hw.cpuClock === null && !hw.fans.length) return null
  return hw
}

// ---------------------------------------------------------------- Network
// Bytes received and sent since boot, over all physical adapters
export function readNetCounters(root = '/'): { rx: number; tx: number } | null {
  const table = readText(path.join(root, 'proc/net/dev'))
  if (!table) return null
  let rx = 0
  let tx = 0
  for (const line of table.split('\n').slice(2)) {
    const [adapter, counters] = line.split(':')
    if (!counters) continue
    const name = adapter.trim()
    if (name === 'lo' || /^(docker|veth|br-|virbr|usb|zt|tailscale)/.test(name)) continue
    const columns = counters.trim().split(/\s+/)
    if (columns.length < 9) continue
    rx += Number(columns[0]) || 0
    tx += Number(columns[8]) || 0
  }
  return { rx, tx }
}

// ---------------------------------------------------------------- Disks
// On SteamOS "/" is only the small system partition; games and files live in /home.
// SD cards and external drives are mounted under /run/media.
function removableMounts(root: string): { device: string; mount: string }[] {
  return (readText(path.join(root, 'proc/mounts')) ?? '')
    .split('\n')
    .map((line) => line.split(' '))
    .filter(([, mount]) => mount?.startsWith('/run/media/'))
    // the kernel writes a space in a folder name as \040
    .map(([device, mount]) => ({ device, mount: mount.replace(/\\([0-7]{3})/g, (_, octal: string) => String.fromCharCode(parseInt(octal, 8))) }))
}

export function listDrives(root = '/'): string[] {
  return ['/home', ...removableMounts(root).map(({ mount }) => mount).sort()]
}

// Built-in slots appear as mmcblk0, card readers as sda with "SD" or "MMC" in the model name
function isSdCard(device: string, root: string): boolean {
  const partition = path.basename(device)
  if (partition.startsWith('mmcblk')) return true
  const model = readText(path.join(root, 'sys/block', partition.replace(/\d+$/, ''), 'device/model')) ?? ''
  return /\bSD\b|\bMMC\b/.test(model)
}

// "SD card" when there is exactly one; otherwise null, and the drive goes by its own name
export function sdCardName(disk: string, root = '/'): string | null {
  const cards = removableMounts(root).filter(({ device }) => isSdCard(device, root))
  return cards.length === 1 && cards[0].mount === disk ? 'SD card' : null
}

export function readDisk(disk: string, root = '/'): { used: number; total: number } | null {
  const mount = disk === '/' ? '/home' : disk
  // An unplugged drive can leave its folder behind; measuring that would report the wrong disk
  if (!listDrives(root).includes(mount)) return null
  try {
    const stats = fs.statfsSync(path.join(root, mount))
    const total = stats.blocks * stats.bsize
    return { used: total - stats.bavail * stats.bsize, total }
  } catch {
    return null
  }
}

// Returns a check that says whether a drive was plugged in or removed since the last time it was called
export function watchDrives(root = '/'): () => boolean {
  let known = listDrives(root).join('\n')
  return () => {
    const current = listDrives(root).join('\n')
    const changed = current !== known
    known = current
    return changed
  }
}
