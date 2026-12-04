export function mapAvailabilityError(message: string): string {
  const normalized = message.toLowerCase()
  if (normalized.includes('disponibilidad bloqueada') || normalized.includes('cita activa')) {
    return 'No se puede modificar este bloque porque tiene una cita pendiente o confirmada. Resuelve primero la cita según los plazos.'
  }
  if (normalized.includes('horario no disponible') || normalized.includes('horario ocupado')) {
    return 'El horario ya no está disponible. Actualiza la consulta e inténtalo de nuevo.'
  }
  if (normalized.includes('rango') || normalized.includes('90 days')) {
    return 'El rango consultado no es válido. Elige una ventana de hasta 90 días.'
  }
  if (normalized.includes('acceso denegado') || normalized.includes('permission')) {
    return 'Tu cuenta no tiene permiso para esta operación.'
  }
  return 'No se pudo completar la operación de disponibilidad. Revisa los datos y vuelve a intentarlo.'
}
