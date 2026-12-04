import { isCalendarDate } from '../../lib/utils/time-la-paz'
import type { DateRange, SaveAvailabilityInput } from './types'

export function validateDateRange(range: DateRange): void {
  if (!isCalendarDate(range.desde) || !isCalendarDate(range.hasta) || range.hasta < range.desde) {
    throw new Error('Selecciona un rango de fechas válido.')
  }
  const from = new Date(`${range.desde}T00:00:00Z`).getTime()
  const to = new Date(`${range.hasta}T00:00:00Z`).getTime()
  const differenceInDays = (to - from) / 86_400_000
  if (differenceInDays >= 90) {
    throw new Error('La consulta admite hasta 90 días; selecciona una ventana menor y continúa con otra.')
  }
}

export function validateAvailability(input: SaveAvailabilityInput): void {
  if (!Number.isInteger(input.psicologo_id) || input.psicologo_id <= 0) {
    throw new Error('Selecciona un psicólogo activo.')
  }
  if (input.id !== null && (!Number.isInteger(input.id) || input.id <= 0)) {
    throw new Error('La disponibilidad seleccionada no es válida.')
  }
  const start = Date.parse(input.inicio)
  const end = Date.parse(input.fin)
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    throw new Error('El horario de fin debe ser posterior al inicio.')
  }
  if (!input.inicio.endsWith('-04:00') || !input.fin.endsWith('-04:00')) {
    throw new Error('Los horarios deben estar expresados en la zona America/La_Paz.')
  }
  const startUtc = new Date(start)
  const endUtc = new Date(end)
  if (
    startUtc.getUTCMinutes() !== 0 ||
    startUtc.getUTCSeconds() !== 0 ||
    startUtc.getUTCMilliseconds() !== 0 ||
    endUtc.getUTCMinutes() !== 0 ||
    endUtc.getUTCSeconds() !== 0 ||
    endUtc.getUTCMilliseconds() !== 0
  ) {
    throw new Error('Los horarios deben comenzar y finalizar en hora exacta.')
  }
}
