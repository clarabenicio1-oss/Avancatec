export type OppType = 'estagio' | 'aprendiz' | 'primeiro_emprego'
export type OppModality = 'presencial' | 'remoto' | 'hibrido'
export type OppStatus = 'rascunho' | 'publicada' | 'encerrada'
export type ApplyMethod = 'plataforma' | 'link' | 'email'
export type AppStatus = 'enviada' | 'encaminhada' | 'em_analise' | 'aprovada' | 'nao_selecionada' | 'cancelada'

export interface Project { title: string; description: string; link?: string }

export interface Profile {
  id: string
  role: 'candidato' | 'admin'
  account_status: 'ativo' | 'suspenso'
  full_name: string
  email: string
  phone: string
  city: string
  state: string
  course: string
  institution: string
  study_status: 'cursando' | 'egresso' | null
  graduation_year: number | null
  areas: string[]
  summary: string
  skills: string[]
  projects: Project[]
  links: { linkedin?: string; portfolio?: string; github?: string }
  resume_path: string | null
  consent_at: string | null
  created_at: string
  updated_at: string
}

export interface Opportunity {
  id: string
  title: string
  company: string
  company_about: string
  area: string
  type: OppType
  modality: OppModality
  city: string
  state: string
  description: string
  requirements: string[]
  skills: string[]
  courses: string[]
  benefits: string
  pay: string
  workload: string
  slots: number | null
  deadline: string | null
  apply_method: ApplyMethod
  apply_url: string | null
  apply_email: string | null
  source: string
  verified_at: string | null
  status: OppStatus
  published_at: string | null
  views: number
  created_at: string
  updated_at: string
}

export interface MyApplication {
  id: string
  opportunity_id: string
  status: AppStatus
  message: string
  created_at: string
  updated_at: string
  title: string
  company: string
  area: string
  type: OppType
  modality: OppModality
  city: string
  state: string
  opp_status: OppStatus
  deadline: string | null
}
