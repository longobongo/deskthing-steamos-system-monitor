export type ClockParts = { time: string; seconds: string; suffix: string }

// `now` holds the PC's local time in its UTC fields. Parts that are switched off come back empty.
export function clockParts(now: Date, options: { clock24: boolean; showSeconds: boolean }): ClockParts {
  const hour = now.getUTCHours()
  const minutes = String(now.getUTCMinutes()).padStart(2, '0')
  const seconds = options.showSeconds ? String(now.getUTCSeconds()).padStart(2, '0') : ''
  if (options.clock24) return { time: `${String(hour).padStart(2, '0')}:${minutes}`, seconds, suffix: '' }
  return { time: `${hour % 12 || 12}:${minutes}`, seconds, suffix: hour >= 12 ? 'PM' : 'AM' }
}
