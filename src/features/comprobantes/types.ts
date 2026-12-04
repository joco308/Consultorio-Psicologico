export interface AdjuntarComprobanteInput {
  pago_id: number
  archivo_uri: string
}

export type MimeComprobante = 'image/jpeg' | 'image/png' | 'application/pdf'
