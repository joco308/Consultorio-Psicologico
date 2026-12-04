export function mapComprobanteError(message: string): string {
  const normalized = message.toLowerCase()
  if (normalized.includes('ruta de archivo inválida')) {
    return 'El archivo se subió, pero la ruta no es válida para esta cuenta. No se vinculó el comprobante.'
  }
  if (normalized.includes('carga no permitida')) {
    return 'El pago ya no admite comprobantes en este estado o ya tiene evidencia mientras sigue pendiente.'
  }
  if (normalized.includes('pago no disponible') || normalized.includes('acceso denegado')) {
    return 'Este pago no está disponible para tu cuenta.'
  }
  if (normalized.includes('objeto no encontrado') || normalized.includes('archivo inválido')) {
    return 'El archivo se subió, pero el servidor no pudo validarlo. No se vinculó el comprobante.'
  }
  return 'El archivo se subió, pero no se pudo confirmar su vinculación. Puedes reintentarla; revisa los comprobantes antes de volver a subirlo.'
}
