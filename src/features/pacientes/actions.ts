import { supabase } from '../../lib/supabase/client'
import { parseUserContext } from '../../lib/supabase/database'
import type {
  CrearPacienteInput,
  PacienteDetailsUpdate,
  PacienteIdentityUpdate,
} from './types'

function getClient() {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  return supabase
}

function localDate(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/La_Paz',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const get = (type: string) => parts.find((part) => part.type === type)?.value
  return `${get('year')}-${get('month')}-${get('day')}`
}

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value > localDate()) return false
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

async function requireActor(roles: string[]) {
  const client = getClient()
  const { data: identity, error: identityError } = await client.auth.getUser()
  if (identityError || !identity.user) throw new Error('Tu sesión ya no es válida.')
  const { data, error } = await client.rpc('mi_contexto')
  const context = parseUserContext(data)
  if (error || !context?.usuario_id || !context.rol || !roles.includes(context.rol)) {
    throw new Error('No tienes permiso para realizar esta operación.')
  }
  return context
}

function validateIdentity(input: PacienteIdentityUpdate): PacienteIdentityUpdate {
  const nombres = input.nombres.trim()
  const apellidos = input.apellidos.trim()
  const ci = input.ci?.trim() || null
  const telefono = input.telefono?.trim() || null
  if (!nombres || nombres.length > 100) throw new Error('Nombres es obligatorio (máximo 100 caracteres).')
  if (!apellidos || apellidos.length > 100) throw new Error('Apellidos es obligatorio (máximo 100 caracteres).')
  if (ci && ci.length > 30) throw new Error('El documento admite hasta 30 caracteres.')
  if (telefono && telefono.length > 20) throw new Error('El teléfono admite hasta 20 caracteres.')
  return { nombres, apellidos, ci, telefono }
}

function validateDetails(input: PacienteDetailsUpdate): PacienteDetailsUpdate {
  if (!validDate(input.fecha_nacimiento)) {
    throw new Error('La fecha de nacimiento no es válida o es futura.')
  }
  return {
    fecha_nacimiento: input.fecha_nacimiento,
    direccion: input.direccion?.trim() || null,
  }
}

export async function updatePacienteIdentity(
  paciente: { id: number; usuario_id: number },
  input: PacienteIdentityUpdate,
): Promise<void> {
  const client = getClient()
  const context = await requireActor(['administrador', 'paciente'])
  if (context.rol === 'paciente' && context.paciente_id !== paciente.id) {
    throw new Error('Solo puedes actualizar tu propia información.')
  }
  const values = validateIdentity(input)
  const { data, error } = await client
    .from('usuarios')
    .update(values)
    .eq('id', paciente.usuario_id)
    .select('id')
    .maybeSingle()
  if (error || !data) throw new Error('No se pudieron guardar los datos de identificación y contacto.')
}

export async function updatePacienteDetails(
  pacienteId: number,
  input: PacienteDetailsUpdate,
): Promise<void> {
  const client = getClient()
  const context = await requireActor(['administrador', 'paciente'])
  if (context.rol === 'paciente' && context.paciente_id !== pacienteId) {
    throw new Error('Solo puedes actualizar tu propia información.')
  }
  const values = validateDetails(input)
  const { data, error } = await client
    .from('pacientes')
    .update(values)
    .eq('id', pacienteId)
    .select('id')
    .maybeSingle()
  if (error || !data) throw new Error('No se pudieron guardar los datos personales.')
}

export async function invitarPaciente(input: CrearPacienteInput): Promise<string> {
  await requireActor(['administrador'])
  const client = getClient()
  const values = validateIdentity(input)
  const email = input.email.trim()
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Ingresa un correo electrónico válido.')
  }
  if (!validDate(input.fecha_nacimiento)) {
    throw new Error('La fecha de nacimiento no es válida o es futura.')
  }

  const { data, error } = await client.functions.invoke('crear-paciente', {
    body: {
      email,
      nombres: values.nombres,
      apellidos: values.apellidos,
      fecha_nacimiento: input.fecha_nacimiento,
      ci: values.ci,
      telefono: values.telefono,
      direccion: input.direccion?.trim() || null,
    },
  })
  if (error || !data || data.ok !== true) {
    throw new Error(typeof data?.message === 'string'
      ? data.message
      : 'No se pudo crear la invitación. Verifica la configuración de la función.')
  }
  return typeof data.message === 'string'
    ? data.message
    : 'Invitación enviada. El paciente debe continuar desde su correo.'
}
