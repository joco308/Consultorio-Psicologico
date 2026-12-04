'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../../../components/ui/Button'
import type { Role } from '../../../lib/supabase/database'
import {
  addDateDays,
  formatLaPazDateTime,
  laPazToday,
} from '../../../lib/utils/time-la-paz'
import { getHorariosDisponibles } from '../../disponibilidades/queries'
import type { HorarioDisponible } from '../../disponibilidades/types'
import { confirmarCita, cancelarCita, reprogramarCita } from '../actions'
import { AgendarCitaForm } from './AgendarCitaForm'
import { getCitas } from '../queries'
import type { Cita } from '../types'
import { validateCitaRange } from '../validation'

export function CitasPanel({ role }: { role: Role }) {
  const today = laPazToday()
  const [from, setFrom] = useState(addDateDays(today, -30))
  const [to, setTo] = useState(addDateDays(today, 59))
  const [appointments, setAppointments] = useState<Cita[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [rescheduling, setRescheduling] = useState<number | null>(null)

  useEffect(() => {
    let active = true
    const range = { desde: from, hasta: to }
    void getCitas(range)
      .then((data) => { if (active) { setAppointments(data); setError('') } })
      .catch((cause: unknown) => {
        if (active) {
          setAppointments([])
          setError(cause instanceof Error ? cause.message : 'No se pudieron consultar las citas.')
        }
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [role, refresh])

  function reload() {
    setLoading(true)
    setRefresh((value) => value + 1)
  }

  async function confirm(appointment: Cita) {
    if (!window.confirm('¿Confirmas la asistencia para esta cita? El pago no cambiará de estado.')) return
    setError('')
    try {
      await confirmarCita(appointment.id)
      reload()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo confirmar la cita.')
    }
  }

  async function cancel(appointment: Cita) {
    if (!window.confirm('¿Deseas cancelar esta cita? Esta acción no genera una devolución.')) return
    setError('')
    try {
      await cancelarCita(appointment.id)
      reload()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo cancelar la cita.')
    }
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      validateCitaRange({ desde: from, hasta: to })
      reload()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Selecciona un rango válido.')
    }
  }

  return (
    <section className="feature-page">
      <div className="profile-heading">
        <div>
          <div className="eyebrow">{role === 'psicologo' ? 'Agenda profesional' : 'Agenda'}</div>
          <h1>{role === 'psicologo' ? 'Agenda de citas' : role === 'administrador' ? 'Citas' : 'Mis citas'}</h1>
          <p>{role === 'psicologo'
            ? 'Consulta la agenda mediante la vista autorizada para profesionales.'
            : 'Consulta y gestiona las citas según tu rol y los plazos vigentes.'}</p>
        </div>
      </div>

      {(role === 'paciente' || role === 'administrador') && (
        <AgendarCitaForm isAdmin={role === 'administrador'} onBooked={reload} />
      )}

      <form className="profile-card citation-filters" onSubmit={search}>
        <h2>{role === 'psicologo' ? 'Filtrar agenda' : 'Consultar citas'}</h2>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="appointments-from">Desde</label>
            <input id="appointments-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="appointments-to">Hasta</label>
            <input id="appointments-to" type="date" value={to} onChange={(event) => setTo(event.target.value)} required />
          </div>
        </div>
        <p className="helper-text">Máximo 90 días por consulta. Las fechas se interpretan en America/La_Paz.</p>
        <Button type="submit" variant="quiet">Actualizar citas</Button>
      </form>

      {error && <div className="alert" role="alert">{error}</div>}
      {loading && <p role="status">Cargando citas…</p>}
      {!loading && !error && appointments.length === 0 && (
        <div className="empty-state">No hay citas en el período seleccionado.</div>
      )}
      {!loading && appointments.length > 0 && (
        <div className="appointment-list">
          {appointments.map((appointment) => (
            <article className="appointment-card" key={appointment.id}>
              <div className="appointment-date">
                <span className="appointment-icon" aria-hidden="true">◷</span>
                <div>
                  <strong>{formatLaPazDateTime(appointment.inicio)}</strong>
                  <span>{appointment.paciente_nombre ? `Paciente: ${appointment.paciente_nombre}` : 'Duración: 1 hora'}</span>
                </div>
              </div>
              <span className={`appointment-status status-${appointment.estado}`}>
                {appointment.estado === 'desconocido' ? 'Estado no disponible' : appointment.estado}
              </span>
              {(role === 'paciente' || role === 'administrador') && (
                <div className="appointment-actions">
                  {appointment.estado === 'pendiente' && (
                    <>
                      <Button variant="quiet" type="button" onClick={() => void confirm(appointment)}>Confirmar asistencia</Button>
                      <Button variant="quiet" type="button" onClick={() => setRescheduling(
                        rescheduling === appointment.id ? null : appointment.id,
                      )}>Reprogramar</Button>
                    </>
                  )}
                  {(appointment.estado === 'pendiente' || appointment.estado === 'confirmada') && (
                    <Button variant="quiet" type="button" onClick={() => void cancel(appointment)}>Cancelar</Button>
                  )}
                </div>
              )}
              {(role === 'paciente' || role === 'administrador') && rescheduling === appointment.id && (
                <ReprogramarCita
                  appointment={appointment}
                  onCancel={() => setRescheduling(null)}
                  onComplete={() => { setRescheduling(null); reload() }}
                />
              )}
            </article>
          ))}
        </div>
      )}
      {(role === 'paciente' || role === 'administrador') && (
        <p className="policy-note">
          Confirmar asistencia, cancelar y reprogramar son acciones distintas. El servidor valida estado, titular y plazos en cada operación.
        </p>
      )}
    </section>
  )
}

function ReprogramarCita({
  appointment,
  onCancel,
  onComplete,
}: {
  appointment: Cita
  onCancel: () => void
  onComplete: () => void
}) {
  const today = laPazToday()
  const [from, setFrom] = useState(today)
  const [to, setTo] = useState(addDateDays(today, 13))
  const [slots, setSlots] = useState<HorarioDisponible[]>([])
  const [selected, setSelected] = useState('')
  const [searching, setSearching] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function findSlots() {
    setSearching(true)
    setError('')
    setSelected('')
    try {
      const { psicologo_id } = appointment
      if (!psicologo_id) throw new Error('No se encontró el profesional de la cita.')
      setSlots(await getHorariosDisponibles(psicologo_id, { desde: from, hasta: to }))
    } catch (cause) {
      setSlots([])
      setError(cause instanceof Error ? cause.message : 'No se pudieron consultar horarios.')
    } finally {
      setSearching(false)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const slot = slots.find((item) => `${item.disponibilidad_id}|${item.inicio}` === selected)
    if (!slot) {
      setError('Selecciona un nuevo horario disponible.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await reprogramarCita(appointment.id, slot.disponibilidad_id, slot.inicio)
      onComplete()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo reprogramar la cita.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="reschedule-form" onSubmit={submit}>
      <h3>Elegir nuevo horario</h3>
      <div className="form-grid">
        <div className="field">
          <label htmlFor={`reschedule-from-${appointment.id}`}>Desde</label>
          <input id={`reschedule-from-${appointment.id}`} type="date" value={from} onChange={(event) => setFrom(event.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor={`reschedule-to-${appointment.id}`}>Hasta</label>
          <input id={`reschedule-to-${appointment.id}`} type="date" value={to} onChange={(event) => setTo(event.target.value)} required />
        </div>
      </div>
      <Button variant="quiet" type="button" onClick={findSlots} disabled={searching}>
        {searching ? 'Buscando…' : 'Consultar horarios'}
      </Button>
      {slots.length > 0 && (
        <div className="field">
          <label htmlFor={`reschedule-slot-${appointment.id}`}>Nuevo horario</label>
          <select
            id={`reschedule-slot-${appointment.id}`}
            value={selected}
            onChange={(event) => setSelected(event.target.value)}
            required
          >
            <option value="">Selecciona un horario</option>
            {slots.map((slot) => {
              const value = `${slot.disponibilidad_id}|${slot.inicio}`
              return <option key={value} value={value}>{formatLaPazDateTime(slot.inicio)}</option>
            })}
          </select>
        </div>
      )}
      {error && <div className="alert" role="alert">{error}</div>}
      <p className="helper-text">La cita debe seguir pendiente, respetar los plazos y conservará su pago y monto originales.</p>
      <div className="form-actions">
        <Button variant="quiet" type="button" onClick={onCancel}>Cerrar</Button>
        <Button type="submit" disabled={saving || !selected}>{saving ? 'Guardando…' : 'Confirmar nuevo horario'}</Button>
      </div>
    </form>
  )
}
