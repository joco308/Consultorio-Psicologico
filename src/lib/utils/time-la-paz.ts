export const LA_PAZ_TIME_ZONE = 'America/La_Paz'

function formatDateParts(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: LA_PAZ_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const part = (type: string) => parts.find((item) => item.type === type)?.value
  return `${part('year')}-${part('month')}-${part('day')}`
}

export function laPazToday(): string {
  return formatDateParts(new Date())
}

export function addDateDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10)
}

export function startOfLaPazDay(date: string): string {
  return `${date}T00:00:00-04:00`
}

export function endExclusiveLaPazDay(date: string): string {
  return startOfLaPazDay(addDateDays(date, 1))
}

export function laPazDateTime(date: string, time: string): string {
  return `${date}T${time}:00-04:00`
}

export function formatLaPazDateTime(value: string): string {
  return new Intl.DateTimeFormat('es-BO', {
    timeZone: LA_PAZ_TIME_ZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

export function formatLaPazDate(value: string): { date: string; time: string } {
  const date = formatDateParts(new Date(value))
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: LA_PAZ_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(value))
  return { date, time }
}

export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}
