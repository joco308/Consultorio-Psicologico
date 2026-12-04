export function mapQrError(message: string): string {
  const normalized = message.toLowerCase()
  if (normalized.includes('acceso denegado') || normalized.includes('permission')) {
    return 'Tu cuenta no tiene permiso para esta operación.'
  }
  if (normalized.includes('archivo inválido') || normalized.includes('objeto no encontrado')) {
    return 'No se pudo validar el archivo en el almacenamiento privado. Selecciona el archivo nuevamente.'
  }
  if (normalized.includes('nombre obligatorio')) return 'El nombre del QR es obligatorio.'
  return 'No se pudo completar la operación del QR. Inténtalo nuevamente.'
}
