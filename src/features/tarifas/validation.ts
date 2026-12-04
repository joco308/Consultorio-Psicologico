import type { ConfigurarTarifaInput } from './types'

export function validarTarifa(input: ConfigurarTarifaInput): ConfigurarTarifaInput {
  const monto = input.monto.trim()
  if (!/^\d+(?:\.\d{1,2})?$/.test(monto)) {
    throw new Error('Ingresa un monto con máximo dos decimales.')
  }
  const amount = Number(monto)
  if (!Number.isFinite(amount) || amount <= 0 || amount >= 10_000_000_000) {
    throw new Error('La tarifa debe ser mayor que cero y estar dentro del rango permitido.')
  }
  return { monto: amount.toFixed(2) }
}
