import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import type { Opportunity } from '../lib/types'
import { AREAS } from '../lib/constants'
import { matchOpportunity } from '../lib/match'
import { OppCard, OPP_COLS, MatchRing } from '../components/OppCard'
import { CountUp, Reveal, useTitle } from '../components/ui'
import {
  IconArrowRight, IconBolt, IconBriefcase, IconBuilding, IconCheck, IconCode, IconGrad, IconRocket,
  IconSearch, IconStar, IconUser, IconVerified,
} from '../components/Icons'

const WORDS = ['estágio', 'jovem aprendiz', 'primeiro emprego']

function RotatingWord() {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setI((v) => (v + 1) % WORDS.length), 2600)
    return () => clearInterval(t)
  }, [])
  return (
    <span className="rot" aria-live="off">
      {WORDS.map((w, k) => <span key={w} className={k === i ? 'on' : ''} aria-hidden={k !== i}>{w}</span>)}
    </span>
  )
}

function HeroArt() {
  return (
    <div className="hero-art" aria-hidden="true">
      <div className="ha-card ha-profile">
        <div className="ha-tag">Exemplo de perfil</div>
        <div className="ha-head">
          <span className="ha-avatar">JS</span>
          <div>
            <b>Júlia, 18 anos</b>
            <small>Técnico em Informática · cursando</small>
          </div>
        </div>
        <div className="ha-label">Projetos do curso</div>
        <div className="ha-proj"><IconCode size={16} /> Site para a cantina da escola</div>
        <div className="ha-proj"><IconBolt size={16} /> App de controle de estoque</div>
        <div className="ha-label">Habilidades</div>
        <div className="ha-skills"><span>HTML</span><span>CSS</span><span>JavaScript</span><span>Trabalho em equipe</span></div>
      </div>
      <div className="ha-card ha-match">
        <MatchRing score={86} size={54} />
        <div>
          <b>Estágio em Suporte de TI</b>
          <small>Combina com seu curso e 3 habilidades</small>
        </div>
      </div>
      <div className="ha-card ha-sent">
        <span className="ha-check"><IconCheck size={16} /></span>
        <div><b>Interesse enviado!</b><small>Seu perfil foi encaminhado</small></div>
      </div>
      <span className="ha-orb o1" /><span className="ha-orb o2" />
    </div>
  )
}

