export function mapQrError(message: string): string {
  const normalized = message.toLowerCase()
  if (normalized.includes('ruta de archivo inválida')) {
    return 'La imagen se subió, pero la ruta no es válida para esta cuenta. No se registró el QR.'
  }
  if (normalized.includes('acceso denegado') || normalized.includes('permission')) {
    return 'Tu cuenta no tiene permiso para esta operación.'
  }
  if (normalized.includes('archivo inválido') || normalized.includes('objeto no encontrado')) {
    return 'La imagen se subió, pero el servidor no pudo validar el archivo. No se registró el QR.'
  }
  if (normalized.includes('nombre obligatorio')) return 'El nombre del QR es obligatorio.'
  return 'La imagen se subió, pero no se pudo confirmar su registro. Puedes reintentar la vinculación; consulta el historial antes de volver a subirla.'
}
