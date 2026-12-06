import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase, friendlyError } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { LogoMark } from '../components/Logo'
import { IconCheck, IconEye, IconMail, IconArrowRight } from '../components/Icons'
import { useTitle, ErrorBox } from '../components/ui'

/** Só aceita caminhos internos no "voltar" (evita redirecionamento para sites externos). */
function safeBack(v: string | null) {
  return v && v.startsWith('/') && !v.startsWith('//') ? v : null
}

function AuthShell({ title, sub, children, side }: { title: string; sub: string; children: ReactNode; side?: ReactNode }) {
  return (
    <div className="auth">
      <div className="auth-side">
        <div className="auth-side-in">
          <LogoMark size={56} />
          {side ?? (
            <>
              <h2>Sua formação técnica merece ser vista.</h2>
              <ul>
                <li><IconCheck size={18} /> Perfil com projetos e competências</li>
                <li><IconCheck size={18} /> Vagas de estágio, aprendiz e 1º emprego</li>
                <li><IconCheck size={18} /> Compatibilidade com o seu curso</li>
              </ul>
            </>
          )}
        </div>
        <div className="auth-side-grid" aria-hidden="true" />
      </div>
      <div className="auth-main">
        <div className="auth-card">
          <h1>{title}</h1>
          <p className="muted">{sub}</p>
          {children}
        </div>
      </div>
    </div>
  )
}

function PasswordField({ id, value, onChange, label = 'Senha', autoComplete }: {
  id: string; value: string; onChange: (v: string) => void; label?: string; autoComplete: string
}) {
  const [show, setShow] = useState(false)
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="pw">
        <input id={id} type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete} required minLength={autoComplete === 'new-password' ? 8 : 1} maxLength={72} />
        <button type="button" className="pw-toggle" onClick={() => setShow((v) => !v)} aria-label={show ? 'Esconder senha' : 'Mostrar senha'}>
          <IconEye size={18} />
        </button>
      </div>
    </div>
  )
}

function strength(pw: string) {
  let s = 0
  if (pw.length >= 8) s++
  if (pw.length >= 12) s++
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++
  if (/\d/.test(pw)) s++
  if (/[^A-Za-z0-9]/.test(pw)) s++
  return Math.min(4, s)
}
function StrengthBar({ pw }: { pw: string }) {
  if (!pw) return null
  const s = strength(pw)
  const label = ['Muito fraca', 'Fraca', 'Razoável', 'Boa', 'Forte'][s]
  return (
    <div className={`strength s${s}`}><span><i /><i /><i /><i /></span>{label}</div>
  )
}

/* ───────────────────────── Entrar ───────────────────────── */
export function Login() {
  useTitle('Entrar')
  const { session, ready } = useAuth()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const back = safeBack(params.get('voltar'))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  if (ready && session) return <Navigate to={back || '/vagas'} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setErr('')
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (error) return setErr(friendlyError(error))
    nav(back || '/vagas', { replace: true })
  }

  return (
    <AuthShell title="Bem-vindo de volta" sub="Entre para ver suas vagas compatíveis e candidaturas.">
      <form onSubmit={submit} className="form">
        <div className="field">
          <label htmlFor="email">E-mail</label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required maxLength={254} />
        </div>
        <PasswordField id="senha" value={password} onChange={setPassword} autoComplete="current-password" />
        <div className="form-row-end"><Link to="/recuperar-senha" className="link">Esqueci minha senha</Link></div>
        {err && <ErrorBox text={err} />}
        <button className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
      </form>
      <p className="auth-alt">Ainda não tem perfil? <Link to={`/cadastro${back ? `?voltar=${encodeURIComponent(back)}` : ''}`} className="link">Criar perfil grátis</Link></p>
    </AuthShell>
  )
}

