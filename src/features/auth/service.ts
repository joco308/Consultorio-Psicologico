import type { Session } from '@supabase/supabase-js'
import { parseUserContext, type UserContext } from '../../lib/supabase/database'
import { supabase } from '../../lib/supabase/client'
import type { PatientRegistration } from './types'

export async function verifySession(session: Session): Promise<UserContext | null> {
  if (!supabase) return null
  const { data: identity, error: identityError } = await supabase.auth.getUser(session.access_token)
  if (identityError || !identity.user) return null
  const { data, error } = await supabase.rpc('mi_contexto')
  if (error) throw new Error('No se pudo verificar el perfil de la cuenta.')
  const context = parseUserContext(data)
  if (!context) throw new Error('No se encontró un perfil activo con un rol habilitado.')
  return context
}

export async function signIn(email: string, password: string): Promise<Session> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error || !data.session) throw new Error('No se pudo iniciar sesión. Verifica tus datos o confirma tu correo.')
  await verifySession(data.session)
  return data.session
}

export async function registerPatient(input: PatientRegistration): Promise<Session | null> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      emailRedirectTo: new URL('/', window.location.origin).toString(),
      data: {
        nombres: input.nombres,
        apellidos: input.apellidos,
        ci: input.ci,
        telefono: input.telefono,
        fecha_nacimiento: input.fecha_nacimiento,
        direccion: input.direccion,
      },
    },
  })
  if (error) throw new Error('No se pudo crear la cuenta. Revisa los datos y vuelve a intentarlo.')
  return data.session
}

export async function signOut(): Promise<void> {
  if (!supabase) return
  const { error } = await supabase.auth.signOut()
  if (error) throw new Error('No se pudo cerrar la sesión. Inténtalo nuevamente.')
}

export async function requestPasswordReset(email: string): Promise<void> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const redirectTo = new URL('/', window.location.origin).toString()
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
  if (error) throw new Error('No se pudo solicitar la recuperación. Inténtalo de nuevo.')
}

export async function updatePassword(password: string): Promise<void> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data, error: identityError } = await supabase.auth.getUser()
  if (identityError || !data.user) throw new Error('El enlace ya no es válido. Solicita uno nuevo.')
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw new Error('No se pudo cambiar la contraseña. Verifica los requisitos de seguridad e inténtalo nuevamente.')
}

export function friendlyAuthError(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}
