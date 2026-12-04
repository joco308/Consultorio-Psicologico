export type EstadoPago = 'pendiente' | 'en revisión' | 'realizado' | 'desconocido'

export interface Pago {
  id: number
  cita_id: number
  monto: string
  metodo: string | null
  referencia: string | null
  estado: EstadoPago
  registrado_en: string
  validado_en: string | null
  comprobante: number | null
  duracion_minutos: number
  tarifa_aplicada: string
  cita_inicio: string | null
  paciente_nombre: string | null
  comprobantes: Comprobante[]
}

export interface Comprobante {
  id: number
  creado_en: string
  url_firmada: string | null
}

export interface GestionarPagoInput {
  pago_id: number
  estado: 'en revisión' | 'realizado'
  metodo?: 'qr' | 'efectivo'
  referencia?: string
}