/* ───────────────────────── Cadastro ───────────────────────── */
export function Signup() {
  useTitle('Criar perfil')
  const { session, ready } = useAuth()
  const [params] = useSearchParams()
  const back = safeBack(params.get('voltar'))
  const nav = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [sent, setSent] = useState(false)

  if (ready && session && !sent) return <Navigate to="/perfil?novo=1" replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setErr('')
    if (name.trim().split(/\s+/).length < 2) return setErr('Informe nome e sobrenome.')
    if (password.length < 8) return setErr('A senha precisa ter pelo menos 8 caracteres.')
    if (strength(password) < 2) return setErr('Use uma senha mais forte: misture letras e números.')
    if (!consent) return setErr('Para continuar, aceite a política de privacidade.')
    setBusy(true)
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: name.trim().slice(0, 120), consent: 'true' },
        emailRedirectTo: `${window.location.origin}/perfil?novo=1`,
      },
    })
    setBusy(false)
    if (error) return setErr(friendlyError(error))
    // Supabase não revela se o e-mail já existe (identities vazio) — tratamos sem expor detalhes
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      return setErr('Este e-mail já tem cadastro. Tente entrar ou recuperar a senha.')
    }
    if (data.session) nav(back ? `/perfil?novo=1&voltar=${encodeURIComponent(back)}` : '/perfil?novo=1', { replace: true })
    else setSent(true)
  }

  if (sent) {
    return (
      <AuthShell title="Confirme seu e-mail" sub="Falta só um passo.">
        <div className="sent">
          <span className="sent-ico"><IconMail size={28} /></span>
          <p>Enviamos um link para <b>{email}</b>. Abra o e-mail e toque no link para ativar sua conta.</p>
          <p className="muted small">Não chegou? Veja a caixa de spam ou promoções. O link vale por 24 horas.</p>
          <Link to="/entrar" className="btn btn-ghost btn-block">Já confirmei, quero entrar</Link>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Crie seu perfil" sub="Gratuito. Leva menos de 5 minutos.">
      <form onSubmit={submit} className="form">
        <div className="field">
          <label htmlFor="nome">Nome completo</label>
          <input id="nome" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required maxLength={120} />
        </div>
        <div className="field">
          <label htmlFor="email">E-mail</label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required maxLength={254} />
        </div>
        <PasswordField id="senha" value={password} onChange={setPassword} autoComplete="new-password" />
        <StrengthBar pw={password} />
        <label className="check">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>Li e aceito a <Link to="/privacidade" target="_blank" className="link">política de privacidade</Link>. Meus dados serão usados apenas para conectar meu perfil a oportunidades.</span>
        </label>
        {err && <ErrorBox text={err} />}
        <button className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy ? 'Criando…' : <>Criar meu perfil <IconArrowRight /></>}</button>
      </form>
      <p className="auth-alt">Já tem conta? <Link to="/entrar" className="link">Entrar</Link></p>
    </AuthShell>
  )
}

/* ───────────────────────── Recuperar senha ───────────────────────── */
export function ForgotPassword() {
  useTitle('Recuperar senha')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [err, setErr] = useState('')
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setErr('')
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/nova-senha` })
    setBusy(false)
    // não revela se o e-mail existe; só mostra erro de limite/conexão
    if (error && /rate|fetch|network/i.test(error.message)) return setErr(friendlyError(error))
    setDone(true)
  }
  return (
    <AuthShell title="Recuperar senha" sub="Enviaremos um link para você criar uma nova senha.">
      {done ? (
        <div className="sent">
          <span className="sent-ico"><IconMail size={28} /></span>
          <p>Se houver uma conta com <b>{email}</b>, você vai receber o link em alguns minutos.</p>
          <Link to="/entrar" className="btn btn-ghost btn-block">Voltar para entrar</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="form">
          <div className="field">
            <label htmlFor="email">E-mail da sua conta</label>
            <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </div>
          {err && <ErrorBox text={err} />}
          <button className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy ? 'Enviando…' : 'Enviar link'}</button>
          <p className="auth-alt"><Link to="/entrar" className="link">Voltar</Link></p>
        </form>
      )}
    </AuthShell>
  )
}

/* ───────────────────────── Nova senha (link do e-mail) ───────────────────────── */
export function ResetPassword() {
  useTitle('Nova senha')
  const { session, ready } = useAuth()
  const nav = useNavigate()
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [waited, setWaited] = useState(false)
  useEffect(() => { const t = setTimeout(() => setWaited(true), 2500); return () => clearTimeout(t) }, [])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setErr('')
    if (pw.length < 8 || strength(pw) < 2) return setErr('Use pelo menos 8 caracteres, misturando letras e números.')
    if (pw !== pw2) return setErr('As senhas não são iguais.')
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password: pw })
    setBusy(false)
    if (error) return setErr(friendlyError(error))
    nav('/perfil', { replace: true })
  }

  if (ready && !session && waited) {
    return (
      <AuthShell title="Link expirado" sub="Esse link não é mais válido.">
        <Link to="/recuperar-senha" className="btn btn-primary btn-block">Pedir um novo link</Link>
      </AuthShell>
    )
  }
  return (
    <AuthShell title="Crie uma nova senha" sub="Escolha uma senha que você não usa em outros sites.">
      <form onSubmit={submit} className="form">
        <PasswordField id="nova" value={pw} onChange={setPw} label="Nova senha" autoComplete="new-password" />
        <StrengthBar pw={pw} />
        <PasswordField id="nova2" value={pw2} onChange={setPw2} label="Repita a nova senha" autoComplete="new-password" />
        {err && <ErrorBox text={err} />}
        <button className="btn btn-primary btn-block btn-lg" disabled={busy || !session}>{busy ? 'Salvando…' : 'Salvar nova senha'}</button>
      </form>
    </AuthShell>
  )
}
