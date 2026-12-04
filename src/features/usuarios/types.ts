export interface UsuarioProfile {
  id: number
  nombres: string
  apellidos: string
  telefono: string | null
}

export interface UsuarioProfileUpdate {
  nombres: string
  apellidos: string
  telefono: string | null
}
