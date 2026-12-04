export interface Paciente {
  id: number
  usuario_id: number
  nombres: string
  apellidos: string
  ci: string | null
  telefono: string | null
  fecha_nacimiento: string
  direccion: string | null
}

export interface PacienteOption {
  id: number
  nombre: string
}

export interface PacienteIdentityUpdate {
  nombres: string
  apellidos: string
  ci: string | null
  telefono: string | null
}

export interface PacienteDetailsUpdate {
  fecha_nacimiento: string
  direccion: string | null
}

export interface CrearPacienteInput extends PacienteIdentityUpdate {
  email: string
  fecha_nacimiento: string
  direccion: string | null
}
