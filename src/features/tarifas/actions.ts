import { supabase } from '../../lib/supabase/client'
import { parseUserContext } from '../../lib/supabase/database'
import { mapTarifaError } from './errors'
import { validarTarifa } from './validation'
import type { ConfigurarTarifaInput } from './types'

export async function configurarTarifa(input: ConfigurarTarifaInput): Promise<void> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data: identity, error: identityError } = await supabase.auth.getUser()
  if (identityError || !identity.user) throw new Error('Tu sesión ya no es válida.')
  const { data: rawContext, error: contextError } = await supabase.rpc('mi_contexto')
  const context = parseUserContext(rawContext)
  if (contextError || context?.rol !== 'administrador') {
    throw new Error('Solo el administrador puede configurar la tarifa.')
  }
  const { monto } = validarTarifa(input)
  const { data, error } = await supabase.rpc('configurar_tarifa', { p_monto: monto })
  if (error) throw new Error(mapTarifaError(error.message))
  if (!data || typeof data !== 'object') throw new Error('El servidor no confirmó el cambio de tarifa.')
}
