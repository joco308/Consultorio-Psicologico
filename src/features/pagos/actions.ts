import { supabase } from '../../lib/supabase/client'
import { parseUserContext } from '../../lib/supabase/database'
import { mapPagoError } from './errors'
import { validarGestionPago } from './validation'
import type { GestionarPagoInput } from './types'

export async function gestionarPago(input: GestionarPagoInput): Promise<void> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data: identity, error: identityError } = await supabase.auth.getUser()
  if (identityError || !identity.user) throw new Error('Tu sesión ya no es válida.')
  const { data, error: contextError } = await supabase.rpc('mi_contexto')
  const context = parseUserContext(data)
  if (contextError || context?.rol !== 'administrador') {
    throw new Error('Solo el administrador puede gestionar estados de pago.')
  }
  const values = validarGestionPago(input)
  const { data: result, error } = await supabase.rpc('gestionar_pago', {
    p_pago_id: values.pago_id,
    p_estado: values.estado,
    p_metodo: values.metodo ?? null,
    p_referencia: values.referencia ?? null,
  })
  if (error) throw new Error(mapPagoError(error.message))
  if (!result || typeof result !== 'object') throw new Error('El servidor no confirmó el cambio del pago.')
}
