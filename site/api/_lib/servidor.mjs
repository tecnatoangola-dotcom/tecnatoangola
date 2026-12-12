// Utilitários partilhados pelas funções da Vercel do site (/api/conta, /api/tecnocrata).
// Ficheiros começados por "_" não são publicados como funções pela Vercel.
import { createHash } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY

export const sb = SUPABASE_URL && SERVICE_KEY
  ? createClient(SUPABASE_URL, SERVICE_KEY, { auth: { autoRefreshToken: false, persistSession: false } })
  : null

export const BUCKET = process.env.SUPABASE_BUCKET || 'candidaturas'

// ── Tempo real (Supabase Realtime · broadcast) ──
// O servidor envia só um "sinal" (sem dados pessoais) para um canal cujo nome é um
// hash secreto: o browser recebe-o e volta a pedir os dados à API com a sessão.
// O admin usa o mesmo cálculo (admin/server/tempoReal.js).
export function topicoDe(id) {
  return `tec-${createHash('sha256').update(`${SERVICE_KEY}:tempo-real:${id}`).digest('hex').slice(0, 32)}`
}
export const topicoUtilizador = (userId) => topicoDe(`u:${userId}`)
export const TOPICO_ADMIN = () => topicoDe('admin')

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

// Chamada ao modelo de IA (NVIDIA, compatível com OpenAI).
export async function chamarIA(mensagens, { maxTokens = 900, temperatura = 0.3, timeoutMs = 25_000 } = {}) {
  const chave = process.env.NVIDIA_API_KEY
  if (!chave) throw new Error('sem chave de IA')
  const modelo = process.env.ATENDIMENTO_MODEL || process.env.TECNOCRATA_MODEL || process.env.NVIDIA_MODEL || 'nvidia/nemotron-3-ultra-550b-a55b'
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const r = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: modelo, messages: mensagens, max_tokens: maxTokens, temperature: temperatura }),
      signal: ctrl.signal,
    })
    if (!r.ok) throw new Error(`IA ${r.status}`)
    const data = await r.json()
    return String(data.choices?.[0]?.message?.content || '')
      .replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/<think>[\s\S]*$/i, '').trim()
  } finally {
    clearTimeout(timer)
  }
}

export { AREAS, MUNICIPIOS, escolherDaLista, normalizar } from '../../src/lib/regrasCandidatura.js'

export const ESTADO_LABEL = {
  submetida: 'Enviada',
  em_verificacao: 'Em verificação',
  aprovada: 'Aprovada',
  rejeitada: 'Não seleccionada',
}

// Origens do browser autorizadas (o mesmo critério do /api/ai-chat).
const ORIGENS = new Set(
  ['https://tecnatoangola.com', 'https://www.tecnatoangola.com',
    process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`,
    process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`,
    process.env.VERCEL_BRANCH_URL && `https://${process.env.VERCEL_BRANCH_URL}`,
  ].filter(Boolean),
)
const EM_DEV = !process.env.VERCEL

export function prepararPedido(req, res, metodos = 'GET,POST,OPTIONS') {
  const origem = req.headers.origin
  const local = EM_DEV && origem && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origem)
  if (origem && (ORIGENS.has(origem) || local)) {
    res.setHeader('Access-Control-Allow-Origin', origem)
    res.setHeader('Vary', 'Origin')
    res.setHeader('Access-Control-Allow-Methods', metodos)
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Voto-Passe')
  }
  res.setHeader('Cache-Control', 'no-store')
  if (req.method === 'OPTIONS') {
    res.status(204).end()
    return false
  }
  if (origem && !ORIGENS.has(origem) && !local) {
    res.status(403).json({ error: 'Origem não autorizada.' })
    return false
  }
  if (!sb) {
    res.status(500).json({ error: 'Serviço não configurado (SUPABASE_URL / SUPABASE_SERVICE_KEY).' })
    return false
  }
  return true
}

