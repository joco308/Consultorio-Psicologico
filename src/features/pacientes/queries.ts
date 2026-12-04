import { supabase } from '../../lib/supabase/client'
import { parseUserContext } from '../../lib/supabase/database'
import type { Paciente, PacienteOption } from './types'

type PacienteRow = {
  id: number
  usuario_id: number
  fecha_nacimiento: string
  direccion: string | null
}

type UsuarioRow = {
  id: number
  nombres: string
  apellidos: string
  ci: string | null
  telefono: string | null
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? value as Record<string, unknown> : null
}

function parsePaciente(value: unknown): PacienteRow | null {
  const row = record(value)
  if (
    !row ||
    typeof row.id !== 'number' || !Number.isInteger(row.id) ||
    typeof row.usuario_id !== 'number' || !Number.isInteger(row.usuario_id) ||
    typeof row.fecha_nacimiento !== 'string' ||
    (row.direccion !== null && typeof row.direccion !== 'string')
  ) return null
  return {
    id: row.id,
    usuario_id: row.usuario_id,
    fecha_nacimiento: row.fecha_nacimiento,
    direccion: row.direccion,
  }
}

function parseUsuario(value: unknown): UsuarioRow | null {
  const row = record(value)
  if (
    !row ||
    typeof row.id !== 'number' || !Number.isInteger(row.id) ||
    typeof row.nombres !== 'string' ||
    typeof row.apellidos !== 'string' ||
    (row.ci !== null && typeof row.ci !== 'string') ||
    (row.telefono !== null && typeof row.telefono !== 'string')
  ) return null
  return {
    id: row.id,
    nombres: row.nombres,
    apellidos: row.apellidos,
    ci: row.ci,
    telefono: row.telefono,
  }
}

async function getContext() {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data: identity, error: identityError } = await supabase.auth.getUser()
  if (identityError || !identity.user) throw new Error('Tu sesión ya no es válida.')
  const { data, error } = await supabase.rpc('mi_contexto')
  const context = parseUserContext(data)
  if (error || !context?.usuario_id) throw new Error('No se encontró un perfil activo.')
  return context
}

async function fetchUsers(rows: PacienteRow[]): Promise<Paciente[]> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  if (rows.length === 0) return []
  const { data, error } = await supabase
    .from('usuarios')
    .select('id,nombres,apellidos,ci,telefono')
    .in('id', rows.map((row) => row.usuario_id))
  if (error) throw new Error('No se pudo consultar la información del paciente.')
  const users = new Map<number, UsuarioRow>()
  for (const value of (data as unknown[] | null) ?? []) {
    const user = parseUsuario(value)
    if (!user) throw new Error('El perfil recibido no coincide con el contrato esperado.')
    users.set(user.id, user)
  }
  return rows.map((row) => {
    const user = users.get(row.usuario_id)
    if (!user) throw new Error('El perfil del paciente no está disponible.')
    return { ...row, ...user }
  })
}

export async function getOwnPaciente(): Promise<Paciente> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const context = await getContext()
  if (context.rol !== 'paciente' || !context.paciente_id) {
    throw new Error('Esta cuenta no tiene un perfil de paciente.')
  }
  const { data, error } = await supabase
    .from('pacientes')
    .select('id,usuario_id,fecha_nacimiento,direccion')
    .eq('id', context.paciente_id)
    .maybeSingle()
  if (error) throw new Error('No se pudo consultar tu información.')
  const row = parsePaciente(data as unknown)
  if (!row) throw new Error('No se encontró el perfil del paciente.')
  const [patient] = await fetchUsers([row])
  if (!patient) throw new Error('No se encontró el perfil del paciente.')
  return patient
}

export async function getPacientesAdministrativos(): Promise<Paciente[]> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const context = await getContext()
  if (context.rol !== 'administrador') throw new Error('Acceso no autorizado.')

  const { data, error } = await supabase
    .from('pacientes')
    .select('id,usuario_id,fecha_nacimiento,direccion')
    .order('id', { ascending: true })
  if (error) throw new Error('No se pudo consultar la lista de pacientes.')

  const rows = (data as unknown[] | null) ?? []
  const parsedRows: PacienteRow[] = []
  for (const value of rows) {
    const row = parsePaciente(value)
    if (!row) throw new Error('La información recibida no coincide con el contrato esperado.')
    parsedRows.push(row)
  }
  return fetchUsers(parsedRows)
}

async function getPacienteOptionsByIds(ids?: number[]): Promise<PacienteOption[]> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const context = await getContext()
  if (context.rol !== 'administrador') throw new Error('Acceso no autorizado.')
  let query = supabase.from('pacientes').select('id,usuario_id')
  if (ids) {
    if (ids.length === 0) return []
    query = query.in('id', ids)
  }
  const { data, error } = await query.order('id', { ascending: true })
  if (error) throw new Error('No se pudo consultar la lista de pacientes.')

  const links: { id: number; usuario_id: number }[] = []
  for (const value of (data as unknown[] | null) ?? []) {
    const row = record(value)
    if (
      !row ||
      typeof row.id !== 'number' || !Number.isInteger(row.id) ||
      typeof row.usuario_id !== 'number' || !Number.isInteger(row.usuario_id)
    ) throw new Error('La información del paciente no coincide con el contrato esperado.')
    links.push({ id: row.id, usuario_id: row.usuario_id })
  }
  if (links.length === 0) return []

  const { data: users, error: usersError } = await supabase
    .from('usuarios')
    .select('id,nombres,apellidos')
    .in('id', links.map((link) => link.usuario_id))
  if (usersError) throw new Error('No se pudo consultar la identificación de los pacientes.')
  const names = new Map<number, string>()
  for (const value of (users as unknown[] | null) ?? []) {
    const row = record(value)
    if (
      !row ||
      typeof row.id !== 'number' ||
      typeof row.nombres !== 'string' ||
      typeof row.apellidos !== 'string'
    ) throw new Error('El nombre del paciente no coincide con el contrato esperado.')
    names.set(row.id, `${row.nombres} ${row.apellidos}`)
  }
  return links.map(({ id, usuario_id }) => {
    const nombre = names.get(usuario_id)
    if (!nombre) throw new Error('No se encontró el perfil de un paciente.')
    return { id, nombre }
  })
}

export function getAdminPacienteOptions(): Promise<PacienteOption[]> {
  return getPacienteOptionsByIds()
}

export function getAdminPacienteOptionsForIds(ids: number[]): Promise<PacienteOption[]> {
  return getPacienteOptionsByIds(ids)
}
