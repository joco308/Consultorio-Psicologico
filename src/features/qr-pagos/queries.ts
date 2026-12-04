import { supabase } from '../../lib/supabase/client'
import { parseUserContext } from '../../lib/supabase/database'
import type { Role } from '../../lib/supabase/database'
import type { QrPage, QrPago } from './types'

const PAGE_SIZE = 50

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? value as Record<string, unknown> : null
}

async function requireRole(roles: Role[]): Promise<void> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data: identity, error: identityError } = await supabase.auth.getUser()
  if (identityError || !identity.user) throw new Error('Inicia sesión para consultar el QR.')
  const { data, error } = await supabase.rpc('mi_contexto')
  const context = parseUserContext(data)
  if (error || !context?.usuario_id || !context.rol || !roles.includes(context.rol)) {
    throw new Error('Tu perfil no tiene permiso para consultar el QR.')
  }
}

function parseQr(value: unknown): Omit<QrPago, 'imagen_firmada'> & { imagen_uri: string } | null {
  const row = record(value)
  if (
    !row ||
    typeof row.id !== 'number' || !Number.isInteger(row.id) ||
    typeof row.nombre !== 'string' ||
    (row.descripcion !== null && typeof row.descripcion !== 'string') ||
    typeof row.imagen_uri !== 'string' ||
    typeof row.activo !== 'boolean' ||
    typeof row.creado_en !== 'string'
  ) return null
  return {
    id: row.id,
    nombre: row.nombre,
    descripcion: row.descripcion,
    imagen_uri: row.imagen_uri,
    activo: row.activo,
    creado_en: row.creado_en,
  }
}

async function toQrDto(rows: unknown[]): Promise<QrPago[]> {
  const client = supabase
  if (!client) throw new Error('La conexión con Supabase no está configurada.')
  const parsed = rows.map(parseQr)
  if (parsed.some((row) => row === null)) {
    throw new Error('La información del QR no coincide con el contrato esperado.')
  }
  const validRows = parsed.filter((row): row is NonNullable<typeof row> => row !== null)
  const entries = await Promise.all(validRows.map(async (row) => {
    const { data, error } = await client.storage.from('qr-pagos').createSignedUrl(row.imagen_uri, 60)
    return {
      id: row.id,
      nombre: row.nombre,
      descripcion: row.descripcion,
      activo: row.activo,
      creado_en: row.creado_en,
      imagen_firmada: error ? null : data?.signedUrl ?? null,
    }
  }))
  return entries
}

export async function getQrVigente(): Promise<QrPago | null> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  await requireRole(['paciente'])
  const { data, error } = await supabase
    .from('qr_pagos')
    .select('id,nombre,descripcion,imagen_uri,activo,creado_en')
    .eq('activo', true)
    .maybeSingle()
  if (error) throw new Error('No se pudo consultar el QR vigente.')
  if (!data) return null
  const [qr] = await toQrDto([data as unknown])
  return qr ?? null
}

export async function getHistorialQr(offset = 0): Promise<QrPage> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  await requireRole(['administrador'])
  if (!Number.isInteger(offset) || offset < 0) throw new Error('La página de QR solicitada no es válida.')
  const { data, error } = await supabase
    .from('qr_pagos')
    .select('id,nombre,descripcion,imagen_uri,activo,creado_en')
    .order('creado_en', { ascending: false })
    .order('id', { ascending: false })
    .range(offset, offset + PAGE_SIZE)
  if (error) throw new Error('No se pudo consultar el historial de QR.')
  const qrs = await toQrDto((data as unknown[] | null) ?? [])
  const hayMas = qrs.length > PAGE_SIZE
  qrs.splice(PAGE_SIZE)
  return { qrs, hayMas }
}
