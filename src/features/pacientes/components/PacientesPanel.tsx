'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../../../components/ui/Button'
import type { Role } from '../../../lib/supabase/database'
import { invitarPaciente, updatePacienteDetails, updatePacienteIdentity } from '../actions'
import { getOwnPaciente, getPacientesAdministrativos } from '../queries'
import type { Paciente } from '../types'

export function PacientesPanel({ role }: { role: Role }) {
  const [patients, setPatients] = useState<Paciente[]>([])
  const [selected, setSelected] = useState<Paciente | null>(null)
  const [loading, setLoading] = useState(true)
  const [showInvite, setShowInvite] = useState(false)
  const [error, setError] = useState('')
  const [inviteNotice, setInviteNotice] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let active = true
    const query = role === 'administrador' ? getPacientesAdministrativos() : getOwnPaciente().then((patient) => [patient])
    void query
      .then((result) => { if (active) { setPatients(result); setError('') } })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'No se pudo cargar la información.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [role, refresh])
  const currentPatient = selected ?? patients[0]

  return (
    <section className="feature-page">
      <div className="profile-heading">
        <div>
          <div className="eyebrow">{role === 'administrador' ? 'Administración' : 'Cuenta'}</div>
          <h1>{role === 'administrador' ? 'Pacientes' : 'Mi información'}</h1>
          <p>{role === 'administrador' ? 'Consulta y actualiza los datos administrativos de pacientes.' : 'Mantén actualizados tus datos personales.'}</p>
        </div>
      {role === 'administrador' && (
        <Button type="button" onClick={() => { setShowInvite((value) => !value); setSelected(null) }}>
            {showInvite ? 'Cerrar' : 'Invitar paciente'}
          </Button>
        )}
      </div>

      {showInvite && role === 'administrador' && (
        <InvitePatientForm
          onComplete={(message) => {
            setShowInvite(false)
            setInviteNotice(message)
            setRefresh((value) => value + 1)
          }}
          onCancel={() => setShowInvite(false)}
        />
      )}

      {inviteNotice && <div className="alert alert-success" role="status">{inviteNotice}</div>}
      {error && <div className="alert" role="alert">{error}</div>}
      {loading && <p role="status">Cargando información…</p>}
      {!loading && !error && role === 'administrador' && patients.length === 0 && (
        <div className="empty-state">Todavía no hay pacientes disponibles.</div>
      )}

      {!loading && !error && role === 'administrador' && !selected && !showInvite && (
        <div className="patient-list">
          {patients.map((patient) => (
            <article className="patient-row" key={patient.id}>
              <div className="avatar" aria-hidden="true">{patient.nombres.slice(0, 1).toUpperCase()}</div>
              <div className="patient-row-data">
                <strong>{patient.nombres} {patient.apellidos}</strong>
                <span>{patient.ci ? `CI ${patient.ci}` : 'Documento no registrado'} · {patient.telefono ?? 'Sin teléfono'}</span>
              </div>
              <Button type="button" variant="quiet" onClick={() => setSelected(patient)}>Editar</Button>
            </article>
          ))}
        </div>
      )}

      {!loading && !error && currentPatient && (role === 'paciente' || selected) && (
        <PatientEditor
          key={currentPatient.id}
          patient={currentPatient}
          onBack={role === 'administrador' ? () => setSelected(null) : undefined}
        />
      )}

      {role === 'administrador' && (
        <p className="policy-note">
          La desactivación de cuentas está temporalmente bloqueada mientras se define la regla de negocio PD-03.
        </p>
      )}
    </section>
  )
}

