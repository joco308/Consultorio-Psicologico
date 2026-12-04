'use client'

import { useEffect, useState } from 'react'
import { formatLaPazDateTime } from '../../../lib/utils/time-la-paz'
import { EmptyState } from '../../../components/ui/EmptyState'
import { getMisHistorialesClinicos } from '../queries'
import type { HistorialClinico } from '../types'

export function HistorialesClinicosPanel() {
  const [historiales, setHistoriales] = useState<HistorialClinico[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    void getMisHistorialesClinicos()
      .then((rows) => { if (active) setHistoriales(rows) })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'No se pudieron consultar los historiales.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  return (
    <section className="feature-page">
      <div className="profile-heading">
        <div>
          <div className="eyebrow">Información profesional protegida</div>
          <h1>Historiales clínicos</h1>
          <p>Solo se muestran los historiales permitidos por la autorización clínica vigente.</p>
        </div>
      </div>
      {error && <div className="alert" role="alert">{error}</div>}
      {loading && <p role="status">Consultando autorizaciones clínicas…</p>}
      {!loading && !error && historiales.length === 0 && (
        <EmptyState>
          No hay historiales disponibles. El acceso requiere una relación clínica explícita; esta pantalla no crea ni modifica autorizaciones (PD-01).
        </EmptyState>
      )}
      {historiales.map((historial) => (
        <article className="clinical-record-card" key={historial.id}>
          <h2>Historial clínico</h2>
          <p className="clinical-record-meta">Creado: {formatLaPazDateTime(historial.creado_en)}</p>
          <h3>Antecedentes</h3>
          {historial.antecedentes
            ? <p className="clinical-record-content">{historial.antecedentes}</p>
            : <p className="empty-inline">Sin antecedentes registrados.</p>}
        </article>
      ))}
    </section>
  )
}
