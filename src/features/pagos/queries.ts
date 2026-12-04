import { supabase } from '../../lib/supabase/client'
import { parseUserContext } from '../../lib/supabase/database'
import type { Role } from '../../lib/supabase/database'
import { getAdminPacienteOptionsForIds } from '../pacientes/queries'
import type { PacienteOption } from '../pacientes/types'
import type { Comprobante, EstadoPago, Pago } from './types'

interface ComprobanteRow extends Comprobante {
  archivo_uri: string
  pago_id: number
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? value as Record<string, unknown> : null
}

function parseEstado(value: string): EstadoPago {
  const normalized = value.toLowerCase()
  if (normalized === 'pendiente' || normalized === 'realizado') return normalized
  if (normalized === 'en revisión' || normalized === 'en revision') return 'en revisión'
  return 'desconocido'
}

async function requireRole(roles: Role[]): Promise<void> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data: identity, error: identityError } = await supabase.auth.getUser()
  if (identityError || !identity.user) throw new Error('Inicia sesión para consultar pagos.')
  const { data, error } = await supabase.rpc('mi_contexto')
  const context = parseUserContext(data)
  if (error || !context?.usuario_id || !context.rol || !roles.includes(context.rol)) {
    throw new Error('Tu perfil no tiene permiso para consultar pagos.')
  }
}

function parsePago(value: unknown, estados: Map<number, EstadoPago>): Pago | null {
  const row = record(value)
  if (
    !row ||
    typeof row.id !== 'number' || !Number.isInteger(row.id) ||
    typeof row.cita_id !== 'number' || !Number.isInteger(row.cita_id) ||
    (typeof row.monto !== 'string' && typeof row.monto !== 'number') ||
    typeof row.estado !== 'number' || !Number.isInteger(row.estado) ||
    typeof row.registrado_en !== 'string' ||
    (row.metodo !== null && typeof row.metodo !== 'string') ||
    (row.referencia !== null && typeof row.referencia !== 'string') ||
    (row.validado_en !== null && typeof row.validado_en !== 'string') ||
    (row.comprobante !== null && typeof row.comprobante !== 'number') ||
    typeof row.duracion_minutos !== 'number' ||
    (typeof row.tarifa_aplicada !== 'number' && typeof row.tarifa_aplicada !== 'string')
  ) return null
  const monto = String(row.monto)
  const tarifa = String(row.tarifa_aplicada)
  if (![monto, tarifa].every((amount) => /^\d+(?:\.\d{1,2})?$/.test(amount))) return null
  return {
    id: row.id,
    cita_id: row.cita_id,
    monto,
    metodo: row.metodo,
    referencia: row.referencia,
    estado: estados.get(row.estado) ?? 'desconocido',
    registrado_en: row.registrado_en,
    validado_en: row.validado_en,
    comprobante: row.comprobante,
    duracion_minutos: row.duracion_minutos,
    tarifa_aplicada: tarifa,
    cita_inicio: null,
    paciente_nombre: null,
    comprobantes: [],
  }
}

async function getPaymentStates(): Promise<Map<number, EstadoPago>> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const { data, error } = await supabase.from('estados').select('id,estado')
  if (error) throw new Error('No se pudo consultar el catálogo de estados.')
  const states = new Map<number, EstadoPago>()
  for (const value of (data as unknown[] | null) ?? []) {
    const row = record(value)
    if (!row || typeof row.id !== 'number' || typeof row.estado !== 'string') continue
    const state = parseEstado(row.estado)
    if (state !== 'desconocido') states.set(row.id, state)
  }
  return states
}

async function getSignedReceipts(paths: string[]): Promise<Map<string, string>> {
  const client = supabase
  if (!client || paths.length === 0) return new Map()
  const uniquePaths = [...new Set(paths)]
  const signed = await Promise.all(uniquePaths.map(async (path) => {
    const { data, error } = await client.storage.from('comprobantes').createSignedUrl(path, 60)
    if (error || !data?.signedUrl) return null
    return [path, data.signedUrl] as const
  }))
  return new Map(signed.filter((item): item is readonly [string, string] => item !== null))
}

