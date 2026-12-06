import type { Opportunity, Profile } from './types'

/** Normaliza texto: minúsculas, sem acento, sem espaços extras. */
export const norm = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

export interface MatchResult {
  score: number          // 0–100
  matchedSkills: string[]
  areaMatch: boolean
  courseMatch: boolean
}

/**
 * Compatibilidade por regras simples e transparentes (sem IA):
 * área de interesse, habilidades em comum e curso técnico citado na vaga.
 */
export function matchOpportunity(p: Profile | null, o: Opportunity): MatchResult | null {
  if (!p || p.role !== 'candidato') return null
  if (!p.skills.length && !p.areas.length && !p.course) return null

  const mySkills = new Set(p.skills.map(norm))
  const matchedSkills = o.skills.filter((s) => mySkills.has(norm(s)))
  const areaMatch = p.areas.some((a) => norm(a) === norm(o.area))
  const course = norm(p.course)
  const courseMatch = !!course && o.courses.some((c) => {
    const n = norm(c)
    return n.length > 2 && (course.includes(n) || n.includes(course))
  })

  const parts: [number, number][] = [[areaMatch ? 1 : 0, 35]]
  if (o.skills.length) parts.push([matchedSkills.length / o.skills.length, 45])
  if (o.courses.length) parts.push([courseMatch ? 1 : 0, 20])
  const total = parts.reduce((s, [, w]) => s + w, 0)
  const score = Math.round((parts.reduce((s, [v, w]) => s + v * w, 0) / total) * 100)
  return { score, matchedSkills, areaMatch, courseMatch }
}

/** Percentual de preenchimento do perfil + o que falta (mesmas regras do banco). */
export function profileProgress(p: Profile | null) {
  const checks: [boolean, string][] = [
    [!!p && p.full_name.trim().length >= 3, 'Nome completo'],
    [!!p && p.phone.replace(/\D/g, '').length >= 8, 'Telefone/WhatsApp'],
    [!!p && p.course.trim().length >= 2, 'Curso técnico'],
    [!!p && p.institution.trim().length >= 2, 'Instituição'],
    [!!p && !!p.study_status, 'Situação no curso'],
    [!!p && p.areas.length >= 1, 'Área de interesse'],
    [!!p && p.skills.length >= 3, 'Pelo menos 3 habilidades'],
    [!!p && p.summary.trim().length >= 30, 'Resumo sobre você (30+ caracteres)'],
  ]
  const bonus: [boolean, string][] = [
    [!!p && p.projects.length > 0, 'Um projeto do curso'],
    [!!p && !!p.resume_path, 'Currículo em PDF'],
  ]
  const done = checks.filter(([ok]) => ok).length + bonus.filter(([ok]) => ok).length
  const pct = Math.round((done / (checks.length + bonus.length)) * 100)
  return {
    pct,
    complete: checks.every(([ok]) => ok),
    missing: checks.filter(([ok]) => !ok).map(([, l]) => l),
    tips: bonus.filter(([ok]) => !ok).map(([, l]) => l),
  }
}
