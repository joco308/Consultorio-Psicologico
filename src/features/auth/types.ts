import type { Session, User } from '@supabase/supabase-js'
import type { UserContext } from '../../lib/supabase/database'

export interface AuthState {
  session: Session | null
  user: User | null
  context: UserContext | null
  loading: boolean
}

export interface PatientRegistration {
  email: string
  password: string
  nombres: string
  apellidos: string
  ci: string | null
  telefono: string | null
  fecha_nacimiento: string
  direccion: string | null
}

export type AuthResult<T> =
  | { ok: true; data: T }
  | { ok: false; message: string }
