'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '../../../components/ui/Button'
import { adjuntarComprobante, subirComprobanteAStorage } from '../actions'
import type { EstadoPago } from '../../pagos/types'

export function ComprobanteForm({
  pagoId,
  estado,
  cantidadComprobantes,
  onComplete,
}: {
  pagoId: number
  estado: EstadoPago
  cantidadComprobantes: number
  onComplete: () => void
}) {
  const [file, setFile] = useState<File | null>(null)
  const [pendingPath, setPendingPath] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const allowed = estado === 'en revisión' ||
    (estado === 'pendiente' && cantidadComprobantes === 0)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!allowed || saving) return
    setSaving(true)
    setError('')
    try {
      let path = pendingPath
      if (!path) {
        if (!file) throw new Error('Selecciona un archivo de comprobante.')
        path = await subirComprobanteAStorage(file)
        setPendingPath(path)
      }
      await adjuntarComprobante({ pago_id: pagoId, archivo_uri: path })
      setPendingPath(null)
      setFile(null)
      onComplete()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo adjuntar el comprobante.')
    } finally {
      setSaving(false)
    }
  }

  if (!allowed) {
    return (
      <div className="receipt-policy-note">
        {estado === 'pendiente' && cantidadComprobantes > 0
          ? 'Ya existe evidencia mientras el pago está pendiente. No se permite otra carga según el contrato actual.'
          : estado === 'realizado'
            ? 'No se permiten nuevas cargas para pagos realizados mientras PD-05 siga pendiente.'
            : 'No se puede adjuntar evidencia mientras el estado del pago no esté reconocido.'}
      </div>
    )
  }

  return (
    <form className="receipt-upload" onSubmit={submit}>
      <h3>{estado === 'en revisión' ? 'Reenviar comprobante' : 'Enviar comprobante'}</h3>
      <p>JPG, PNG o PDF, hasta 5 MiB. La carga conserva el estado actual del pago.</p>
      {!pendingPath && (
        <div className="field">
          <label htmlFor={`receipt-file-${pagoId}`}>Archivo de comprobante</label>
          <input
            id={`receipt-file-${pagoId}`}
            type="file"
            accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            required
          />
        </div>
      )}
      {pendingPath && (
        <p role="status">
          El archivo ya se subió. Si la asociación falló, puedes reintentar vincularlo sin volver a subirlo.
        </p>
      )}
      {error && <div className="alert" role="alert">{error}</div>}
      <Button type="submit" disabled={saving || (!pendingPath && !file)}>
        {saving ? 'Procesando…' : pendingPath ? 'Reintentar vinculación' : 'Subir y enviar comprobante'}
      </Button>
    </form>
  )
}
