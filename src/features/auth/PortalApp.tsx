'use client'

import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Button } from '../../components/ui/Button'
import type { Role, UserContext } from '../../lib/supabase/database'
import { supabase, supabaseConfigured } from '../../lib/supabase/client'
import { AuthForm, type AuthMode } from './components/AuthForm'
import { PasswordResetForm } from './components/PasswordResetForm'
import { registerPatient, signIn, signOut, verifySession } from './service'
import type { PatientRegistration } from './types'
import { UsuarioProfilePanel } from '../usuarios/components/UsuarioProfilePanel'
import { PacientesPanel } from '../pacientes/components/PacientesPanel'
import { PsicologosPanel } from '../psicologos/components/PsicologosPanel'
import { DisponibilidadesPanel } from '../disponibilidades/components/DisponibilidadesPanel'
import { CitasPanel } from '../citas/components/CitasPanel'
import { PagosPanel } from '../pagos/components/PagosPanel'
import { TarifaPanel } from '../tarifas/components/TarifaPanel'
import { QrPagosPanel } from '../qr-pagos/components/QrPagosPanel'
import { HistorialesClinicosPanel } from '../historiales-clinicos/components/HistorialesClinicosPanel'
import { ResumenesClinicosPanel } from '../resumenes-clinicos/components/ResumenesClinicosPanel'

const roleLabels: Record<Role, string> = {
  administrador: 'Administrador',
  psicologo: 'Psicólogo',
  paciente: 'Paciente',
}

const invitePath = '/invitacion'

function isInviteRedirect(): boolean {
  return typeof window !== 'undefined'
    && window.location.pathname.replace(/\/+$/, '') === invitePath
}

export function PortalApp() {
  const [session, setSession] = useState<Session | null>(null)
  const [context, setContext] = useState<UserContext | null>(null)
  const [checking, setChecking] = useState(supabaseConfigured)
  const [mode, setMode] = useState<AuthMode>('login')
  const [notice, setNotice] = useState<{ text: string; success?: boolean } | null>(null)
  const [recovering, setRecovering] = useState(false)
  const [settingInvitePassword, setSettingInvitePassword] = useState(isInviteRedirect)

  async function loadContext() {
    if (!supabase) return
    const { data, error } = await supabase.auth.getSession()
    if (error || !data.session) {
      setContext(null)
      return
    }
    try {
      setContext(await verifySession(data.session))
    } catch {
      setContext(null)
      setNotice({ text: 'No se pudo verificar un perfil activo para esta cuenta.' })
    }
  }

  useEffect(() => {
    if (!supabase) return
    let active = true
    void supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return
      setSession(data.session)
      if (data.session) await loadContext()
      if (active) setChecking(false)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      if (event === 'SIGNED_OUT') setRecovering(false)
      setSession(nextSession)
      setContext(null)
      if (nextSession) queueMicrotask(() => void loadContext())
      else setChecking(false)
    })
    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [])

  async function handleSignIn(email: string, password: string) {
    setNotice(null)
    setChecking(true)
    try {
      const nextSession = await signIn(email, password)
      setSession(nextSession)
      await loadContext()
    } catch {
      setNotice({ text: 'No se pudo iniciar sesión. Verifica tus datos, confirma tu correo y que tu perfil esté activo.' })
    } finally {
      setChecking(false)
    }
  }

  async function handleRegister(input: PatientRegistration) {
    setNotice(null)
    setChecking(true)
    try {
      const nextSession = await registerPatient(input)
      if (nextSession) {
        setSession(nextSession)
        await loadContext()
      } else {
        setNotice({
          text: 'Cuenta creada. Revisa tu correo para confirmar la dirección antes de iniciar sesión.',
          success: true,
        })
        setMode('login')
      }
    } catch {
      setNotice({ text: 'No se pudo crear la cuenta. Revisa los datos y vuelve a intentarlo.' })
    } finally {
      setChecking(false)
    }
  }

  async function handleSignOut() {
    try {
      await signOut()
      setSession(null)
      setContext(null)
      setNotice(null)
    } catch {
      setNotice({ text: 'No se pudo cerrar la sesión. Inténtalo de nuevo.' })
    }
  }

  function handlePasswordSet() {
    if (settingInvitePassword) {
      setSettingInvitePassword(false)
      window.history.replaceState(window.history.state, '', '/')
    }
    setRecovering(false)
    void loadContext()
  }

  if (!supabaseConfigured) return <ConfigurationScreen />
  if (checking) return <LoadingScreen />
  if (recovering || (settingInvitePassword && session)) {
    return <PasswordResetForm onComplete={handlePasswordSet} />
  }
  if (session && context?.rol) {
    return <RoleLayout role={context.rol} email={session.user.email ?? ''} onSignOut={handleSignOut} />
  }
  if (session && !context) return <ProfileUnavailable onSignOut={handleSignOut} />

  return (
    <AuthForm
      mode={mode}
      onModeChange={(nextMode) => { setNotice(null); setMode(nextMode) }}
      onSignIn={handleSignIn}
      onRegister={handleRegister}
      notice={notice}
      loading={checking}
    />
  )
}

