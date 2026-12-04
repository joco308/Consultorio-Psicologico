'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../../../components/ui/Button'
import { configurarTarifa } from '../actions'
import { getTarifaVigente } from '../queries'
import type { Tarifa } from '../types'

function formatMonto(monto: string): string {
  return Number(monto).toLocaleString('es-BO', { style: 'currency', currency: 'BOB' })
}

export function TarifaPanel() {
  const [tarifa, setTarifa] = useState<Tarifa | null>(null)
  const [monto, setMonto] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let active = true
    void getTarifaVigente()
      .then((current) => {
        if (!active) return
        setTarifa(current)
        setMonto(current?.monto ?? '')
        setError('')
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'No se pudo consultar la tarifa.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [refresh])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await configurarTarifa({ monto })
      setNotice('La tarifa vigente se actualizó. El monto de citas existentes no cambia.')
      setRefresh((value) => value + 1)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar la tarifa.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="feature-page">
      <div className="profile-heading">
        <div>
          <div className="eyebrow">Configuración administrativa</div>
          <h1>Tarifa por hora</h1>
          <p>Una tarifa única para nuevas citas. Los pagos existentes conservan el monto y tarifa aplicados al agendar.</p>
        </div>
      </div>
      {error && <div className="alert" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      {loading ? <p role="status">Consultando tarifa…</p> : (
        <form className="profile-card tariff-card" onSubmit={submit}>
          <div className="tariff-current">
            <span>Tarifa vigente</span>
            <strong>{tarifa ? formatMonto(tarifa.monto) : 'Sin configurar'}</strong>
            {!tarifa && <p>No se definió un monto. Las nuevas citas permanecerán bloqueadas hasta configurar una tarifa válida.</p>}
          </div>
          <div className="field">
            <label htmlFor="tarifa-monto">{tarifa ? 'Nueva tarifa (Bs)' : 'Configurar tarifa (Bs)'}</label>
            <input
              id="tarifa-monto"
              name="monto"
              type="number"
              min="0.01"
              max="9999999999.99"
              step="0.01"
              inputMode="decimal"
              value={monto}
              onChange={(event) => setMonto(event.target.value)}
              required
            />
            <small>Debe ser mayor que cero y admite hasta dos decimales. Se aplica únicamente a nuevos agendamientos.</small>
          </div>
          <Button type="submit" disabled={saving}>
            {saving ? 'Guardando…' : tarifa ? 'Actualizar tarifa' : 'Guardar tarifa'}
          </Button>
        </form>
      )}
    </section>
  )
}
