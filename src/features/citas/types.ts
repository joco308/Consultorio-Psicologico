export type EstadoCita = 'pendiente' | 'confirmada' | 'cancelada' | 'realizada' | 'desconocido'

export interface Cita {
  id: number
  paciente_id: number
  disponibilidad_id: number | null
  psicologo_id: number
  inicio: string
  fin: string
  estado: EstadoCita
  paciente_nombre: string | null
}

export interface CitaRange {
  desde: string
  hasta: string
}

export interface AgendarCitaInput {
  paciente_id?: number
  disponibilidad_id: number
  inicio: string
  tarifa_esperada: string
}
