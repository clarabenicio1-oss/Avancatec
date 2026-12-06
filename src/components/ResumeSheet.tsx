import type { Profile } from '../lib/types'
import { place, safeUrl } from '../lib/format'
import { IconMail, IconPhone, IconPin, IconLink } from './Icons'

/** Currículo básico montado a partir do perfil (usado pelo candidato e pela equipe). */
export function ResumeSheet({ p }: { p: Profile }) {
  const links = Object.entries(p.links ?? {}).map(([k, v]) => [k, safeUrl(v)] as const).filter(([, v]) => v)
  return (
    <article className="resume">
      <header className="rs-head">
        <h1>{p.full_name}</h1>
        <p className="rs-role">{p.course}{p.study_status ? ` · ${p.study_status === 'cursando' ? 'Cursando' : 'Concluído'}` : ''}{p.graduation_year ? ` (${p.graduation_year})` : ''}</p>
        <div className="rs-contact">
          {p.email && <span><IconMail size={14} /> {p.email}</span>}
          {p.phone && <span><IconPhone size={14} /> {p.phone}</span>}
          {place(p.city, p.state) && <span><IconPin size={14} /> {place(p.city, p.state)}</span>}
          {links.map(([k, v]) => <a key={k} href={v!} target="_blank" rel="noopener noreferrer"><IconLink size={14} /> {v!.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}</a>)}
        </div>
      </header>
      {p.summary && <section><h2>Resumo</h2><p>{p.summary}</p></section>}
      <section>
        <h2>Formação</h2>
        <p><b>{p.course || '—'}</b><br />{p.institution}{p.graduation_year ? ` · ${p.study_status === 'egresso' ? 'Concluído em' : 'Previsão de conclusão:'} ${p.graduation_year}` : ''}</p>
      </section>
      {p.projects?.length > 0 && (
        <section>
          <h2>Projetos desenvolvidos no curso</h2>
          {p.projects.map((pr, i) => {
            const u = safeUrl(pr.link)
            return (
              <div key={i} className="rs-proj">
                <b>{pr.title}</b>
                {pr.description && <p>{pr.description}</p>}
                {u && <a href={u} target="_blank" rel="noopener noreferrer">{u}</a>}
              </div>
            )
          })}
        </section>
      )}
      {p.skills?.length > 0 && (
        <section><h2>Habilidades e competências</h2><div className="rs-skills">{p.skills.map((s) => <span key={s}>{s}</span>)}</div></section>
      )}
      {p.areas?.length > 0 && <section><h2>Áreas de interesse</h2><p>{p.areas.join(' · ')}</p></section>}
    </article>
  )
}
