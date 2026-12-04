'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../../../components/ui/Button'
import { CalendarioHorarios } from '../../../components/ui/CalendarioHorarios'
import type { Role } from '../../../lib/supabase/database'
import {
  addDateDays,
  formatLaPazDate,
  formatLaPazDateTime,
  laPazDateTime,
  laPazToday,
} from '../../../lib/utils/time-la-paz'
import { getDirectorioPsicologos } from '../../psicologos/queries'
import type { PsicologoDirectoryEntry } from '../../psicologos/types'
import { guardarDisponibilidad } from '../actions'
import { getDisponibilidadesAdmin, getHorariosDisponibles } from '../queries'
import type { Disponibilidad, HorarioDisponible } from '../types'
import { validateDateRange } from '../validation'

export function DisponibilidadesPanel({ role }: { role: Role }) {
  const today = laPazToday()
  const [psychologists, setPsychologists] = useState<PsicologoDirectoryEntry[]>([])
  const [psychologistId, setPsychologistId] = useState('')
  const [from, setFrom] = useState(today)
  const [to, setTo] = useState(addDateDays(today, 13))
  const [slots, setSlots] = useState<HorarioDisponible[]>([])
  const [blocks, setBlocks] = useState<Disponibilidad[]>([])
  const [loading, setLoading] = useState(true)
  const [searching, setSearching] = useState(false)
  const [searched, setSearched] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState<Disponibilidad | null>(null)
  const [blockDate, setBlockDate] = useState(today)
  const [blockEndDate, setBlockEndDate] = useState(today)
  const [saving, setSaving] = useState(false)
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let active = true
    void Promise.all([
      getDirectorioPsicologos(),
      role === 'administrador'
        ? getDisponibilidadesAdmin({ desde: from, hasta: to })
        : Promise.resolve([] as Disponibilidad[]),
    ]).then(([directory, availability]) => {
      if (!active) return
      setPsychologists(directory)
      setBlocks(availability)
      setPsychologistId((current) => current || String(directory[0]?.id ?? ''))
      setError('')
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : 'No se pudo cargar la disponibilidad.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [role, refresh])

  async function search() {
    setSearching(true)
    setError('')
    setNotice('')
    setSearched(false)
    try {
      validateDateRange({ desde: from, hasta: to })
      if (!psychologistId) throw new Error('No hay un psicólogo seleccionado.')
      const result = await getHorariosDisponibles(Number(psychologistId), { desde: from, hasta: to })
      setSlots(result)
      if (role === 'administrador') {
        setBlocks(await getDisponibilidadesAdmin({ desde: from, hasta: to }))
      }
      setSearched(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudieron consultar los horarios.')
      setSlots([])
    } finally {
      setSearching(false)
    }
  }

  function startEdit(block: Disponibilidad) {
    setEditing(block)
    setSlots([])
    setSearched(false)
    setPsychologistId(String(block.psicologo_id))
    const start = formatLaPazDate(block.inicio)
    const end = formatLaPazDate(block.fin)
    setBlockDate(start.date)
    setBlockEndDate(end.date)
    setFrom(start.date)
    setTo(end.date)
  }

  async function saveBlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const input = {
      id: editing?.id ?? null,
      psicologo_id: Number(form.get('psicologo_id')),
      inicio: laPazDateTime(String(form.get('fecha_inicio')), String(form.get('hora_inicio'))),
      fin: laPazDateTime(String(form.get('fecha_fin')), String(form.get('hora_fin'))),
      habilitada: form.get('habilitada') === 'on',
    }
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await guardarDisponibilidad(input)
      setNotice(editing ? 'Disponibilidad actualizada.' : 'Disponibilidad registrada.')
      setEditing(null)
      setRefresh((value) => value + 1)
      setSlots([])
      setSearched(false)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar la disponibilidad.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="feature-page">
      <div className="profile-heading">
        <div>
          <div className="eyebrow">Agenda</div>
          <h1>Disponibilidad</h1>
          <p>Consulta horarios agendables. Los cambios administrativos respetan las citas activas.</p>
        </div>
      </div>
      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      {error && <div className="alert" role="alert">{error}</div>}

      <section className="profile-card">
        <h2>Consultar horarios libres</h2>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="availability-psychologist">Psicólogo</label>
            <select id="availability-psychologist" value={psychologistId} disabled={searching} onChange={(event) => { setPsychologistId(event.target.value); setSlots([]); setSearched(false) }}>
              <option value="">Selecciona un psicólogo</option>
              {psychologists.map((psychologist) => (
                <option key={psychologist.id} value={psychologist.id}>
                  {psychologist.nombres} {psychologist.apellidos}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="availability-from">Desde</label>
            <input id="availability-from" type="date" value={from} disabled={searching} onChange={(event) => { setFrom(event.target.value); setSlots([]); setSearched(false) }} />
          </div>
          <div className="field">
            <label htmlFor="availability-to">Hasta</label>
            <input id="availability-to" type="date" value={to} disabled={searching} onChange={(event) => { setTo(event.target.value); setSlots([]); setSearched(false) }} />
          </div>
        </div>
        <p className="helper-text">Ventanas máximas de consulta: 90 días. Los horarios se muestran en America/La_Paz.</p>
        <Button type="button" onClick={search} disabled={searching || loading || !psychologistId}>
          {searching ? 'Consultando…' : 'Buscar horarios'}
        </Button>
        {!searching && !loading && !error && slots.length === 0 && notice === '' && (
          <p className="empty-inline" role="status">{searched ? 'No hay horarios disponibles en este periodo. Prueba con otras fechas.' : 'Realiza una búsqueda para ver los horarios que puedes agendar.'}</p>
        )}
        {searched && <CalendarioHorarios key={`${from}-${to}-${psychologistId}`} desde={from} hasta={to} horarios={slots} />}
      </section>

      {role === 'administrador' && (
        <section className="availability-admin">
          <form className="profile-card" key={editing?.id ?? 'new'} onSubmit={saveBlock}>
            <h2>{editing ? 'Editar bloque de disponibilidad' : 'Registrar bloque de disponibilidad'}</h2>
            <p className="helper-text">Elige una fecha en el calendario para establecer el inicio y el fin del bloque. Puedes ajustarlas en el formulario.</p>
            <CalendarioHorarios desde={blockDate} onFecha={(date) => { setBlockDate(date); setBlockEndDate(date) }} />
            <div className="field">
              <label htmlFor="block-psychologist">Psicólogo</label>
              <select
                id="block-psychologist"
                name="psicologo_id"
                value={psychologistId}
                disabled={searching}
                onChange={(event) => { setPsychologistId(event.target.value); setSlots([]); setSearched(false) }}
                required
              >
                <option value="">Selecciona un psicólogo</option>
                {psychologists.map((psychologist) => (
                  <option key={psychologist.id} value={psychologist.id}>
                    {psychologist.nombres} {psychologist.apellidos}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-grid">
              <DateTimeFields
                key={editing?.id ?? 'new'}
                editing={editing}
                startDate={blockDate}
                endDate={blockEndDate}
                onStartDate={setBlockDate}
                onEndDate={setBlockEndDate}
              />
            </div>
            <label className="checkbox-field">
              <input name="habilitada" type="checkbox" defaultChecked={editing?.habilitada ?? true} />
              <span>Bloque habilitado</span>
            </label>
            <p className="helper-text">Inicio y fin deben ser horas exactas. No se puede editar ni deshabilitar un bloque con citas pendientes o confirmadas.</p>
            <div className="form-actions">
              {editing && <Button variant="quiet" type="button" onClick={() => setEditing(null)}>Cancelar edición</Button>}
              <Button type="submit" disabled={saving || searching || !psychologistId}>{saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Registrar bloque'}</Button>
            </div>
          </form>

          <div className="availability-blocks">
            <h2>Bloques registrados</h2>
            {blocks.length === 0 && !loading && <div className="empty-state">No hay bloques en el rango consultado.</div>}
            {blocks.map((block) => {
              const psychologist = psychologists.find((entry) => entry.id === block.psicologo_id)
              return (
                <article className="availability-block" key={block.id}>
                  <div>
                    <strong>{psychologist ? `${psychologist.nombres} ${psychologist.apellidos}` : 'Psicólogo'}</strong>
                    <span>{formatLaPazDateTime(block.inicio)} – {formatLaPazDateTime(block.fin)}</span>
                    <span className={block.habilitada ? 'status-label' : 'muted-label'}>
                      {block.habilitada ? 'Habilitado' : 'Deshabilitado'}
                    </span>
                  </div>
                  <Button variant="quiet" type="button" disabled={searching} onClick={() => startEdit(block)}>Editar</Button>
                </article>
              )
            })}
          </div>
        </section>
      )}
    </section>
  )
}

function DateTimeFields({ editing, startDate, endDate, onStartDate, onEndDate }: {
  editing: Disponibilidad | null
  startDate: string
  endDate: string
  onStartDate: (date: string) => void
  onEndDate: (date: string) => void
}) {
  const start = editing ? formatLaPazDate(editing.inicio) : null
  const end = editing ? formatLaPazDate(editing.fin) : null
  return (
    <>
      <div className="field">
        <label htmlFor="block-start-date">Fecha de inicio</label>
        <input id="block-start-date" name="fecha_inicio" type="date" value={startDate} onChange={(event) => onStartDate(event.target.value)} required />
      </div>
      <div className="field">
        <label htmlFor="block-start-time">Hora de inicio</label>
        <input id="block-start-time" name="hora_inicio" type="time" step={3600} defaultValue={start?.time ?? ''} required />
      </div>
      <div className="field">
        <label htmlFor="block-end-date">Fecha de fin</label>
        <input id="block-end-date" name="fecha_fin" type="date" value={endDate} onChange={(event) => onEndDate(event.target.value)} required />
      </div>
      <div className="field">
        <label htmlFor="block-end-time">Hora de fin</label>
        <input id="block-end-time" name="hora_fin" type="time" step={3600} defaultValue={end?.time ?? ''} required />
      </div>
    </>
  )
}
