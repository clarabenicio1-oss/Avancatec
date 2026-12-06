import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { IconCheck, IconX, IconAlert } from './Icons'

/* ───────── Título da página ───────── */
export function useTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · AvançaTEC` : 'AvançaTEC — seu primeiro emprego começa aqui'
  }, [title])
}

/* ───────── Revelar ao rolar ───────── */
export function Reveal({ children, delay = 0, as: Tag = 'div', className = '' }: {
  children: ReactNode; delay?: number; as?: 'div' | 'section' | 'li' | 'article'; className?: string
}) {
  const ref = useRef<HTMLElement | null>(null)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (!('IntersectionObserver' in window)) { setShown(true); return }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setShown(true); io.disconnect() }
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <Tag ref={ref as never} className={`reveal ${shown ? 'is-in' : ''} ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </Tag>
  )
}

/* ───────── Contador animado ───────── */
export function CountUp({ to, duration = 1200 }: { to: number; duration?: number }) {
  const [v, setV] = useState(0)
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) { setV(to); return }
    let raf = 0
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      const t0 = performance.now()
      const tick = (t: number) => {
        const k = Math.min(1, (t - t0) / duration)
        setV(Math.round(to * (1 - Math.pow(1 - k, 3))))
        if (k < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    })
    io.observe(el)
    return () => { io.disconnect(); cancelAnimationFrame(raf) }
  }, [to, duration])
  return <span ref={ref}>{v.toLocaleString('pt-BR')}</span>
}

/* ───────── Toasts ───────── */
type Toast = { id: number; text: string; kind: 'ok' | 'erro' }
const ToastCtx = createContext<(text: string, kind?: 'ok' | 'erro') => void>(() => {})
export const useToast = () => useContext(ToastCtx)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([])
  const push = useCallback((text: string, kind: 'ok' | 'erro' = 'ok') => {
    const id = Date.now() + Math.random()
    setItems((s) => [...s.slice(-2), { id, text, kind }])
    setTimeout(() => setItems((s) => s.filter((t) => t.id !== id)), 4200)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast toast-${t.kind}`}>
            {t.kind === 'ok' ? <IconCheck size={18} /> : <IconAlert size={18} />}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

/* ───────── Modal ───────── */
export function Modal({ open, onClose, title, children, wide = false }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="modal-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Fechar"><IconX /></button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  )
}

/* ───────── Campo de tags (habilidades etc.) ───────── */
export function TagInput({ value, onChange, max = 20, placeholder, suggestions = [], id }: {
  value: string[]; onChange: (v: string[]) => void; max?: number; placeholder?: string; suggestions?: string[]; id?: string
}) {
  const [text, setText] = useState('')
  const add = (raw: string) => {
    const t = raw.trim().replace(/\s+/g, ' ').slice(0, 40)
    if (!t || value.length >= max) return
    if (value.some((v) => v.toLowerCase() === t.toLowerCase())) return
    onChange([...value, t])
  }
  const sugg = suggestions.filter((s) => !value.some((v) => v.toLowerCase() === s.toLowerCase())).slice(0, 10)
  return (
    <div className="tags-field">
      <div className="tags-box">
        {value.map((t) => (
          <span key={t} className="tag">
            {t}
            <button type="button" aria-label={`Remover ${t}`} onClick={() => onChange(value.filter((v) => v !== t))}><IconX size={14} /></button>
          </span>
        ))}
        <input
          id={id}
          value={text}
          placeholder={value.length >= max ? `Máximo de ${max}` : placeholder}
          disabled={value.length >= max}
          onChange={(e) => {
            const v = e.target.value
            if (v.includes(',')) { v.split(',').forEach(add); setText('') } else setText(v)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); add(text); setText('') }
            if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1))
          }}
          onBlur={() => { if (text.trim()) { add(text); setText('') } }}
        />
      </div>
      {sugg.length > 0 && value.length < max && (
        <div className="tags-sugg">
          {sugg.map((s) => (
            <button type="button" key={s} onClick={() => add(s)}>+ {s}</button>
          ))}
        </div>
      )}
    </div>
  )
}

/* ───────── Carregando / vazio ───────── */
export function Spinner({ label = 'Carregando…' }: { label?: string }) {
  return <div className="spinner-wrap" role="status"><span className="spinner" /><span>{label}</span></div>
}

export function Empty({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      {icon && <div className="empty-ico">{icon}</div>}
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  )
}

export function ErrorBox({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <div className="errorbox" role="alert">
      <IconX size={18} /> <span>{text}</span>
      {onRetry && <button className="btn btn-ghost btn-sm" onClick={onRetry}>Tentar de novo</button>}
    </div>
  )
}
