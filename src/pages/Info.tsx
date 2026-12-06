import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase, friendlyError } from '../lib/supabase'
import { maskPhone } from '../lib/format'
import { Reveal, useTitle, ErrorBox } from '../components/ui'
import {
  IconCheck, IconBuilding, IconUsers, IconVerified, IconSend, IconBriefcase, IconGrad, IconHeart, IconShield, IconMail,
} from '../components/Icons'

function ContactForm({ kind }: { kind: 'empresa' | 'contato' }) {
  const [f, setF] = useState({ name: '', org: '', email: '', phone: '', body: '', website: '' })
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [err, setErr] = useState('')
  const set = (k: keyof typeof f, v: string) => setF((s) => ({ ...s, [k]: v }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setErr('')
    if (f.website) { setDone(true); return } // armadilha para robôs
    if (kind === 'empresa' && f.org.trim().length < 2) return setErr('Informe o nome da organização.')
    if (f.body.trim().length < 5) return setErr('Escreva sua mensagem.')
    setBusy(true)
    const { error } = await supabase.rpc('send_message', {
      p_kind: kind, p_name: f.name.trim(), p_organization: f.org.trim(), p_email: f.email.trim(), p_phone: f.phone.trim(), p_body: f.body.trim(),
    })
    setBusy(false)
    if (error) return setErr(friendlyError(error))
    setDone(true)
  }

  if (done) {
    return (
      <div className="sent card">
        <span className="sent-ico"><IconCheck size={28} /></span>
        <h3>Mensagem recebida!</h3>
        <p className="muted">A equipe do AvançaTEC vai responder no e-mail informado.</p>
      </div>
    )
  }

  return (
    <form className="card form contact-form" onSubmit={submit}>
      <div className="grid-2">
        <div className="field">
          <label htmlFor={`c-name-${kind}`}>Seu nome *</label>
          <input id={`c-name-${kind}`} value={f.name} onChange={(e) => set('name', e.target.value)} required minLength={2} maxLength={120} autoComplete="name" />
        </div>
        <div className="field">
          <label htmlFor={`c-org-${kind}`}>{kind === 'empresa' ? 'Empresa / organização *' : 'Instituição ou empresa'}</label>
          <input id={`c-org-${kind}`} value={f.org} onChange={(e) => set('org', e.target.value)} maxLength={160} autoComplete="organization" />
        </div>
        <div className="field">
          <label htmlFor={`c-email-${kind}`}>E-mail *</label>
          <input id={`c-email-${kind}`} type="email" value={f.email} onChange={(e) => set('email', e.target.value)} required maxLength={254} autoComplete="email" />
        </div>
        <div className="field">
          <label htmlFor={`c-tel-${kind}`}>Telefone / WhatsApp</label>
          <input id={`c-tel-${kind}`} inputMode="tel" value={f.phone} onChange={(e) => set('phone', maskPhone(e.target.value))} autoComplete="tel" />
        </div>
        <div className="field span-2">
          <label htmlFor={`c-body-${kind}`}>{kind === 'empresa' ? 'Conte sobre a vaga (cargo, área, cidade, modalidade, prazo) *' : 'Mensagem *'}</label>
          <textarea id={`c-body-${kind}`} rows={5} value={f.body} onChange={(e) => set('body', e.target.value)} required maxLength={2000} />
        </div>
        <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.website} onChange={(e) => set('website', e.target.value)} name="website" />
      </div>
      {err && <ErrorBox text={err} />}
      <button className="btn btn-primary btn-lg" disabled={busy}><IconSend size={18} /> {busy ? 'Enviando…' : kind === 'empresa' ? 'Enviar vaga para a equipe' : 'Enviar mensagem'}</button>
      <p className="small muted">Usamos seus dados apenas para responder este contato.</p>
    </form>
  )
}

export function Companies() {
  useTitle('Para empresas')
  return (
    <div className="page">
      <section className="page-hero dark">
        <div className="container">
          <span className="kicker kicker-light">Para empresas e organizações</span>
          <h1>Encontre talentos técnicos prontos para começar</h1>
          <p>Divulgue vagas de estágio, aprendizagem e primeiro emprego gratuitamente. Receba perfis com projetos e competências, não só currículos vazios.</p>
        </div>
      </section>
      <section className="container section biz-steps">
        {[
          { i: <IconSend />, t: 'Envie a vaga', d: 'Preencha o formulário com as informações da oportunidade.' },
          { i: <IconVerified />, t: 'Nós conferimos e publicamos', d: 'A equipe valida os dados e publica com o selo de verificada.' },
          { i: <IconUsers />, t: 'Receba os interessados', d: 'Encaminhamos os perfis de quem demonstrou interesse, com projetos e habilidades.' },
        ].map((s, k) => (
          <Reveal key={s.t} delay={k * 100} className="card step">
            <div className="step-ico">{s.i}</div>
            <h3>{s.t}</h3>
            <p>{s.d}</p>
          </Reveal>
        ))}
      </section>
      <section className="container section narrow">
        <h2 className="section-title">Divulgar uma vaga</h2>
        <ContactForm kind="empresa" />
      </section>
    </div>
  )
}

