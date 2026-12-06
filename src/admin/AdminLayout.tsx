import { useCallback, useEffect, useState } from 'react'
import '../styles/admin.css'
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { LogoMark } from '../components/Logo'
import { Spinner, useTitle } from '../components/ui'
import {
  IconGrid, IconBriefcase, IconFile, IconUsers, IconInbox, IconLogout, IconMenu, IconX, IconExternal, IconPlus, IconShield,
} from '../components/Icons'

export interface AdminCounts { novas: number; publicadas: number; candidatos: number; mensagens: number }

const TITLES: [RegExp, string][] = [
  [/^\/admin\/?$/, 'Visão geral'],
  [/^\/admin\/vagas\/nova/, 'Nova vaga'],
  [/^\/admin\/vagas\/.+/, 'Editar vaga'],
  [/^\/admin\/vagas/, 'Vagas'],
  [/^\/admin\/candidaturas/, 'Candidaturas'],
  [/^\/admin\/candidatos/, 'Candidatos'],
  [/^\/admin\/mensagens/, 'Mensagens e feedback'],
]

/** Encerra a sessão da equipe após 30 minutos sem atividade. */
function useIdleLogout(minutes: number, onIdle: () => void) {
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>
    const reset = () => { clearTimeout(t); t = setTimeout(onIdle, minutes * 60_000) }
    const evs = ['mousemove', 'keydown', 'click', 'touchstart', 'scroll']
    evs.forEach((e) => window.addEventListener(e, reset, { passive: true }))
    reset()
    return () => { clearTimeout(t); evs.forEach((e) => window.removeEventListener(e, reset)) }
  }, [minutes, onIdle])
}

export default function AdminLayout() {
  const { ready, session, profile, isAdmin, signOut } = useAuth()
  const loc = useLocation()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const [counts, setCounts] = useState<AdminCounts>({ novas: 0, publicadas: 0, candidatos: 0, mensagens: 0 })
  const title = TITLES.find(([re]) => re.test(loc.pathname))?.[1] ?? 'Painel'
  useTitle(`${title} · Painel`)

  const loadCounts = useCallback(async () => {
    const head = { count: 'exact' as const, head: true }
    const [a, b, c, d] = await Promise.all([
      supabase.from('applications').select('id', head).eq('status', 'enviada'),
      supabase.from('opportunities').select('id', head).eq('status', 'publicada'),
      supabase.from('profiles').select('id', head).eq('role', 'candidato'),
      supabase.from('messages').select('id', head).eq('handled', false),
    ])
    setCounts({ novas: a.count ?? 0, publicadas: b.count ?? 0, candidatos: c.count ?? 0, mensagens: d.count ?? 0 })
  }, [])

  useEffect(() => { if (isAdmin) loadCounts() }, [isAdmin, loadCounts, loc.pathname])
  useEffect(() => { setOpen(false) }, [loc.pathname])

  const logout = useCallback(async () => { await signOut(); nav('/entrar?voltar=/admin', { replace: true }) }, [signOut, nav])
  useIdleLogout(30, logout)

  if (!ready || (session && !profile)) return <div className="adm-loading"><Spinner /></div>
  if (!session) return <Navigate to="/entrar?voltar=/admin" replace />
  if (!isAdmin) {
    return (
      <div className="adm-denied">
        <IconShield size={40} />
        <h1>Acesso restrito</h1>
        <p>Esta área é exclusiva da equipe do AvançaTEC.</p>
        <Link to="/" className="btn btn-primary">Voltar ao site</Link>
      </div>
    )
  }

  const item = (to: string, icon: React.ReactNode, label: string, badge?: number, tone = '') => (
    <NavLink to={to} end={to === '/admin'} className="adm-nav-item">
      {icon}<span>{label}</span>{!!badge && <em className={`adm-badge ${tone}`}>{badge}</em>}
    </NavLink>
  )

  return (
    <div className="adm">
      <aside className={`adm-side ${open ? 'is-open' : ''}`}>
        <div className="adm-brand">
          <LogoMark size={34} />
          <div><b>Avança<span>TEC</span></b><small>Painel da equipe</small></div>
          <button className="icon-btn adm-close" onClick={() => setOpen(false)} aria-label="Fechar menu"><IconX /></button>
        </div>
        <Link to="/admin/vagas/nova" className="btn btn-primary btn-block adm-new"><IconPlus size={18} /> Nova vaga</Link>
        <nav className="adm-nav">
          <span className="adm-sec">Acompanhamento</span>
          {item('/admin', <IconGrid size={19} />, 'Visão geral')}
          {item('/admin/candidaturas', <IconFile size={19} />, 'Candidaturas', counts.novas, 'hot')}
          <span className="adm-sec">Gestão</span>
          {item('/admin/vagas', <IconBriefcase size={19} />, 'Vagas', counts.publicadas)}
          {item('/admin/candidatos', <IconUsers size={19} />, 'Candidatos', counts.candidatos)}
          {item('/admin/mensagens', <IconInbox size={19} />, 'Mensagens', counts.mensagens, 'hot')}
        </nav>
        <div className="adm-side-foot">
          <Link to="/" className="adm-nav-item"><IconExternal size={19} /><span>Ver site</span></Link>
          <div className="adm-user">
            <span className="adm-av">{(profile?.full_name || profile?.email || '?')[0]!.toUpperCase()}</span>
            <div><b>{profile?.full_name || 'Equipe'}</b><small>{profile?.email}</small></div>
            <button className="icon-btn" onClick={logout} aria-label="Sair" title="Sair"><IconLogout size={18} /></button>
          </div>
        </div>
      </aside>
      {open && <div className="adm-scrim" onClick={() => setOpen(false)} />}
      <div className="adm-main">
        <header className="adm-top">
          <button className="icon-btn adm-burger" onClick={() => setOpen(true)} aria-label="Abrir menu"><IconMenu /></button>
          <h1>{title}</h1>
          <div className="adm-top-r">
            {counts.novas > 0 && <Link to="/admin/candidaturas?status=enviada" className="adm-pill">{counts.novas} candidatura(s) para encaminhar</Link>}
          </div>
        </header>
        <div className="adm-content">
          <Outlet context={{ counts, reloadCounts: loadCounts }} />
        </div>
      </div>
    </div>
  )
}
