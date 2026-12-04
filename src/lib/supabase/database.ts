export type Role = 'administrador' | 'psicologo' | 'paciente'

export interface UserContext {
  usuario_id: number | null
  rol: Role | null
  paciente_id: number | null
  psicologo_id: number | null
}

export function parseUserContext(value: unknown): UserContext | null {
  if (!value || typeof value !== 'object') return null
  const context = value as Record<string, unknown>
  const role = typeof context.rol === 'string' ? context.rol.toLowerCase() : null
  if (role !== 'administrador' && role !== 'psicologo' && role !== 'paciente') {
    return null
  }
  return {
    usuario_id: typeof context.usuario_id === 'number' ? context.usuario_id : null,
    rol: role,
    paciente_id: typeof context.paciente_id === 'number' ? context.paciente_id : null,
    psicologo_id: typeof context.psicologo_id === 'number' ? context.psicologo_id : null,
  }
}