export async function getPagos(
  offset = 0,
  pageSize = 50,
): Promise<{ pagos: Pago[]; hayMas: boolean }> {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  if (!Number.isInteger(offset) || offset < 0 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    throw new Error('La página de pagos solicitada no es válida.')
  }
  const { data: identity, error: identityError } = await supabase.auth.getUser()
  if (identityError || !identity.user) throw new Error('Inicia sesión para consultar pagos.')
  const { data: rawContext, error: contextError } = await supabase.rpc('mi_contexto')
  const context = parseUserContext(rawContext)
  if (
    contextError ||
    !context?.usuario_id ||
    (context.rol !== 'administrador' && context.rol !== 'paciente')
  ) throw new Error('Los pagos no están disponibles para este perfil.')

  const { data, error } = await supabase
    .from('pagos')
    .select('id,cita_id,monto,metodo,referencia,estado,registrado_en,validado_en,comprobante,duracion_minutos,tarifa_aplicada')
    .order('registrado_en', { ascending: false })
    .order('id', { ascending: false })
    .range(offset, offset + pageSize)
  if (error) throw new Error('No se pudieron consultar los pagos.')
  const estados = await getPaymentStates()
  const pagos: Pago[] = []
  for (const value of (data as unknown[] | null) ?? []) {
    const pago = parsePago(value, estados)
    if (!pago) throw new Error('El pago recibido no coincide con el contrato esperado.')
    pagos.push(pago)
  }
  const hayMas = pagos.length > pageSize
  pagos.splice(pageSize)
  if (pagos.length === 0) return { pagos, hayMas: false }

  const citaIds = [...new Set(pagos.map((pago) => pago.cita_id))]
  const { data: citas, error: citasError } = await supabase
    .from('citas')
    .select('id,paciente_id,inicio')
    .in('id', citaIds)
  if (citasError) throw new Error('No se pudo consultar la información de las citas asociadas.')
  const citaInfo = new Map<number, { paciente_id: number; inicio: string }>()
  for (const value of (citas as unknown[] | null) ?? []) {
    const row = record(value)
    if (
      !row || typeof row.id !== 'number' || typeof row.paciente_id !== 'number' ||
      typeof row.inicio !== 'string'
    ) throw new Error('La cita asociada no coincide con el contrato esperado.')
    citaInfo.set(row.id, { paciente_id: row.paciente_id, inicio: row.inicio })
  }
  for (const pago of pagos) pago.cita_inicio = citaInfo.get(pago.cita_id)?.inicio ?? null

  if (context.rol === 'administrador') {
    const pacienteIds = [...new Set([...citaInfo.values()].map((cita) => cita.paciente_id))]
    const pacientes: PacienteOption[] = await getAdminPacienteOptionsForIds(pacienteIds)
    const nombres = new Map(pacientes.map((paciente) => [paciente.id, paciente.nombre]))
    for (const pago of pagos) {
      const pacienteId = citaInfo.get(pago.cita_id)?.paciente_id
      pago.paciente_nombre = pacienteId ? nombres.get(pacienteId) ?? null : null
    }
  }

  const paymentIds = pagos.map((pago) => pago.id)
  const { data: receiptRows, error: receiptsError } = await supabase
    .from('comprobantes')
    .select('id,archivo_uri,creado_en,pago_id')
    .in('pago_id', paymentIds)
    .order('creado_en', { ascending: false })
  if (receiptsError) throw new Error('No se pudo consultar la evidencia asociada a los pagos.')
  const parsedReceipts: ComprobanteRow[] = []
  for (const value of (receiptRows as unknown[] | null) ?? []) {
    const row = record(value)
    if (
      !row || typeof row.id !== 'number' || typeof row.archivo_uri !== 'string' ||
      typeof row.creado_en !== 'string' || typeof row.pago_id !== 'number'
    ) throw new Error('El comprobante recibido no coincide con el contrato esperado.')
    parsedReceipts.push({
      id: row.id,
      archivo_uri: row.archivo_uri,
      creado_en: row.creado_en,
      pago_id: row.pago_id,
      url_firmada: null,
    })
  }
  const signedUrls = await getSignedReceipts(parsedReceipts.map((receipt) => receipt.archivo_uri))
  const receiptByPayment = new Map<number, Comprobante[]>()
  for (const receipt of parsedReceipts) {
    const { pago_id: paymentId, id, creado_en } = receipt
    const comprobante: Comprobante = {
      id,
      creado_en,
      url_firmada: signedUrls.get(receipt.archivo_uri) ?? null,
    }
    const list = receiptByPayment.get(paymentId) ?? []
    list.push(comprobante)
    receiptByPayment.set(paymentId, list)
  }
  for (const pago of pagos) pago.comprobantes = receiptByPayment.get(pago.id) ?? []
  return { pagos, hayMas }
}
