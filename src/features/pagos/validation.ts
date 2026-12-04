import type { GestionarPagoInput } from './types'

export function validarGestionPago(input: GestionarPagoInput): GestionarPagoInput {
  if (!Number.isInteger(input.pago_id) || input.pago_id <= 0) {
    throw new Error('El pago seleccionado no es válido.')
  }
  if (input.estado !== 'en revisión' && input.estado !== 'realizado') {
    throw new Error('El estado solicitado no está permitido.')
  }
  if (input.estado === 'realizado' && input.metodo !== 'qr' && input.metodo !== 'efectivo') {
    throw new Error('Indica el medio de pago recibido y verificado.')
  }
  const referencia = input.referencia?.trim()
  return {
    pago_id: input.pago_id,
    estado: input.estado,
    ...(input.metodo ? { metodo: input.metodo } : {}),
    ...(referencia ? { referencia } : {}),
  }
}
