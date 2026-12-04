'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../../../components/ui/Button'
import type { Role } from '../../../lib/supabase/database'
import { formatLaPazDateTime } from '../../../lib/utils/time-la-paz'
import { getPagos } from '../../pagos/queries'
import type { Pago } from '../../pagos/types'
import { registrarQr, subirQrAStorage } from '../actions'
import { getHistorialQr, getQrVigente } from '../queries'
import type { QrPago } from '../types'

function formatMonto(monto: string): string {
  return Number(monto).toLocaleString('es-BO', { style: 'currency', currency: 'BOB' })
}

export function QrPagosPanel({ role }: { role: Role }) {
  const [qr, setQr] = useState<QrPago | null>(null)
  const [history, setHistory] = useState<QrPago[]>([])
  const [payments, setPayments] = useState<Pago[]>([])
  const [hasMoreQr, setHasMoreQr] = useState(false)
  const [hasMorePayments, setHasMorePayments] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMoreQr, setLoadingMoreQr] = useState(false)
  const [loadingMorePayments, setLoadingMorePayments] = useState(false)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    const load = role === 'administrador'
      ? getHistorialQr().then((page) => {
          if (active) {
            setHistory(page.qrs)
            setHasMoreQr(page.hayMas)
          }
        })
      : role === 'paciente'
        ? getQrVigente().then((current) => {
            if (active) setQr(current)
          })
        : Promise.reject(new Error('El QR no está disponible para este rol.'))
    void load
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'No se pudo consultar el QR.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [role, refresh])

  useEffect(() => {
    if (role !== 'paciente') return
    let active = true
    void getPagos(0, 20)
      .then(({ pagos: result, hayMas }) => {
        if (!active) return
        setPayments(result)
        setHasMorePayments(hayMas)
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'No se pudieron consultar tus montos.')
      })
    return () => { active = false }
  }, [role, refresh])

  async function loadMoreQrs() {
    setLoadingMoreQr(true)
    setError('')
    try {
      const page = await getHistorialQr(history.length)
      setHistory((current) => [...current, ...page.qrs])
      setHasMoreQr(page.hayMas)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo cargar el historial anterior.')
    } finally {
      setLoadingMoreQr(false)
    }
  }

  async function loadMorePayments() {
    setLoadingMorePayments(true)
    setError('')
    try {
      const page = await getPagos(payments.length, 20)
      setPayments((current) => [...current, ...page.pagos])
      setHasMorePayments(page.hayMas)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudieron consultar pagos anteriores.')
    } finally {
      setLoadingMorePayments(false)
    }
  }

  function reload() {
    setLoading(true)
    setRefresh((current) => current + 1)
  }

  return (
    <section className="feature-page">
      <div className="profile-heading">
        <div>
          <div className="eyebrow">{role === 'administrador' ? 'Configuración administrativa' : 'Información de pago'}</div>
          <h1>{role === 'administrador' ? 'QR del consultorio' : 'QR e instrucciones de pago'}</h1>
          <p>{role === 'administrador'
            ? 'Registra una nueva imagen. La anterior se conserva y deja de ser la vigente.'
            : 'El consultorio utiliza un único QR vigente. El QR y el monto se muestran por separado.'}</p>
        </div>
      </div>
      {error && <div className="alert" role="alert">{error}</div>}
      {loading && <p role="status">Consultando QR…</p>}

      {role === 'administrador' ? (
        <>
          <QrUploadForm onComplete={reload} />
          {!loading && history.length === 0 && !error && (
            <div className="empty-state">Aún no se ha registrado un QR de pago.</div>
          )}
          {history.length > 0 && (
            <div className="qr-history">
              <h2>Versiones registradas</h2>
              {history.map((item) => <QrCard key={item.id} qr={item} />)}
              {hasMoreQr && (
                <Button type="button" variant="quiet" onClick={() => void loadMoreQrs()} disabled={loadingMoreQr}>
                  {loadingMoreQr ? 'Cargando…' : 'Cargar versiones anteriores'}
                </Button>
              )}
            </div>
          )}
        </>
      ) : (
        <>
          {!loading && !qr && !error && (
            <div className="empty-state">
              El consultorio todavía no ha publicado un QR de pago. No se muestra una imagen de ejemplo.
            </div>
          )}
          {qr && <QrCard qr={qr} />}
          <section className="profile-card qr-payment-amounts">
            <h2>Montos de tus pagos</h2>
            <p>Selecciona el monto correspondiente a la cita. El QR no contiene ni modifica el monto.</p>
            {payments.length === 0 && !loading && (
              <p className="empty-inline">No hay pagos asociados a citas para mostrar.</p>
            )}
            {payments.map((pago) => (
              <div className="qr-payment-row" key={pago.id}>
                <div>
                  <strong>{formatMonto(pago.monto)}</strong>
                  <span>{pago.cita_inicio ? formatLaPazDateTime(pago.cita_inicio) : 'Cita asociada'}</span>
                </div>
                <span className={`payment-status ${paymentStatusClass(pago.estado)}`}>{pago.estado}</span>
              </div>
            ))}
            {hasMorePayments && (
              <Button type="button" variant="quiet" onClick={() => void loadMorePayments()} disabled={loadingMorePayments}>
                {loadingMorePayments ? 'Cargando…' : 'Cargar pagos anteriores'}
              </Button>
            )}
          </section>
          <p className="policy-note">
            Adjuntar un comprobante no marca el pago como realizado. El estado lo cambia únicamente el administrador tras verificar la recepción.
          </p>
        </>
      )}
    </section>
  )
}

