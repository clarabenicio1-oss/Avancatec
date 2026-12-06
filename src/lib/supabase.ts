import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const configured = Boolean(url && key)

export const supabase = createClient(url || 'https://invalid.supabase.co', key || 'missing', {
  auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})

/** Converte erros do Supabase/Postgres em mensagens amigáveis em português. */
export function friendlyError(e: unknown): string {
  const msg = (e as { message?: string })?.message || String(e || '')
  const map: [RegExp, string][] = [
    [/Invalid login credentials/i, 'E-mail ou senha incorretos.'],
    [/Email not confirmed/i, 'Confirme seu e-mail pelo link que enviamos antes de entrar.'],
    [/User already registered/i, 'Este e-mail já tem cadastro. Tente entrar ou recuperar a senha.'],
    [/Password should be at least/i, 'A senha precisa ter pelo menos 8 caracteres.'],
    [/weak.?password|Password is known to be weak/i, 'Essa senha é fácil de adivinhar. Escolha outra.'],
    [/rate limit|too many requests|over_email_send_rate_limit/i, 'Muitas tentativas em pouco tempo. Aguarde alguns minutos.'],
    [/New password should be different/i, 'A nova senha precisa ser diferente da anterior.'],
    [/Failed to fetch|NetworkError|Load failed/i, 'Sem conexão. Verifique sua internet e tente de novo.'],
    [/JWT expired|invalid JWT/i, 'Sua sessão expirou. Entre novamente.'],
    [/row-level security|permission denied/i, 'Você não tem permissão para esta ação.'],
    [/payload too large|exceeded the maximum allowed size/i, 'Arquivo muito grande. O limite é 5 MB.'],
    [/mime type|invalid_mime_type/i, 'Envie o currículo em PDF.'],
    [/violates check constraint/i, 'Algum campo está fora do formato permitido. Revise e tente de novo.'],
  ]
  for (const [re, text] of map) if (re.test(msg)) return text
  // mensagens que já escrevemos em português nas funções do banco
  if (/[ãõçéêáíóú]/i.test(msg) && msg.length < 160) return msg
  return 'Algo deu errado. Tente novamente em instantes.'
}
