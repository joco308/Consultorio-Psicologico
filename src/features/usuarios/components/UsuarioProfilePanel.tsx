'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../../../components/ui/Button'
import { getOwnUsuarioProfile } from '../queries'
import { updateOwnUsuarioProfile } from '../actions'
import type { UsuarioProfile } from '../types'

export function UsuarioProfilePanel({
  email,
  onBack,
}: {
  email: string
  onBack: () => void
}) {
  const [profile, setProfile] = useState<UsuarioProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ text: string; success?: boolean } | null>(null)

  useEffect(() => {
    let active = true
    void getOwnUsuarioProfile()
      .then((data) => { if (active) setProfile(data) })
      .catch((error: unknown) => {
        if (active) setMessage({
          text: error instanceof Error ? error.message : 'No se pudo cargar el perfil.',
        })
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setSaving(true)
    setMessage(null)
    try {
      await updateOwnUsuarioProfile({
        nombres: String(form.get('nombres') ?? ''),
        apellidos: String(form.get('apellidos') ?? ''),
        telefono: String(form.get('telefono') ?? '') || null,
      })
      setProfile(await getOwnUsuarioProfile())
      setMessage({ text: 'Perfil actualizado.', success: true })
    } catch (error) {
      setMessage({
        text: error instanceof Error ? error.message : 'No se pudieron guardar los cambios.',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="profile-page">
      <div className="profile-heading">
        <div>
          <div className="eyebrow">Cuenta</div>
          <h1>Mi perfil</h1>
          <p>Consulta y actualiza tus datos de contacto.</p>
        </div>
        <Button variant="quiet" type="button" onClick={onBack}>Volver</Button>
      </div>
      {loading && <p role="status">Cargando perfil…</p>}
      {!loading && profile && (
        <form className="profile-card" onSubmit={submit}>
          <div className="field">
            <label htmlFor="profile-email">Correo electrónico</label>
            <input id="profile-email" value={email} readOnly />
            <small>El correo se administra mediante Supabase Auth.</small>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="profile-nombres">Nombres</label>
              <input id="profile-nombres" name="nombres" required maxLength={100} defaultValue={profile.nombres} />
            </div>
            <div className="field">
              <label htmlFor="profile-apellidos">Apellidos</label>
              <input id="profile-apellidos" name="apellidos" required maxLength={100} defaultValue={profile.apellidos} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="profile-telefono">Teléfono</label>
            <input id="profile-telefono" name="telefono" type="tel" maxLength={20} defaultValue={profile.telefono ?? ''} />
          </div>
          {message && (
            <div className={`alert ${message.success ? 'alert-success' : ''}`} role="status">
              {message.text}
            </div>
          )}
          <Button type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar cambios'}</Button>
        </form>
      )}
      {!loading && !profile && message && <div className="alert" role="alert">{message.text}</div>}
    </section>
  )
}