function Brand() {
  return (
    <div className="brand" aria-label="Consultorio, atención psicológica">
      <div className="brand-mark" aria-hidden="true">c</div>
      <div>consultorio<small>atención psicológica</small></div>
    </div>
  )
}

function RoleLayout({
  role, email, onSignOut,
}: { role: Role; email: string; onSignOut: () => void }) {
  const [view, setView] = useState<'home' | 'profile' | 'pacientes' | 'psicologos' | 'disponibilidad' | 'citas' | 'pagos' | 'tarifa' | 'qr-pagos' | 'historiales-clinicos' | 'resumenes-clinicos'>('home')
  const content: Record<Role, { eyebrow: string; title: string; description: string; cards: { title: string; description: string; view: 'pacientes' | 'citas' | 'pagos' | 'historiales-clinicos' }[] }> = {
    administrador: {
      eyebrow: 'Panel administrativo',
      title: 'Bienvenido a tu espacio de trabajo.',
      description: 'Desde aquí podrás acompañar la organización del consultorio y la atención de sus pacientes.',
      cards: [
        { title: 'Pacientes', description: 'Consulta y gestiona la información administrativa.', view: 'pacientes' },
        { title: 'Citas', description: 'Consulta y gestiona las citas del consultorio.', view: 'citas' },
        { title: 'Pagos', description: 'Revisa los pagos y sus comprobantes.', view: 'pagos' },
      ],
    },
    psicologo: {
      eyebrow: 'Espacio profesional',
      title: 'Tu trabajo empieza con una buena escucha.',
      description: 'Este espacio está pensado para acompañar tu práctica profesional y la atención de tus pacientes.',
      cards: [
        { title: 'Tu agenda', description: 'Consulta tus citas y horarios de atención.', view: 'citas' },
        { title: 'Historiales clínicos', description: 'Consulta la información disponible según las autorizaciones vigentes.', view: 'historiales-clinicos' },
      ],
    },
    paciente: {
      eyebrow: 'Tu espacio de atención',
      title: 'Nos alegra acompañarte.',
      description: 'Aquí comienza tu espacio personal para organizar tu atención psicológica.',
      cards: [
        { title: 'Mis citas', description: 'Consulta tus citas o elige un horario disponible.', view: 'citas' },
        { title: 'Mis pagos', description: 'Consulta tus montos y comprobantes.', view: 'pagos' },
      ],
    },
  }
  const info = content[role]
  const initials = email.slice(0, 1).toUpperCase() || 'U'
  return (
    <div className="portal">
      <a className="skip-link" href="#contenido-principal">Saltar al contenido</a>
      <aside className="sidebar" aria-label="Navegación principal">
        <Brand />
        <div className="nav-label">Espacio de trabajo</div>
        <button className={`nav-item ${view === 'home' ? 'nav-current' : ''}`} aria-current={view === 'home' ? 'page' : undefined} onClick={() => setView('home')}>
          <span className="nav-dot" />Resumen
        </button>
        <button className={`nav-item ${view === 'profile' ? 'nav-current' : ''}`} aria-current={view === 'profile' ? 'page' : undefined} onClick={() => setView('profile')}>
          <span className="nav-dot" />Mi perfil
        </button>
        {role !== 'psicologo' && (
          <button className={`nav-item ${view === 'pacientes' ? 'nav-current' : ''}`} aria-current={view === 'pacientes' ? 'page' : undefined} onClick={() => setView('pacientes')}>
            <span className="nav-dot" />{role === 'administrador' ? 'Pacientes' : 'Mi información'}
          </button>
        )}
        {role === 'psicologo' && (
          <button className={`nav-item ${view === 'historiales-clinicos' ? 'nav-current' : ''}`} aria-current={view === 'historiales-clinicos' ? 'page' : undefined} onClick={() => setView('historiales-clinicos')}>
            <span className="nav-dot" />Historiales clínicos
          </button>
        )}
        {role === 'paciente' && (
          <button className={`nav-item ${view === 'resumenes-clinicos' ? 'nav-current' : ''}`} aria-current={view === 'resumenes-clinicos' ? 'page' : undefined} onClick={() => setView('resumenes-clinicos')}>
            <span className="nav-dot" />Mis resúmenes clínicos
          </button>
        )}
        <button className={`nav-item ${view === 'psicologos' ? 'nav-current' : ''}`} aria-current={view === 'psicologos' ? 'page' : undefined} onClick={() => setView('psicologos')}>
          <span className="nav-dot" />Psicólogos
        </button>
        <button className={`nav-item ${view === 'disponibilidad' ? 'nav-current' : ''}`} aria-current={view === 'disponibilidad' ? 'page' : undefined} onClick={() => setView('disponibilidad')}>
          <span className="nav-dot" />Disponibilidad
        </button>
        <button className={`nav-item ${view === 'citas' ? 'nav-current' : ''}`} aria-current={view === 'citas' ? 'page' : undefined} onClick={() => setView('citas')}>
          <span className="nav-dot" />Citas
        </button>
        {role !== 'psicologo' && (
          <button className={`nav-item ${view === 'pagos' ? 'nav-current' : ''}`} aria-current={view === 'pagos' ? 'page' : undefined} onClick={() => setView('pagos')}>
            <span className="nav-dot" />{role === 'administrador' ? 'Pagos' : 'Mis pagos'}
          </button>
        )}
        {role === 'administrador' && (
          <button className={`nav-item ${view === 'tarifa' ? 'nav-current' : ''}`} aria-current={view === 'tarifa' ? 'page' : undefined} onClick={() => setView('tarifa')}>
            <span className="nav-dot" />Tarifa
          </button>
        )}
        {role !== 'psicologo' && (
          <button className={`nav-item ${view === 'qr-pagos' ? 'nav-current' : ''}`} aria-current={view === 'qr-pagos' ? 'page' : undefined} onClick={() => setView('qr-pagos')}>
            <span className="nav-dot" />{role === 'administrador' ? 'QR de pago' : 'QR e instrucciones'}
          </button>
        )}
        <div className="sidebar-bottom">
          <div className="user-mini">
            <div className="avatar" aria-hidden="true">{initials}</div>
            <div><strong>{email}</strong><span>{roleLabels[role]}</span></div>
          </div>
        </div>
      </aside>
      <main className="portal-main" id="contenido-principal" tabIndex={-1}>
        <header className="topbar">
          <div className="topbar-caption">Consultorio / {viewLabel(view, role)}</div>
          <div className="topbar-actions">
            <span className="role-pill">{roleLabels[role]}</span>
            <Button variant="quiet" type="button" onClick={() => setView(view === 'home' ? 'profile' : 'home')}>
              {view === 'home' ? 'Mi perfil' : 'Resumen'}
            </Button>
            <Button variant="quiet" type="button" onClick={onSignOut}>Cerrar sesión</Button>
          </div>
        </header>
        {view === 'profile' ? (
          <UsuarioProfilePanel email={email} onBack={() => setView('home')} />
        ) : view === 'pacientes' ? (
          <PacientesPanel role={role} />
        ) : view === 'psicologos' ? (
          <PsicologosPanel role={role} />
        ) : view === 'disponibilidad' ? (
          <DisponibilidadesPanel role={role} />
        ) : view === 'citas' ? (
          <CitasPanel role={role} />
        ) : view === 'pagos' ? (
          <PagosPanel role={role} />
        ) : view === 'tarifa' && role === 'administrador' ? (
          <TarifaPanel />
        ) : view === 'qr-pagos' && role !== 'psicologo' ? (
          <QrPagosPanel role={role} />
        ) : view === 'historiales-clinicos' && role === 'psicologo' ? (
          <HistorialesClinicosPanel />
        ) : view === 'resumenes-clinicos' && role === 'paciente' ? (
          <ResumenesClinicosPanel />
        ) : <>
        <section className="welcome">
          <div className="eyebrow">{info.eyebrow}</div>
          <h1>{info.title}</h1>
          <p>{info.description}</p>
        </section>
        <section className="welcome-grid" aria-label="Información del espacio">
          {info.cards.map(({ title, description, view: destination }) => (
            <article className="welcome-card" key={title}>
              <h2>{title}</h2>
              <p>{description}</p>
              <Button type="button" variant="quiet" onClick={() => setView(destination)}>Ir a {title.toLowerCase()}</Button>
            </article>
          ))}
        </section>
        <aside className="privacy-note">
          <div className="privacy-icon" aria-hidden="true">◇</div>
          <div>
            <strong>Tu información se trata con cuidado</strong>
            <p>El acceso a la información depende de tu rol y de las autorizaciones definidas para el sistema.</p>
          </div>
        </aside>
        </>}
      </main>
    </div>
  )
}

