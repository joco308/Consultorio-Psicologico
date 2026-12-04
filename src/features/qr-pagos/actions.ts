import { supabase } from '../../lib/supabase/client'
import { parseUserContext } from '../../lib/supabase/database'
import { getExtension, validarArchivoQr } from './validation'
import { mapQrError } from './errors'

async function requireAdmin(): Promise<string> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data: identity, error: identityError } = await supabase.auth.getUser()
  if (identityError || !identity.user) throw new Error('Tu sesión ya no es válida.')
  const { data, error } = await supabase.rpc('mi_contexto')
  const context = parseUserContext(data)
  if (error || context?.rol !== 'administrador') {
    throw new Error('Solo el administrador puede registrar un QR.')
  }
  return identity.user.id
}

export async function subirQrAStorage(file: File): Promise<string> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const authUserId = await requireAdmin()
  await validarArchivoQr(file)
  const mimeTypes = file.type === 'image/jpeg' ? ['image/jpeg'] : ['image/png']
  const { data: bucket, error: bucketError } = await supabase.storage.getBucket('qr-pagos')
  if (
    bucketError ||
    !bucket ||
    bucket.public ||
    typeof bucket.file_size_limit !== 'number' ||
    bucket.file_size_limit > 5 * 1024 * 1024 ||
    file.size > bucket.file_size_limit ||
    !mimeTypes.every((mime) => bucket.allowed_mime_types?.includes(mime))
  ) {
    throw new Error('No se pudo confirmar que el bucket privado qr-pagos esté configurado para este archivo. No se realizó la carga.')
  }
  const extension = getExtension(file.name)
  const path = `${authUserId}/${crypto.randomUUID()}.${extension}`
  const { error } = await supabase.storage.from('qr-pagos').upload(path, file, {
    upsert: false,
    contentType: file.type,
  })
  if (error) throw new Error('No se pudo subir la imagen al almacenamiento privado.')
  return path
}

export async function registrarQr(
  path: string,
  nombre: string,
  descripcion: string | null,
): Promise<void> {
  await requireAdmin()
  if (!path) throw new Error('No se encontró un archivo QR para vincular.')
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
