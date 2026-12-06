const tz = 'America/Sao_Paulo'

/** Data "AAAA-MM-DD" (sem fuso) → "05/12/2026" */
export function fmtDay(d: string | null | undefined) {
  if (!d) return ''
  const [y, m, day] = d.slice(0, 10).split('-')
  return `${day}/${m}/${y}`
}

export function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString('pt-BR', { timeZone: tz, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function todayISO() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date())
}

/** Dias até o prazo (0 = hoje, negativo = encerrado). */
export function daysLeft(deadline: string | null) {
  if (!deadline) return null
  const a = Date.parse(todayISO() + 'T00:00:00Z')
  const b = Date.parse(deadline.slice(0, 10) + 'T00:00:00Z')
  return Math.round((b - a) / 86400000)
}

export function deadlineLabel(deadline: string | null) {
  const d = daysLeft(deadline)
  if (d === null) return 'Sem prazo definido'
  if (d < 0) return 'Prazo encerrado'
  if (d === 0) return 'Último dia!'
  if (d === 1) return 'Termina amanhã'
  if (d <= 7) return `Faltam ${d} dias`
  return `Até ${fmtDay(deadline)}`
}

export function timeAgo(iso: string | null) {
  if (!iso) return ''
  const s = (Date.now() - Date.parse(iso)) / 1000
  if (s < 60) return 'agora'
  if (s < 3600) return `há ${Math.floor(s / 60)} min`
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`
  const d = Math.floor(s / 86400)
  if (d === 1) return 'ontem'
  if (d < 30) return `há ${d} dias`
  return new Date(iso).toLocaleDateString('pt-BR', { timeZone: tz })
}

export function maskPhone(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 2) return d.length ? `(${d}` : ''
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

export function place(city: string, state: string) {
  return [city, state].filter(Boolean).join(' - ')
}

/** Aceita apenas links http(s) — evita "javascript:" e similares em hrefs. */
export function safeUrl(u: string | null | undefined) {
  if (!u) return null
  try {
    const url = new URL(u.trim().startsWith('http') ? u.trim() : `https://${u.trim()}`)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch { return null }
}

export function initials(name: string) {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('') || '?'
}

export function downloadCsv(filename: string, rows: (string | number | null | undefined)[][]) {
  const esc = (v: string | number | null | undefined) => {
    let s = v == null ? '' : String(v)
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s // evita injeção de fórmula no Excel
    return `"${s.replace(/"/g, '""')}"`
  }
  const csv = '﻿' + rows.map((r) => r.map(esc).join(';')).join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