function viewLabel(view: 'home' | 'profile' | 'pacientes' | 'psicologos' | 'disponibilidad' | 'citas' | 'pagos' | 'tarifa' | 'qr-pagos' | 'historiales-clinicos' | 'resumenes-clinicos', role: Role): string {
  if (view === 'profile') return 'Mi perfil'
  if (view === 'pacientes') return role === 'paciente' ? 'Mi información' : 'Pacientes'
  if (view === 'psicologos') return 'Psicólogos'
  if (view === 'disponibilidad') return 'Disponibilidad'
  if (view === 'citas') return 'Citas'
  if (view === 'pagos') return role === 'administrador' ? 'Pagos' : 'Mis pagos'
  if (view === 'tarifa') return 'Tarifa'
  if (view === 'qr-pagos') return role === 'administrador' ? 'QR de pago' : 'QR e instrucciones'
  if (view === 'historiales-clinicos') return 'Historiales clínicos'
  if (view === 'resumenes-clinicos') return 'Mis resúmenes clínicos'
  return 'Resumen'
}

function ConfigurationScreen() {
  return (
    <main className="auth-page">
      <aside className="auth-aside"><Brand /><div className="aside-copy"><div className="eyebrow">Configuración inicial</div><h1>Un espacio para cuidar de ti.</h1></div><div className="aside-foot">Consultorio · Atención psicológica</div></aside>
      <section className="auth-main">
        <div className="auth-card">
          <div className="eyebrow">Conexión pendiente</div>
          <h2>Configura el acceso</h2>
          <p className="auth-subtitle">Para iniciar, configura la URL del proyecto Supabase y su clave pública (publishable/anon).</p>
          <div className="config-note">
            Define <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_ANON_KEY</code> en el entorno local. No uses una clave <code>service_role</code> ni otros secretos en variables <code>VITE_*</code>.
          </div>
        </div>
      </section>
    </main>
  )
}

function ProfileUnavailable({ onSignOut }: { onSignOut: () => void }) {
  return (
    <main className="loading-page">
      <section className="auth-card">
        <h2>Perfil no disponible</h2>
        <p className="auth-subtitle">No se pudo verificar un perfil activo para esta cuenta. El acceso al portal está restringido.</p>
        <Button onClick={onSignOut}>Cerrar sesión</Button>
      </section>
    </main>
  )
}

function LoadingScreen() {
  return <main className="loading-page"><div role="status"><div className="spinner" /><span>Verificando tu acceso…</span></div></main>
}
