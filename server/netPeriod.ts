export type NetPeriod = '24h' | '7d' | '30d' | 'total' | 'boot'

// Which period the network totals really cover. Windows keeps a usage history; Linux only counts since boot.
export function effectiveNetPeriod(chosen: NetPeriod, windows: boolean): NetPeriod {
  return windows ? chosen : 'boot'
}
