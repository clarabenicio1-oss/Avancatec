import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase, friendlyError } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import type { Profile, Project } from '../lib/types'
import { AREAS, SKILL_SUGGESTIONS, UFS } from '../lib/constants'
import { profileProgress } from '../lib/match'
import { initials, maskPhone, safeUrl } from '../lib/format'
import { Modal, Spinner, TagInput, useTitle, useToast, ErrorBox } from '../components/ui'
import {
  IconCheck, IconFile, IconPlus, IconTrash, IconUpload, IconPrinter, IconArrowRight, IconAlert, IconEye,
} from '../components/Icons'

type Draft = Pick<Profile,
  'full_name' | 'phone' | 'city' | 'state' | 'course' | 'institution' | 'study_status' | 'graduation_year' |
  'areas' | 'summary' | 'skills' | 'projects' | 'links'>

const pick = (p: Profile): Draft => ({
  full_name: p.full_name, phone: p.phone, city: p.city, state: p.state, course: p.course, institution: p.institution,
  study_status: p.study_status, graduation_year: p.graduation_year, areas: p.areas, summary: p.summary,
  skills: p.skills, projects: p.projects ?? [], links: p.links ?? {},
})

// Cursando: deste ano até +6. Já concluiu: deste ano até 1990. Mantém um valor antigo já salvo.
function yearOptions(status: Profile['study_status'], current: number | null) {
  const now = new Date().getFullYear()
  const list = status === 'egresso'
    ? Array.from({ length: now - 1990 + 1 }, (_, i) => now - i)
    : Array.from({ length: 7 }, (_, i) => now + i)
  if (current && !list.includes(current)) list.unshift(current)
  return list
}

function ProgressRing({ pct }: { pct: number }) {
  const r = 34, c = 2 * Math.PI * r
  return (
    <div className="prog-ring">
      <svg viewBox="0 0 80 80" width="88" height="88" aria-hidden="true">
        <circle cx="40" cy="40" r={r} className="pr-bg" />
        <circle cx="40" cy="40" r={r} className="pr-fg" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} />
      </svg>
      <b>{pct}%</b>
    </div>
  )
}

