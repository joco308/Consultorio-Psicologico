export function mapTarifaError(message: string): string {
  const normalized = message.toLowerCase()
  if (normalized.includes('tarifa inválida')) {
    return 'La tarifa debe ser mayor que cero y tener como máximo dos decimales.'
  }
  if (normalized.includes('acceso denegado') || normalized.includes('permission')) {
    return 'Solo el administrador puede modificar la tarifa.'
  }
  return 'No se pudo guardar la tarifa. Revisa el valor e inténtalo de nuevo.'
}
