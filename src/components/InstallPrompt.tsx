import { useEffect, useState } from 'react'
import { LogoMark } from './Logo'
import { IconX, IconShare, IconPlus } from './Icons'

interface BIPEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

const KEY = 'avt-install-dismissed'

/** Convida a adicionar o atalho na tela inicial (Android: prompt nativo; iPhone: passo a passo). */
export function InstallPrompt() {
  const [evt, setEvt] = useState<BIPEvent | null>(null)
  const [show, setShow] = useState(false)
  const [ios, setIos] = useState(false)
  const [steps, setSteps] = useState(false)

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone
    const dismissed = Number(localStorage.getItem(KEY) || 0)
    if (standalone || Date.now() - dismissed < 1000 * 60 * 60 * 24 * 14) return
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent)
    const mobile = window.matchMedia('(max-width: 820px)').matches
    const onBip = (e: Event) => { e.preventDefault(); setEvt(e as BIPEvent); if (mobile) setTimeout(() => setShow(true), 6000) }
    window.addEventListener('beforeinstallprompt', onBip)
    let t: ReturnType<typeof setTimeout> | undefined
    if (isIos && mobile) { setIos(true); t = setTimeout(() => setShow(true), 8000) }
    return () => { window.removeEventListener('beforeinstallprompt', onBip); if (t) clearTimeout(t) }
  }, [])

  if (!show) return null
  const close = () => { localStorage.setItem(KEY, String(Date.now())); setShow(false) }

  return (
    <div className="install" role="dialog" aria-label="Adicionar atalho">
      <button className="icon-btn install-x" aria-label="Fechar" onClick={close}><IconX size={18} /></button>
      <div className="install-row">
        <LogoMark size={44} />
        <div>
          <strong>Quer o AvançaTEC na sua tela inicial?</strong>
          <p>Abra as vagas com um toque, como um aplicativo.</p>
        </div>
      </div>
      {steps && ios ? (
        <ol className="install-steps">
          <li>Toque em <IconShare size={16} /> <b>Compartilhar</b> na barra do Safari.</li>
          <li>Escolha <IconPlus size={16} /> <b>Adicionar à Tela de Início</b>.</li>
          <li>Toque em <b>Adicionar</b>. Pronto!</li>
        </ol>
      ) : (
        <div className="install-actions">
          <button className="btn btn-ghost btn-sm" onClick={close}>Agora não</button>
          <button
            className="btn btn-primary btn-sm"
            onClick={async () => {
              if (evt) { await evt.prompt(); await evt.userChoice; close() } else setSteps(true)
            }}
          >Adicionar atalho</button>
        </div>
      )}
    </div>
  )
}
