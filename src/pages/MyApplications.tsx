import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, friendlyError } from '../lib/supabase'
import type { AppStatus } from '../lib/types'
import { APP_STATUS_HINT, APP_STATUS_LABEL, MODALITY_LABEL, TYPE_LABEL } from '../lib/constants'
import { fmtDay, place, timeAgo } from '../lib/format'
import { useMyApplications } from '../lib/useMyApplications'
import { useAuth } from '../lib/auth'
import { Empty, ErrorBox, Modal, Spinner, useTitle, useToast } from '../components/ui'
import { IconFile, IconArrowRight, IconPin } from '../components/Icons'

const STEPS: AppStatus[] = ['enviada', 'encaminhada', 'em_analise', 'aprovada']

function Track({ status }: { status: AppStatus }) {
  if (status === 'cancelada' || status === 'nao_selecionada') {
    return <div className={`track-end ${status}`}>{APP_STATUS_LABEL[status]}</div>
  }
  const idx = STEPS.indexOf(status)
  return (
    <ol className="track" aria-label={`Etapa: ${APP_STATUS_LABEL[status]}`}>
      {STEPS.map((s, i) => (
        <li key={s} className={i < idx ? 'done' : i === idx ? 'now' : ''}>
          <i />
          <span>{['Enviado', 'Encaminhado', 'Em análise', 'Aprovado'][i]}</span>
        </li>
      ))}
    </ol>
  )
}

export default function MyApplications() {
  useTitle('Minhas candidaturas')
  const { profile } = useAuth()
  const { apps, error, reload } = useMyApplications()
  const toast = useToast()
  const [cancelId, setCancelId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (profile?.role === 'admin') {
    return <div className="page container narrow"><Empty title="Conta da equipe" text="Candidaturas são feitas por contas de candidato." action={<Link to="/admin/candidaturas" className="btn btn-primary">Ver candidaturas no painel</Link>} /></div>
  }

  const cancel = async () => {
    if (!cancelId) return
    setBusy(true)
    const { error } = await supabase.rpc('cancel_application', { p_application: cancelId })
    setBusy(false); setCancelId(null)
    if (error) return toast(friendlyError(error), 'erro')
    toast('Interesse retirado.')
    reload()
  }

  return (
    <div className="page container apps-page">
      <div className="page-head">
        <h1 className="page-title">Minhas candidaturas</h1>
        <p className="muted">Acompanhe cada etapa das vagas em que você demonstrou interesse.</p>
      </div>
      {error && <ErrorBox text="Não foi possível carregar suas candidaturas." onRetry={reload} />}
      {apps === null ? <Spinner /> : apps.length === 0 ? (
        <Empty icon={<IconFile />} title="Você ainda não se candidatou" text="Encontre vagas compatíveis com o seu curso e demonstre interesse com um toque."
          action={<Link to="/vagas?compativeis=1" className="btn btn-primary">Explorar vagas <IconArrowRight size={18} /></Link>} />
      ) : (
        <ul className="apps-list">
          {apps.map((a) => (
            <li key={a.id} className={`card app-item st-${a.status}`}>
              <div className="app-top">
                <div>
                  <Link to={`/vagas/${a.opportunity_id}`} className="app-title">{a.title}</Link>
                  <p className="muted">{a.company} · {TYPE_LABEL[a.type]} · <IconPin size={13} /> {MODALITY_LABEL[a.modality]}{place(a.city, a.state) ? ` · ${place(a.city, a.state)}` : ''}</p>
                </div>
                <span className={`chip st st-${a.status}`}>{APP_STATUS_LABEL[a.status]}</span>
              </div>
              <Track status={a.status} />
              <p className="app-hint">{APP_STATUS_HINT[a.status]}</p>
              <div className="app-foot">
                <span className="muted small">Enviado em {fmtDay(a.created_at)} · atualizado {timeAgo(a.updated_at)}{a.opp_status !== 'publicada' ? ' · vaga encerrada' : ''}</span>
                {['enviada', 'encaminhada', 'em_analise'].includes(a.status) && (
                  <button className="btn btn-ghost btn-sm" onClick={() => setCancelId(a.id)}>Retirar interesse</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Modal open={!!cancelId} onClose={() => setCancelId(null)} title="Retirar interesse?">
        <p>A equipe deixará de encaminhar seu perfil para esta vaga. Você poderá manifestar interesse de novo enquanto a vaga estiver aberta.</p>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={() => setCancelId(null)}>Voltar</button>
          <button className="btn btn-danger" disabled={busy} onClick={cancel}>Retirar interesse</button>
        </div>
      </Modal>
    </div>
  )
}
