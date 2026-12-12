import { useEffect, useRef } from 'react'
import { pedirApi } from './conta.js'
import { isSupabaseConfigured, supabase } from './supabase.js'

// Tempo real do perfil: o servidor manda um "sinal" (Supabase Realtime · broadcast)
// para um canal secreto deste utilizador quando chega uma mensagem, uma notificação
// ou a candidatura muda de estado. Aqui só se avisa a página para voltar a pedir
// os dados à API — o sinal não traz dados pessoais.
let canal = null
let utilizadorLigado = null
let ultimoSinal = 0

function emitir(evento, payload) {
  ultimoSinal = Date.now()
  window.dispatchEvent(new CustomEvent('tecnato:tempo-real', { detail: { evento, payload } }))
  window.dispatchEvent(new Event('tecnato:contadores'))
}

export async function ligarTempoReal(userId) {
  if (!isSupabaseConfigured || !userId || utilizadorLigado === userId) return
  desligarTempoReal()
  utilizadorLigado = userId
  try {
    const { topico } = await pedirApi('/api/conta', { query: { accao: 'tempo_real' } })
    if (!topico || utilizadorLigado !== userId) return
    canal = supabase.channel(topico)
      .on('broadcast', { event: '*' }, (m) => emitir(m.event, m.payload))
      .subscribe((estado) => {
        // Ao (re)ligar, actualiza tudo para apanhar o que chegou entretanto
        if (estado === 'SUBSCRIBED') emitir('ligado', {})
      })
  } catch {
    utilizadorLigado = null
  }
}

export function desligarTempoReal() {
  if (canal) supabase?.removeChannel(canal)
  canal = null
  utilizadorLigado = null
}

export const tempoRealActivo = () => Boolean(canal)
export const msDesdeUltimoSinal = () => Date.now() - ultimoSinal

// Chama `accao` quando chega um sinal com um dos eventos indicados (ou qualquer um).
export function useTempoReal(accao, eventos = null) {
  const ref = useRef(accao)
  useEffect(() => { ref.current = accao }, [accao])
  const chave = eventos ? eventos.join(',') : '*'
  useEffect(() => {
    const lista = chave === '*' ? null : chave.split(',')
    const ouvir = (e) => {
      const evento = e.detail?.evento
      if (!lista || evento === 'ligado' || lista.includes(evento)) ref.current(evento, e.detail?.payload)
    }
    window.addEventListener('tecnato:tempo-real', ouvir)
    return () => window.removeEventListener('tecnato:tempo-real', ouvir)
  }, [chave])
}
