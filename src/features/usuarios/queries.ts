import { supabase } from '../../lib/supabase/client'
import { parseUserContext } from '../../lib/supabase/database'
import type { UsuarioProfile } from './types'

function parseProfile(value: unknown): UsuarioProfile | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  if (
    typeof row.id !== 'number' ||
    !Number.isInteger(row.id) ||
    typeof row.nombres !== 'string' ||
    typeof row.apellidos !== 'string' ||
    (row.telefono !== null && typeof row.telefono !== 'string')
  ) return null
  return {
    id: row.id,
    nombres: row.nombres,
    apellidos: row.apellidos,
    telefono: row.telefono,
  }
}

export async function getOwnUsuarioProfile(): Promise<UsuarioProfile> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')

  const { data: identity, error: identityError } = await supabase.auth.getUser()
  if (identityError || !identity.user) throw new Error('Tu sesión ya no es válida. Inicia sesión nuevamente.')

  const { data: rawContext, error: contextError } = await supabase.rpc('mi_contexto')
  const context = parseUserContext(rawContext)
  if (contextError || !context?.usuario_id) {
    throw new Error('No se encontró un perfil activo para esta cuenta.')
  }

  const { data, error } = await supabase
    .from('usuarios')
    .select('id,nombres,apellidos,telefono,activo')
    .eq('id', context.usuario_id)
    .eq('auth_user_id', identity.user.id)
    .maybeSingle()

  if (error) throw new Error('No se pudo consultar tu perfil.')
  const row = data as unknown
  if (!row || typeof row !== 'object' || (row as Record<string, unknown>).activo !== true) {
    throw new Error('No se encontró un perfil activo para esta cuenta.')
  }
  const profile = parseProfile(row)
  if (!profile) throw new Error('El perfil recibido no coincide con el contrato esperado.')
  return profile
}
