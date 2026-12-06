import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase, friendlyError } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import type { Opportunity } from '../lib/types'
import { APP_STATUS_LABEL, MODALITY_LABEL, TYPE_LABEL } from '../lib/constants'
import { matchOpportunity, profileProgress } from '../lib/match'
import { daysLeft, deadlineLabel, fmtDay, place, safeUrl, timeAgo } from '../lib/format'
import { useMyApplications } from '../lib/useMyApplications'
import { MatchRing, OPP_COLS } from '../components/OppCard'
import { Empty, Modal, Spinner, useTitle, useToast, ErrorBox } from '../components/ui'
import {
  IconArrowLeft, IconBriefcase, IconCheck, IconClock, IconPin, IconShare, IconVerified, IconBuilding,
  IconAlert, IconLink, IconMail, IconHeart, IconArrowRight, IconStar,
} from '../components/Icons'

function visitorId() {
  let v = localStorage.getItem('avt-visitor')
  if (!v || !/^[0-9a-f-]{36}$/.test(v)) { v = crypto.randomUUID(); localStorage.setItem('avt-visitor', v) }
  return v
}

function Feedback({ onDone }: { onDone: () => void }) {
  const toast = useToast()
  const [found, setFound] = useState<boolean | null>(null)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const send = async () => {
    setBusy(true)
    const { error } = await supabase.rpc('send_feedback', { p_found: found, p_rating: rating || null, p_comment: comment.trim() })
    setBusy(false)
    if (error) toast(friendlyError(error), 'erro'); else toast('Obrigado pela sua opinião!')
    onDone()
  }
  return (
    <div className="feedback">
      <h3>Rapidinho: você encontrou uma vaga relevante para você?</h3>
      <div className="seg">
        <button className={found === true ? 'on' : ''} onClick={() => setFound(true)}>Sim</button>
        <button className={found === false ? 'on' : ''} onClick={() => setFound(false)}>Ainda não</button>
      </div>
      <p className="small muted">E de 1 a 5, quão fácil foi usar o AvançaTEC?</p>
      <div className="stars" role="radiogroup" aria-label="Nota">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} role="radio" aria-checked={rating === n} aria-label={`${n}`} className={n <= rating ? 'on' : ''} onClick={() => setRating(n)}><IconStar /></button>
        ))}
      </div>
      <textarea rows={2} maxLength={1000} placeholder="Quer contar algo? (opcional)" value={comment} onChange={(e) => setComment(e.target.value)} />
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onDone}>Pular</button>
        <button className="btn btn-primary" disabled={busy || (found === null && !rating)} onClick={send}>Enviar</button>
      </div>
    </div>
  )
}

