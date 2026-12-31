// Shared by the server (tile picker) and the dashboard (tile heading)
export function diskName(disk: string): string {
  if (disk === '/' || disk === '/home') return 'Disk /home'
  if (disk.startsWith('/')) return `Disk ${disk.split('/').pop()}`
  return `Disk ${disk}:`
}

// Short versions for the tile heading, where space is tight
export function diskHeading(disk: string): string {
  if (disk === '/' || disk === '/home') return 'Home'
  if (!disk.startsWith('/')) return diskName(disk)
  const name = disk.split('/').pop() ?? ''
  return name.length > 8 ? `${name.slice(0, 7)}…` : name
}

export function diskSize(bytes: number): string {
  const gb = bytes / 1024 ** 3
  return gb >= 1000 ? `${(gb / 1024).toFixed(1)} TB` : `${gb.toFixed(0)} GB`
}
