import { isCalendarDate } from '../../lib/utils/time-la-paz'
import type { AgendarCitaInput, CitaRange } from './types'

export function validateCitaRange(range: CitaRange): void {
  if (!isCalendarDate(range.desde) || !isCalendarDate(range.hasta) || range.hasta < range.desde) {
    throw new Error('Selecciona un rango de fechas válido.')
  }
  const from = new Date(`${range.desde}T00:00:00Z`).getTime()
  const to = new Date(`${range.hasta}T00:00:00Z`).getTime()
  if ((to - from) / 86_400_000 >= 90) {
    throw new Error('La consulta admite hasta 90 días; selecciona una ventana menor.')
  }
}

export function validateAgendarCita(input: AgendarCitaInput): void {
  if (!Number.isInteger(input.disponibilidad_id) || input.disponibilidad_id <= 0) {
    throw new Error('Selecciona un horario disponible.')
  }
  if (!Number.isFinite(Date.parse(input.inicio)) || !/[+-]\d{2}:\d{2}$/.test(input.inicio)) {
    throw new Error('El horario debe incluir fecha, hora y zona horaria.')
  }
  const monto = Number(input.tarifa_esperada)
  if (!Number.isFinite(monto) || monto <= 0 || !/^\d+(\.\d{1,2})?$/.test(input.tarifa_esperada)) {
    throw new Error('No hay una tarifa válida para completar el agendamiento.')
  }
  if (input.paciente_id !== undefined && (!Number.isInteger(input.paciente_id) || input.paciente_id <= 0)) {
    throw new Error('Selecciona un paciente válido.')
  }
}
