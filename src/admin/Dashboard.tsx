import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, friendlyError } from '../lib/supabase'
import { fmtDay, timeAgo } from '../lib/format'
import { Spinner, ErrorBox } from '../components/ui'
import {
  IconUsers, IconCheck, IconBriefcase, IconEye, IconFile, IconStar, IconBolt, IconPlus, IconInbox, IconRefresh, IconBuilding,
} from '../components/Icons'

interface Metrics {
  candidatos: number; perfis_completos: number; vagas_publicadas: number; vagas_total: number; visualizacoes: number
  candidaturas: number; candidatos_com_candidatura: number; feedback_total: number; feedback_relevante: number
  nota_media: number | null; mensagens_pendentes: number; empresas_interessadas: number
  serie: { dia: string; cadastros: number; candidaturas: number }[]
  por_area: { area: string; vagas: number; candidaturas: number }[]
}
interface FeedbackRow { id: string; found_relevant: boolean | null; rating: number | null; comment: string; created_at: string }

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0)

function Kpi({ icon, label, value, sub, tone = '' }: { icon: React.ReactNode; label: string; value: string | number; sub?: string; tone?: string }) {
  return (
    <div className={`adm-kpi ${tone}`}>
      <span className="adm-kpi-ico">{icon}</span>
      <div>
        <small>{label}</small>
        <b>{value}</b>
        {sub && <em>{sub}</em>}
      </div>
    </div>
  )
}

