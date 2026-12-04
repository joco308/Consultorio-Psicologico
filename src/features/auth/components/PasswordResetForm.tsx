'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '../../../components/ui/Button'
import { Field } from '../../../components/ui/Field'
import { updatePassword } from '../service'

export function PasswordResetForm({ onComplete }: { onComplete: () => void }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const form = new FormData(event.currentTarget)
    const password = String(form.get('new-password') ?? '')
    if (password !== String(form.get('confirm-password') ?? '')) {
      setError('Las contraseñas no coinciden.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await updatePassword(password)
      onComplete()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo cambiar la contraseña.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="loading-page">
      <section className="auth-card profile-card">
        <h1>Establecer contraseña</h1>
        <p className="auth-subtitle">Elige una contraseña para acceder a tu cuenta.</p>
        <form onSubmit={submit}>
          <Field label="Nueva contraseña" name="new-password" type="password" autoComplete="new-password" required />
          <Field label="Confirmar contraseña" name="confirm-password" type="password" autoComplete="new-password" required />
          {error && <div className="alert" role="alert">{error}</div>}
          <Button type="submit" className="button-full" disabled={saving}>{saving ? 'Guardando…' : 'Guardar contraseña'}</Button>
        </form>
      </section>
    </main>
  )
}
