import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { supabase, friendlyError } from '../lib/supabase'
import type { ApplyMethod, Opportunity, OppModality, OppStatus, OppType } from '../lib/types'
import { AREAS, MODALITY_LABEL, SKILL_SUGGESTIONS, TYPE_LABEL, UFS } from '../lib/constants'
import { todayISO } from '../lib/format'
import { OppCard, OPP_COLS } from '../components/OppCard'
import { ErrorBox, Spinner, TagInput, useToast } from '../components/ui'
import { IconArrowLeft, IconVerified, IconEye } from '../components/Icons'

type Form = {
  title: string; company: string; company_about: string; area: string; type: OppType; modality: OppModality
  city: string; state: string; description: string; requirements: string; skills: string[]; courses: string[]
  benefits: string; pay: string; workload: string; slots: string; deadline: string
  apply_method: ApplyMethod; apply_url: string; apply_email: string; source: string; verified: boolean; status: OppStatus
}

const EMPTY: Form = {
  title: '', company: '', company_about: '', area: '', type: 'estagio', modality: 'presencial', city: '', state: '',
  description: '', requirements: '', skills: [], courses: [], benefits: '', pay: '', workload: '', slots: '', deadline: '',
  apply_method: 'plataforma', apply_url: '', apply_email: '', source: '', verified: false, status: 'rascunho',
}

const fromOpp = (o: Opportunity): Form => ({
  title: o.title, company: o.company, company_about: o.company_about, area: o.area, type: o.type, modality: o.modality,
  city: o.city, state: o.state, description: o.description, requirements: o.requirements.join('\n'), skills: o.skills,
  courses: o.courses, benefits: o.benefits, pay: o.pay, workload: o.workload, slots: o.slots ? String(o.slots) : '',
  deadline: o.deadline ?? '', apply_method: o.apply_method, apply_url: o.apply_url ?? '', apply_email: o.apply_email ?? '',
  source: o.source, verified: !!o.verified_at, status: o.status,
})

const COURSE_SUGG = ['Informática', 'Administração', 'Enfermagem', 'Logística', 'Mecânica', 'Eletrotécnica', 'Eletrônica', 'Edificações', 'Química', 'Meio Ambiente', 'Marketing', 'Design Gráfico', 'Contabilidade', 'Redes de Computadores', 'Segurança do Trabalho']

