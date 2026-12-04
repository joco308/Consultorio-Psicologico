import { supabase } from '../../lib/supabase/client'
import { parseUserContext } from '../../lib/supabase/database'
import { storageUploadError, validarRutaPropia } from '../../lib/supabase/storage-errors'
import { mapComprobanteError } from './errors'
import { validarArchivoComprobante } from './validation'
import type { AdjuntarComprobanteInput } from './types'

async function requirePatient(): Promise<string> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data: identity, error: identityError } = await supabase.auth.getUser()
  if (identityError || !identity.user) throw new Error('Tu sesión ya no es válida.')
  const { data, error } = await supabase.rpc('mi_contexto')
  const context = parseUserContext(data)
  if (error) throw new Error('No se pudo verificar el perfil. Comprueba tu conexión e inténtalo de nuevo.')
  if (!context?.usuario_id || context.rol !== 'paciente' || !context.paciente_id) {
    throw new Error('Solo el paciente titular puede adjuntar un comprobante.')
  }
  return identity.user.id
}

export async function subirComprobanteAStorage(file: File): Promise<string> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const authUserId = await requirePatient()
  const { mime_type } = await validarArchivoComprobante(file)
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  const path = `${authUserId}/${crypto.randomUUID()}.${extension}`
  validarRutaPropia(path, authUserId, 'comprobantes')
  const { error } = await supabase.storage.from('comprobantes').upload(path, file, {
    upsert: false,
    contentType: mime_type,
  })
  if (error) throw new Error(storageUploadError(error))
  return path
}

export async function adjuntarComprobante(input: AdjuntarComprobanteInput): Promise<void> {
  const authUserId = await requirePatient()
  if (!Number.isInteger(input.pago_id) || input.pago_id <= 0 || !input.archivo_uri) {
    throw new Error('El pago o el archivo seleccionado no es válido.')
  }
  validarRutaPropia(input.archivo_uri, authUserId, 'comprobantes')
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data, error } = await supabase.rpc('adjuntar_comprobante', {
    p_pago_id: input.pago_id,
    p_archivo_uri: input.archivo_uri,
  })
  if (error) throw new Error(mapComprobanteError(error.message))
  if (!data || typeof data !== 'object') {
    throw new Error('El servidor no confirmó que el comprobante quedara asociado al pago.')
  }
}
