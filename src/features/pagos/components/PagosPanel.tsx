'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../../../components/ui/Button'
import type { Role } from '../../../lib/supabase/database'
import { formatLaPazDateTime } from '../../../lib/utils/time-la-paz'
import { ComprobanteForm } from '../../comprobantes/components/ComprobanteForm'
import { gestionarPago } from '../actions'
import { getPagos } from '../queries'
import type { EstadoPago, GestionarPagoInput, Pago } from '../types'

const estadoLabels: Record<EstadoPago, string> = {
  pendiente: 'Pendiente',
  'en revisión': 'En revisión',
  realizado: 'Realizado',
  desconocido: 'Estado no disponible',
}

function formatMonto(monto: string): string {
  return Number(monto).toLocaleString('es-BO', { style: 'currency', currency: 'BOB' })
}

export function PagosPanel({ role }: { role: Role }) {
  const [pagos, setPagos] = useState<Pago[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [editingPago, setEditingPago] = useState<number | null>(null)

  useEffect(() => {
    let active = true
    void getPagos()
      .then(({ pagos: result, hayMas }) => {
        if (!active) return
        setPagos(result)
        setHasMore(hayMas)
        setError('')
      })
      .catch((cause: unknown) => {
        if (active) {
          setPagos([])
          setError(cause instanceof Error ? cause.message : 'No se pudieron consultar los pagos.')
        }
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [refresh])

  function reload() {
    setLoading(true)
    setRefresh((current) => current + 1)
  }

  async function loadMore() {
    setLoadingMore(true)
    setError('')
    try {
      const { pagos: next, hayMas } = await getPagos(pagos.length)
      setPagos((current) => [...current, ...next])
      setHasMore(hayMas)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudieron cargar más pagos.')
    } finally {
      setLoadingMore(false)
    }
  }

  return (
    <section className="feature-page">
      <div className="profile-heading">
        <div>
          <div className="eyebrow">{role === 'administrador' ? 'Gestión administrativa' : 'Tu atención'}</div>
          <h1>{role === 'administrador' ? 'Pagos' : 'Mis pagos'}</h1>
          <p>{role === 'administrador'
            ? 'Revisa el pago asociado a cada cita. El comprobante es evidencia y no confirma por sí solo la recepción del dinero.'
            : 'Consulta el estado y monto de los pagos asociados a tus citas.'}</p>
        </div>
      </div>
      {error && <div className="alert" role="alert">{error}</div>}
      {loading && <p role="status">Consultando pagos…</p>}
      {!loading && !error && pagos.length === 0 && (
        <div className="empty-state">No hay pagos asociados a citas para mostrar.</div>
      )}
      {!loading && pagos.length > 0 && (
        <div className="payment-list">
          {pagos.map((pago) => (
            <article className="payment-card" key={pago.id}>
              <div className="payment-heading">
                <div>
                  <div className="eyebrow">Pago de cita</div>
                  <h2>{formatMonto(pago.monto)}</h2>
                  {pago.cita_inicio && <p>{formatLaPazDateTime(pago.cita_inicio)}</p>}
                  {role === 'administrador' && pago.paciente_nombre && (
                    <p>Paciente: {pago.paciente_nombre}</p>
                  )}
                </div>
                <span className={`payment-status ${statusClass(pago.estado)}`}>
                  {estadoLabels[pago.estado]}
                </span>
              </div>
              <dl className="payment-details">
                <div><dt>Duración</dt><dd>{pago.duracion_minutos} min</dd></div>
                <div><dt>Tarifa aplicada</dt><dd>{formatMonto(pago.tarifa_aplicada)} / hora</dd></div>
                <div><dt>Registrado</dt><dd>{formatLaPazDateTime(pago.registrado_en)}</dd></div>
                {pago.validado_en && (
                  <div><dt>Validado</dt><dd>{formatLaPazDateTime(pago.validado_en)}</dd></div>
                )}
                {role === 'administrador' && pago.metodo && (
                  <div><dt>Medio registrado</dt><dd>{pago.metodo === 'qr' ? 'QR' : 'Efectivo'}</dd></div>
                )}
                {role === 'administrador' && pago.referencia && (
                  <div><dt>Referencia</dt><dd>{pago.referencia}</dd></div>
                )}
              </dl>
              {pago.comprobantes.length > 0 && (
                <div className="receipt-links">
                  <strong>Comprobantes</strong>
                  {pago.comprobantes.map((comprobante, index) => (
                    comprobante.url_firmada
                      ? <a
                          href={comprobante.url_firmada}
                          target="_blank"
                          rel="noreferrer"
                          key={comprobante.id}
                        >
                          Ver comprobante {index + 1}
                          <span className="sr-only">, se abrirá en una pestaña nueva</span>
                        </a>
                      : <span key={comprobante.id}>Comprobante {index + 1}: no se pudo generar un acceso temporal.</span>
                  ))}
                </div>
              )}
              {role === 'paciente' && (
                <ComprobanteForm
                  key={`${pago.id}-${pago.estado}-${pago.comprobantes.length}`}
                  pagoId={pago.id}
                  estado={pago.estado}
                  cantidadComprobantes={pago.comprobantes.length}
                  onComplete={reload}
                />
              )}
              {role === 'administrador' && (
                pago.estado === 'pendiente' || pago.estado === 'en revisión'
              ) && (
                editingPago === pago.id
                  ? <GestionPagoForm
                      pago={pago}
                      onCancel={() => setEditingPago(null)}
                      onComplete={() => { setEditingPago(null); reload() }}
                    />
                  : <Button
                      variant="quiet"
                      type="button"
                      onClick={() => setEditingPago(pago.id)}
                    >
                      Gestionar pago
                    </Button>
              )}
              {pago.estado === 'desconocido' && role === 'administrador' && (
                <p className="helper-text">No se muestran acciones hasta reconocer el estado permitido por el catálogo.</p>
              )}
            </article>
          ))}
        </div>
      )}
      {!loading && hasMore && (
        <Button type="button" variant="quiet" onClick={() => void loadMore()} disabled={loadingMore}>
          {loadingMore ? 'Cargando…' : 'Cargar más pagos'}
        </Button>
      )}
      {role === 'paciente' && (
        <p className="policy-note">
          El estado del pago solo lo modifica el administrador después de verificar la recepción. El comprobante no cambia ese estado.
        </p>
      )}
    </section>
  )
}

function GestionPagoForm({
  pago,
  onCancel,
  onComplete,
}: {
  pago: Pago
  onCancel: () => void
  onComplete: () => void
}) {
  const [estado, setEstado] = useState<GestionarPagoInput['estado']>(
    pago.estado === 'pendiente' ? 'en revisión' : 'realizado',
  )
  const [metodo, setMetodo] = useState<GestionarPagoInput['metodo']>(
    pago.metodo === 'qr' || pago.metodo === 'efectivo' ? pago.metodo : undefined,
  )
  const [referencia, setReferencia] = useState('')
  const [verificado, setVerificado] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (estado === 'realizado' && !verificado) {
      setError('Confirma que verificaste la recepción efectiva antes de marcar el pago como realizado.')
      return
    }
    if (estado === 'realizado' && !window.confirm('¿Confirmas que el abono fue efectivamente recibido y verificado?')) {
      return
    }
    setSaving(true)
    setError('')
    try {
      await gestionarPago({
        pago_id: pago.id,
        estado,
        ...(estado === 'realizado' && metodo ? { metodo } : {}),
        ...(referencia.trim() ? { referencia: referencia.trim() } : {}),
      })
      onComplete()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo actualizar el pago.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="payment-management" onSubmit={submit}>
      <h3>Actualizar estado del pago</h3>
      <div className="field">
        <label htmlFor={`payment-state-${pago.id}`}>Nuevo estado</label>
        <select
          id={`payment-state-${pago.id}`}
          value={estado}
          onChange={(event) => {
            setEstado(event.target.value === 'realizado' ? 'realizado' : 'en revisión')
            setVerificado(false)
            setError('')
          }}
        >
          {pago.estado === 'pendiente' && <option value="en revisión">En revisión</option>}
          <option value="realizado">Realizado</option>
        </select>
      </div>
      {estado === 'realizado' && (
        <>
          <div className="field">
            <label htmlFor={`payment-method-${pago.id}`}>Medio de pago verificado</label>
            <select
              id={`payment-method-${pago.id}`}
              value={metodo ?? ''}
              onChange={(event) => setMetodo(
                event.target.value === 'qr' || event.target.value === 'efectivo'
                  ? event.target.value
                  : undefined,
              )}
              required
            >
              <option value="">Selecciona el medio</option>
              <option value="qr">QR</option>
              <option value="efectivo">Efectivo</option>
            </select>
          </div>
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={verificado}
              onChange={(event) => setVerificado(event.target.checked)}
            />
            <span>Confirmo que verifiqué la recepción efectiva del abono.</span>
          </label>
        </>
      )}
      <div className="field">
        <label htmlFor={`payment-reference-${pago.id}`}>Referencia (opcional)</label>
        <input
          id={`payment-reference-${pago.id}`}
          type="text"
          value={referencia}
          onChange={(event) => setReferencia(event.target.value)}
        />
      </div>
      {error && <div className="alert" role="alert">{error}</div>}
      <p className="helper-text">
        Solo se permiten las transiciones definidas. Esta acción no modifica el estado de la cita.
      </p>
      <div className="form-actions">
        <Button variant="quiet" type="button" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={saving || (estado === 'realizado' && (!metodo || !verificado))}>
          {saving ? 'Guardando…' : 'Guardar estado'}
        </Button>
      </div>
    </form>
  )
}

function statusClass(estado: EstadoPago): string {
  if (estado === 'en revisión') return 'payment-in-review'
  if (estado === 'pendiente') return 'payment-pending'
  if (estado === 'realizado') return 'payment-complete'
  return 'payment-unknown'
}
