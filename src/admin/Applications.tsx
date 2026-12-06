import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase, friendlyError } from '../lib/supabase'
import type { AppStatus, Profile } from '../lib/types'
import { APP_STATUS_LABEL } from '../lib/constants'
import { profileProgress } from '../lib/match'
import { downloadCsv, fmtDateTime, fmtDay, norm, place, timeAgo, initials } from './util'
import { ResumeSheet } from '../components/ResumeSheet'
import { Empty, ErrorBox, Modal, Spinner, useToast } from '../components/ui'
import { IconSearch, IconDownload, IconFile, IconCopy, IconMail, IconPhone, IconExternal } from '../components/Icons'

interface Row {
  id: string; status: AppStatus; message: string; admin_note: string; created_at: string; updated_at: string
  opportunity: { id: string; title: string; company: string; apply_method: string; apply_email: string | null } | null
  candidate: Profile | null
}

const FLOW: AppStatus[] = ['enviada', 'encaminhada', 'em_analise', 'aprovada', 'nao_selecionada']

export function profileText(p: Profile) {
  const lines = [
    `${p.full_name}`,
    `${p.course}${p.study_status ? ` (${p.study_status === 'cursando' ? 'cursando' : 'concluído'}${p.graduation_year ? ` ${p.graduation_year}` : ''})` : ''} - ${p.institution}`,
    `Contato: ${p.email}${p.phone ? ` | ${p.phone}` : ''}${place(p.city, p.state) ? ` | ${place(p.city, p.state)}` : ''}`,
    '',
    p.summary && `Resumo: ${p.summary}`,
    p.skills.length ? `Habilidades: ${p.skills.join(', ')}` : '',
    p.projects?.length ? `Projetos:\n${p.projects.map((x) => `- ${x.title}${x.description ? `: ${x.description}` : ''}${x.link ? ` (${x.link})` : ''}`).join('\n')}` : '',
    Object.values(p.links ?? {}).filter(Boolean).length ? `Links: ${Object.values(p.links).filter(Boolean).join(' | ')}` : '',
  ]
  return lines.filter((l) => l !== '' && l !== undefined).join('\n')
}

export async function openResume(path: string | null, toastErr: (t: string) => void) {
  if (!path) return
  const w = window.open('', '_blank')
  const { data, error } = await supabase.storage.from('curriculos').createSignedUrl(path, 120)
  if (error || !data) { w?.close(); toastErr(friendlyError(error)); return }
  if (w) w.location.href = data.signedUrl
}

