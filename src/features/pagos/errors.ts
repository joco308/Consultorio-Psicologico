export function mapPagoError(message: string): string {
  const normalized = message.toLowerCase()
  if (normalized.includes('transición de pago no permitida') || normalized.includes('transicion de pago no permitida')) {
    return 'El estado del pago cambió o esta transición no está permitida. Actualiza la lista.'
  }
  if (normalized.includes('medio de pago verificado') || normalized.includes('medio inválido')) {
    return 'Selecciona el medio de pago efectivamente verificado.'
  }
  if (normalized.includes('pago inexistente') || normalized.includes('pago no disponible')) {
    return 'El pago no está disponible para esta cuenta.'
  }
  if (normalized.includes('acceso denegado') || normalized.includes('permission')) {
    return 'Tu cuenta no tiene permiso para gestionar este pago.'
  }
  return 'No se pudo completar la operación del pago. Revisa el estado e inténtalo de nuevo.'
}
