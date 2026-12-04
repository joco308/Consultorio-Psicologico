'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../../../components/ui/Button'
import { addDateDays, formatLaPazDateTime, laPazToday } from '../../../lib/utils/time-la-paz'
import { getAdminPacienteOptions } from '../../pacientes/queries'
import type { PacienteOption } from '../../pacientes/types'
import { getDirectorioPsicologos } from '../../psicologos/queries'
import type { PsicologoDirectoryEntry } from '../../psicologos/types'
import { getHorariosDisponibles } from '../../disponibilidades/queries'
import { agendarCita } from '../actions'
import { getTarifaVigente } from '../../tarifas/queries'
import type { Tarifa } from '../../tarifas/types'
import type { HorarioDisponible } from '../../disponibilidades/types'

export function AgendarCitaForm({
  isAdmin,
  onBooked,
}: {
  isAdmin: boolean
  onBooked: () => void
}) {
  const today = laPazToday()
  const [psychologists, setPsychologists] = useState<PsicologoDirectoryEntry[]>([])
  const [patients, setPatients] = useState<PacienteOption[]>([])
  const [psychologistId, setPsychologistId] = useState('')
  const [patientId, setPatientId] = useState('')
  const [from, setFrom] = useState(today)
  const [to, setTo] = useState(addDateDays(today, 13))
  const [slots, setSlots] = useState<HorarioDisponible[]>([])
  const [selectedSlot, setSelectedSlot] = useState('')
  const [tariff, setTariff] = useState<Tarifa | null>(null)
  const [loading, setLoading] = useState(true)
  const [searching, setSearching] = useState(false)
  const [searched, setSearched] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    void Promise.all([
      getDirectorioPsicologos(),
      getTarifaVigente(),
      isAdmin ? getAdminPacienteOptions() : Promise.resolve(undefined),
    ]).then(([directory, currentTariff, patientOptions]) => {
      if (!active) return
      setPsychologists(directory)
      setPsychologistId(String(directory[0]?.id ?? ''))
      setTariff(currentTariff)
      if (patientOptions) {
        setPatients(patientOptions)
        setPatientId(String(patientOptions[0]?.id ?? ''))
      }
      if (!currentTariff) setError('No hay una tarifa vigente configurada. El agendamiento está bloqueado.')
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : 'No se pudo preparar el agendamiento.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [isAdmin])

  async function searchSlots() {
    setSearching(true)
    setError('')
    setNotice('')
    setSelectedSlot('')
    setSearched(false)
    try {
      const result = await getHorariosDisponibles(Number(psychologistId), { desde: from, hasta: to })
      setSlots(result)
      setSearched(true)
    } catch (cause) {
      setSlots([])
      setError(cause instanceof Error ? cause.message : 'No se pudieron consultar horarios.')
    } finally {
      setSearching(false)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!tariff) {
      setError('No hay una tarifa vigente configurada. No se registró la cita.')
      return
    }
    const slot = slots.find((candidate) => `${candidate.disponibilidad_id}|${candidate.inicio}` === selectedSlot)
    if (!slot) {
      setError('Selecciona un horario disponible antes de continuar.')
      return
    }
    setSubmitting(true)
    setError('')
    setNotice('')
    try {
      await agendarCita({
        ...(isAdmin ? { paciente_id: Number(patientId) } : {}),
        disponibilidad_id: slot.disponibilidad_id,
        inicio: slot.inicio,
        tarifa_esperada: tariff.monto,
      })
      setNotice('Cita registrada como pendiente. El pago asociado también quedó registrado como pendiente.')
      setSlots([])
      setSelectedSlot('')
      setSearched(false)
      onBooked()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo registrar la cita.')
    } finally {
      setSubmitting(false)
    }
  }

  const formattedTariff = tariff
    ? Number(tariff.monto).toLocaleString('es-BO', { style: 'currency', currency: 'BOB' })
    : null

  return (
    <form className="profile-card booking-card" onSubmit={submit}>
      <h2>Agendar cita</h2>
      <p>Duración fija de 1 hora. La disponibilidad, tarifa vigente y reglas se vuelven a validar al guardar.</p>
      {loading ? <p role="status">Cargando profesionales y tarifa…</p> : <>
        {isAdmin && (
          <div className="field">
            <label htmlFor="booking-patient">Paciente</label>
            <select id="booking-patient" value={patientId} onChange={(event) => setPatientId(event.target.value)} required>
              <option value="">Selecciona un paciente</option>
              {patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.nombre}</option>)}
            </select>
          </div>
        )}
        <div className="field">
          <label htmlFor="booking-psychologist">Psicólogo</label>
          <select id="booking-psychologist" value={psychologistId} onChange={(event) => { setPsychologistId(event.target.value); setSlots([]); setSelectedSlot(''); setSearched(false) }} required>
            <option value="">Selecciona un psicólogo</option>
            {psychologists.map((psychologist) => (
              <option key={psychologist.id} value={psychologist.id}>
                {psychologist.nombres} {psychologist.apellidos}
              </option>
            ))}
          </select>
        </div>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="booking-from">Desde</label>
            <input id="booking-from" type="date" value={from} onChange={(event) => { setFrom(event.target.value); setSlots([]); setSelectedSlot(''); setSearched(false) }} required />
          </div>
          <div className="field">
            <label htmlFor="booking-to">Hasta</label>
            <input id="booking-to" type="date" value={to} onChange={(event) => { setTo(event.target.value); setSlots([]); setSelectedSlot(''); setSearched(false) }} required />
          </div>
        </div>
        <p className="helper-text">Consulta por ventanas de hasta 90 días. La nueva cita debe tener al menos 24 horas de anticipación.</p>
        <Button variant="quiet" type="button" onClick={searchSlots} disabled={searching || !psychologistId}>
          {searching ? 'Buscando…' : 'Consultar horarios libres'}
        </Button>
        {slots.length > 0 && (
          <div className="field">
            <label htmlFor="booking-slot">Horario disponible</label>
            <select id="booking-slot" value={selectedSlot} onChange={(event) => setSelectedSlot(event.target.value)} required>
              <option value="">Selecciona un horario</option>
              {slots.map((slot) => {
                const value = `${slot.disponibilidad_id}|${slot.inicio}`
                return <option key={value} value={value}>{formatLaPazDateTime(slot.inicio)}</option>
              })}
            </select>
          </div>
        )}
        {slots.length === 0 && !searching && !error && (
          <p className="empty-inline" role="status">{searched ? 'No hay horarios disponibles en este periodo. Prueba con otras fechas.' : 'Consulta los horarios para elegir una hora libre.'}</p>
        )}
        <div className="booking-price">
          <span>Tarifa y total por 1 hora</span>
          <strong>{formattedTariff ?? 'Sin tarifa vigente'}</strong>
        </div>
        {tariff && <p className="helper-text">Al confirmar se registrará una cita pendiente y su único pago pendiente. La asistencia se confirma por separado.</p>}
        {error && <div className="alert" role="alert">{error}</div>}
        {notice && <div className="alert alert-success" role="status">{notice}</div>}
        <Button type="submit" disabled={submitting || loading || !tariff || !selectedSlot || (isAdmin && !patientId)}>
          {submitting ? 'Registrando…' : 'Confirmar agendamiento'}
        </Button>
      </>}
    </form>
  )
}
