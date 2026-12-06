import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase, friendlyError } from '../lib/supabase'
import type { Profile } from '../lib/types'
import { AREAS } from '../lib/constants'
import { profileProgress } from '../lib/match'
import { downloadCsv, fmtDay, norm, place, initials, timeAgo } from './util'
import { ResumeSheet } from '../components/ResumeSheet'
import { Empty, ErrorBox, Modal, Spinner, useToast } from '../components/ui'
import { IconSearch, IconDownload, IconUsers, IconFile, IconBan, IconCheck, IconCopy } from '../components/Icons'
import { openResume, profileText } from './Applications'

type Row = Profile & { n_apps: number }

export default function AdminCandidates() {
  const toast = useToast()
  const [rows, setRows] = useState<Row[] | null>(null)
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')
  const [area, setArea] = useState('')
  const [filtro, setFiltro] = useState<'todos' | 'completos' | 'incompletos' | 'suspensos'>('todos')
  const [sel, setSel] = useState<Row | null>(null)
  const [confirm, setConfirm] = useState(false)

  const load = useCallback(async () => {
    setErr('')
    const [p, a] = await Promise.all([
      supabase.from('profiles').select('*').eq('role', 'candidato').order('created_at', { ascending: false }).limit(5000),
      supabase.from('applications').select('candidate_id').neq('status', 'cancelada').limit(20000),
    ])
    if (p.error) { setErr(friendlyError(p.error)); return }
    const cnt = new Map<string, number>()
    for (const r of (a.data ?? []) as { candidate_id: string }[]) cnt.set(r.candidate_id, (cnt.get(r.candidate_id) ?? 0) + 1)
    setRows(((p.data ?? []) as Profile[]).map((x) => ({ ...x, n_apps: cnt.get(x.id) ?? 0 })))
  }, [])
  useEffect(() => { load() }, [load])

  const list = useMemo(() => {
    const nq = norm(q)
    return (rows ?? [])
      .filter((r) => !area || r.areas.includes(area))
      .filter((r) => {
        if (filtro === 'suspensos') return r.account_status === 'suspenso'
        const c = profileProgress(r).complete
        return filtro === 'todos' || (filtro === 'completos' ? c : !c)
      })
      .filter((r) => !nq || norm(`${r.full_name} ${r.email} ${r.course} ${r.institution} ${r.city} ${r.skills.join(' ')}`).includes(nq))
  }, [rows, q, area, filtro])

  const toggleSuspend = async () => {
    if (!sel) return
    const next = sel.account_status === 'ativo' ? 'suspenso' : 'ativo'
    const { error } = await supabase.from('profiles').update({ account_status: next }).eq('id', sel.id)
    setConfirm(false)
    if (error) return toast(friendlyError(error), 'erro')
    toast(next === 'suspenso' ? 'Conta suspensa: não poderá se candidatar.' : 'Conta reativada.')
    setSel({ ...sel, account_status: next })
    setRows((rs) => rs?.map((r) => (r.id === sel.id ? { ...r, account_status: next } : r)) ?? null)
  }

  const exportCsv = () => downloadCsv('candidatos-avancatec.csv', [
    ['Nome', 'E-mail', 'Telefone', 'Cidade', 'UF', 'Curso', 'Instituição', 'Situação', 'Conclusão', 'Áreas', 'Habilidades', 'Projetos', 'Perfil %', 'Candidaturas', 'Cadastro'],
    ...list.map((r) => [r.full_name, r.email, r.phone, r.city, r.state, r.course, r.institution, r.study_status ?? '', r.graduation_year ?? '', r.areas.join(', '), r.skills.join(', '), r.projects.length, profileProgress(r).pct, r.n_apps, fmtDay(r.created_at)]),
  ])

  return (
    <div>
      <div className="adm-toolbar">
        <div className="adm-tabs">
          {(['todos', 'completos', 'incompletos', 'suspensos'] as const).map((f) => (
            <button key={f} className={filtro === f ? 'on' : ''} onClick={() => setFiltro(f)}>{f[0]!.toUpperCase() + f.slice(1)}</button>
          ))}
        </div>
        <div className="adm-search"><IconSearch size={16} /><input placeholder="Nome, curso, escola, habilidade…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar candidatos" /></div>
        <select className="adm-select" value={area} onChange={(e) => setArea(e.target.value)} aria-label="Área de interesse">
          <option value="">Todas as áreas</option>{AREAS.map((a) => <option key={a}>{a}</option>)}
        </select>
        <button className="btn btn-ghost btn-sm" onClick={exportCsv} disabled={!list.length}><IconDownload size={16} /> CSV</button>
      </div>
      <p className="adm-muted small adm-lgpd">Dados pessoais: use somente para encaminhar candidatos a oportunidades (LGPD). Exportações devem ser guardadas com cuidado.</p>

      {err && <ErrorBox text={err} onRetry={load} />}
      {rows === null ? <Spinner /> : list.length === 0 ? (
        <Empty icon={<IconUsers />} title={rows.length ? 'Ninguém neste filtro' : 'Nenhum candidato cadastrado ainda'} />
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table adm-click">
            <thead><tr><th>Candidato</th><th>Formação</th><th>Perfil</th><th className="num">Interesses</th><th>Cadastro</th></tr></thead>
            <tbody>
              {list.map((r) => {
                const pr = profileProgress(r)
                return (
                  <tr key={r.id} onClick={() => setSel(r)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') setSel(r) }}>
                    <td data-label="Candidato">
                      <div className="adm-person">
                        <span className="adm-av sm">{initials(r.full_name || r.email)}</span>
                        <div><b>{r.full_name || '(sem nome)'}{r.account_status === 'suspenso' && <span className="adm-st st-encerrada">suspenso</span>}</b><small className="adm-muted">{r.email}{place(r.city, r.state) ? ` · ${place(r.city, r.state)}` : ''}</small></div>
                      </div>
                    </td>
                    <td data-label="Formação">{r.course || '—'}<small className="adm-muted">{r.institution}</small></td>
                    <td data-label="Perfil">
                      <div className="adm-prog"><i style={{ width: `${pr.pct}%` }} className={pr.complete ? 'ok' : ''} /></div>
                      <small className="adm-muted">{pr.complete ? 'Completo' : `${pr.pct}%`}{r.resume_path ? ' · PDF' : ''}{r.projects.length ? ` · ${r.projects.length} projeto(s)` : ''}</small>
                    </td>
                    <td data-label="Interesses" className="num">{r.n_apps}</td>
                    <td data-label="Cadastro">{timeAgo(r.created_at)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!sel} onClose={() => setSel(null)} title="Perfil do candidato" wide>
        {sel && (
          <div className="adm-app-detail">
            <div className="adm-app-side">
              <div className="adm-app-btns">
                <button className="btn btn-outline btn-sm btn-block" onClick={async () => { await navigator.clipboard.writeText(profileText(sel)); toast('Perfil copiado.') }}><IconCopy size={16} /> Copiar perfil</button>
                {sel.resume_path && <button className="btn btn-outline btn-sm btn-block" onClick={() => openResume(sel.resume_path, (t) => toast(t, 'erro'))}><IconFile size={16} /> Abrir currículo PDF</button>}
                <button className={`btn btn-sm btn-block ${sel.account_status === 'ativo' ? 'btn-ghost danger' : 'btn-primary'}`} onClick={() => setConfirm(true)}>
                  {sel.account_status === 'ativo' ? <><IconBan size={16} /> Suspender conta</> : <><IconCheck size={16} /> Reativar conta</>}
                </button>
              </div>
              <p className="adm-muted small">Cadastro em {fmtDay(sel.created_at)} · atualizado {timeAgo(sel.updated_at)}<br />{sel.n_apps} candidatura(s) ativa(s){sel.consent_at ? ` · consentimento LGPD em ${fmtDay(sel.consent_at)}` : ''}</p>
              {confirm && (
                <div className="adm-confirm">
                  <p>{sel.account_status === 'ativo' ? 'A pessoa não poderá mais se candidatar até ser reativada. Use para perfis falsos ou conteúdo impróprio.' : 'Reativar esta conta?'}</p>
                  <div className="modal-actions"><button className="btn btn-ghost btn-xs" onClick={() => setConfirm(false)}>Cancelar</button><button className="btn btn-danger btn-xs" onClick={toggleSuspend}>Confirmar</button></div>
                </div>
              )}
            </div>
            <div className="adm-app-cv"><ResumeSheet p={sel} /></div>
          </div>
        )}
      </Modal>
    </div>
  )
}
