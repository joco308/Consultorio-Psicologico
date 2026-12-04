import { supabase } from '../../lib/supabase/client'
import { parseUserContext } from '../../lib/supabase/database'
import { mapAvailabilityError } from './errors'
import { validateAvailability } from './validation'
import type { SaveAvailabilityInput } from './types'

export async function guardarDisponibilidad(input: SaveAvailabilityInput): Promise<void> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data: identity, error: identityError } = await supabase.auth.getUser()
  if (identityError || !identity.user) throw new Error('Tu sesión ya no es válida.')
  const { data, error: contextError } = await supabase.rpc('mi_contexto')
  const context = parseUserContext(data)
  if (contextError || context?.rol !== 'administrador') {
    throw new Error('Solo el administrador puede modificar la disponibilidad.')
  }
  validateAvailability(input)
  const { data: result, error } = await supabase.rpc('guardar_disponibilidad', {
    p_psicologo_id: input.psicologo_id,
    p_inicio: input.inicio,
    p_fin: input.fin,
    p_habilitada: input.habilitada,
    p_id: input.id,
  })
  if (error) throw new Error(mapAvailabilityError(error.message))
  if (!result) throw new Error('No se confirmó el guardado de la disponibilidad.')
}
