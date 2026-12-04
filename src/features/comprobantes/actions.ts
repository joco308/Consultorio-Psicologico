import { supabase } from '../../lib/supabase/client'
import { parseUserContext } from '../../lib/supabase/database'
import { mapComprobanteError } from './errors'
import { validarArchivoComprobante } from './validation'
import type { AdjuntarComprobanteInput } from './types'

async function requirePatient(): Promise<string> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data: identity, error: identityError } = await supabase.auth.getUser()
  if (identityError || !identity.user) throw new Error('Tu sesión ya no es válida.')
  const { data, error } = await supabase.rpc('mi_contexto')
  const context = parseUserContext(data)
  if (error || context?.rol !== 'paciente') {
    throw new Error('Solo el paciente titular puede adjuntar un comprobante.')
  }
  return identity.user.id
}

export async function subirComprobanteAStorage(file: File): Promise<string> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const authUserId = await requirePatient()
  const { mime_type } = await validarArchivoComprobante(file)
  const { data: bucket, error: bucketError } = await supabase.storage.getBucket('comprobantes')
  if (
    bucketError ||
    !bucket ||
    bucket.public ||
    typeof bucket.file_size_limit !== 'number' ||
    bucket.file_size_limit > 5 * 1024 * 1024 ||
    file.size > bucket.file_size_limit ||
    !bucket.allowed_mime_types?.includes(mime_type)
  ) {
    throw new Error('No se pudo confirmar que el bucket privado comprobantes esté configurado para este archivo. No se realizó la carga.')
  }
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  const path = `${authUserId}/${crypto.randomUUID()}.${extension}`
  const { error } = await supabase.storage.from('comprobantes').upload(path, file, {
    upsert: false,
    contentType: mime_type,
  })
  if (error) throw new Error('No se pudo subir el archivo al almacenamiento privado.')
  return path
}

export async function adjuntarComprobante(input: AdjuntarComprobanteInput): Promise<void> {
  await requirePatient()
  if (!Number.isInteger(input.pago_id) || input.pago_id <= 0 || !input.archivo_uri) {
    throw new Error('El pago o el archivo seleccionado no es válido.')
  }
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
