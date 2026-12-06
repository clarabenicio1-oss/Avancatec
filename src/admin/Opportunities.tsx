import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase, friendlyError } from '../lib/supabase'
import type { Opportunity, OppStatus } from '../lib/types'
import { MODALITY_LABEL, OPP_STATUS_LABEL, TYPE_LABEL } from '../lib/constants'
import { daysLeft, deadlineLabel, downloadCsv, fmtDay, norm as _n } from './util'
import { OPP_COLS } from '../components/OppCard'
import { Empty, ErrorBox, Modal, Spinner, useToast } from '../components/ui'
import { IconPlus, IconSearch, IconEdit, IconEye, IconTrash, IconCopy, IconDownload, IconBriefcase, IconVerified } from '../components/Icons'

type Row = Opportunity & { n_apps: number }

export default function AdminOpportunities() {
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('status') ?? 'todas') as OppStatus | 'todas'
  const [q, setQ] = useState('')
  const [rows, setRows] = useState<Row[] | null>(null)
  const [err, setErr] = useState('')
  const [del, setDel] = useState<Row | null>(null)

  const load = useCallback(async () => {
    setErr('')
    const [o, a] = await Promise.all([
      supabase.from('opportunities').select(OPP_COLS).order('created_at', { ascending: false }).limit(1000),
      supabase.from('applications').select('opportunity_id,status').neq('status', 'cancelada').limit(10000),
    ])
    if (o.error) { setErr(friendlyError(o.error)); return }
    const cnt = new Map<string, number>()
    for (const r of (a.data ?? []) as { opportunity_id: string }[]) cnt.set(r.opportunity_id, (cnt.get(r.opportunity_id) ?? 0) + 1)
    setRows(((o.data ?? []) as Opportunity[]).map((x) => ({ ...x, n_apps: cnt.get(x.id) ?? 0 })))
  }, [])
  useEffect(() => { load() }, [load])

  const counts = useMemo(() => {
    const c: Record<string, number> = { todas: 0, publicada: 0, rascunho: 0, encerrada: 0 }
    for (const r of rows ?? []) { c.todas++; c[r.status]++ }
    return c
  }, [rows])

  const list = useMemo(() => {
    const nq = _n(q)
    return (rows ?? [])
      .filter((r) => tab === 'todas' || r.status === tab)
      .filter((r) => !nq || _n(`${r.title} ${r.company} ${r.area} ${r.city}`).includes(nq))
  }, [rows, tab, q])

  const setStatus = async (r: Row, status: OppStatus) => {
    const { error } = await supabase.from('opportunities').update({ status }).eq('id', r.id)
    if (error) return toast(friendlyError(error), 'erro')
    toast(status === 'publicada' ? 'Vaga publicada!' : status === 'encerrada' ? 'Vaga encerrada.' : 'Vaga movida para rascunho.')
    load()
  }

  const duplicate = async (r: Row) => {
    const { id: _id, created_at: _c, updated_at: _u, published_at: _p, views: _v, n_apps: _a, verified_at: _ve, ...rest } = r
    const { error } = await supabase.from('opportunities').insert({ ...rest, title: `${r.title} (cópia)`.slice(0, 120), status: 'rascunho' })
    if (error) return toast(friendlyError(error), 'erro')
    toast('Cópia criada como rascunho.')
    load()
  }

  const remove = async () => {
    if (!del) return
    const { error } = await supabase.from('opportunities').delete().eq('id', del.id)
    setDel(null)
    if (error) return toast(friendlyError(error), 'erro')
    toast('Vaga excluída.')
    load()
  }

  const exportCsv = () => downloadCsv('vagas-avancatec.csv', [
    ['Título', 'Empresa', 'Área', 'Tipo', 'Modalidade', 'Cidade', 'UF', 'Status', 'Prazo', 'Verificada', 'Visualizações', 'Candidaturas', 'Publicada em'],
    ...list.map((r) => [r.title, r.company, r.area, TYPE_LABEL[r.type], MODALITY_LABEL[r.modality], r.city, r.state, OPP_STATUS_LABEL[r.status], fmtDay(r.deadline), r.verified_at ? 'Sim' : 'Não', r.views, r.n_apps, r.published_at ? fmtDay(r.published_at) : '']),
  ])

  return (
    <div>
      <div className="adm-head-row">
        <div className="adm-tabs">
          {(['todas', 'publicada', 'rascunho', 'encerrada'] as const).map((t) => (
            <button key={t} className={tab === t ? 'on' : ''} onClick={() => { const n = new URLSearchParams(params); if (t === 'todas') n.delete('status'); else n.set('status', t); setParams(n, { replace: true }) }}>
              {t === 'todas' ? 'Todas' : OPP_STATUS_LABEL[t] + 's'} <em>{counts[t]}</em>
            </button>
          ))}
        </div>
        <div className="adm-actions">
          <div className="adm-search"><IconSearch size={16} /><input placeholder="Buscar vaga, empresa, área…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar vagas" /></div>
          <button className="btn btn-ghost btn-sm" onClick={exportCsv} disabled={!list.length}><IconDownload size={16} /> CSV</button>
          <Link to="/admin/vagas/nova" className="btn btn-primary btn-sm"><IconPlus size={16} /> Nova vaga</Link>
        </div>
      </div>

      {err && <ErrorBox text={err} onRetry={load} />}
      {rows === null ? <Spinner /> : list.length === 0 ? (
        <Empty icon={<IconBriefcase />} title={rows.length ? 'Nenhuma vaga neste filtro' : 'Nenhuma vaga cadastrada'}
          text={rows.length ? undefined : 'Cadastre a primeira oportunidade para ela aparecer na vitrine.'}
          action={<Link to="/admin/vagas/nova" className="btn btn-primary"><IconPlus size={16} /> Cadastrar vaga</Link>} />
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr><th>Vaga</th><th>Tipo</th><th>Status</th><th>Prazo</th><th className="num">Visualiz.</th><th className="num">Interesses</th><th aria-label="Ações" /></tr>
            </thead>
            <tbody>
              {list.map((r) => {
                const d = daysLeft(r.deadline)
                const expired = d !== null && d < 0
                return (
                  <tr key={r.id}>
                    <td data-label="Vaga">
                      <Link to={`/admin/vagas/${r.id}`} className="adm-cell-title">{r.title}</Link>
                      <small className="adm-muted">{r.company} · {r.area}{r.verified_at && <span className="adm-ver" title="Verificada"><IconVerified size={14} /></span>}</small>
                    </td>
                    <td data-label="Tipo">{TYPE_LABEL[r.type]}<small className="adm-muted">{MODALITY_LABEL[r.modality]}</small></td>
                    <td data-label="Status">
                      <span className={`adm-st st-${r.status}`}>{OPP_STATUS_LABEL[r.status]}</span>
                      {r.status === 'publicada' && expired && <small className="adm-warn">prazo vencido</small>}
                    </td>
                    <td data-label="Prazo">{r.deadline ? <span className={expired ? 'adm-warn' : ''}>{deadlineLabel(r.deadline)}</span> : '—'}</td>
                    <td data-label="Visualizações" className="num">{r.views}</td>
                    <td data-label="Interesses" className="num">
                      {r.n_apps ? <Link to={`/admin/candidaturas?vaga=${r.id}`} className="link">{r.n_apps}</Link> : 0}
                    </td>
                    <td className="adm-row-actions">
                      {r.status !== 'publicada' && <button className="btn btn-primary btn-xs" onClick={() => setStatus(r, 'publicada')}>Publicar</button>}
                      {r.status === 'publicada' && <button className="btn btn-ghost btn-xs" onClick={() => setStatus(r, 'encerrada')}>Encerrar</button>}
                      <Link to={`/vagas/${r.id}`} className="icon-btn" title="Ver no site" aria-label="Ver no site"><IconEye size={17} /></Link>
                      <Link to={`/admin/vagas/${r.id}`} className="icon-btn" title="Editar" aria-label="Editar"><IconEdit size={17} /></Link>
                      <button className="icon-btn" title="Duplicar" aria-label="Duplicar" onClick={() => duplicate(r)}><IconCopy size={17} /></button>
                      <button className="icon-btn danger" title="Excluir" aria-label="Excluir" onClick={() => setDel(r)}><IconTrash size={17} /></button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!del} onClose={() => setDel(null)} title="Excluir vaga?">
        <p>A vaga <b>{del?.title}</b> e {del?.n_apps ? <b>{del.n_apps} candidatura(s)</b> : 'suas candidaturas'} serão apagadas definitivamente.</p>
        <p className="adm-muted small">Prefira <b>Encerrar</b> se quiser manter o histórico para os indicadores.</p>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={() => setDel(null)}>Cancelar</button>
          {del?.status === 'publicada' && <button className="btn btn-outline" onClick={() => { const r = del; setDel(null); setStatus(r, 'encerrada') }}>Encerrar em vez disso</button>}
          <button className="btn btn-danger" onClick={remove}>Excluir</button>
        </div>
      </Modal>
    </div>
  )
}
