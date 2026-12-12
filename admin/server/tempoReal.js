// Tempo real do painel (Supabase Realtime · broadcast). Mesmo cálculo de canais
// que o site (site/api/_lib/servidor.mjs): o servidor manda só um sinal, sem dados,
// e o browser volta a pedir a informação à API com a sessão.
import { createHash } from 'node:crypto'

const SUPABASE_URL = process.env.SUPABASE_URL || ''
const SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY || ''

export function topicoDe(id) {
  return `tec-${createHash('sha256').update(`${SERVICE_KEY}:tempo-real:${id}`).digest('hex').slice(0, 32)}`
}
export const topicoUtilizador = (userId) => topicoDe(`u:${userId}`)
export const topicoAdmin = () => topicoDe('admin')

export async function sinal(topico, evento, payload = {}) {
  if (!SUPABASE_URL || !SERVICE_KEY || !topico) return
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 3000)
  try {
    await fetch(`${SUPABASE_URL}/realtime/v1/api/broadcast`, {
      method: 'POST',
      headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ topic: topico, event: evento, payload }] }),
      signal: ctrl.signal,
    })
  } catch (e) {
    console.warn('[tempo-real] sinal falhou:', e.message)
  } finally {
    clearTimeout(timer)
  }
}

// Configuração pública para o browser do admin subscrever o canal (a chave anon é pública).
export function configTempoReal() {
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || process.env.NOVO_SUPABASE_ANON_KEY || ''
  return anonKey && SUPABASE_URL ? { url: SUPABASE_URL, anonKey, topico: topicoAdmin() } : { url: null, anonKey: null, topico: null }
}
