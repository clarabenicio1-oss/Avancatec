import { Link } from 'react-router-dom'
import type { Opportunity } from '../lib/types'
import { MODALITY_LABEL, TYPE_LABEL } from '../lib/constants'
import { daysLeft, deadlineLabel, place, timeAgo } from '../lib/format'
import type { MatchResult } from '../lib/match'
import { IconClock, IconPin, IconVerified, IconArrowRight } from './Icons'

export const OPP_COLS =
  'id,title,company,company_about,area,type,modality,city,state,description,requirements,skills,courses,benefits,pay,workload,slots,deadline,apply_method,apply_url,apply_email,source,verified_at,status,published_at,views,created_at,updated_at'

export function MatchRing({ score, size = 46 }: { score: number; size?: number }) {
  const r = 18, c = 2 * Math.PI * r
  const tone = score >= 70 ? 'hi' : score >= 40 ? 'mid' : 'lo'
  return (
    <span className={`ring ring-${tone}`} style={{ width: size, height: size }} title={`${score}% compatível com seu perfil`}>
      <svg viewBox="0 0 44 44" width={size} height={size} aria-hidden="true">
        <circle cx="22" cy="22" r={r} className="ring-bg" />
        <circle cx="22" cy="22" r={r} className="ring-fg" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} />
      </svg>
      <b>{score}%</b>
    </span>
  )
}

export function OppCard({ o, match, applied }: { o: Opportunity; match?: MatchResult | null; applied?: boolean }) {
  const d = daysLeft(o.deadline)
  const urgent = d !== null && d >= 0 && d <= 5
  return (
    <Link to={`/vagas/${o.id}`} className="opp-card">
      <div className="opp-top">
        <span className={`chip chip-type chip-${o.type}`}>{TYPE_LABEL[o.type]}</span>
        {match && <MatchRing score={match.score} />}
      </div>
      <h3>{o.title}</h3>
      <p className="opp-company">
        {o.company}
        {o.verified_at && <span className="verified" title="Informações verificadas pela equipe"><IconVerified size={16} /></span>}
      </p>
      <div className="opp-meta">
        <span><IconPin size={15} /> {MODALITY_LABEL[o.modality]}{place(o.city, o.state) ? ` · ${place(o.city, o.state)}` : ''}</span>
        <span className={urgent ? 'urgent' : ''}><IconClock size={15} /> {deadlineLabel(o.deadline)}</span>
      </div>
      {o.skills.length > 0 && (
        <div className="opp-skills">
          {o.skills.slice(0, 4).map((s) => (
            <span key={s} className={match?.matchedSkills.includes(s) ? 'has' : ''}>{s}</span>
          ))}
          {o.skills.length > 4 && <span>+{o.skills.length - 4}</span>}
        </div>
      )}
      <div className="opp-foot">
        <span className="muted">{o.area} · {timeAgo(o.published_at)}</span>
        {applied ? <span className="chip chip-ok">Interesse enviado</span> : <span className="opp-go">Ver vaga <IconArrowRight size={16} /></span>}
      </div>
    </Link>
  )
}
