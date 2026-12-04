'use client'

import { useState } from 'react'
import { formatLaPazDate } from '../../lib/utils/time-la-paz'

type Slot = { disponibilidad_id: number; inicio: string; fin: string }

type Props = {
  desde: string
  hasta?: string
  horarios?: Slot[]
  seleccionado?: string
  onHorario?: (value: string) => void
  onFecha?: (date: string) => void
}

const weekdays = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
const weekdayNames = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']

export function CalendarioHorarios({ desde, hasta, horarios, seleccionado, onHorario, onFecha }: Props) {
  const [month, setMonth] = useState(desde.slice(0, 7))
  const [date, setDate] = useState(desde)
  const [year, monthNumber] = month.split('-').map(Number)
  const first = new Date(Date.UTC(year, monthNumber - 1, 1))
  const offset = (first.getUTCDay() + 6) % 7
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
  const monthLabel = new Intl.DateTimeFormat('es-BO', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(first)
  const slots = horarios?.filter((slot) => formatLaPazDate(slot.inicio).date === date) ?? []

  function moveMonth(delta: number) {
    const next = new Date(Date.UTC(year, monthNumber - 1 + delta, 1))
    const nextMonth = next.toISOString().slice(0, 7)
    const nextDate = nextMonth === desde.slice(0, 7) ? desde : `${nextMonth}-01`
    setMonth(nextMonth)
    setDate(nextDate)
    onHorario?.('')
  }

  return (
    <section className="schedule-calendar" aria-label="Calendario de horarios">
      <div className="calendar-heading">
        <button type="button" className="button button-quiet" onClick={() => moveMonth(-1)} disabled={Boolean(hasta && month <= desde.slice(0, 7))} aria-label="Mes anterior">‹</button>
        <strong aria-live="polite">{monthLabel}</strong>
        <button type="button" className="button button-quiet" onClick={() => moveMonth(1)} disabled={Boolean(hasta && month >= hasta.slice(0, 7))} aria-label="Mes siguiente">›</button>
      </div>
      <div className="calendar-grid">
        {weekdays.map((day, index) => <span className="calendar-weekday" key={weekdayNames[index]} aria-label={weekdayNames[index]}>{day}</span>)}
        {Array.from({ length: offset }, (_, index) => <span key={`empty-${index}`} />)}
        {Array.from({ length: days }, (_, index) => {
          const day = index + 1
          const value = `${month}-${String(day).padStart(2, '0')}`
          const inRange = !hasta || (value >= desde && value <= hasta)
          const count = horarios?.filter((slot) => formatLaPazDate(slot.inicio).date === value).length
          const label = new Intl.DateTimeFormat('es-BO', { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`))
          return (
            <button
              key={value}
              type="button"
              className={`calendar-day${date === value ? ' calendar-day-selected' : ''}${count === 0 ? ' calendar-day-empty' : ''}`}
              disabled={!inRange}
              aria-pressed={date === value}
              aria-label={`${label}${count === undefined ? '' : count ? `, ${count} horarios disponibles` : ', sin horarios agendables'}`}
              onClick={() => { if (value !== date) onHorario?.(''); setDate(value); onFecha?.(value) }}
            >{day}</button>
          )
        })}
      </div>
      {horarios && (
        <div className="calendar-slots" aria-live="polite">
          <strong>Horarios para el {new Intl.DateTimeFormat('es-BO', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`))}</strong>
          <p className="helper-text">Hora de La Paz. Solo se muestran horarios agendables; un día sin horarios no indica necesariamente que existan citas.</p>
          {slots.length === 0 ? <p className="empty-inline">No hay horarios agendables para esta fecha.</p> : (
            <div className="calendar-slot-list">
              {slots.map((slot) => {
                const value = `${slot.disponibilidad_id}|${slot.inicio}`
                const time = formatLaPazDate(slot.inicio).time
                return onHorario ? (
                  <button key={value} type="button" className={`calendar-slot${seleccionado === value ? ' calendar-slot-selected' : ''}`} aria-pressed={seleccionado === value} onClick={() => onHorario(value)}>
                    {time} <span>Disponible</span>
                  </button>
                ) : <span key={value} className="calendar-slot">{time} <span>Disponible</span></span>
              })}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