export default function Home() {
  useTitle('')
  const { profile, session } = useAuth()
  const [opps, setOpps] = useState<Opportunity[] | null>(null)
  const [stats, setStats] = useState<{ vagas: number; empresas: number; areas: number } | null>(null)

  useEffect(() => {
    supabase.from('opportunities').select(OPP_COLS).eq('status', 'publicada')
      .order('published_at', { ascending: false }).limit(6)
      .then(({ data }) => setOpps((data as Opportunity[]) ?? []))
    supabase.rpc('public_stats').then(({ data }) => { if (data) setStats(data as typeof stats) })
  }, [])

  return (
    <div className="home">
      {/* ───────── HERO ───────── */}
      <section className="hero">
        <div className="hero-grid" aria-hidden="true" />
        <div className="hero-glow" aria-hidden="true" />
        <div className="container hero-row">
          <div className="hero-copy">
            <Reveal><span className="eyebrow"><IconGrad size={16} /> Para estudantes e egressos do ensino técnico</span></Reveal>
            <Reveal delay={80}>
              <h1>Seu <RotatingWord /><br />começa pelo que você <em>já sabe fazer.</em></h1>
            </Reveal>
            <Reveal delay={160}>
              <p className="hero-lead">
                Sem experiência formal? Sem problema. Mostre seus projetos do curso, suas habilidades e encontre vagas
                de entrada que combinam com a sua formação.
              </p>
            </Reveal>
            <Reveal delay={240}>
              <div className="hero-cta">
                <Link to={session ? '/perfil' : '/cadastro'} className="btn btn-primary btn-lg btn-shine">
                  {session ? 'Completar meu perfil' : 'Criar meu perfil grátis'} <IconArrowRight />
                </Link>
                <Link to="/vagas" className="btn btn-outline-light btn-lg"><IconSearch /> Ver vagas abertas</Link>
              </div>
            </Reveal>
            <Reveal delay={320}>
              <ul className="hero-points">
                <li><IconCheck size={16} /> 100% gratuito para candidatos</li>
                <li><IconCheck size={16} /> Vagas conferidas pela equipe</li>
                <li><IconCheck size={16} /> Funciona no celular</li>
              </ul>
            </Reveal>
          </div>
          <HeroArt />
        </div>
      </section>

      {/* ───────── ÁREAS (marquee) ───────── */}
      <section className="marquee" aria-label="Áreas atendidas">
        <div className="marquee-track">
          {[...AREAS.slice(0, -1), ...AREAS.slice(0, -1)].map((a, i) => (
            <Link key={i} to={`/vagas?area=${encodeURIComponent(a)}`} tabIndex={i >= AREAS.length - 1 ? -1 : 0}>{a}</Link>
          ))}
        </div>
      </section>

      {/* ───────── NÚMEROS REAIS ───────── */}
      {stats && stats.vagas > 0 && (
        <section className="container stats">
          <Reveal className="stat"><IconBriefcase /><strong><CountUp to={stats.vagas} /></strong><span>vagas abertas agora</span></Reveal>
          <Reveal className="stat" delay={100}><IconBuilding /><strong><CountUp to={stats.empresas} /></strong><span>organizações contratando</span></Reveal>
          <Reveal className="stat" delay={200}><IconGrad /><strong><CountUp to={stats.areas} /></strong><span>áreas técnicas</span></Reveal>
        </section>
      )}

      {/* ───────── COMO FUNCIONA ───────── */}
      <section className="section container">
        <Reveal><span className="kicker">Como funciona</span></Reveal>
        <Reveal delay={60}><h2 className="section-title">Do curso técnico à primeira vaga em 3 passos</h2></Reveal>
        <div className="steps">
          {[
            { icon: <IconUser />, t: 'Crie seu perfil', d: 'Curso, instituição, habilidades e a área em que quer atuar. Leva menos de 5 minutos.' },
            { icon: <IconRocket />, t: 'Mostre o que já fez', d: 'Projetos da escola, TCC, trabalhos práticos: tudo isso conta como experiência aqui.' },
            { icon: <IconBriefcase />, t: 'Encontre e demonstre interesse', d: 'Veja a compatibilidade de cada vaga com seu perfil e manifeste interesse com um toque.' },
          ].map((s, i) => (
            <Reveal key={s.t} delay={i * 120} className="step">
              <span className="step-n">{i + 1}</span>
              <div className="step-ico">{s.icon}</div>
              <h3>{s.t}</h3>
              <p>{s.d}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ───────── DIFERENCIAL ───────── */}
      <section className="diff">
        <div className="container diff-row">
          <Reveal className="diff-copy">
            <span className="kicker kicker-light">O diferencial</span>
            <h2>Aqui, seus <span className="hl">projetos valem experiência</span>.</h2>
            <p>
              Currículos tradicionais pedem “experiência anterior”. O AvançaTEC destaca o que você construiu durante
              o curso e mostra, para cada vaga, onde sua formação encontra os requisitos.
            </p>
            <ul className="diff-list">
              <li><IconStar size={18} /> Perfil com projetos escolares e competências em destaque</li>
              <li><IconBolt size={18} /> Compatibilidade calculada com sua área, curso e habilidades</li>
              <li><IconVerified size={18} /> Vagas de entrada verificadas pela equipe</li>
            </ul>
            <Link to={session ? '/perfil' : '/cadastro'} className="btn btn-primary btn-lg">Montar meu perfil <IconArrowRight /></Link>
          </Reveal>
          <Reveal className="diff-art" delay={150}>
            <div className="req-card">
              <div className="req-title">Requisitos da vaga <small>(exemplo)</small></div>
              {['Curso técnico em Informática', 'HTML e CSS', 'Noções de banco de dados', 'Boa comunicação'].map((r, i) => (
                <div key={r} className="req-row" style={{ animationDelay: `${0.3 + i * 0.25}s` }}>
                  <span className="req-check"><IconCheck size={14} /></span>{r}
                  <em>{['seu curso', 'projeto do site', 'app de estoque', 'apresentação do TCC'][i]}</em>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ───────── VAGAS RECENTES ───────── */}
      <section className="section container">
        <div className="section-head">
          <div>
            <Reveal><span className="kicker">Oportunidades</span></Reveal>
            <Reveal delay={60}><h2 className="section-title">Vagas mais recentes</h2></Reveal>
          </div>
          <Link to="/vagas" className="btn btn-ghost">Ver todas <IconArrowRight size={18} /></Link>
        </div>
        {opps === null ? (
          <div className="opp-grid">{[0, 1, 2].map((i) => <div key={i} className="opp-card skeleton" />)}</div>
        ) : opps.length === 0 ? (
          <div className="soon">
            <IconRocket />
            <div>
              <h3>As primeiras vagas estão chegando</h3>
              <p>Crie seu perfil agora para estar pronto quando elas forem publicadas.</p>
            </div>
            <Link to="/cadastro" className="btn btn-primary">Criar perfil</Link>
          </div>
        ) : (
          <div className="opp-grid">
            {opps.map((o, i) => (
              <Reveal key={o.id} delay={i * 70}><OppCard o={o} match={matchOpportunity(profile, o)} /></Reveal>
            ))}
          </div>
        )}
      </section>

      {/* ───────── EMPRESAS ───────── */}
      <section className="container">
        <Reveal className="biz">
          <div>
            <span className="kicker kicker-light">Para empresas e organizações</span>
            <h2>Tem uma vaga de entrada? Talentos técnicos estão esperando.</h2>
            <p>Divulgue estágios, vagas de aprendiz e de primeiro emprego sem custo. Nossa equipe publica, confere as informações e encaminha os perfis interessados.</p>
          </div>
          <Link to="/empresas" className="btn btn-light btn-lg">Quero divulgar uma vaga <IconArrowRight /></Link>
        </Reveal>
      </section>

      {/* ───────── CTA FINAL ───────── */}
      <section className="section container final-cta">
        <Reveal>
          <h2>Você estudou para isso. <span className="hl-dark">Agora é hora de avançar.</span></h2>
          <Link to={session ? '/vagas' : '/cadastro'} className="btn btn-primary btn-lg btn-shine">
            {session ? 'Explorar vagas' : 'Começar agora'} <IconArrowRight />
          </Link>
        </Reveal>
      </section>
    </div>
  )
}
