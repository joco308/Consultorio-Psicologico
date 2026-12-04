import { supabase } from '../../lib/supabase/client'
import { parseUserContext } from '../../lib/supabase/database'
import type { HistorialClinico } from './types'

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? value as Record<string, unknown> : null
}

function parseHistorial(value: unknown): HistorialClinico | null {
  const row = record(value)
  if (
    !row ||
    typeof row.id !== 'number' || !Number.isInteger(row.id) ||
    typeof row.paciente_id !== 'number' || !Number.isInteger(row.paciente_id) ||
    typeof row.creado_por !== 'number' || !Number.isInteger(row.creado_por) ||
    (row.antecedentes !== null && typeof row.antecedentes !== 'string') ||
    typeof row.creado_en !== 'string'
  ) return null
  return {
    id: row.id,
    paciente_id: row.paciente_id,
    creado_por: row.creado_por,
    antecedentes: row.antecedentes,
    creado_en: row.creado_en,
  }
}

async function requireRole(role: 'psicologo' | 'paciente'): Promise<void> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data: identity, error: identityError } = await supabase.auth.getUser()
  if (identityError || !identity.user) throw new Error('Tu sesión ya no es válida.')
  const { data, error } = await supabase.rpc('mi_contexto')
  const context = parseUserContext(data)
  if (error || context?.rol !== role || !context.usuario_id) {
    throw new Error('Esta información no está disponible para tu cuenta.')
  }
}

/**
 * La RLS solo devuelve historiales cuando existe una relación clínica concedida.
 * No se obtiene ni se crea dicha relación desde el cliente (PD-01).
 */
export async function getMisHistorialesClinicos(): Promise<HistorialClinico[]> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  await requireRole('psicologo')
  const { data, error } = await supabase
    .from('historiales_clinicos')
    .select('id,paciente_id,creado_por,antecedentes,creado_en')
    .order('creado_en', { ascending: false })
    .order('id', { ascending: false })
  if (error) throw new Error('No se pudieron consultar los historiales autorizados.')
  const rows = ((data as unknown[] | null) ?? []).map(parseHistorial)
  if (rows.some((row) => row === null)) {
    throw new Error('Los datos clínicos recibidos no coinciden con el contrato esperado.')
  }
  return rows.filter((row): row is HistorialClinico => row !== null)
}