function PatientEditor({
  patient,
  onBack,
}: {
  patient: Paciente
  onBack?: () => void
}) {
  const [identityMessage, setIdentityMessage] = useState<{ text: string; ok?: boolean } | null>(null)
  const [detailsMessage, setDetailsMessage] = useState<{ text: string; ok?: boolean } | null>(null)
  const [savingIdentity, setSavingIdentity] = useState(false)
  const [savingDetails, setSavingDetails] = useState(false)

  async function saveIdentity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setSavingIdentity(true)
    setIdentityMessage(null)
    try {
      await updatePacienteIdentity(
        { id: patient.id, usuario_id: patient.usuario_id },
        {
          nombres: String(form.get('nombres') ?? ''),
          apellidos: String(form.get('apellidos') ?? ''),
          ci: String(form.get('ci') ?? '') || null,
          telefono: String(form.get('telefono') ?? '') || null,
        },
      )
      setIdentityMessage({ text: 'Datos de identificación y contacto guardados.', ok: true })
    } catch (cause) {
      setIdentityMessage({ text: cause instanceof Error ? cause.message : 'No se pudieron guardar los datos.' })
    } finally {
      setSavingIdentity(false)
    }
  }

  async function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setSavingDetails(true)
    setDetailsMessage(null)
    try {
      await updatePacienteDetails(patient.id, {
        fecha_nacimiento: String(form.get('fecha_nacimiento') ?? ''),
        direccion: String(form.get('direccion') ?? '') || null,
      })
      setDetailsMessage({ text: 'Datos personales guardados.', ok: true })
    } catch (cause) {
      setDetailsMessage({ text: cause instanceof Error ? cause.message : 'No se pudieron guardar los datos.' })
    } finally {
      setSavingDetails(false)
    }
  }

  return (
    <div className="patient-editor">
      {onBack && <Button variant="quiet" type="button" onClick={onBack}>← Volver a pacientes</Button>}
      <form className="profile-card" onSubmit={saveIdentity}>
        <h2>Identificación y contacto</h2>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="patient-nombres">Nombres</label>
            <input id="patient-nombres" name="nombres" defaultValue={patient.nombres} maxLength={100} required />
          </div>
          <div className="field">
            <label htmlFor="patient-apellidos">Apellidos</label>
            <input id="patient-apellidos" name="apellidos" defaultValue={patient.apellidos} maxLength={100} required />
          </div>
        </div>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="patient-ci">Documento de identidad</label>
            <input id="patient-ci" name="ci" defaultValue={patient.ci ?? ''} maxLength={30} />
          </div>
          <div className="field">
            <label htmlFor="patient-telefono">Teléfono</label>
            <input id="patient-telefono" name="telefono" type="tel" defaultValue={patient.telefono ?? ''} maxLength={20} />
          </div>
        </div>
        {identityMessage && <div className={`alert ${identityMessage.ok ? 'alert-success' : ''}`} role="status">{identityMessage.text}</div>}
        <Button type="submit" disabled={savingIdentity}>{savingIdentity ? 'Guardando…' : 'Guardar contacto'}</Button>
      </form>

      <form className="profile-card" onSubmit={saveDetails}>
        <h2>Datos personales</h2>
        <div className="field">
          <label htmlFor="patient-fecha">Fecha de nacimiento</label>
          <input id="patient-fecha" name="fecha_nacimiento" type="date" defaultValue={patient.fecha_nacimiento} required />
        </div>
        <div className="field">
          <label htmlFor="patient-direccion">Dirección</label>
          <textarea id="patient-direccion" name="direccion" defaultValue={patient.direccion ?? ''} rows={3} />
        </div>
        {detailsMessage && <div className={`alert ${detailsMessage.ok ? 'alert-success' : ''}`} role="status">{detailsMessage.text}</div>}
        <Button type="submit" disabled={savingDetails}>{savingDetails ? 'Guardando…' : 'Guardar datos personales'}</Button>
      </form>
    </div>
  )
}

function InvitePatientForm({
  onComplete,
  onCancel,
}: {
  onComplete: (message: string) => void
  onCancel: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; ok?: boolean } | null>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setMessage(null)
    try {
      const result = await invitarPaciente({
        email: String(form.get('email') ?? ''),
        nombres: String(form.get('nombres') ?? ''),
        apellidos: String(form.get('apellidos') ?? ''),
        ci: String(form.get('ci') ?? '') || null,
        telefono: String(form.get('telefono') ?? '') || null,
        fecha_nacimiento: String(form.get('fecha_nacimiento') ?? ''),
        direccion: String(form.get('direccion') ?? '') || null,
      })
      setMessage({ text: result, ok: true })
      onComplete(result)
    } catch (cause) {
      setMessage({ text: cause instanceof Error ? cause.message : 'No se pudo enviar la invitación.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="profile-card invite-card" onSubmit={submit}>
      <h2>Invitar a un paciente</h2>
      <p>Se enviará un correo para que la persona complete el acceso. No se establece una contraseña desde esta cuenta.</p>
      <div className="field">
        <label htmlFor="invite-email">Correo electrónico</label>
        <input id="invite-email" name="email" type="email" autoComplete="email" maxLength={254} required />
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="invite-nombres">Nombres</label>
          <input id="invite-nombres" name="nombres" maxLength={100} required />
        </div>
        <div className="field">
          <label htmlFor="invite-apellidos">Apellidos</label>
          <input id="invite-apellidos" name="apellidos" maxLength={100} required />
        </div>
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="invite-fecha">Fecha de nacimiento</label>
          <input id="invite-fecha" name="fecha_nacimiento" type="date" required />
        </div>
        <div className="field">
          <label htmlFor="invite-ci">Documento de identidad</label>
          <input id="invite-ci" name="ci" maxLength={30} />
        </div>
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="invite-telefono">Teléfono</label>
          <input id="invite-telefono" name="telefono" type="tel" maxLength={20} />
        </div>
        <div className="field">
          <label htmlFor="invite-direccion">Dirección</label>
          <input id="invite-direccion" name="direccion" />
        </div>
      </div>
      {message && <div className={`alert ${message.ok ? 'alert-success' : ''}`} role="status">{message.text}</div>}
      <div className="form-actions">
        <Button variant="quiet" type="button" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={busy}>{busy ? 'Enviando…' : 'Enviar invitación'}</Button>
      </div>
    </form>
  )
}
