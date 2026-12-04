export interface QrPago {
  id: number
  nombre: string
  descripcion: string | null
  activo: boolean
  creado_en: string
  imagen_firmada: string | null
}

export interface QrPage {
  qrs: QrPago[]
  hayMas: boolean
}

export interface RegistrarQrInput {
  archivo_uri: string
  nombre?: string
  descripcion?: string
}
