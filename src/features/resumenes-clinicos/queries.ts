import { supabase } from '../../lib/supabase/client'
import { parseUserContext } from '../../lib/supabase/database'

export interface ResumenClinico {
  id: number
  contenido: string
  actualizado_en: string
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? value as Record<string, unknown> : null
}

export async function getMisResumenesClinicos(): Promise<ResumenClinico[]> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data: identity, error: identityError } = await supabase.auth.getUser()
  if (identityError || !identity.user) throw new Error('Tu sesión ya no es válida.')
  const { data: contextData, error: contextError } = await supabase.rpc('mi_contexto')
  const context = parseUserContext(contextData)
  if (contextError || context?.rol !== 'paciente' || !context.usuario_id) {
    throw new Error('Los resúmenes clínicos solo están disponibles para el paciente titular.')
  }
  const { data, error } = await supabase
    .from('resumenes_clinicos')
    .select('id,contenido,actualizado_en')
    .eq('publicado', true)
    .order('actualizado_en', { ascending: false })
    .order('id', { ascending: false })
  if (error) throw new Error('No se pudieron consultar los resúmenes autorizados.')
  const rows = ((data as unknown[] | null) ?? []).map((value) => {
    const row = record(value)
    if (
      !row ||
      typeof row.id !== 'number' || !Number.isInteger(row.id) ||
      typeof row.contenido !== 'string' ||
      typeof row.actualizado_en !== 'string'
    ) return null
    return { id: row.id, contenido: row.contenido, actualizado_en: row.actualizado_en }
  })
  if (rows.some((row) => row === null)) {
    throw new Error('Los datos del resumen no coinciden con el contrato esperado.')
  }
  return rows.filter((row): row is ResumenClinico => row !== null)
}
