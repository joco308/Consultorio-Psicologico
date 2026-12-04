import { supabase } from '../../lib/supabase/client'
import { parseUserContext } from '../../lib/supabase/database'
import type { PsicologoDirectoryEntry, PsicologoProfile } from './types'

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? value as Record<string, unknown> : null
}

function parseDirectoryEntry(value: unknown): PsicologoDirectoryEntry | null {
  const row = record(value)
  if (
    !row ||
    typeof row.id !== 'number' || !Number.isInteger(row.id) ||
    typeof row.nombres !== 'string' ||
    typeof row.apellidos !== 'string' ||
    (row.especialidad !== null && typeof row.especialidad !== 'string')
  ) return null
  return { id: row.id, nombres: row.nombres, apellidos: row.apellidos, especialidad: row.especialidad }
}

export async function getDirectorioPsicologos(): Promise<PsicologoDirectoryEntry[]> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data: identity, error: identityError } = await supabase.auth.getUser()
  if (identityError || !identity.user) throw new Error('Inicia sesión para consultar el directorio.')
  const { data, error } = await supabase.rpc('directorio_psicologos')
  if (error) throw new Error('No se pudo consultar el directorio profesional.')
  const rows = (data as unknown[] | null) ?? []
  const entries: PsicologoDirectoryEntry[] = []
  for (const value of rows) {
    const entry = parseDirectoryEntry(value)
    if (!entry) throw new Error('La respuesta del directorio no coincide con su contrato.')
    entries.push(entry)
  }
  return entries
}

export async function getOwnPsicologoProfile(): Promise<PsicologoProfile> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data: identity, error: identityError } = await supabase.auth.getUser()
  if (identityError || !identity.user) throw new Error('Tu sesión ya no es válida.')
  const { data, error } = await supabase.rpc('mi_contexto')
  const context = parseUserContext(data)
  if (error || context?.rol !== 'psicologo' || !context.psicologo_id) {
    throw new Error('No se encontró un perfil profesional activo.')
  }
  const { data: profile, error: profileError } = await supabase
    .from('psicologos')
    .select('id,especialidad')
    .eq('id', context.psicologo_id)
    .maybeSingle()
  if (profileError || !profile || typeof profile.id !== 'number') {
    throw new Error('No se pudo consultar tu perfil profesional.')
  }
  const row = record(profile as unknown)
  const id = row?.id
  const especialidad = row?.especialidad
  if (
    typeof id !== 'number' ||
    !Number.isInteger(id) ||
    (especialidad !== null && typeof especialidad !== 'string')
  ) throw new Error('El perfil recibido no coincide con el contrato esperado.')
  return { id, especialidad }
}