export function corpoDe(req) {
  if (!req.body) return {}
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body || '{}') } catch { return null }
  }
  return req.body
}

export function ipDe(req) {
  return String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || null
}

// Valida o token de sessão Supabase enviado pelo browser (Authorization: Bearer …).
export async function utilizadorDe(req) {
  const header = String(req.headers.authorization || '')
  if (!header.startsWith('Bearer ')) return null
  const token = header.slice(7).trim()
  if (!token || token.length > 4000) return null
  try {
    const { data, error } = await sb.auth.getUser(token)
    if (error || !data?.user) return null
    return data.user
  } catch {
    return null
  }
}

// Limite simples por chave (instância serverless) contra rajadas.
const contadores = new Map()
export function limiteExcedido(chave, maxPorMinuto) {
  const agora = Date.now()
  const r = contadores.get(chave)
  if (!r || r.ate < agora) {
    contadores.set(chave, { n: 1, ate: agora + 60_000 })
    if (contadores.size > 5000) for (const [k, v] of contadores) if (v.ate < agora) contadores.delete(k)
    return false
  }
  r.n += 1
  return r.n > maxPorMinuto
}

export function tabelaEmFalta(error) {
  const msg = String(error?.message || '')
  return error?.code === '42P01' || error?.code === 'PGRST205' || error?.code === '42703' || /does not exist|could not find/i.test(msg)
}

export function nomeDe(user, perfil) {
  return perfil?.nome || user?.user_metadata?.nome || (user?.email ? user.email.split('@')[0] : 'Utilizador')
}

export async function auditar(entrada) {
  try {
    const { error } = await sb.from('auditoria').insert({
      actor_tipo: entrada.actor_tipo || 'utilizador',
      actor: entrada.actor ? String(entrada.actor).slice(0, 200) : null,
      actor_nome: entrada.actor_nome ? String(entrada.actor_nome).slice(0, 200) : null,
      accao: String(entrada.accao).slice(0, 80),
      alvo_tipo: entrada.alvo_tipo || null,
      alvo_id: entrada.alvo_id ? String(entrada.alvo_id).slice(0, 120) : null,
      detalhes: entrada.detalhes || {},
      ip: entrada.ip || null,
    })
    if (error) throw error
  } catch (e) {
    console.warn('[auditoria] não registado:', e.message)
  }
}

export async function notificar(entrada) {
  try {
    const { error } = await sb.from('notificacoes').insert({
      destino: entrada.destino,
      user_id: entrada.user_id || null,
      tipo: entrada.tipo || 'sistema',
      titulo: String(entrada.titulo).slice(0, 200),
      corpo: entrada.corpo ? String(entrada.corpo).slice(0, 1000) : null,
      link: entrada.link || null,
    })
    if (error) throw error
    // Avisa o browser do destinatário em tempo real
    const topico = entrada.destino === 'admin' ? TOPICO_ADMIN() : entrada.user_id ? topicoUtilizador(entrada.user_id) : null
    await sinal(topico, entrada.tipo || 'sistema', { titulo: String(entrada.titulo).slice(0, 120) })
  } catch (e) {
    console.warn('[notificacoes] não registada:', e.message)
  }
}

export async function historico(entrada) {
  try {
    const { error } = await sb.from('candidatura_historico').insert({
      referencia: entrada.referencia,
      versao: entrada.versao || 1,
      status: entrada.status || 'submetida',
      evento: entrada.evento || 'criada',
      autor_tipo: entrada.autor_tipo || 'utilizador',
      autor: entrada.autor || null,
      detalhes: entrada.detalhes || {},
    })
    if (error) throw error
  } catch (e) {
    console.warn('[historico] não registado:', e.message)
  }
}

export function gerarReferencia() {
  const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = new Uint32Array(6)
  crypto.getRandomValues(bytes)
  return `TEC-${Array.from(bytes, (v) => alfabeto[v % alfabeto.length]).join('')}`
}
