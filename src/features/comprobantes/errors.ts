export function mapComprobanteError(message: string): string {
  const normalized = message.toLowerCase()
  if (normalized.includes('carga no permitida')) {
    return 'El pago ya no admite comprobantes en este estado o ya tiene evidencia mientras sigue pendiente.'
  }
  if (normalized.includes('pago no disponible') || normalized.includes('acceso denegado')) {
    return 'Este pago no está disponible para tu cuenta.'
  }
  if (normalized.includes('objeto no encontrado') || normalized.includes('archivo inválido')) {
    return 'No se pudo validar el archivo en el almacenamiento privado. Selecciónalo nuevamente.'
  }
  return 'No se pudo asociar el comprobante al pago. Si el archivo ya se subió, puedes reintentar la vinculación.'
}