export default function ProfilePage() {
  useTitle('Meu perfil')
  const { profile, refreshProfile, signOut, session } = useAuth()
  const toast = useToast()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const isNew = params.get('novo') === '1'
  const back = params.get('voltar')
  const [d, setD] = useState<Draft | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [upBusy, setUpBusy] = useState(false)
  const [delOpen, setDelOpen] = useState(false)
  const [delText, setDelText] = useState('')

  useEffect(() => { if (profile && !d) setD(pick(profile)) }, [profile, d])

  const dirty = useMemo(() => !!(d && profile && JSON.stringify(d) !== JSON.stringify(pick(profile))), [d, profile])
  useEffect(() => {
    if (!dirty) return
    const h = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  if (!profile || !d) {
    return <div className="page container">{session && !profile ? <ErrorBox text="Não foi possível carregar seu perfil." onRetry={refreshProfile} /> : <Spinner />}</div>
  }
  if (profile.role === 'admin') {
    return (
      <div className="page container narrow">
        <h1 className="page-title">Conta da equipe</h1>
        <p className="muted">Você está usando uma conta de administração. Perfis de candidato são criados por estudantes.</p>
        <Link to="/admin" className="btn btn-primary">Ir para o painel</Link>
      </div>
    )
  }

  const live = { ...profile, ...d }
  const prog = profileProgress(live)
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((s) => (s ? { ...s, [k]: v } : s))

  const save = async (e?: FormEvent) => {
    e?.preventDefault()
    setErr('')
    for (const [k, v] of Object.entries(d.links)) {
      if (v && !safeUrl(v)) return setErr(`O link de ${k} não parece válido.`)
    }
    const projects = d.projects
      .map((p) => ({ title: p.title.trim().slice(0, 100), description: p.description.trim().slice(0, 600), link: p.link?.trim() ? safeUrl(p.link) ?? '' : '' }))
      .filter((p) => p.title)
    setBusy(true)
    const payload = {
      ...d,
      full_name: d.full_name.trim(),
      phone: d.phone.trim(),
      city: d.city.trim(),
      course: d.course.trim(),
      institution: d.institution.trim(),
      summary: d.summary.trim(),
      projects,
      links: Object.fromEntries(Object.entries(d.links).filter(([, v]) => v).map(([k, v]) => [k, safeUrl(v!)])),
    }
    const { error } = await supabase.from('profiles').update(payload).eq('id', profile.id)
    setBusy(false)
    if (error) return setErr(friendlyError(error))
    await refreshProfile()
    setD(null) // recarrega do servidor
    toast('Perfil salvo!')
    const nowComplete = profileProgress({ ...profile, ...payload } as Profile).complete
    if (isNew && nowComplete) nav(back && back.startsWith('/') && !back.startsWith('//') ? back : '/vagas?compativeis=1', { replace: true })
  }

  const upload = async (file: File | undefined) => {
    if (!file) return
    if (file.type !== 'application/pdf') return toast('Envie o currículo em PDF.', 'erro')
    if (file.size > 5 * 1024 * 1024) return toast('Arquivo muito grande. O limite é 5 MB.', 'erro')
    setUpBusy(true)
    const path = `${profile.id}/curriculo.pdf`
    const { error } = await supabase.storage.from('curriculos').upload(path, file, { upsert: true, contentType: 'application/pdf' })
    if (!error) await supabase.from('profiles').update({ resume_path: path }).eq('id', profile.id)
    setUpBusy(false)
    if (error) return toast(friendlyError(error), 'erro')
    await refreshProfile()
    toast('Currículo enviado!')
  }

  const viewResume = async () => {
    if (!profile.resume_path) return
    const w = window.open('', '_blank')
    const { data, error } = await supabase.storage.from('curriculos').createSignedUrl(profile.resume_path, 60)
    if (error || !data) { w?.close(); return toast(friendlyError(error), 'erro') }
    if (w) w.location.href = data.signedUrl
  }

  const removeResume = async () => {
    if (!profile.resume_path) return
    await supabase.storage.from('curriculos').remove([profile.resume_path])
    await supabase.from('profiles').update({ resume_path: null }).eq('id', profile.id)
    await refreshProfile()
    toast('Currículo removido.')
  }

  const deleteAccount = async () => {
    setBusy(true)
    if (profile.resume_path) await supabase.storage.from('curriculos').remove([profile.resume_path])
    const { error } = await supabase.rpc('delete_my_account')
    setBusy(false)
    if (error) return toast(friendlyError(error), 'erro')
    await signOut()
    nav('/', { replace: true })
  }

  const updProject = (i: number, patch: Partial<Project>) =>
    set('projects', d.projects.map((p, k) => (k === i ? { ...p, ...patch } : p)))

  return (
    <div className="page container profile-page">
      {isNew && (
        <div className="welcome">
          <IconCheck /> <div><b>Conta criada!</b> Agora complete seu perfil para se candidatar às vagas.</div>
        </div>
      )}

      <div className="profile-layout">
        <form className="profile-form" onSubmit={save} noValidate>
          <div className="page-head">
            <h1 className="page-title">Meu perfil profissional</h1>
            <p className="muted">É assim que as empresas vão conhecer você. Capriche nos projetos e habilidades.</p>
          </div>

          <section className="card form-card">
            <h2><span className="sec-n">1</span> Dados pessoais</h2>
            <div className="grid-2">
              <div className="field span-2">
                <label htmlFor="pf-nome">Nome completo *</label>
                <input id="pf-nome" value={d.full_name} onChange={(e) => set('full_name', e.target.value)} maxLength={120} autoComplete="name" />
              </div>
              <div className="field">
                <label htmlFor="pf-email">E-mail</label>
                <input id="pf-email" value={profile.email} disabled />
              </div>
              <div className="field">
                <label htmlFor="pf-tel">Telefone / WhatsApp *</label>
                <input id="pf-tel" inputMode="tel" value={d.phone} onChange={(e) => set('phone', maskPhone(e.target.value))} placeholder="(00) 00000-0000" autoComplete="tel" />
              </div>
              <div className="field">
                <label htmlFor="pf-cidade">Cidade</label>
                <input id="pf-cidade" value={d.city} onChange={(e) => set('city', e.target.value)} maxLength={80} autoComplete="address-level2" />
              </div>
              <div className="field">
                <label htmlFor="pf-uf">Estado</label>
                <select id="pf-uf" value={d.state} onChange={(e) => set('state', e.target.value)}>
                  <option value="">Selecione</option>
                  {UFS.map((u) => <option key={u}>{u}</option>)}
                </select>
              </div>
            </div>
            <p className="hint">Não pedimos CPF, RG nem data de nascimento: só o necessário para as empresas falarem com você.</p>
          </section>

          <section className="card form-card">
            <h2><span className="sec-n">2</span> Formação técnica</h2>
            <div className="grid-2">
              <div className="field">
                <label htmlFor="pf-curso">Curso técnico *</label>
                <input id="pf-curso" value={d.course} onChange={(e) => set('course', e.target.value)} placeholder="Ex.: Técnico em Informática" maxLength={120} />
              </div>
              <div className="field">
                <label htmlFor="pf-inst">Instituição *</label>
                <input id="pf-inst" value={d.institution} onChange={(e) => set('institution', e.target.value)} placeholder="Ex.: EEEP, IFCE, SENAI…" maxLength={160} />
              </div>
              <div className="field">
                <span className="label">Situação *</span>
                <div className="seg">
                  {(['cursando', 'egresso'] as const).map((s) => (
                    <button type="button" key={s} className={d.study_status === s ? 'on' : ''} onClick={() => set('study_status', s)}>
                      {s === 'cursando' ? 'Cursando' : 'Já concluí'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                <label htmlFor="pf-ano">{d.study_status === 'egresso' ? 'Ano de conclusão' : 'Previsão de conclusão'}</label>
                <select id="pf-ano" value={d.graduation_year ?? ''}
                  onChange={(e) => set('graduation_year', e.target.value ? Number(e.target.value) : null)}>
                  <option value="">Selecione o ano</option>
                  {yearOptions(d.study_status, d.graduation_year).map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
            </div>
          </section>

          <section className="card form-card">
            <h2><span className="sec-n">3</span> Áreas de interesse *</h2>
            <p className="hint">Escolha até 5. Usamos isso para mostrar as vagas mais compatíveis.</p>
            <div className="chips-pick">
              {AREAS.map((a) => {
                const on = d.areas.includes(a)
                return (
                  <button type="button" key={a} className={on ? 'on' : ''} aria-pressed={on}
                    disabled={!on && d.areas.length >= 5}
                    onClick={() => set('areas', on ? d.areas.filter((x) => x !== a) : [...d.areas, a])}>
                    {on && <IconCheck size={14} />} {a}
                  </button>
                )
              })}
            </div>
          </section>

          <section className="card form-card">
            <h2><span className="sec-n">4</span> Sobre você *</h2>
            <div className="field">
              <label htmlFor="pf-resumo">Resumo profissional</label>
              <textarea id="pf-resumo" rows={5} maxLength={800} value={d.summary} onChange={(e) => set('summary', e.target.value)}
                placeholder="Conte em poucas linhas o que você estudou, do que gosta de fazer e que tipo de oportunidade procura." />
              <span className="counter">{d.summary.length}/800</span>
            </div>
          </section>

          <section className="card form-card">
            <h2><span className="sec-n">5</span> Habilidades e competências *</h2>
            <p className="hint">Adicione pelo menos 3. Digite e aperte Enter, ou toque nas sugestões.</p>
            <TagInput value={d.skills} onChange={(v) => set('skills', v)} max={25} placeholder="Ex.: Excel, Atendimento, Python…" suggestions={SKILL_SUGGESTIONS} />
          </section>

          <section className="card form-card">
            <h2><span className="sec-n">6</span> Projetos do curso <small className="opt">o seu diferencial</small></h2>
            <p className="hint">TCC, trabalhos práticos, feiras de ciências, projetos integradores… Tudo isso mostra o que você sabe fazer.</p>
            {d.projects.map((p, i) => (
              <div key={i} className="proj-edit">
                <div className="field">
                  <label htmlFor={`pj-t-${i}`}>Nome do projeto</label>
                  <input id={`pj-t-${i}`} value={p.title} maxLength={100} onChange={(e) => updProject(i, { title: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor={`pj-d-${i}`}>O que você fez</label>
                  <textarea id={`pj-d-${i}`} rows={3} value={p.description} maxLength={600} onChange={(e) => updProject(i, { description: e.target.value })}
                    placeholder="Qual problema resolveu, o que usou e qual foi o resultado." />
                </div>
                <div className="field">
                  <label htmlFor={`pj-l-${i}`}>Link (opcional)</label>
                  <input id={`pj-l-${i}`} value={p.link ?? ''} maxLength={300} onChange={(e) => updProject(i, { link: e.target.value })} placeholder="https://" />
                </div>
                <button type="button" className="btn btn-ghost btn-sm danger" onClick={() => set('projects', d.projects.filter((_, k) => k !== i))}>
                  <IconTrash size={16} /> Remover projeto
                </button>
              </div>
            ))}
            {d.projects.length < 8 && (
              <button type="button" className="btn btn-outline" onClick={() => set('projects', [...d.projects, { title: '', description: '', link: '' }])}>
                <IconPlus size={18} /> Adicionar projeto
              </button>
            )}
          </section>

          <section className="card form-card">
            <h2><span className="sec-n">7</span> Links e currículo</h2>
            <div className="grid-2">
              {(['linkedin', 'github', 'portfolio'] as const).map((k) => (
                <div className="field" key={k}>
                  <label htmlFor={`lk-${k}`}>{k === 'linkedin' ? 'LinkedIn' : k === 'github' ? 'GitHub' : 'Portfólio'} <small className="opt">opcional</small></label>
                  <input id={`lk-${k}`} value={d.links[k] ?? ''} maxLength={300} placeholder="https://"
                    onChange={(e) => set('links', { ...d.links, [k]: e.target.value })} />
                </div>
              ))}
            </div>
            <div className="resume-box">
              <IconFile size={28} />
              <div>
                <b>{profile.resume_path ? 'Currículo em PDF enviado' : 'Currículo em PDF (opcional)'}</b>
                <p className="muted small">Até 5 MB. Visível só para você e para a equipe do AvançaTEC ao encaminhar seu perfil.</p>
              </div>
              <div className="resume-actions">
                {profile.resume_path && <button type="button" className="btn btn-ghost btn-sm" onClick={viewResume}><IconEye size={16} /> Ver</button>}
                {profile.resume_path && <button type="button" className="btn btn-ghost btn-sm danger" onClick={removeResume}><IconTrash size={16} /></button>}
                <label className="btn btn-outline btn-sm">
                  <IconUpload size={16} /> {upBusy ? 'Enviando…' : profile.resume_path ? 'Trocar' : 'Enviar PDF'}
                  <input type="file" accept="application/pdf" hidden disabled={upBusy} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = '' }} />
                </label>
              </div>
            </div>
            <Link to="/perfil/curriculo" className="btn btn-ghost"><IconPrinter size={18} /> Não tem currículo? Gerar um currículo básico com seu perfil</Link>
          </section>

          {err && <ErrorBox text={err} />}

          <div className={`savebar ${dirty ? 'is-dirty' : ''}`}>
            <span>{dirty ? 'Você tem alterações não salvas' : 'Tudo salvo'}</span>
            <button className="btn btn-primary" disabled={busy || !dirty}>{busy ? 'Salvando…' : 'Salvar perfil'}</button>
          </div>

          <section className="danger-zone">
            <h3>Excluir minha conta</h3>
            <p className="muted small">Apaga definitivamente seu perfil, currículo e candidaturas (LGPD).</p>
            <button type="button" className="btn btn-ghost btn-sm danger" onClick={() => setDelOpen(true)}><IconTrash size={16} /> Excluir conta</button>
          </section>
        </form>

        <aside className="profile-side">
          <div className="card side-card">
            <div className="side-prog">
              <ProgressRing pct={prog.pct} />
              <div>
                <b>{prog.complete ? 'Perfil pronto para candidaturas!' : 'Complete para se candidatar'}</b>
                <p className="muted small">{prog.complete ? 'Adicione projetos e currículo para se destacar.' : `Faltam ${prog.missing.length} item(ns) obrigatório(s).`}</p>
              </div>
            </div>
            {prog.missing.length > 0 && (
              <ul className="todo">
                {prog.missing.map((m) => <li key={m}><IconAlert size={14} /> {m}</li>)}
              </ul>
            )}
            {prog.complete && prog.tips.length > 0 && (
              <ul className="todo tips">{prog.tips.map((m) => <li key={m}><IconPlus size={14} /> {m}</li>)}</ul>
            )}
            {prog.complete && !dirty && <Link to="/vagas?compativeis=1" className="btn btn-primary btn-block">Ver vagas compatíveis <IconArrowRight size={18} /></Link>}
          </div>

          <div className="card preview">
            <div className="preview-label">Prévia do seu perfil</div>
            <div className="pv-head">
              <span className="pv-av">{initials(live.full_name)}</span>
              <div>
                <b>{live.full_name || 'Seu nome'}</b>
                <small>{live.course || 'Seu curso técnico'}{live.study_status ? ` · ${live.study_status === 'cursando' ? 'cursando' : 'concluído'}` : ''}</small>
              </div>
            </div>
            {live.summary && <p className="pv-sum">{live.summary.slice(0, 180)}{live.summary.length > 180 ? '…' : ''}</p>}
            {live.skills.length > 0 && <div className="pv-skills">{live.skills.slice(0, 8).map((s) => <span key={s}>{s}</span>)}</div>}
            {d.projects.filter((p) => p.title).length > 0 && (
              <div className="pv-proj">
                <small>Projetos</small>
                {d.projects.filter((p) => p.title).slice(0, 3).map((p, i) => <div key={i}>★ {p.title}</div>)}
              </div>
            )}
          </div>
        </aside>
      </div>

      <Modal open={delOpen} onClose={() => setDelOpen(false)} title="Excluir conta definitivamente">
        <p>Isso apaga seu perfil, currículo e todas as candidaturas. <b>Não é possível desfazer.</b></p>
        <div className="field">
          <label htmlFor="del-conf">Digite <b>EXCLUIR</b> para confirmar</label>
          <input id="del-conf" value={delText} onChange={(e) => setDelText(e.target.value)} />
        </div>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={() => setDelOpen(false)}>Cancelar</button>
          <button className="btn btn-danger" disabled={delText !== 'EXCLUIR' || busy} onClick={deleteAccount}>Excluir minha conta</button>
        </div>
      </Modal>
    </div>
  )
}
