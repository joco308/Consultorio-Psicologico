import { supabase } from '../../lib/supabase/client'
import { parseUserContext } from '../../lib/supabase/database'
import { storageUploadError, validarRutaPropia } from '../../lib/supabase/storage-errors'
import { getExtension, validarArchivoQr } from './validation'
import { mapQrError } from './errors'

async function requireAdmin(): Promise<string> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data: identity, error: identityError } = await supabase.auth.getUser()
  if (identityError || !identity.user) throw new Error('Tu sesión ya no es válida.')
  const { data, error } = await supabase.rpc('mi_contexto')
  const context = parseUserContext(data)
  if (error) throw new Error('No se pudo verificar el perfil. Comprueba tu conexión e inténtalo de nuevo.')
  if (!context?.usuario_id || context.rol !== 'administrador') {
    throw new Error('Solo el administrador puede registrar un QR.')
  }
  return identity.user.id
}

export async function subirQrAStorage(file: File): Promise<string> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const authUserId = await requireAdmin()
  await validarArchivoQr(file)
  const extension = getExtension(file.name)
  const path = `${authUserId}/${crypto.randomUUID()}.${extension}`
  validarRutaPropia(path, authUserId, 'qr-pagos')
  const { error } = await supabase.storage.from('qr-pagos').upload(path, file, {
    upsert: false,
    contentType: file.type,
  })
  if (error) throw new Error(storageUploadError(error))
  return path
}

export async function registrarQr(
  path: string,
  nombre: string,
  descripcion: string | null,
): Promise<void> {
  const authUserId = await requireAdmin()
  validarRutaPropia(path, authUserId, 'qr-pagos')
  const normalizedName = nombre.trim()
  if (!normalizedName) throw new Error('El nombre del QR es obligatorio.')
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data, error } = await supabase.rpc('registrar_qr', {
    p_archivo_uri: path,
    p_nombre: normalizedName,
    p_descripcion: descripcion?.trim() || null,
  })
  if (error) throw new Error(mapQrError(error.message))
  if (!data || typeof data !== 'object') throw new Error('El servidor no confirmó el registro del QR.')
}
