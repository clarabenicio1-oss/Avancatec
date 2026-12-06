import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase, friendlyError } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import type { Opportunity, OppModality, OppType } from '../lib/types'
import { AREAS, MODALITY_LABEL, TYPE_LABEL } from '../lib/constants'
import { matchOpportunity, norm, profileProgress } from '../lib/match'
import { daysLeft } from '../lib/format'
import { useMyApplications } from '../lib/useMyApplications'
import { OppCard, OPP_COLS } from '../components/OppCard'
import { Empty, ErrorBox, useTitle } from '../components/ui'
import { IconSearch, IconX, IconBolt, IconFilter, IconBriefcase } from '../components/Icons'

export default function Opportunities() {
  useTitle('Vagas')
  const { profile, session } = useAuth()
  const { apps } = useMyApplications()
  const [params, setParams] = useSearchParams()
  const [all, setAll] = useState<Opportunity[] | null>(null)
  const [err, setErr] = useState('')
  const [showFilters, setShowFilters] = useState(false)

  const q = params.get('q') ?? ''
  const area = params.get('area') ?? ''
  const tipo = (params.get('tipo') ?? '') as OppType | ''
  const modalidade = (params.get('modalidade') ?? '') as OppModality | ''
  const compat = params.get('compativeis') === '1'

  const setP = (k: string, v: string) => {
    const n = new URLSearchParams(params)
    if (v) n.set(k, v); else n.delete(k)
    setParams(n, { replace: true })
  }

  const load = () => {
    setErr('')
    supabase.from('opportunities').select(OPP_COLS).eq('status', 'publicada').order('published_at', { ascending: false }).limit(500)
      .then(({ data, error }) => {
        if (error) setErr(friendlyError(error))
        setAll((data as Opportunity[]) ?? [])
      })
  }
  useEffect(load, [])

  const canMatch = !!profile && profile.role === 'candidato'
  const appliedIds = useMemo(() => new Set((apps ?? []).filter((a) => a.status !== 'cancelada').map((a) => a.opportunity_id)), [apps])

  const list = useMemo(() => {
    if (!all) return null
    const nq = norm(q)
    let rows = all
      .filter((o) => { const d = daysLeft(o.deadline); return d === null || d >= 0 })
      .filter((o) => !area || o.area === area)
      .filter((o) => !tipo || o.type === tipo)
      .filter((o) => !modalidade || o.modality === modalidade)
      .filter((o) => !nq || norm([o.title, o.company, o.area, o.city, o.skills.join(' '), o.courses.join(' ')].join(' ')).includes(nq))
      .map((o) => ({ o, m: canMatch ? matchOpportunity(profile, o) : null }))
    if (compat && canMatch) rows = rows.sort((a, b) => (b.m?.score ?? 0) - (a.m?.score ?? 0))
    return rows
  }, [all, q, area, tipo, modalidade, compat, canMatch, profile])

  const activeCount = [area, tipo, modalidade].filter(Boolean).length
  const prog = profileProgress(profile)

  return (
    <div className="page opps-page">
      <section className="opps-hero">
        <div className="container">
          <h1>Encontre sua primeira oportunidade</h1>
          <p>Estágio, jovem aprendiz e primeiro emprego para quem vem do ensino técnico.</p>
          <div className="searchbar">
            <IconSearch />
            <input aria-label="Buscar vagas" placeholder="Buscar por cargo, empresa, curso ou habilidade" value={q} onChange={(e) => setP('q', e.target.value)} />
            {q && <button className="icon-btn" aria-label="Limpar busca" onClick={() => setP('q', '')}><IconX size={18} /></button>}
          </div>
        </div>
      </section>

      <div className="container opps-layout">
        <aside className={`filters ${showFilters ? 'is-open' : ''}`} aria-label="Filtros">
          <div className="filters-head">
            <h2><IconFilter size={18} /> Filtros</h2>
            {activeCount > 0 && (
              <button className="link" onClick={() => { const n = new URLSearchParams(params); ['area', 'tipo', 'modalidade'].forEach((k) => n.delete(k)); setParams(n, { replace: true }) }}>Limpar</button>
            )}
          </div>
          <div className="filter-group">
            <h3>Tipo de oportunidade</h3>
            <div className="pill-group">
              <button className={!tipo ? 'on' : ''} onClick={() => setP('tipo', '')}>Todas</button>
              {(Object.keys(TYPE_LABEL) as OppType[]).map((t) => (
                <button key={t} className={tipo === t ? 'on' : ''} onClick={() => setP('tipo', tipo === t ? '' : t)}>{TYPE_LABEL[t]}</button>
              ))}
            </div>
          </div>
          <div className="filter-group">
            <h3>Modalidade</h3>
            <div className="pill-group">
              <button className={!modalidade ? 'on' : ''} onClick={() => setP('modalidade', '')}>Todas</button>
              {(Object.keys(MODALITY_LABEL) as OppModality[]).map((m) => (
                <button key={m} className={modalidade === m ? 'on' : ''} onClick={() => setP('modalidade', modalidade === m ? '' : m)}>{MODALITY_LABEL[m]}</button>
              ))}
            </div>
          </div>
          <div className="filter-group">
            <label htmlFor="f-area"><h3>Área</h3></label>
            <select id="f-area" value={area} onChange={(e) => setP('area', e.target.value)}>
              <option value="">Todas as áreas</option>
              {AREAS.map((a) => <option key={a}>{a}</option>)}
            </select>
          </div>
          <button className="btn btn-primary btn-block filters-done" onClick={() => setShowFilters(false)}>Ver {list?.length ?? 0} vaga(s)</button>
        </aside>

        <section className="opps-results">
          <div className="results-bar">
            <button className="btn btn-outline btn-sm filters-toggle" onClick={() => setShowFilters(true)}>
              <IconFilter size={16} /> Filtros{activeCount ? ` (${activeCount})` : ''}
            </button>
            <span className="muted">{list ? `${list.length} vaga${list.length === 1 ? '' : 's'} aberta${list.length === 1 ? '' : 's'}` : 'Carregando…'}</span>
            {canMatch && (
              <button className={`toggle ${compat ? 'on' : ''}`} onClick={() => setP('compativeis', compat ? '' : '1')} aria-pressed={compat}>
                <IconBolt size={16} /> Mais compatíveis primeiro
              </button>
            )}
          </div>

          {!session && (
            <div className="nudge">
              <IconBolt /> <span><b>Veja sua compatibilidade com cada vaga.</b> Crie seu perfil e mostramos onde sua formação combina com os requisitos.</span>
              <Link to="/cadastro" className="btn btn-primary btn-sm">Criar perfil</Link>
            </div>
          )}
          {session && canMatch && !prog.complete && (
            <div className="nudge">
              <IconBolt /> <span><b>Seu perfil está {prog.pct}% completo.</b> Complete para se candidatar e ver uma compatibilidade mais precisa.</span>
              <Link to="/perfil" className="btn btn-primary btn-sm">Completar</Link>
            </div>
          )}

          {err && <ErrorBox text={err} onRetry={load} />}
          {list === null ? (
            <div className="opp-grid">{[0, 1, 2, 3].map((i) => <div key={i} className="opp-card skeleton" />)}</div>
          ) : list.length === 0 ? (
            <Empty icon={<IconBriefcase />} title={all && all.length ? 'Nenhuma vaga com esses filtros' : 'Nenhuma vaga aberta no momento'}
              text={all && all.length ? 'Tente remover algum filtro ou buscar outro termo.' : 'Novas oportunidades são publicadas pela equipe com frequência. Volte em breve!'} />
          ) : (
            <div className="opp-grid">
              {list.map(({ o, m }) => <OppCard key={o.id} o={o} match={m} applied={appliedIds.has(o.id)} />)}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