export default function OpportunityForm() {
  const { id } = useParams()
  const isNew = !id || id === 'nova'
  const [params] = useSearchParams()
  const nav = useNavigate()
  const toast = useToast()
  const [f, setF] = useState<Form | null>(isNew ? { ...EMPTY, company: (params.get('empresa') ?? '').slice(0, 120) } : null)
  const [orig, setOrig] = useState<Opportunity | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [loadErr, setLoadErr] = useState('')

  useEffect(() => {
    if (isNew) return
    supabase.from('opportunities').select(OPP_COLS).eq('id', id!).maybeSingle().then(({ data, error }) => {
      if (error || !data) { setLoadErr(error ? friendlyError(error) : 'Vaga não encontrada.'); return }
      setOrig(data as Opportunity)
      setF(fromOpp(data as Opportunity))
    })
  }, [id, isNew])

  if (loadErr) return <ErrorBox text={loadErr} />
  if (!f) return <Spinner />

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((s) => (s ? { ...s, [k]: v } : s))

  const payload = () => ({
    title: f.title.trim(), company: f.company.trim(), company_about: f.company_about.trim(), area: f.area,
    type: f.type, modality: f.modality, city: f.city.trim(), state: f.state, description: f.description.trim(),
    requirements: f.requirements.split('\n').map((s) => s.replace(/^[-•*]\s*/, '').trim()).filter(Boolean).slice(0, 20),
    skills: f.skills, courses: f.courses, benefits: f.benefits.trim(), pay: f.pay.trim(), workload: f.workload.trim(),
    slots: f.slots ? Math.max(1, Math.min(999, Number(f.slots))) : null, deadline: f.deadline || null,
    apply_method: f.apply_method,
    apply_url: f.apply_method === 'link' ? f.apply_url.trim() || null : null,
    apply_email: f.apply_method === 'email' ? f.apply_email.trim() || null : null,
    source: f.source.trim(),
    verified_at: f.verified ? (orig?.verified_at ?? new Date().toISOString()) : null,
    status: f.status,
  })

  const validate = () => {
    if (f.title.trim().length < 3) return 'Informe o título da vaga.'
    if (f.company.trim().length < 2) return 'Informe a empresa.'
    if (!f.area) return 'Escolha a área.'
    if (f.description.trim().length < 20) return 'A descrição precisa ter pelo menos 20 caracteres.'
    if (f.modality !== 'remoto' && !f.city.trim()) return 'Informe a cidade (ou marque como remoto).'
    if (f.apply_method === 'link' && !/^https:\/\//i.test(f.apply_url.trim())) return 'O link de candidatura precisa começar com https://'
    if (f.apply_method === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.apply_email.trim())) return 'Informe um e-mail válido para candidatura.'
    if (isNew && f.deadline && f.deadline < todayISO()) return 'O prazo não pode estar no passado.'
    return ''
  }

  const save = async (e: FormEvent, publish?: boolean) => {
    e.preventDefault()
    const v = validate()
    if (v) { setErr(v); window.scrollTo({ top: 0, behavior: 'smooth' }); return }
    setErr(''); setBusy(true)
    const body = { ...payload(), ...(publish ? { status: 'publicada' as const } : {}) }
    const res = isNew
      ? await supabase.from('opportunities').insert(body).select('id').single()
      : await supabase.from('opportunities').update(body).eq('id', id!).select('id').single()
    setBusy(false)
    if (res.error) return setErr(friendlyError(res.error))
    toast(publish || body.status === 'publicada' ? 'Vaga salva e publicada!' : 'Vaga salva.')
    nav('/admin/vagas', { replace: true })
  }

  const preview: Opportunity = {
    ...(orig ?? ({} as Opportunity)), ...payload(),
    id: orig?.id ?? 'preview', views: orig?.views ?? 0, published_at: orig?.published_at ?? new Date().toISOString(),
    created_at: '', updated_at: '', title: f.title || 'Título da vaga', company: f.company || 'Empresa', area: f.area || 'Área',
  } as Opportunity

  return (
    <form className="adm-form" onSubmit={(e) => save(e)}>
      <div className="adm-head-row">
        <Link to="/admin/vagas" className="btn btn-ghost btn-sm"><IconArrowLeft size={16} /> Voltar</Link>
        <div className="adm-actions">
          {!isNew && <Link to={`/vagas/${id}`} className="btn btn-ghost btn-sm" target="_blank"><IconEye size={16} /> Ver no site</Link>}
          <button className="btn btn-outline btn-sm" disabled={busy}>Salvar</button>
          {f.status !== 'publicada' && <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={(e) => save(e, true)}>Salvar e publicar</button>}
        </div>
      </div>
      {err && <ErrorBox text={err} />}

      <div className="adm-form-grid">
        <div className="adm-form-main">
          <section className="adm-card">
            <h3>Informações principais</h3>
            <div className="grid-2">
              <div className="field span-2"><label htmlFor="o-t">Título da vaga *</label><input id="o-t" value={f.title} maxLength={120} onChange={(e) => set('title', e.target.value)} placeholder="Ex.: Estágio em Suporte de TI" /></div>
              <div className="field"><label htmlFor="o-c">Empresa / organização *</label><input id="o-c" value={f.company} maxLength={120} onChange={(e) => set('company', e.target.value)} /></div>
              <div className="field"><label htmlFor="o-a">Área *</label>
                <select id="o-a" value={f.area} onChange={(e) => set('area', e.target.value)}><option value="">Selecione</option>{AREAS.map((a) => <option key={a}>{a}</option>)}</select>
              </div>
              <div className="field"><span className="label">Tipo *</span>
                <div className="seg">{(Object.keys(TYPE_LABEL) as OppType[]).map((t) => <button type="button" key={t} className={f.type === t ? 'on' : ''} onClick={() => set('type', t)}>{TYPE_LABEL[t]}</button>)}</div>
              </div>
              <div className="field"><span className="label">Modalidade *</span>
                <div className="seg">{(Object.keys(MODALITY_LABEL) as OppModality[]).map((m) => <button type="button" key={m} className={f.modality === m ? 'on' : ''} onClick={() => set('modality', m)}>{MODALITY_LABEL[m]}</button>)}</div>
              </div>
              <div className="field"><label htmlFor="o-ci">Cidade{f.modality !== 'remoto' ? ' *' : ''}</label><input id="o-ci" value={f.city} maxLength={80} onChange={(e) => set('city', e.target.value)} /></div>
              <div className="field"><label htmlFor="o-uf">UF</label><select id="o-uf" value={f.state} onChange={(e) => set('state', e.target.value)}><option value="">—</option>{UFS.map((u) => <option key={u}>{u}</option>)}</select></div>
            </div>
          </section>

          <section className="adm-card">
            <h3>Descrição e requisitos</h3>
            <div className="field"><label htmlFor="o-d">Descrição da vaga * <small className="opt">atividades, rotina, o que vai aprender</small></label>
              <textarea id="o-d" rows={7} maxLength={5000} value={f.description} onChange={(e) => set('description', e.target.value)} />
              <span className="counter">{f.description.length}/5000</span>
            </div>
            <div className="field"><label htmlFor="o-r">Requisitos <small className="opt">um por linha</small></label>
              <textarea id="o-r" rows={5} value={f.requirements} onChange={(e) => set('requirements', e.target.value)} placeholder={'Cursando técnico em Informática\nDisponibilidade à tarde\nNoções de Excel'} />
            </div>
            <div className="field"><label htmlFor="o-s">Habilidades desejadas <small className="opt">usadas no cálculo de compatibilidade</small></label>
              <TagInput id="o-s" value={f.skills} onChange={(v) => set('skills', v)} max={20} placeholder="Digite e Enter" suggestions={SKILL_SUGGESTIONS} />
            </div>
            <div className="field"><label htmlFor="o-cu">Cursos técnicos indicados</label>
              <TagInput id="o-cu" value={f.courses} onChange={(v) => set('courses', v)} max={15} placeholder="Ex.: Informática" suggestions={COURSE_SUGG} />
            </div>
          </section>

          <section className="adm-card">
            <h3>Condições</h3>
            <div className="grid-2">
              <div className="field"><label htmlFor="o-p">Bolsa / salário</label><input id="o-p" value={f.pay} maxLength={80} onChange={(e) => set('pay', e.target.value)} placeholder="Ex.: R$ 800 + vale-transporte" /></div>
              <div className="field"><label htmlFor="o-w">Carga horária</label><input id="o-w" value={f.workload} maxLength={80} onChange={(e) => set('workload', e.target.value)} placeholder="Ex.: 20h semanais, manhã" /></div>
              <div className="field"><label htmlFor="o-n">Número de vagas</label><input id="o-n" type="number" min={1} max={999} value={f.slots} onChange={(e) => set('slots', e.target.value)} /></div>
              <div className="field"><label htmlFor="o-dl">Prazo de inscrição</label><input id="o-dl" type="date" value={f.deadline} onChange={(e) => set('deadline', e.target.value)} /></div>
              <div className="field span-2"><label htmlFor="o-b">Benefícios</label><textarea id="o-b" rows={3} maxLength={1000} value={f.benefits} onChange={(e) => set('benefits', e.target.value)} /></div>
              <div className="field span-2"><label htmlFor="o-ab">Sobre a empresa</label><textarea id="o-ab" rows={3} maxLength={600} value={f.company_about} onChange={(e) => set('company_about', e.target.value)} /></div>
            </div>
          </section>
        </div>

        <div className="adm-form-side">
          <section className="adm-card">
            <h3>Publicação</h3>
            <div className="field"><label htmlFor="o-st">Status</label>
              <select id="o-st" value={f.status} onChange={(e) => set('status', e.target.value as OppStatus)}>
                <option value="rascunho">Rascunho (não aparece no site)</option>
                <option value="publicada">Publicada</option>
                <option value="encerrada">Encerrada</option>
              </select>
            </div>
            <label className="check adm-verify">
              <input type="checkbox" checked={f.verified} onChange={(e) => set('verified', e.target.checked)} />
              <span><IconVerified size={16} /> Informações verificadas pela equipe <small className="adm-muted">exibe o selo “Verificada”</small></span>
            </label>
            <div className="field"><label htmlFor="o-src">Fonte da informação <small className="opt">aparece no site</small></label>
              <input id="o-src" value={f.source} maxLength={200} onChange={(e) => set('source', e.target.value)} placeholder="Ex.: Confirmada com o RH por telefone" />
            </div>
          </section>

          <section className="adm-card">
            <h3>Forma de candidatura</h3>
            <div className="adm-radio">
              {([['plataforma', 'Pelo AvançaTEC', 'A equipe recebe os interessados e encaminha à empresa.'],
                ['link', 'Link externo', 'Candidato demonstra interesse aqui e completa no site da empresa.'],
                ['email', 'E-mail da empresa', 'Candidato demonstra interesse aqui e envia currículo por e-mail.']] as const).map(([v, t, d]) => (
                <label key={v} className={f.apply_method === v ? 'on' : ''}>
                  <input type="radio" name="am" checked={f.apply_method === v} onChange={() => set('apply_method', v)} />
                  <div><b>{t}</b><small>{d}</small></div>
                </label>
              ))}
            </div>
            {f.apply_method === 'link' && <div className="field"><label htmlFor="o-url">Link (https://) *</label><input id="o-url" value={f.apply_url} maxLength={500} onChange={(e) => set('apply_url', e.target.value)} /></div>}
            {f.apply_method === 'email' && <div className="field"><label htmlFor="o-em">E-mail *</label><input id="o-em" type="email" value={f.apply_email} maxLength={254} onChange={(e) => set('apply_email', e.target.value)} /></div>}
          </section>

          <section className="adm-preview">
            <span className="adm-muted small">Prévia do card na vitrine</span>
            <div className="adm-preview-card" inert><OppCard o={preview} /></div>
          </section>
        </div>
      </div>
    </form>
  )
}