function QrCard({ qr }: { qr: QrPago }) {
  return (
    <article className="qr-card">
      <div className="qr-card-heading">
        <div>
          <h2>{qr.nombre}</h2>
          {qr.descripcion && <p>{qr.descripcion}</p>}
          {qr.activo && <span className="status-label">QR vigente</span>}
          {!qr.activo && <span className="muted-label">Versión anterior</span>}
          <small>Registrado: {formatLaPazDateTime(qr.creado_en)}</small>
        </div>
      </div>
      {qr.imagen_firmada
        ? <img className="qr-image" src={qr.imagen_firmada} alt={`Código QR de pago: ${qr.nombre}`} />
        : <div className="qr-image-unavailable" role="status">No se pudo obtener acceso temporal a esta imagen.</div>}
    </article>
  )
}

function QrUploadForm({ onComplete }: { onComplete: () => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [nombre, setNombre] = useState('QR del consultorio')
  const [descripcion, setDescripcion] = useState('')
  const [pendingPath, setPendingPath] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setError('')
    try {
      let path = pendingPath
      if (!nombre.trim() || nombre.trim().length > 100) throw new Error('Indica un nombre para el QR de hasta 100 caracteres.')
      if (!path) {
        if (!file) throw new Error('Selecciona una imagen JPG o PNG.')
        path = await subirQrAStorage(file)
        setPendingPath(path)
      }
      await registrarQr(path, nombre, descripcion || null)
      setPendingPath(null)
      setFile(null)
      setNombre('QR del consultorio')
      setDescripcion('')
      onComplete()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo registrar el QR.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="profile-card qr-upload" onSubmit={submit}>
      <h2>Subir nuevo QR</h2>
      {!pendingPath && (
        <div className="field">
          <label htmlFor="qr-file">Imagen JPG o PNG</label>
          <input
            id="qr-file"
            type="file"
            accept=".jpg,.jpeg,.png,image/jpeg,image/png"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            required
          />
        </div>
      )}
      <div className="field">
        <label htmlFor="qr-name">Nombre</label>
        <input id="qr-name" value={nombre} onChange={(event) => setNombre(event.target.value)} maxLength={100} required />
      </div>
      <div className="field">
        <label htmlFor="qr-description">Descripción (opcional)</label>
        <textarea
          id="qr-description"
          rows={3}
          value={descripcion}
          onChange={(event) => setDescripcion(event.target.value)}
        />
      </div>
      {pendingPath && (
        <p role="status">
          La imagen se subió. Si no se pudo registrar, reintenta la vinculación sin volver a subirla.
        </p>
      )}
      <p className="helper-text">Se admiten JPG/PNG de hasta 5 MiB. El sistema conserva todas las versiones anteriores.</p>
      {error && <div className="alert" role="alert">{error}</div>}
      <Button type="submit" disabled={saving || (!pendingPath && !file)}>
        {saving ? 'Procesando…' : pendingPath ? 'Reintentar registro' : 'Subir y registrar QR'}
      </Button>
    </form>
  )
}

function paymentStatusClass(status: Pago['estado']): string {
  if (status === 'pendiente') return 'payment-pending'
  if (status === 'en revisión') return 'payment-in-review'
  if (status === 'realizado') return 'payment-complete'
  return 'payment-unknown'
}
