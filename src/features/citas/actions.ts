import { supabase } from '../../lib/supabase/client'
import { parseUserContext } from '../../lib/supabase/database'
import { mapCitaError } from './errors'
import { validateAgendarCita } from './validation'
import type { AgendarCitaInput } from './types'

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? value as Record<string, unknown> : null
}

async function requireAppointmentActor() {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data: identity, error: identityError } = await supabase.auth.getUser()
  if (identityError || !identity.user) throw new Error('Tu sesión ya no es válida.')
  const { data, error } = await supabase.rpc('mi_contexto')
  const context = parseUserContext(data)
  if (
    error ||
    !context?.usuario_id ||
    (context.rol !== 'administrador' && context.rol !== 'paciente')
  ) throw new Error('Solo un paciente o administrador puede gestionar citas.')
  return context
}

function assertId(id: number): void {
  if (!Number.isInteger(id) || id <= 0) throw new Error('La cita seleccionada no es válida.')
}

async function requireResult(data: unknown, error: { message: string } | null): Promise<void> {
  if (error) throw new Error(mapCitaError(error.message))
  if (!record(data)) throw new Error('No se recibió confirmación del servidor; actualiza la lista antes de continuar.')
}

export async function agendarCita(input: AgendarCitaInput): Promise<void> {
  const context = await requireAppointmentActor()
  validateAgendarCita(input)
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const patientId = context.rol === 'paciente' ? context.paciente_id : input.paciente_id
  if (!patientId || !Number.isInteger(patientId)) {
    throw new Error('Selecciona un paciente para completar el agendamiento.')
  }
  const { data, error } = await supabase.rpc('agendar_cita', {
    p_paciente_id: patientId,
    p_disponibilidad_id: input.disponibilidad_id,
    p_inicio: input.inicio,
    p_tarifa_esperada: input.tarifa_esperada,
  })
  if (error) throw new Error(mapCitaError(error.message))
  const result = record(data)
  const cita = record(result?.cita)
  const pago = record(result?.pago)
  if (
    typeof cita?.id !== 'number' ||
    typeof pago?.id !== 'number'
  ) throw new Error('No se confirmó la creación atómica de la cita y su pago.')
}

export async function confirmarCita(citaId: number): Promise<void> {
  await requireAppointmentActor()
  assertId(citaId)
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data, error } = await supabase.rpc('confirmar_cita', { p_cita_id: citaId })
  await requireResult(data, error)
}

export async function cancelarCita(citaId: number, motivo: string | null = null): Promise<void> {
  await requireAppointmentActor()
  assertId(citaId)
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data, error } = await supabase.rpc('cancelar_cita', {
    p_cita_id: citaId,
    p_motivo: motivo?.trim() || null,
  })
  await requireResult(data, error)
}

export async function reprogramarCita(
  citaId: number,
  disponibilidadId: number,
  inicio: string,
): Promise<void> {
  await requireAppointmentActor()
  assertId(citaId)
  if (!Number.isInteger(disponibilidadId) || disponibilidadId <= 0) {
    throw new Error('Selecciona un horario disponible.')
  }
  if (!Number.isFinite(Date.parse(inicio)) || !/[+-]\d{2}:\d{2}$/.test(inicio)) {
    throw new Error('El horario debe incluir fecha, hora y zona horaria.')
  }
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data, error } = await supabase.rpc('reprogramar_cita', {
    p_cita_id: citaId,
    p_disponibilidad_id: disponibilidadId,
    p_inicio: inicio,
  })
  await requireResult(data, error)
}
