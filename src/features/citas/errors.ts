export function mapCitaError(message: string): string {
  const normalized = message.toLowerCase()
  if (normalized.includes('horario ocupado') || normalized.includes('horario no disponible')) {
    return 'Ese horario acaba de ocuparse. Actualiza la disponibilidad e inténtalo con otro.'
  }
  if (normalized.includes('tarifa cambió') || normalized.includes('tarifa cambio')) {
    return 'La tarifa cambió desde la consulta. Actualiza el precio antes de agendar.'
  }
  if (normalized.includes('no hay tarifa')) {
    return 'El consultorio aún no tiene una tarifa válida. No se registró la cita.'
  }
  if (normalized.includes('plazo') || normalized.includes('anticipación') || normalized.includes('anticipacion')) {
    return 'La operación no cumple el plazo requerido para esta cita.'
  }
  if (normalized.includes('estado') || normalized.includes('transición')) {
    return 'La cita cambió de estado o ya no admite esta operación. Actualiza la lista.'
  }
  if (normalized.includes('acceso denegado') || normalized.includes('no disponible')) {
    return 'No tienes permiso para realizar esta operación sobre esa cita.'
  }
  return 'No se pudo completar la operación de citas. Revisa los datos y vuelve a intentarlo.'
}
