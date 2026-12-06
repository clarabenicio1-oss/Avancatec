import { useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { configured } from '../lib/supabase'
import { Logo } from './Logo'
import { IconBriefcase, IconLogout, IconMenu, IconShield, IconUser, IconX, IconFile } from './Icons'
import { Spinner } from './ui'
import { InstallPrompt } from './InstallPrompt'

function Header() {
  const { session, profile, isAdmin, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const loc = useLocation()
  const nav = useNavigate()
  const dark = loc.pathname === '/'

  useEffect(() => { setOpen(false) }, [loc.pathname])
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12)
    on(); window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])

  const first = profile?.full_name?.split(' ')[0]

  return (
    <header className={`site-header ${dark && !scrolled ? 'is-dark' : ''} ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="container header-row">
        <Link to="/" className="header-logo" aria-label="AvançaTEC — início"><Logo light={dark && !scrolled} /></Link>
        <nav className={`main-nav ${open ? 'is-open' : ''}`} aria-label="Principal">
          <NavLink to="/vagas">Vagas</NavLink>
          <NavLink to="/empresas">Para empresas</NavLink>
          <NavLink to="/sobre">Sobre</NavLink>
          {session && <NavLink to="/candidaturas">Minhas candidaturas</NavLink>}
          {isAdmin && <NavLink to="/admin" className="nav-admin"><IconShield size={16} /> Painel</NavLink>}
          <div className="nav-actions">
            {session ? (
              <>
                <Link to="/perfil" className="btn btn-primary btn-sm"><IconUser size={16} /> {first ? `Olá, ${first}` : 'Meu perfil'}</Link>
                <button className="btn btn-ghost btn-sm" onClick={async () => { await signOut(); nav('/') }}><IconLogout size={16} /> Sair</button>
              </>
            ) : (
              <>
                <Link to="/entrar" className="btn btn-ghost btn-sm">Entrar</Link>
                <Link to="/cadastro" className="btn btn-primary btn-sm">Criar perfil grátis</Link>
              </>
            )}
          </div>
        </nav>
        <button className="icon-btn burger" aria-label={open ? 'Fechar menu' : 'Abrir menu'} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? <IconX /> : <IconMenu />}
        </button>
      </div>
    </header>
  )
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <Logo light />
          <p className="footer-tag">Conectando quem se forma no ensino técnico às primeiras oportunidades de estágio, aprendizagem e emprego.</p>
        </div>
        <div>
          <h4>Candidatos</h4>
          <Link to="/vagas">Ver vagas</Link>
          <Link to="/cadastro">Criar perfil</Link>
          <Link to="/perfil">Meu perfil</Link>
          <Link to="/candidaturas">Minhas candidaturas</Link>
        </div>
        <div>
          <h4>Organizações</h4>
          <Link to="/empresas">Divulgar uma vaga</Link>
          <Link to="/sobre">Sobre o AvançaTEC</Link>
          <Link to="/sobre#contato">Fale com a equipe</Link>
        </div>
        <div>
          <h4>Transparência</h4>
          <Link to="/privacidade">Privacidade e dados (LGPD)</Link>
          <Link to="/admin" className="footer-admin"><IconShield size={14} /> Área da equipe</Link>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} AvançaTEC · Versão inicial (MVP)</span>
        <span>Feito para quem está começando.</span>
      </div>
    </footer>
  )
}

/** Barra inferior no celular para os atalhos principais. */
function MobileTabbar() {
  const { session } = useAuth()
  return (
    <nav className="tabbar" aria-label="Atalhos">
      <NavLink to="/vagas"><IconBriefcase size={20} /><span>Vagas</span></NavLink>
      <NavLink to="/candidaturas"><IconFile size={20} /><span>Candidaturas</span></NavLink>
      <NavLink to={session ? '/perfil' : '/entrar'}><IconUser size={20} /><span>{session ? 'Perfil' : 'Entrar'}</span></NavLink>
    </nav>
  )
}

export function SiteLayout() {
  const loc = useLocation()
  useEffect(() => { if (!loc.hash) window.scrollTo(0, 0) }, [loc.pathname, loc.hash])
  return (
    <div className="site">
      {!configured && <div className="config-warn">Configuração pendente: defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY.</div>}
      <a href="#conteudo" className="skip">Pular para o conteúdo</a>
      <Header />
      <main id="conteudo"><Outlet /></main>
      <Footer />
      <MobileTabbar />
      <InstallPrompt />
    </div>
  )
}

/** Exige login. Admin não precisa de perfil de candidato. */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { ready, session } = useAuth()
  const loc = useLocation()
  if (!ready) return <div className="page"><Spinner /></div>
  if (!session) return <Navigate to={`/entrar?voltar=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  return <>{children}</>
}
