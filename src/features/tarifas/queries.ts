import { supabase } from '../../lib/supabase/client'
import { parseUserContext } from '../../lib/supabase/database'
import type { Role } from '../../lib/supabase/database'
import type { Tarifa } from './types'

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? value as Record<string, unknown> : null
}

async function requireRole(roles: Role[]): Promise<void> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data: identity, error: identityError } = await supabase.auth.getUser()
  if (identityError || !identity.user) throw new Error('Inicia sesión para consultar la tarifa.')
  const { data, error } = await supabase.rpc('mi_contexto')
  const context = parseUserContext(data)
  if (error || !context?.usuario_id || !context.rol || !roles.includes(context.rol)) {
    throw new Error('Tu perfil no tiene permiso para consultar esta tarifa.')
  }
}

export async function getTarifaVigente(): Promise<Tarifa | null> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  await requireRole(['administrador', 'paciente'])
  const { data, error } = await supabase
    .from('tarifas')
    .select('id,monto,actualizado_en')
    .eq('id', 1)
    .maybeSingle()
  if (error) throw new Error('No se pudo consultar la tarifa vigente.')
  if (!data) return null
  const row = record(data as unknown)
  if (
    !row ||
    row.id !== 1 ||
    (typeof row.monto !== 'string' && typeof row.monto !== 'number') ||
    typeof row.actualizado_en !== 'string'
  ) throw new Error('La tarifa recibida no coincide con el contrato esperado.')
  const monto = String(row.monto)
  if (!/^\d+(?:\.\d{1,2})?$/.test(monto) || !Number.isFinite(Number(monto)) || Number(monto) <= 0) {
    return null
  }
  return { id: 1, monto, actualizado_en: row.actualizado_en }
}
