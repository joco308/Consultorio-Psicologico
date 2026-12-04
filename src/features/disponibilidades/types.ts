export interface HorarioDisponible {
  disponibilidad_id: number
  inicio: string
  fin: string
}

export interface Disponibilidad {
  id: number
  psicologo_id: number
  inicio: string
  fin: string
  habilitada: boolean
}

export interface DateRange {
  desde: string
  hasta: string
}

export interface SaveAvailabilityInput {
  id: number | null
  psicologo_id: number
  inicio: string
  fin: string
  habilitada: boolean
}
