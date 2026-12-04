'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '../../../components/ui/Button'
import { Field } from '../../../components/ui/Field'
import type { PatientRegistration } from '../types'
import { requestPasswordReset } from '../service'

export type AuthMode = 'login' | 'register' | 'recover'

export function AuthForm({
  mode,
  onModeChange,
  onSignIn,
  onRegister,
  notice,
  loading,
}: {
  mode: AuthMode
  onModeChange: (mode: AuthMode) => void
  onSignIn: (email: string, password: string) => Promise<void>
  onRegister: (input: PatientRegistration) => Promise<void>
  notice: { text: string; success?: boolean } | null
  loading: boolean
}) {
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [recoverySent, setRecoverySent] = useState(false)
  const registering = mode === 'register'
  const recovering = mode === 'recover'

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setSubmitting(true)
    setError('')
    try {
      const email = String(form.get('email') ?? '').trim()
      if (recovering) {
        await requestPasswordReset(email)
        setRecoverySent(true)
        return
      }
      const password = String(form.get('password') ?? '')
      if (!registering) {
        await onSignIn(email, password)
        return
      }
      const fechaNacimiento = String(form.get('fecha_nacimiento') ?? '')
      if (fechaNacimiento > localDate()) {
        setError('La fecha de nacimiento no puede ser futura.')
        return
      }
      await onRegister({
        email,
        password,
        nombres: String(form.get('nombres') ?? '').trim(),
        apellidos: String(form.get('apellidos') ?? '').trim(),
        ci: optionalValue(form, 'ci'),
        telefono: optionalValue(form, 'telefono'),
        fecha_nacimiento: fechaNacimiento,
        direccion: optionalValue(form, 'direccion'),
      })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo completar la operación.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <aside className="auth-aside">
        <Brand />
        <div className="aside-copy">
          <div className="eyebrow">Un espacio para cuidarte</div>
          <h1>Tu bienestar merece tiempo y cuidado.</h1>
          <p>Un espacio de atención psicológica pensado para acompañarte con confianza y respeto.</p>
        </div>
        <div className="aside-foot">Atención profesional, con privacidad y calidez.</div>
      </aside>
      <section className="auth-main">
        <div className="auth-card">
          <div className="eyebrow">{recovering ? 'Recupera tu acceso' : registering ? 'Comienza aquí' : 'Bienvenido de nuevo'}</div>
          <h2>{recovering ? 'Recuperar contraseña' : registering ? 'Crea tu cuenta' : 'Inicia sesión'}</h2>
          <p className="auth-subtitle">
            {recovering ? 'Ingresa tu correo para solicitar un enlace de recuperación.' : registering ? 'Regístrate para acceder a tu espacio de atención.' : 'Ingresa con tu correo y contraseña para continuar.'}
          </p>
          <form onSubmit={submit}>
            {registering && (
              <>
                <div className="form-grid">
                  <Field label="Nombres" name="nombres" required autoComplete="given-name" maxLength={100} />
                  <Field label="Apellidos" name="apellidos" required autoComplete="family-name" maxLength={100} />
                </div>
                <div className="form-grid">
                  <Field label="Fecha de nacimiento" name="fecha_nacimiento" type="date" required />
                  <Field label="Documento de identidad" name="ci" maxLength={30} />
                </div>
                <div className="form-grid">
                  <Field label="Teléfono" name="telefono" type="tel" maxLength={20} autoComplete="tel" />
                  <Field label="Dirección" name="direccion" maxLength={4096} autoComplete="street-address" />
                </div>
              </>
            )}
            <Field label="Correo electrónico" name="email" type="email" required autoComplete="email" maxLength={254} />
            {!recovering && <Field
              label="Contraseña"
              name="password"
              type="password"
              required
              autoComplete={registering ? 'new-password' : 'current-password'}
            />}
            {recoverySent && recovering && <div className="alert alert-success" role="status">Si el correo corresponde a una cuenta, revisa tu bandeja de entrada para continuar.</div>}
            {notice && <div className={`alert ${notice.success ? 'alert-success' : ''}`} role={notice.success ? 'status' : 'alert'}>{notice.text}</div>}
            {error && <div className="alert" role="alert">{error}</div>}
            <Button className="button-full" type="submit" disabled={loading || submitting}>
              {loading || submitting ? 'Un momento…' : recovering ? 'Enviar enlace' : registering ? 'Crear cuenta' : 'Ingresar'}
              {!loading && !submitting && <span aria-hidden="true">→</span>}
            </Button>
          </form>
          {!registering && !recovering && <p className="auth-switch"><button className="text-button" type="button" onClick={() => { setError(''); setRecoverySent(false); onModeChange('recover') }}>¿Olvidaste tu contraseña?</button></p>}
          <p className="auth-switch">
            {recovering ? '¿Recordaste tu contraseña?' : registering ? '¿Ya tienes cuenta?' : '¿Aún no tienes cuenta?'}{' '}
            <button
              className="text-button"
              type="button"
              onClick={() => { setError(''); setRecoverySent(false); onModeChange(registering || recovering ? 'login' : 'register') }}
            >
              {registering || recovering ? 'Inicia sesión' : 'Regístrate'}
            </button>
          </p>
        </div>
      </section>
    </main>
  )
}

function optionalValue(form: FormData, name: string): string | null {
  const value = String(form.get(name) ?? '').trim()
  return value || null
}

function localDate(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/La_Paz',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const get = (type: string) => parts.find((part) => part.type === type)?.value
  return `${get('year')}-${get('month')}-${get('day')}`
}

function Brand() {
  return (
    <div className="brand" aria-label="Consultorio, atención psicológica">
      <div className="brand-mark" aria-hidden="true">c</div>
      <div>consultorio<small>atención psicológica</small></div>
    </div>
  )
}