export default function AdminApplications() {
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const status = (params.get('status') ?? '') as AppStatus | ''
  const vaga = params.get('vaga') ?? ''
  const [q, setQ] = useState('')
  const [rows, setRows] = useState<Row[] | null>(null)
  const [err, setErr] = useState('')
  const [sel, setSel] = useState<Row | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setErr('')
    const { data, error } = await supabase.from('applications')
      .select('id,status,message,admin_note,created_at,updated_at,opportunity:opportunities(id,title,company,apply_method,apply_email),candidate:profiles(*)')
      .order('created_at', { ascending: false }).limit(2000)
    if (error) { setErr(friendlyError(error)); return }
    setRows((data ?? []) as unknown as Row[])
  }, [])
  useEffect(() => { load() }, [load])
  useEffect(() => { setNote(sel?.admin_note ?? '') }, [sel])

  const setP = (k: string, v: string) => { const n = new URLSearchParams(params); if (v) n.set(k, v); else n.delete(k); setParams(n, { replace: true }) }

  const vagas = useMemo(() => {
    const m = new Map<string, string>()
    for (const r of rows ?? []) if (r.opportunity) m.set(r.opportunity.id, `${r.opportunity.title} · ${r.opportunity.company}`)
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [rows])

  const base = useMemo(() => {
    const nq = norm(q)
    return (rows ?? [])
      .filter((r) => !vaga || r.opportunity?.id === vaga)
      .filter((r) => !nq || norm(`${r.candidate?.full_name} ${r.candidate?.email} ${r.candidate?.course} ${r.opportunity?.title} ${r.opportunity?.company}`).includes(nq))
  }, [rows, vaga, q])
  const list = base.filter((r) => (status ? r.status === status : r.status !== 'cancelada'))
  const count = (s: AppStatus | '') => base.filter((r) => (s ? r.status === s : r.status !== 'cancelada')).length

  const update = async (r: Row, patch: Partial<Pick<Row, 'status' | 'admin_note'>>) => {
    setBusy(true)
    const { error } = await supabase.from('applications').update(patch).eq('id', r.id)
    setBusy(false)
    if (error) { toast(friendlyError(error), 'erro'); return false }
    setRows((rs) => rs?.map((x) => (x.id === r.id ? { ...x, ...patch, updated_at: new Date().toISOString() } : x)) ?? null)
    setSel((s) => (s && s.id === r.id ? { ...s, ...patch } : s))
    return true
  }

  const copy = async (r: Row) => {
    if (!r.candidate) return
    await navigator.clipboard.writeText(`Vaga: ${r.opportunity?.title} (${r.opportunity?.company})\n\n${profileText(r.candidate)}${r.message ? `\n\nMensagem do candidato: ${r.message}` : ''}`)
    toast('Perfil copiado. Cole no e-mail ou WhatsApp da empresa.')
  }

  const mailto = (r: Row) => {
    if (!r.candidate || !r.opportunity) return '#'
    const subject = `AvançaTEC · Candidato para ${r.opportunity.title}`
    const body = `Olá! Segue um candidato interessado na vaga "${r.opportunity.title}" divulgada no AvançaTEC.\n\n${profileText(r.candidate)}${r.message ? `\n\nMensagem do candidato: ${r.message}` : ''}\n\nEquipe AvançaTEC`
    return `mailto:${encodeURIComponent(r.opportunity.apply_email ?? '')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.slice(0, 1800))}`
  }

  const exportCsv = () => downloadCsv('candidaturas-avancatec.csv', [
    ['Data', 'Candidato', 'E-mail', 'Telefone', 'Curso', 'Instituição', 'Vaga', 'Empresa', 'Status', 'Mensagem', 'Nota interna'],
    ...list.map((r) => [fmtDateTime(r.created_at), r.candidate?.full_name, r.candidate?.email, r.candidate?.phone, r.candidate?.course, r.candidate?.institution, r.opportunity?.title, r.opportunity?.company, APP_STATUS_LABEL[r.status], r.message, r.admin_note]),
  ])

  return (
    <div>
      <div className="adm-tabs adm-tabs-scroll">
        <button className={!status ? 'on' : ''} onClick={() => setP('status', '')}>Ativas <em>{count('')}</em></button>
        {[...FLOW, 'cancelada' as const].map((s) => (
          <button key={s} className={status === s ? 'on' : ''} onClick={() => setP('status', s)}>{APP_STATUS_LABEL[s]} <em className={s === 'enviada' && count(s) ? 'hot' : ''}>{count(s)}</em></button>
        ))}
      </div>
      <div className="adm-toolbar">
        <div className="adm-search"><IconSearch size={16} /><input placeholder="Buscar candidato, curso, vaga…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar" /></div>
        <select className="adm-select" value={vaga} onChange={(e) => setP('vaga', e.target.value)} aria-label="Filtrar por vaga">
          <option value="">Todas as vagas</option>
          {vagas.map(([id, l]) => <option key={id} value={id}>{l}</option>)}
        </select>
        <button className="btn btn-ghost btn-sm" onClick={exportCsv} disabled={!list.length}><IconDownload size={16} /> CSV</button>
      </div>

      {err && <ErrorBox text={err} onRetry={load} />}
      {rows === null ? <Spinner /> : list.length === 0 ? (
        <Empty icon={<IconFile />} title="Nenhuma candidatura aqui" text={rows.length ? 'Ajuste os filtros para ver outras.' : 'Quando candidatos demonstrarem interesse em vagas, eles aparecem aqui.'} />
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table adm-click">
            <thead><tr><th>Candidato</th><th>Vaga</th><th>Recebida</th><th>Status</th><th aria-label="Ações" /></tr></thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id} onClick={() => setSel(r)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') setSel(r) }}>
                  <td data-label="Candidato">
                    <div className="adm-person">
                      <span className="adm-av sm">{initials(r.candidate?.full_name ?? '?')}</span>
                      <div><b>{r.candidate?.full_name || '—'}</b><small className="adm-muted">{r.candidate?.course}{r.candidate?.institution ? ` · ${r.candidate.institution}` : ''}</small></div>
                    </div>
                  </td>
                  <td data-label="Vaga"><b className="adm-cell-title">{r.opportunity?.title}</b><small className="adm-muted">{r.opportunity?.company}</small></td>
                  <td data-label="Recebida">{timeAgo(r.created_at)}<small className="adm-muted">{fmtDay(r.created_at)}</small></td>
                  <td data-label="Status" onClick={(e) => e.stopPropagation()}>
                    <select className={`adm-st-select st-${r.status}`} value={r.status} disabled={busy || r.status === 'cancelada'} aria-label="Mudar status"
                      onChange={async (e) => { if (await update(r, { status: e.target.value as AppStatus })) toast('Status atualizado. O candidato já vê a mudança.') }}>
                      {(r.status === 'cancelada' ? ['cancelada' as const] : FLOW).map((s) => <option key={s} value={s}>{APP_STATUS_LABEL[s]}</option>)}
                    </select>
                  </td>
                  <td className="adm-row-actions"><button className="btn btn-ghost btn-xs" onClick={(e) => { e.stopPropagation(); setSel(r) }}>Abrir</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!sel} onClose={() => setSel(null)} title="Candidatura" wide>
        {sel && sel.candidate && (
          <div className="adm-app-detail">
            <div className="adm-app-side">
              <div className="adm-app-vaga">
                <small>Vaga</small>
                <Link to={`/vagas/${sel.opportunity?.id}`} target="_blank" className="link"><b>{sel.opportunity?.title}</b> <IconExternal size={14} /></Link>
                <span className="adm-muted">{sel.opportunity?.company}</span>
              </div>
              <div className="field">
                <label htmlFor="ap-st">Status (visível ao candidato)</label>
                <select id="ap-st" value={sel.status} disabled={busy || sel.status === 'cancelada'}
                  onChange={async (e) => { if (await update(sel, { status: e.target.value as AppStatus })) toast('Status atualizado.') }}>
                  {(sel.status === 'cancelada' ? ['cancelada' as const] : FLOW).map((s) => <option key={s} value={s}>{APP_STATUS_LABEL[s]}</option>)}
                </select>
              </div>
              <div className="adm-app-btns">
                <a className="btn btn-primary btn-sm btn-block" href={mailto(sel)} onClick={() => { if (sel.status === 'enviada') update(sel, { status: 'encaminhada' }) }}>
                  <IconMail size={16} /> {sel.opportunity?.apply_email ? 'Encaminhar por e-mail' : 'Montar e-mail para a empresa'}
                </a>
                <button className="btn btn-outline btn-sm btn-block" onClick={() => copy(sel)}><IconCopy size={16} /> Copiar perfil</button>
                {sel.candidate.resume_path && <button className="btn btn-outline btn-sm btn-block" onClick={() => openResume(sel.candidate!.resume_path, (t) => toast(t, 'erro'))}><IconFile size={16} /> Abrir currículo PDF</button>}
                {sel.candidate.phone && <a className="btn btn-ghost btn-sm btn-block" href={`https://wa.me/55${sel.candidate.phone.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer"><IconPhone size={16} /> WhatsApp do candidato</a>}
              </div>
              {sel.message && <div className="adm-msg"><small>Mensagem do candidato</small><p>{sel.message}</p></div>}
              <div className="field">
                <label htmlFor="ap-note">Nota interna <small className="opt">só a equipe vê</small></label>
                <textarea id="ap-note" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
                {note !== sel.admin_note && <button className="btn btn-ghost btn-xs" disabled={busy} onClick={async () => { if (await update(sel, { admin_note: note })) toast('Nota salva.') }}>Salvar nota</button>}
              </div>
              <p className="adm-muted small">Recebida em {fmtDateTime(sel.created_at)} · Perfil {profileProgress(sel.candidate).pct}% completo</p>
            </div>
            <div className="adm-app-cv"><ResumeSheet p={sel.candidate} /></div>
          </div>
        )}
      </Modal>
    </div>
  )
}