export function About() {
  useTitle('Sobre')
  return (
    <div className="page">
      <section className="page-hero dark">
        <div className="container">
          <span className="kicker kicker-light">Sobre o AvançaTEC</span>
          <h1>Formação técnica é experiência. A gente ajuda o mercado a enxergar isso.</h1>
        </div>
      </section>
      <section className="container section about-grid">
        <Reveal className="card">
          <IconGrad />
          <h3>O problema</h3>
          <p>Muitos estudantes e recém-formados do ensino técnico têm conhecimento, projetos e competências, mas esbarram na exigência de “experiência anterior” para conseguir a primeira vaga.</p>
        </Reveal>
        <Reveal className="card" delay={100}>
          <IconHeart />
          <h3>Nossa proposta</h3>
          <p>Uma plataforma simples que dá visibilidade ao que foi construído durante o curso e aproxima esses talentos de oportunidades de estágio, aprendizagem e primeiro emprego.</p>
        </Reveal>
        <Reveal className="card" delay={200}>
          <IconBriefcase />
          <h3>Para quem</h3>
          <p>Estudantes em fase final de cursos técnicos, egressos recentes e empresas e organizações que querem divulgar oportunidades de entrada.</p>
        </Reveal>
        <Reveal className="card" delay={300}>
          <IconShield />
          <h3>Com responsabilidade</h3>
          <p>Coletamos o mínimo de dados, não cobramos nada de candidatos e conferimos as vagas antes de destacá-las como verificadas.</p>
        </Reveal>
      </section>
      <section className="container section narrow" id="contato">
        <h2 className="section-title"><IconMail /> Fale com a equipe</h2>
        <p className="muted">Dúvidas, sugestões ou parcerias com escolas técnicas: mande sua mensagem.</p>
        <ContactForm kind="contato" />
      </section>
    </div>
  )
}

export function Privacy() {
  useTitle('Privacidade')
  return (
    <div className="page container narrow prose-page">
      <h1 className="page-title">Privacidade e proteção de dados</h1>
      <p className="muted">Como o AvançaTEC trata seus dados pessoais, conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018).</p>
      <h2>Quais dados coletamos</h2>
      <p>Somente o necessário para conectar você a oportunidades: nome, e-mail, telefone, cidade/estado, curso técnico, instituição, situação no curso, áreas de interesse, resumo, habilidades, projetos, links que você escolher informar e, se quiser, um currículo em PDF. <b>Não pedimos CPF, RG ou data de nascimento.</b></p>
      <h2>Para que usamos</h2>
      <ul>
        <li>Mostrar a compatibilidade entre seu perfil e as vagas;</li>
        <li>Encaminhar seu perfil à empresa responsável <b>somente quando você manifesta interesse</b> em uma vaga;</li>
        <li>Gerar indicadores agregados (sem identificar ninguém) para melhorar a plataforma.</li>
      </ul>
      <h2>Quem tem acesso</h2>
      <p>Seu perfil não fica público. Ele é visto por você, pela equipe administrativa do AvançaTEC e pela empresa da vaga em que você demonstrou interesse. O acesso administrativo é restrito e protegido por regras de segurança no banco de dados.</p>
      <h2>Seus direitos</h2>
      <p>Você pode ver, corrigir e atualizar seus dados a qualquer momento em <Link to="/perfil" className="link">Meu perfil</Link>, retirar o interesse em uma vaga e <b>excluir sua conta definitivamente</b>, o que apaga perfil, currículo e candidaturas.</p>
      <h2>Segurança</h2>
      <p>Os dados trafegam com criptografia (HTTPS), as senhas não são armazenadas em texto e os currículos ficam em armazenamento privado.</p>
      <h2>Contato</h2>
      <p>Para qualquer pedido sobre seus dados, use o formulário em <Link to="/sobre#contato" className="link">Fale com a equipe</Link>.</p>
      <p className="small muted">Versão inicial (MVP). Este documento pode ser atualizado conforme o projeto evolui.</p>
    </div>
  )
}

export function NotFound() {
  useTitle('Página não encontrada')
  return (
    <div className="page container narrow nf">
      <span className="nf-code">404</span>
      <h1>Essa página não existe</h1>
      <p className="muted">Mas a sua próxima oportunidade pode estar logo ali.</p>
      <div className="hero-cta"><Link to="/" className="btn btn-ghost">Início</Link><Link to="/vagas" className="btn btn-primary"><IconBuilding size={18} /> Ver vagas</Link></div>
    </div>
  )
}
