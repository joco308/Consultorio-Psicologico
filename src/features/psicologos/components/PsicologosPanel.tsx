'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../../../components/ui/Button'
import type { Role } from '../../../lib/supabase/database'
import { updateOwnEspecialidad } from '../actions'
import { getDirectorioPsicologos, getOwnPsicologoProfile } from '../queries'
import type { PsicologoDirectoryEntry } from '../types'

export function PsicologosPanel({ role }: { role: Role }) {
  const [entries, setEntries] = useState<PsicologoDirectoryEntry[]>([])
  const [specialty, setSpecialty] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ text: string; success?: boolean } | null>(null)

  useEffect(() => {
    let active = true
    const load = async () => {
      const directory = await getDirectorioPsicologos()
      let currentSpecialty = ''
      if (role === 'psicologo') {
        const profile = await getOwnPsicologoProfile()
        currentSpecialty = profile.especialidad ?? ''
      }
      if (active) {
        setEntries(directory)
        setSpecialty(currentSpecialty)
      }
    }
    void load()
      .catch((error: unknown) => {
        if (active) setMessage({ text: error instanceof Error ? error.message : 'No se pudo cargar el directorio.' })
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [role])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setMessage(null)
    try {
      await updateOwnEspecialidad(specialty)
      setMessage({ text: 'Especialidad actualizada.', success: true })
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : 'No se pudo guardar la especialidad.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="feature-page">
      <div className="profile-heading">
        <div>
          <div className="eyebrow">Equipo profesional</div>
          <h1>{role === 'psicologo' ? 'Psicólogos y mi perfil' : 'Directorio de psicólogos'}</h1>
          <p>Profesionales activos del consultorio.</p>
        </div>
      </div>
      {message && <div className={`alert ${message.success ? 'alert-success' : ''}`} role="status">{message.text}</div>}
      {role === 'psicologo' && !loading && (
        <form className="profile-card specialty-card" onSubmit={submit}>
          <h2>Mi especialidad</h2>
          <p>Este campo es editable por el psicólogo titular según el permiso de perfil.</p>
          <div className="field">
            <label htmlFor="psicologo-especialidad">Especialidad</label>
            <input
              id="psicologo-especialidad"
              value={specialty}
              onChange={(event) => setSpecialty(event.target.value)}
              maxLength={150}
              placeholder="Escribe tu especialidad"
            />
          </div>
          <Button type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar especialidad'}</Button>
        </form>
      )}
      {loading && <p role="status">Cargando directorio…</p>}
      {!loading && entries.length === 0 && !message?.text && (
        <div className="empty-state">No hay profesionales activos disponibles.</div>
      )}
      {!loading && entries.length > 0 && (
        <div className="psychologist-grid">
          {entries.map((entry) => (
            <article className="psychologist-card" key={entry.id}>
              <div className="avatar" aria-hidden="true">{entry.nombres.slice(0, 1).toUpperCase()}</div>
              <div>
                <h2>{entry.nombres} {entry.apellidos}</h2>
                <p>{entry.especialidad || 'Especialidad no especificada'}</p>
                <span className="status-label">Profesional activo</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
