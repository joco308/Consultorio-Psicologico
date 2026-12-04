import { supabase } from '../../lib/supabase/client'
import { parseUserContext } from '../../lib/supabase/database'
import { endExclusiveLaPazDay, startOfLaPazDay } from '../../lib/utils/time-la-paz'
import { mapAvailabilityError } from './errors'
import { validateDateRange } from './validation'
import type { DateRange, Disponibilidad, HorarioDisponible } from './types'

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? value as Record<string, unknown> : null
}

function parseSlot(value: unknown): HorarioDisponible | null {
  const row = record(value)
  if (
    !row ||
    typeof row.disponibilidad_id !== 'number' ||
    !Number.isInteger(row.disponibilidad_id) ||
    typeof row.inicio !== 'string' ||
    typeof row.fin !== 'string' ||
    !Number.isFinite(Date.parse(row.inicio)) ||
    !Number.isFinite(Date.parse(row.fin))
  ) return null
  return { disponibilidad_id: row.disponibilidad_id, inicio: row.inicio, fin: row.fin }
}

function parseAvailability(value: unknown): Disponibilidad | null {
  const row = record(value)
  if (
    !row ||
    typeof row.id !== 'number' || !Number.isInteger(row.id) ||
    typeof row.psicologo_id !== 'number' || !Number.isInteger(row.psicologo_id) ||
    typeof row.inicio !== 'string' ||
    typeof row.fin !== 'string' ||
    typeof row.habilitada !== 'boolean'
  ) return null
  return {
    id: row.id,
    psicologo_id: row.psicologo_id,
    inicio: row.inicio,
    fin: row.fin,
    habilitada: row.habilitada,
  }
}

async function requireContext() {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data: identity, error: identityError } = await supabase.auth.getUser()
  if (identityError || !identity.user) throw new Error('Inicia sesión para consultar horarios.')
  const { data, error } = await supabase.rpc('mi_contexto')
  const context = parseUserContext(data)
  if (error || !context?.usuario_id || !context.rol) throw new Error('No se encontró un perfil activo.')
  return context
}

export async function getHorariosDisponibles(
  psicologoId: number,
  range: DateRange,
): Promise<HorarioDisponible[]> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  await requireContext()
  validateDateRange(range)
  if (!Number.isInteger(psicologoId) || psicologoId <= 0) {
    throw new Error('Selecciona un psicólogo.')
  }
  const { data, error } = await supabase.rpc('horarios_disponibles', {
    p_psicologo_id: psicologoId,
    p_desde: startOfLaPazDay(range.desde),
    p_hasta: endExclusiveLaPazDay(range.hasta),
  })
  if (error) throw new Error(mapAvailabilityError(error.message))
  const slots: HorarioDisponible[] = []
  for (const value of (data as unknown[] | null) ?? []) {
    const slot = parseSlot(value)
    if (!slot) throw new Error('La respuesta de horarios no coincide con el contrato esperado.')
    slots.push(slot)
  }
  return slots
}

export async function getDisponibilidadesAdmin(
  range: DateRange,
): Promise<Disponibilidad[]> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const context = await requireContext()
  if (context.rol !== 'administrador') throw new Error('Acceso no autorizado.')
  validateDateRange(range)
  const { data, error } = await supabase
    .from('disponibilidades')
    .select('id,psicologo_id,inicio,fin,habilitada')
    .gte('inicio', startOfLaPazDay(range.desde))
    .lt('inicio', endExclusiveLaPazDay(range.hasta))
    .order('inicio', { ascending: true })
  if (error) throw new Error('No se pudo consultar la disponibilidad administrativa.')
  const results: Disponibilidad[] = []
  for (const value of (data as unknown[] | null) ?? []) {
    const availability = parseAvailability(value)
    if (!availability) throw new Error('La disponibilidad recibida no coincide con el contrato esperado.')
    results.push(availability)
  }
  return results
}
