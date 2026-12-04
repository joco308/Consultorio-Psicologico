import { supabase } from '../../lib/supabase/client'
import { parseUserContext } from '../../lib/supabase/database'
import {
  endExclusiveLaPazDay,
  startOfLaPazDay,
} from '../../lib/utils/time-la-paz'
import { getAdminPacienteOptionsForIds } from '../pacientes/queries'
import { mapCitaError } from './errors'
import { validateCitaRange } from './validation'
import type { Cita, CitaRange, EstadoCita } from './types'

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? value as Record<string, unknown> : null
}

function normalizeEstado(value: string): EstadoCita {
  const status = value.toLocaleLowerCase('es-BO')
  if (status === 'pendiente' || status === 'confirmada' || status === 'cancelada' || status === 'realizada') {
    return status
  }
  return 'desconocido'
}

async function getContext() {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data: identity, error: identityError } = await supabase.auth.getUser()
  if (identityError || !identity.user) throw new Error('Inicia sesión para consultar tus citas.')
  const { data, error } = await supabase.rpc('mi_contexto')
  const context = parseUserContext(data)
  if (error || !context?.usuario_id || !context.rol) throw new Error('No se encontró un perfil activo.')
  return context
}

function parseCitaRow(value: unknown, statuses: Map<number, EstadoCita>): Cita | null {
  const row = record(value)
  if (
    !row ||
    typeof row.id !== 'number' || !Number.isInteger(row.id) ||
    typeof row.paciente_id !== 'number' || !Number.isInteger(row.paciente_id) ||
    (row.disponibilidad_id !== null && typeof row.disponibilidad_id !== 'number') ||
    typeof row.psicologo_id !== 'number' || !Number.isInteger(row.psicologo_id) ||
    typeof row.inicio !== 'string' ||
    typeof row.fin !== 'string' ||
    typeof row.estado !== 'number' ||
    !Number.isFinite(Date.parse(row.inicio)) ||
    !Number.isFinite(Date.parse(row.fin))
  ) return null
  return {
    id: row.id,
    paciente_id: row.paciente_id,
    disponibilidad_id: typeof row.disponibilidad_id === 'number' ? row.disponibilidad_id : null,
    psicologo_id: row.psicologo_id,
    inicio: row.inicio,
    fin: row.fin,
    estado: statuses.get(row.estado) ?? 'desconocido',
    paciente_nombre: null,
  }
}

async function getAppointmentStatuses(): Promise<Map<number, EstadoCita>> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data, error } = await supabase.from('estados').select('id,estado')
  if (error) throw new Error('No se pudo consultar el catálogo de estados.')
  const statuses = new Map<number, EstadoCita>()
  for (const value of (data as unknown[] | null) ?? []) {
    const row = record(value)
    if (row && typeof row.id === 'number' && typeof row.estado === 'string') {
      const status = normalizeEstado(row.estado)
      if (status !== 'desconocido') statuses.set(row.id, status)
    }
  }
  return statuses
}

export async function getCitas(range: CitaRange): Promise<Cita[]> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const context = await getContext()
  validateCitaRange(range)
  const desde = startOfLaPazDay(range.desde)
  const hasta = endExclusiveLaPazDay(range.hasta)

  if (context.rol === 'psicologo') {
    const { data, error } = await supabase.rpc('agenda_psicologo', {
      p_desde: desde,
      p_hasta: hasta,
    })
    if (error) throw new Error(mapCitaError(error.message))
    const appointments: Cita[] = []
    for (const value of (data as unknown[] | null) ?? []) {
      const row = record(value)
      if (
        !row ||
        typeof row.cita_id !== 'number' ||
        typeof row.paciente_id !== 'number' ||
        typeof row.nombres !== 'string' ||
        typeof row.apellidos !== 'string' ||
        typeof row.inicio !== 'string' ||
        typeof row.fin !== 'string' ||
        typeof row.estado !== 'string'
      ) throw new Error('La agenda recibida no coincide con el contrato esperado.')
      appointments.push({
        id: row.cita_id,
        paciente_id: row.paciente_id,
        disponibilidad_id: null,
        psicologo_id: context.psicologo_id ?? 0,
        inicio: row.inicio,
        fin: row.fin,
        estado: normalizeEstado(row.estado),
        paciente_nombre: `${row.nombres} ${row.apellidos}`,
      })
    }
    return appointments
  }

  const { data, error } = await supabase
    .from('citas')
    .select('id,paciente_id,disponibilidad_id,psicologo_id,inicio,fin,estado')
    .gte('inicio', desde)
    .lt('inicio', hasta)
    .order('inicio', { ascending: true })
  if (error) throw new Error('No se pudieron consultar las citas.')
  const statuses = await getAppointmentStatuses()
  const appointments: Cita[] = []
  for (const value of (data as unknown[] | null) ?? []) {
    const appointment = parseCitaRow(value, statuses)
    if (!appointment) throw new Error('La cita recibida no coincide con el contrato esperado.')
    appointments.push(appointment)
  }

  if (context.rol === 'administrador' && appointments.length > 0) {
    const uniquePatientIds = [...new Set(appointments.map((appointment) => appointment.paciente_id))]
    const labels = await getAdminPacienteOptionsForIds(uniquePatientIds)
    const names = new Map(labels.map((patient) => [patient.id, patient.nombre]))
    return appointments.map((appointment) => ({
      ...appointment,
      paciente_nombre: names.get(appointment.paciente_id) ?? null,
    }))
  }
  return appointments
}
