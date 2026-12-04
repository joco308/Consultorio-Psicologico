'use client'

import { useEffect, useState } from 'react'
import { formatLaPazDateTime } from '../../../lib/utils/time-la-paz'
import { EmptyState } from '../../../components/ui/EmptyState'
import { getMisResumenesClinicos, type ResumenClinico } from '../queries'

export function ResumenesClinicosPanel() {
  const [resumenes, setResumenes] = useState<ResumenClinico[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    void getMisResumenesClinicos()
      .then((rows) => { if (active) setResumenes(rows) })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'No se pudieron consultar los resúmenes.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  return (
    <section className="feature-page">
      <div className="profile-heading">
        <div>
          <div className="eyebrow">Información autorizada</div>
          <h1>Mis resúmenes clínicos</h1>
          <p>Aquí solo aparece el resumen que el sistema haya autorizado para tu cuenta.</p>
        </div>
      </div>
      {error && <div className="alert" role="alert">{error}</div>}
      {loading && <p role="status">Consultando resúmenes autorizados…</p>}
      {!loading && !error && resumenes.length === 0 && (
        <EmptyState>
          No hay resúmenes clínicos autorizados para mostrar. La publicación y autorización permanecen bloqueadas mientras PD-02 esté pendiente.
        </EmptyState>
      )}
      {resumenes.map((resumen) => <ResumenCard key={resumen.id} resumen={resumen} />)}
    </section>
  )
}

function ResumenCard({ resumen }: { resumen: ResumenClinico }) {
  return (
    <article className="clinical-record-card">
      <h2>Resumen clínico</h2>
      <p className="clinical-record-meta">Actualizado: {formatLaPazDateTime(resumen.actualizado_en)}</p>
      <p className="clinical-record-content">{resumen.contenido}</p>
    </article>
  )
}
