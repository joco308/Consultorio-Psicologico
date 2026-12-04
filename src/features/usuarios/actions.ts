import { supabase } from '../../lib/supabase/client'
import { getOwnUsuarioProfile } from './queries'
import type { UsuarioProfileUpdate } from './types'

function validateProfile(input: UsuarioProfileUpdate): UsuarioProfileUpdate {
  const nombres = input.nombres.trim()
  const apellidos = input.apellidos.trim()
  const telefono = input.telefono?.trim() || null
  if (!nombres || nombres.length > 100) throw new Error('Revisa el campo nombres (máximo 100 caracteres).')
  if (!apellidos || apellidos.length > 100) throw new Error('Revisa el campo apellidos (máximo 100 caracteres).')
  if (telefono && telefono.length > 20) throw new Error('El teléfono admite hasta 20 caracteres.')
  return { nombres, apellidos, telefono }
}

export async function updateOwnUsuarioProfile(input: UsuarioProfileUpdate): Promise<void> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const profile = await getOwnUsuarioProfile()
  const values = validateProfile(input)
  const { data, error } = await supabase
    .from('usuarios')
    .update(values)
    .eq('id', profile.id)
    .select('id')
    .maybeSingle()

  if (error || !data) {
    throw new Error('No se pudieron guardar los cambios del perfil.')
  }
}
