type StorageFailure = { status?: number; statusCode?: string | number; code?: string; message?: string }

/** Traduce errores sin exponer rutas ni respuestas internas de Storage. */
export function storageUploadError(error: StorageFailure): string {
  const status = Number(error.status ?? error.statusCode)
  const code = (error.code ?? '').toLowerCase()
  const message = (error.message ?? '').toLowerCase()

  if (status === 401 || code === 'invalidjwt' || message.includes('jwt expired')) {
    return 'Tu sesión no es válida o ha expirado. Inicia sesión nuevamente.'
  }
  if (status === 413 || code === 'entitytoolarge' || message.includes('maximum allowed size')) {
    return 'El archivo supera el tamaño permitido por el almacenamiento.'
  }
  if (status === 415 || code === 'invalidmime' || message.includes('mime type')) {
    return 'El formato del archivo no está permitido por el almacenamiento.'
  }
  if (code === 'invalidkey' || message.includes('invalid key')) {
    return 'La ruta del archivo no es válida. Selecciona el archivo e inténtalo de nuevo.'
  }
  if (status === 403 || code === 'accessdenied' || message.includes('row-level security')) {
    return 'No tienes permiso para subir este archivo o la ruta fue rechazada por la política de almacenamiento.'
  }
  return 'No se pudo subir el archivo al almacenamiento. Comprueba tu conexión e inténtalo de nuevo.'
}

/** Valida la misma forma que ruta_propia antes de intentar la vinculación. */
export function validarRutaPropia(path: string, authUserId: string, bucket: 'qr-pagos' | 'comprobantes'): void {
  const partes = path.split('/')
  const archivo = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|pdf)$/i
  if (partes.length !== 2 || partes[0] !== authUserId || !archivo.test(partes[1]) ||
      (bucket === 'qr-pagos' && /\.pdf$/i.test(partes[1]))) {
    throw new Error('La ruta del archivo no es válida para esta cuenta.')
  }
}
