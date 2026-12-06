import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { profileProgress } from '../lib/match'
import { ResumeSheet } from '../components/ResumeSheet'
import { Spinner, useTitle } from '../components/ui'
import { IconArrowLeft, IconPrinter } from '../components/Icons'

export default function ResumePage() {
  useTitle('Meu currículo')
  const { profile } = useAuth()
  if (!profile) return <div className="page container"><Spinner /></div>
  const prog = profileProgress(profile)
  return (
    <div className="page container resume-page">
      <div className="resume-toolbar no-print">
        <Link to="/perfil" className="btn btn-ghost"><IconArrowLeft size={18} /> Voltar ao perfil</Link>
        <button className="btn btn-primary" onClick={() => window.print()}><IconPrinter size={18} /> Salvar em PDF / Imprimir</button>
      </div>
      {!prog.complete && <p className="note no-print">Dica: complete seu perfil para o currículo ficar mais forte ({prog.missing.join(', ')}).</p>}
      <p className="muted small no-print">No celular, toque em “Salvar em PDF / Imprimir” e escolha <b>Salvar como PDF</b>.</p>
      <ResumeSheet p={profile} />
    </div>
  )
}
