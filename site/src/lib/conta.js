import { useEffect, useState } from 'react'
import { isSupabaseConfigured, supabase } from './supabase.js'

// Pedidos às funções do servidor (/api/conta, /api/tecnocrata) com a sessão
// do utilizador. O token é validado no servidor antes de qualquer leitura.
async function tokenActual() {
  if (!isSupabaseConfigured) return null
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token || null
}

export async function pedirApi(caminho, { metodo = 'GET', corpo, query, semSessao = false } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (!semSessao) {
    const token = await tokenActual()
    if (token) headers.Authorization = `Bearer ${token}`
  }
  const qs = query ? `?${new URLSearchParams(query)}` : ''
  let res
  try {
    res = await fetch(`${caminho}${qs}`, {
      method: metodo,
      headers,
      body: corpo ? JSON.stringify(corpo) : undefined,
    })
  } catch {
    throw new Error('Sem ligação. Verifica a internet e tenta novamente.')
  }
  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    const erro = new Error(json.error || `Erro ${res.status}`)
    erro.status = res.status
    throw erro
  }
  return json
}

export const conta = {
  resumo: () => pedirApi('/api/conta', { query: { accao: 'resumo' } }),
  contadores: () => pedirApi('/api/conta', { query: { accao: 'contadores' } }),
  mensagens: () => pedirApi('/api/conta', { query: { accao: 'mensagens' } }),
  enviarMensagem: (conteudo, referencia) => pedirApi('/api/conta', { metodo: 'POST', corpo: { accao: 'mensagem', conteudo, referencia } }),
  notificacoes: () => pedirApi('/api/conta', { query: { accao: 'notificacoes' } }),
  marcarLidas: (ids) => pedirApi('/api/conta', { metodo: 'POST', corpo: { accao: 'notificacoes_lidas', ids } }),
  guardarPerfil: (campos) => pedirApi('/api/conta', { metodo: 'POST', corpo: { accao: 'perfil', ...campos } }),
  publico: (id) => pedirApi('/api/conta', { query: { accao: 'publico', id }, semSessao: true }),
  respostaIa: () => pedirApi('/api/conta', { metodo: 'POST', corpo: { accao: 'resposta_ia' } }),
  candidaturaRegistada: (referencia) => pedirApi('/api/conta', { metodo: 'POST', corpo: { accao: 'candidatura_registada', referencia } }),
}

// Contadores de mensagens/notificações por ler (para o cabeçalho). Ligam também o
// canal de tempo real: cada sinal do servidor actualiza os contadores na hora.
export function useContadores(user) {
  const [contadores, setContadores] = useState({ mensagens: 0, notificacoes: 0 })

  useEffect(() => {
    if (!user) return undefined
    let activo = true
    const carregar = () => {
      if (document.visibilityState === 'hidden') return
      conta.contadores().then((c) => activo && setContadores(c)).catch(() => {})
    }
    carregar()
    import('./tempoReal.js').then((m) => m.ligarTempoReal(user.id)).catch(() => {})
    const intervalo = setInterval(carregar, 60_000)
    window.addEventListener('tecnato:contadores', carregar)
    return () => {
      activo = false
      clearInterval(intervalo)
      window.removeEventListener('tecnato:contadores', carregar)
      import('./tempoReal.js').then((m) => m.desligarTempoReal()).catch(() => {})
    }
  }, [user])

  return user ? contadores : { mensagens: 0, notificacoes: 0 }
}

export function actualizarContadores() {
  window.dispatchEvent(new Event('tecnato:contadores'))
}