export default function OpportunityDetail() {
  const { id } = useParams()
  const { session, profile, isAdmin } = useAuth()
  const { apps, reload } = useMyApplications()
  const toast = useToast()
  const [o, setO] = useState<Opportunity | null | undefined>(undefined)
  const [err, setErr] = useState('')
  const [open, setOpen] = useState(false)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [applyErr, setApplyErr] = useState('')
  const [success, setSuccess] = useState(false)
  const [askFeedback, setAskFeedback] = useState(false)
  useTitle(o?.title ?? 'Vaga')

  const load = useCallback(() => {
    if (!id || !/^[0-9a-f-]{36}$/i.test(id)) { setO(null); return }
    setErr('')
    supabase.from('opportunities').select(OPP_COLS).eq('id', id).maybeSingle().then(({ data, error }) => {
      if (error) setErr(friendlyError(error))
      setO((data as Opportunity) ?? null)
      if (data && (data as Opportunity).status === 'publicada' && !isAdmin) {
        supabase.rpc('register_view', { p_opportunity: id, p_visitor: visitorId() }).then(() => {})
      }
    })
  }, [id, isAdmin])
  useEffect(load, [load])

  if (o === undefined && !err) return <div className="page container"><Spinner /></div>
  if (err) return <div className="page container"><ErrorBox text={err} onRetry={load} /></div>
  if (!o) {
    return (
      <div className="page container">
        <Empty icon={<IconBriefcase />} title="Vaga não encontrada" text="Ela pode ter sido encerrada ou retirada do ar."
          action={<Link to="/vagas" className="btn btn-primary">Ver outras vagas</Link>} />
      </div>
    )
  }

  const match = matchOpportunity(profile, o)
  const prog = profileProgress(profile)
  const d = daysLeft(o.deadline)
  const closed = o.status !== 'publicada' || (d !== null && d < 0)
  const myApp = (apps ?? []).find((a) => a.opportunity_id === o.id && a.status !== 'cancelada')
  const url = safeUrl(o.apply_url)

  const share = async () => {
    const link = window.location.href
    if (navigator.share) { try { await navigator.share({ title: o.title, text: `${o.title} — ${o.company}`, url: link }) } catch { /* cancelado */ } }
    else { await navigator.clipboard.writeText(link); toast('Link copiado!') }
  }

  const apply = async () => {
    setBusy(true); setApplyErr('')
    const { error } = await supabase.rpc('apply_to_opportunity', { p_opportunity: o.id, p_message: msg.trim() })
    setBusy(false)
    if (error) return setApplyErr(friendlyError(error))
    setSuccess(true)
    reload()
  }

  const ExternalChannel = () => (
    o.apply_method === 'link' && url ? (
      <a className="btn btn-outline btn-block" href={url} target="_blank" rel="noopener noreferrer"><IconLink size={18} /> Completar inscrição no site da empresa</a>
    ) : o.apply_method === 'email' && o.apply_email ? (
      <a className="btn btn-outline btn-block" href={`mailto:${o.apply_email}?subject=${encodeURIComponent(`Candidatura: ${o.title}`)}`}><IconMail size={18} /> Enviar currículo para {o.apply_email}</a>
    ) : null
  )

  let cta
  if (closed) {
    cta = <div className="cta-closed"><IconClock /> Inscrições encerradas</div>
  } else if (isAdmin) {
    cta = <Link to={`/admin/vagas/${o.id}`} className="btn btn-primary btn-block btn-lg">Editar no painel</Link>
  } else if (!session) {
    cta = (
      <>
        <Link to={`/cadastro?voltar=${encodeURIComponent(`/vagas/${o.id}`)}`} className="btn btn-primary btn-block btn-lg btn-shine">Criar perfil e me candidatar</Link>
        <Link to={`/entrar?voltar=${encodeURIComponent(`/vagas/${o.id}`)}`} className="btn btn-ghost btn-block">Já tenho conta</Link>
      </>
    )
  } else if (myApp) {
    cta = (
      <>
        <div className="cta-done"><IconCheck /> <div><b>{APP_STATUS_LABEL[myApp.status]}</b><small>em {fmtDay(myApp.created_at)}</small></div></div>
        <ExternalChannel />
        <Link to="/candidaturas" className="btn btn-ghost btn-block">Acompanhar candidaturas</Link>
      </>
    )
  } else if (!prog.complete) {
    cta = (
      <>
        <p className="cta-need"><IconAlert size={16} /> Para se candidatar, complete: {prog.missing.join(', ')}.</p>
        <Link to={`/perfil?voltar=${encodeURIComponent(`/vagas/${o.id}`)}`} className="btn btn-primary btn-block btn-lg">Completar meu perfil</Link>
      </>
    )
  } else {
    cta = <button className="btn btn-primary btn-block btn-lg btn-shine" onClick={() => { setOpen(true); setSuccess(false); setApplyErr('') }}><IconHeart size={20} /> Tenho interesse</button>
  }

  return (
    <div className="page detail-page">
      <div className="detail-hero">
        <div className="container">
          <Link to="/vagas" className="back"><IconArrowLeft size={18} /> Todas as vagas</Link>
          <div className="detail-chips">
            <span className={`chip chip-type chip-${o.type}`}>{TYPE_LABEL[o.type]}</span>
            <span className="chip">{o.area}</span>
            {o.status !== 'publicada' && <span className="chip chip-warn">{o.status === 'rascunho' ? 'Rascunho (só a equipe vê)' : 'Encerrada'}</span>}
          </div>
          <h1>{o.title}</h1>
          <p className="detail-company">
            <IconBuilding size={18} /> {o.company}
            {o.verified_at && <span className="verified-pill"><IconVerified size={16} /> Verificada pela equipe</span>}
          </p>
          <div className="detail-facts">
            <span><IconPin size={16} /> {MODALITY_LABEL[o.modality]}{place(o.city, o.state) ? ` · ${place(o.city, o.state)}` : ''}</span>
            <span className={d !== null && d >= 0 && d <= 5 ? 'urgent' : ''}><IconClock size={16} /> {deadlineLabel(o.deadline)}</span>
            {o.published_at && <span>Publicada {timeAgo(o.published_at)}</span>}
          </div>
        </div>
      </div>

      <div className="container detail-layout">
        <article className="detail-main">
          {match && (
            <section className="card match-card">
              <MatchRing score={match.score} size={64} />
              <div>
                <h2>Sua compatibilidade com esta vaga</h2>
                <ul className="match-list">
                  <li className={match.areaMatch ? 'ok' : ''}>{match.areaMatch ? <IconCheck size={16} /> : '○'} Área de interesse: {o.area}</li>
                  {o.courses.length > 0 && <li className={match.courseMatch ? 'ok' : ''}>{match.courseMatch ? <IconCheck size={16} /> : '○'} Curso indicado: {o.courses.join(', ')}</li>}
                  {o.skills.length > 0 && <li className={match.matchedSkills.length ? 'ok' : ''}>{match.matchedSkills.length ? <IconCheck size={16} /> : '○'} {match.matchedSkills.length} de {o.skills.length} habilidades em comum</li>}
                </ul>
              </div>
            </section>
          )}

          <section className="card prose">
            <h2>Sobre a vaga</h2>
            <p className="pre">{o.description}</p>
          </section>

          {o.requirements.length > 0 && (
            <section className="card">
              <h2>Requisitos</h2>
              <ul className="req-list">{o.requirements.map((r, i) => <li key={i}><IconCheck size={16} /> {r}</li>)}</ul>
            </section>
          )}

          {(o.skills.length > 0 || o.courses.length > 0) && (
            <section className="card">
              {o.skills.length > 0 && (
                <>
                  <h2>Habilidades desejadas</h2>
                  <div className="skill-cloud">
                    {o.skills.map((s) => <span key={s} className={match?.matchedSkills.includes(s) ? 'has' : ''}>{match?.matchedSkills.includes(s) && <IconCheck size={14} />} {s}</span>)}
                  </div>
                </>
              )}
              {o.courses.length > 0 && (
                <>
                  <h2 className="mt">Cursos técnicos indicados</h2>
                  <div className="skill-cloud">{o.courses.map((c) => <span key={c}>{c}</span>)}</div>
                </>
              )}
            </section>
          )}

          {(o.benefits || o.pay || o.workload || o.slots) && (
            <section className="card">
              <h2>Condições</h2>
              <dl className="conds">
                {o.pay && <><dt>Bolsa / salário</dt><dd>{o.pay}</dd></>}
                {o.workload && <><dt>Carga horária</dt><dd>{o.workload}</dd></>}
                {o.slots && <><dt>Vagas</dt><dd>{o.slots}</dd></>}
                {o.benefits && <><dt>Benefícios</dt><dd className="pre">{o.benefits}</dd></>}
              </dl>
            </section>
          )}

          {o.company_about && (
            <section className="card">
              <h2>Sobre {o.company}</h2>
              <p className="pre">{o.company_about}</p>
            </section>
          )}
        </article>

        <aside className="detail-side">
          <div className="card apply-card">
            <div className="apply-dl">
              <span>Prazo</span>
              <b>{o.deadline ? fmtDay(o.deadline) : 'Sem prazo definido'}</b>
            </div>
            <div className="apply-how">
              <span>Como se candidatar</span>
              <p>
                {o.apply_method === 'plataforma'
                  ? 'Manifeste interesse aqui. A equipe do AvançaTEC encaminha seu perfil para a empresa.'
                  : o.apply_method === 'link'
                    ? 'Manifeste interesse aqui e complete a inscrição no site da empresa.'
                    : 'Manifeste interesse aqui e envie seu currículo para o e-mail da empresa.'}
              </p>
            </div>
            {cta}
            <button className="btn btn-ghost btn-block" onClick={share}><IconShare size={18} /> Compartilhar vaga</button>
          </div>
          <div className="trust">
            {o.verified_at ? (
              <p><IconVerified size={16} /> Informações conferidas pela equipe em {fmtDay(o.verified_at)}.{o.source ? ` Fonte: ${o.source}.` : ''}</p>
            ) : (
              <p><IconAlert size={16} /> Vaga ainda não verificada pela equipe.{o.source ? ` Fonte: ${o.source}.` : ''}</p>
            )}
            <p className="small muted">O AvançaTEC nunca cobra nada de candidatos. Desconfie de qualquer pedido de pagamento.</p>
          </div>
        </aside>
      </div>

      <div className="mobile-apply">{!closed && !myApp && cta}</div>

      <Modal open={open} onClose={() => setOpen(false)} title={success ? 'Interesse enviado!' : 'Manifestar interesse'}>
        {success ? (
          askFeedback ? <Feedback onDone={() => setOpen(false)} /> : (
            <div className="success">
              <div className="burst" aria-hidden="true">{Array.from({ length: 12 }).map((_, i) => <i key={i} style={{ ['--i' as string]: i }} />)}</div>
              <span className="success-ico"><IconCheck size={34} /></span>
              <p><b>Pronto!</b> Seu interesse em <b>{o.title}</b> foi registrado.</p>
              <ol className="next">
                <li>A equipe revisa e encaminha seu perfil para {o.company}.</li>
                <li>Você acompanha cada etapa em <b>Minhas candidaturas</b>.</li>
                <li>Se avançar, a empresa entra em contato pelo seu telefone ou e-mail.</li>
              </ol>
              <ExternalChannel />
              <div className="modal-actions">
                <Link to="/candidaturas" className="btn btn-ghost">Minhas candidaturas</Link>
                <button className="btn btn-primary" onClick={() => setAskFeedback(true)}>Continuar <IconArrowRight size={18} /></button>
              </div>
            </div>
          )
        ) : (
          <div className="form">
            <p>Você está demonstrando interesse em <b>{o.title}</b> na <b>{o.company}</b>.</p>
            <div className="share-note">
              <IconAlert size={16} />
              <span>Ao confirmar, seu perfil (nome, contato, curso, habilidades, projetos e currículo) poderá ser compartilhado com a empresa responsável por esta vaga.</span>
            </div>
            <div className="field">
              <label htmlFor="ap-msg">Mensagem para a empresa <small className="opt">opcional</small></label>
              <textarea id="ap-msg" rows={4} maxLength={1000} value={msg} onChange={(e) => setMsg(e.target.value)}
                placeholder="Por que você se interessou por esta vaga? Algum projeto que tem a ver com ela?" />
            </div>
            {applyErr && <ErrorBox text={applyErr} />}
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setOpen(false)}>Cancelar</button>
              <button className="btn btn-primary" disabled={busy} onClick={apply}>{busy ? 'Enviando…' : 'Confirmar interesse'}</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
