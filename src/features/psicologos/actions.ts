import { supabase } from '../../lib/supabase/client'
import { parseUserContext } from '../../lib/supabase/database'
import { getOwnPsicologoProfile } from './queries'

export async function updateOwnEspecialidad(especialidad: string | null): Promise<void> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data: identity, error: identityError } = await supabase.auth.getUser()
  if (identityError || !identity.user) throw new Error('Tu sesión ya no es válida.')
  const { data, error } = await supabase.rpc('mi_contexto')
  const context = parseUserContext(data)
  if (error || context?.rol !== 'psicologo') throw new Error('Solo el psicólogo titular puede editar su especialidad.')
  const profile = await getOwnPsicologoProfile()
  const normalized = especialidad?.trim() || null
  if (normalized && normalized.length > 150) throw new Error('La especialidad admite hasta 150 caracteres.')
  const { data: updated, error: updateError } = await supabase
    .from('psicologos')
    .update({ especialidad: normalized })
    .eq('id', profile.id)
    .select('id')
    .maybeSingle()
  if (updateError || !updated) throw new Error('No se pudo guardar la especialidad.')
}
