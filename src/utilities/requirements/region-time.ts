import { regionCategories } from '@/data/region-map'

const UTC_TIME_ZONE = 'UTC'

export function getRegionTimeZone(category?: string): string {
  if (!category) return UTC_TIME_ZONE
  return regionCategories[category]?.timeZone || UTC_TIME_ZONE
}

export function getRegionTimeLabel(category?: string): string {
  if (!category || !regionCategories[category]) return `${UTC_TIME_ZONE} time`
  return `${category} time`
}

export function getTimeZoneMinutes(date: Date, timeZone: string): number {
  const { hour, minute } = getTimeZoneClockTime(date, timeZone)
  return hour * 60 + minute
}

const TIME_ZONE_FORMATTERS = new Map<string, Intl.DateTimeFormat>()

function getTimeZoneFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = TIME_ZONE_FORMATTERS.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
    TIME_ZONE_FORMATTERS.set(timeZone, formatter)
  }
  return formatter
}

export function getTimeZoneClockTime(
  dateInput: string | number | Date = new Date(),
  timeZone = UTC_TIME_ZONE,
): { hour: number; minute: number; timeZone: string } {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput)

  try {
    const parts = getTimeZoneFormatter(timeZone).formatToParts(date)

    const hour = Number(parts.find((part) => part.type === 'hour')?.value)
    const minute = Number(parts.find((part) => part.type === 'minute')?.value)

    if (Number.isFinite(hour) && Number.isFinite(minute)) {
      return { hour, minute, timeZone }
    }
  } catch {
    // Invalid or unsupported authored time zones fall back to UTC.
  }

  return {
    hour: date.getUTCHours(),
    minute: date.getUTCMinutes(),
    timeZone: UTC_TIME_ZONE,
  }
}