function Series({ data }: { data: Metrics['serie'] }) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(1, ...data.map((d) => Math.max(d.cadastros, d.candidaturas)))
  const totC = data.reduce((s, d) => s + d.cadastros, 0)
  const totA = data.reduce((s, d) => s + d.candidaturas, 0)
  const h = hover !== null ? data[hover] : null
  return (
    <div className="adm-chart">
      <div className="adm-legend">
        <span><i className="lg-a" /> Cadastros <b>{totC}</b></span>
        <span><i className="lg-b" /> Candidaturas <b>{totA}</b></span>
        <span className="adm-chart-tip">{h ? `${fmtDay(h.dia)}: ${h.cadastros} cadastro(s), ${h.candidaturas} candidatura(s)` : 'Últimos 30 dias'}</span>
      </div>
      <div className="adm-bars" onMouseLeave={() => setHover(null)} role="img" aria-label={`Últimos 30 dias: ${totC} cadastros e ${totA} candidaturas`}>
        {data.map((d, i) => (
          <div key={d.dia} className={`adm-bar ${hover === i ? 'on' : ''}`} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={-1}>
            <span className="b-a" style={{ height: `${(d.cadastros / max) * 100}%` }} />
            <span className="b-b" style={{ height: `${(d.candidaturas / max) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="adm-axis"><span>{fmtDay(data[0]?.dia)}</span><span>Hoje</span></div>
    </div>
  )
}

export default function Dashboard() {
  const [m, setM] = useState<Metrics | null>(null)
  const [fb, setFb] = useState<FeedbackRow[]>([])
  const [err, setErr] = useState('')
  const [at, setAt] = useState<Date | null>(null)

  const load = useCallback(async () => {
    setErr('')
    const [r1, r2] = await Promise.all([
      supabase.rpc('admin_metrics'),
      supabase.from('feedback').select('id,found_relevant,rating,comment,created_at').order('created_at', { ascending: false }).limit(6),
    ])
    if (r1.error) setErr(friendlyError(r1.error))
    else setM(r1.data as Metrics)
    setFb((r2.data as FeedbackRow[]) ?? [])
    setAt(new Date())
  }, [])
  useEffect(() => { load() }, [load])

  if (err) return <ErrorBox text={err} onRetry={load} />
  if (!m) return <Spinner />

  const maxV = Math.max(1, ...m.por_area.map((a) => a.vagas))
  const maxC = Math.max(1, ...m.por_area.map((a) => a.candidaturas))

  return (
    <div className="adm-dash">
      <div className="adm-head-row">
        <div>
          <h2 className="adm-h2">Indicadores de validação do MVP</h2>
          <p className="adm-muted">Números reais, atualizados {at ? `às ${at.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : ''}.</p>
        </div>
        <div className="adm-actions">
          <button className="btn btn-ghost btn-sm" onClick={load}><IconRefresh size={16} /> Atualizar</button>
          <Link to="/admin/vagas/nova" className="btn btn-primary btn-sm"><IconPlus size={16} /> Nova vaga</Link>
        </div>
      </div>

      <div className="adm-kpis">
        <Kpi icon={<IconUsers />} label="Candidatos cadastrados" value={m.candidatos} />
        <Kpi icon={<IconCheck />} label="Perfis concluídos" value={m.perfis_completos} sub={`${pct(m.perfis_completos, m.candidatos)}% dos cadastros`} />
        <Kpi icon={<IconBriefcase />} label="Vagas publicadas" value={m.vagas_publicadas} sub={`${m.vagas_total} no total`} />
        <Kpi icon={<IconEye />} label="Visualizações de vagas" value={m.visualizacoes.toLocaleString('pt-BR')} sub="visitantes únicos por dia" />
        <Kpi icon={<IconFile />} label="Manifestações de interesse" value={m.candidaturas} sub={`${m.candidatos_com_candidatura} candidato(s)`} tone="hl" />
        <Kpi icon={<IconBolt />} label="Encontraram vaga relevante" value={m.feedback_total ? `${pct(m.feedback_relevante, m.feedback_total)}%` : '—'} sub={`${m.feedback_total} resposta(s)`} />
        <Kpi icon={<IconStar />} label="Facilidade de uso" value={m.nota_media ? `${String(m.nota_media).replace('.', ',')} / 5` : '—'} sub="nota média" />
        <Kpi icon={<IconBuilding />} label="Organizações interessadas" value={m.empresas_interessadas} sub={m.mensagens_pendentes ? `${m.mensagens_pendentes} mensagem(ns) pendente(s)` : 'sem pendências'} />
      </div>

      <div className="adm-grid-2">
        <section className="adm-card">
          <h3>Cadastros e candidaturas</h3>
          <Series data={m.serie} />
        </section>
        <section className="adm-card">
          <h3>Funil do candidato</h3>
          <div className="adm-funnel">
            {[
              ['Cadastrou-se', m.candidatos],
              ['Concluiu o perfil', m.perfis_completos],
              ['Manifestou interesse', m.candidatos_com_candidatura],
            ].map(([l, v], i) => (
              <div key={l as string} className="adm-fn-row">
                <span>{l}</span>
                <div className="adm-fn-track"><i style={{ width: `${m.candidatos ? Math.max(3, pct(v as number, m.candidatos)) : 0}%`, animationDelay: `${i * 120}ms` }} /></div>
                <b>{v as number}</b>
              </div>
            ))}
          </div>
          <p className="adm-muted small">Critério de sucesso: candidatos completam o perfil, localizam vagas compatíveis e demonstram interesse sem dificuldade.</p>
        </section>
      </div>

      <div className="adm-grid-2">
        <section className="adm-card">
          <div className="adm-card-head"><h3>Vagas e interesse por área</h3><span className="adm-legend"><span><i className="lg-a" /> vagas</span><span><i className="lg-b" /> interesses</span></span></div>
          {m.por_area.length === 0 ? <p className="adm-muted">Nenhuma vaga cadastrada ainda. <Link to="/admin/vagas/nova" className="link">Cadastrar a primeira</Link></p> : (
            <div className="adm-hbars">
              {m.por_area.map((a) => (
                <div key={a.area} className="adm-hb">
                  <span className="adm-hb-l">{a.area}</span>
                  <div className="adm-hb-t">
                    <i className="v" style={{ width: `${(a.vagas / maxV) * 100}%` }} />
                    <i className="c" style={{ width: `${(a.candidaturas / maxC) * 100}%` }} />
                  </div>
                  <span className="adm-hb-v">{a.vagas} vaga(s) · {a.candidaturas} interesse(s)</span>
                </div>
              ))}
            </div>
          )}
        </section>
        <section className="adm-card">
          <div className="adm-card-head"><h3>Feedback recente</h3><Link to="/admin/mensagens?aba=feedback" className="link small">Ver tudo</Link></div>
          {fb.length === 0 ? <p className="adm-muted">Ainda sem respostas. O feedback é pedido após cada candidatura.</p> : (
            <ul className="adm-fb">
              {fb.map((f) => (
                <li key={f.id}>
                  <span className={`adm-tag ${f.found_relevant ? 'ok' : f.found_relevant === false ? 'no' : ''}`}>
                    {f.found_relevant === null ? 'Sem resposta' : f.found_relevant ? 'Achou vaga relevante' : 'Ainda não achou'}
                  </span>
                  {f.rating && <span className="adm-stars">{'★'.repeat(f.rating)}<s>{'★'.repeat(5 - f.rating)}</s></span>}
                  {f.comment && <p>“{f.comment}”</p>}
                  <small>{timeAgo(f.created_at)}</small>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {m.mensagens_pendentes > 0 && (
        <Link to="/admin/mensagens" className="adm-alert"><IconInbox /> Há {m.mensagens_pendentes} mensagem(ns) de empresas/contato aguardando resposta.</Link>
      )}
    </div>
  )
}
