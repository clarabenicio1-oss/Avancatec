import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase, friendlyError } from '../lib/supabase'
import { fmtDateTime, timeAgo } from './util'
import { Empty, ErrorBox, Spinner, useToast } from '../components/ui'
import { IconInbox, IconMail, IconCheck, IconTrash, IconPlus, IconBuilding, IconChat, IconStar } from '../components/Icons'

interface Msg { id: string; kind: 'empresa' | 'contato'; name: string; organization: string; email: string; phone: string; body: string; handled: boolean; created_at: string }
interface Fb { id: string; found_relevant: boolean | null; rating: number | null; comment: string; created_at: string }

export default function AdminMessages() {
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const aba = params.get('aba') ?? 'pendentes'
  const [msgs, setMsgs] = useState<Msg[] | null>(null)
  const [fb, setFb] = useState<Fb[] | null>(null)
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    setErr('')
    const [m, f] = await Promise.all([
      supabase.from('messages').select('*').order('created_at', { ascending: false }).limit(1000),
      supabase.from('feedback').select('id,found_relevant,rating,comment,created_at').order('created_at', { ascending: false }).limit(1000),
    ])
    if (m.error) setErr(friendlyError(m.error))
    setMsgs((m.data as Msg[]) ?? [])
    setFb((f.data as Fb[]) ?? [])
  }, [])
  useEffect(() => { load() }, [load])

  const toggle = async (m: Msg) => {
    const { error } = await supabase.from('messages').update({ handled: !m.handled }).eq('id', m.id)
    if (error) return toast(friendlyError(error), 'erro')
    setMsgs((s) => s?.map((x) => (x.id === m.id ? { ...x, handled: !m.handled } : x)) ?? null)
    toast(m.handled ? 'Marcada como pendente.' : 'Marcada como respondida.')
  }
  const remove = async (m: Msg) => {
    if (!window.confirm('Excluir esta mensagem definitivamente?')) return
    const { error } = await supabase.from('messages').delete().eq('id', m.id)
    if (error) return toast(friendlyError(error), 'erro')
    setMsgs((s) => s?.filter((x) => x.id !== m.id) ?? null)
  }

  const shown = (msgs ?? []).filter((m) => (aba === 'pendentes' ? !m.handled : aba === 'respondidas' ? m.handled : true))
  const pend = (msgs ?? []).filter((m) => !m.handled).length
  const tab = (k: string, label: string, n?: number) => (
    <button className={aba === k ? 'on' : ''} onClick={() => { const p = new URLSearchParams(params); p.set('aba', k); setParams(p, { replace: true }) }}>{label}{n !== undefined && <em className={k === 'pendentes' && n ? 'hot' : ''}>{n}</em>}</button>
  )

  const relevant = (fb ?? []).filter((f) => f.found_relevant !== null)
  const pctRel = relevant.length ? Math.round((relevant.filter((f) => f.found_relevant).length / relevant.length) * 100) : null

  return (
    <div>
      <div className="adm-tabs">
        {tab('pendentes', 'Pendentes', pend)}
        {tab('respondidas', 'Respondidas', (msgs ?? []).length - pend)}
        {tab('feedback', 'Feedback dos candidatos', fb?.length ?? 0)}
      </div>
      {err && <ErrorBox text={err} onRetry={load} />}
      {msgs === null ? <Spinner /> : aba === 'feedback' ? (
        fb && fb.length ? (
          <>
            <div className="adm-kpis adm-kpis-3">
              <div className="adm-kpi"><span className="adm-kpi-ico"><IconCheck /></span><div><small>Encontraram vaga relevante</small><b>{pctRel !== null ? `${pctRel}%` : '—'}</b><em>{relevant.length} resposta(s)</em></div></div>
              <div className="adm-kpi"><span className="adm-kpi-ico"><IconStar /></span><div><small>Nota média de facilidade</small><b>{(() => { const r = fb.filter((f) => f.rating); return r.length ? (r.reduce((s, f) => s + f.rating!, 0) / r.length).toFixed(1).replace('.', ',') : '—' })()}</b><em>de 1 a 5</em></div></div>
              <div className="adm-kpi"><span className="adm-kpi-ico"><IconChat /></span><div><small>Comentários</small><b>{fb.filter((f) => f.comment).length}</b></div></div>
            </div>
            <ul className="adm-fb adm-card">
              {fb.map((f) => (
                <li key={f.id}>
                  <span className={`adm-tag ${f.found_relevant ? 'ok' : f.found_relevant === false ? 'no' : ''}`}>{f.found_relevant === null ? 'Sem resposta' : f.found_relevant ? 'Achou vaga relevante' : 'Ainda não achou'}</span>
                  {f.rating && <span className="adm-stars">{'★'.repeat(f.rating)}<s>{'★'.repeat(5 - f.rating)}</s></span>}
                  {f.comment && <p>“{f.comment}”</p>}
                  <small>{fmtDateTime(f.created_at)}</small>
                </li>
              ))}
            </ul>
          </>
        ) : <Empty icon={<IconStar />} title="Sem feedback ainda" text="O feedback é pedido logo após cada candidatura." />
      ) : shown.length === 0 ? (
        <Empty icon={<IconInbox />} title={aba === 'pendentes' ? 'Nenhuma mensagem pendente' : 'Nada por aqui'} text="Mensagens de empresas (Para empresas) e do Fale conosco aparecem aqui." />
      ) : (
        <ul className="adm-msgs">
          {shown.map((m) => (
            <li key={m.id} className={`adm-card adm-msgcard ${m.handled ? 'done' : ''}`}>
              <div className="adm-msg-head">
                <span className={`adm-tag ${m.kind === 'empresa' ? 'biz' : ''}`}>{m.kind === 'empresa' ? <><IconBuilding size={14} /> Empresa quer divulgar vaga</> : <><IconChat size={14} /> Contato</>}</span>
                <small className="adm-muted" title={fmtDateTime(m.created_at)}>{timeAgo(m.created_at)}</small>
              </div>
              <b>{m.name}{m.organization ? ` · ${m.organization}` : ''}</b>
              <small className="adm-muted">{m.email}{m.phone ? ` · ${m.phone}` : ''}</small>
              <p className="pre">{m.body}</p>
              <div className="adm-msg-actions">
                <a className="btn btn-primary btn-xs" href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent('AvançaTEC · Resposta ao seu contato')}`}><IconMail size={14} /> Responder</a>
                {m.kind === 'empresa' && <Link className="btn btn-outline btn-xs" to={`/admin/vagas/nova?empresa=${encodeURIComponent(m.organization || m.name)}`}><IconPlus size={14} /> Criar vaga</Link>}
                <button className="btn btn-ghost btn-xs" onClick={() => toggle(m)}><IconCheck size={14} /> {m.handled ? 'Reabrir' : 'Marcar respondida'}</button>
                <button className="icon-btn danger" aria-label="Excluir" onClick={() => remove(m)}><IconTrash size={16} /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
