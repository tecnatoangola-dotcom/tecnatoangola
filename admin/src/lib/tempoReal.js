import { useEffect, useRef } from 'react'
import { api } from '../api.js'

// Tempo real do painel: o servidor manda um sinal (Supabase Realtime · broadcast)
// para um canal secreto do admin quando chega uma mensagem, candidatura ou
// notificação. As páginas ouvem 'tecnato:tempo-real' e voltam a pedir os dados.
let canal = null
let cliente = null
let aLigar = false
let estadoActual = 'desligado' // desligado | a_ligar | ligado | indisponivel

function emitir(evento, payload) {
  window.dispatchEvent(new CustomEvent('tecnato:tempo-real', { detail: { evento, payload } }))
  window.dispatchEvent(new Event('tecnato:contadores'))
}

function mudarEstado(e) {
  estadoActual = e
  window.dispatchEvent(new CustomEvent('tecnato:tempo-real-estado', { detail: e }))
}

export const estadoTempoReal = () => estadoActual

export async function ligarTempoReal() {
  if (canal || aLigar) return
  aLigar = true
  mudarEstado('a_ligar')
  try {
    const cfg = await api('/tempo-real', { redirectOnUnauthorized: false })
    if (!cfg?.url || !cfg?.anonKey || !cfg?.topico) return mudarEstado('indisponivel')
    const { createClient } = await import('@supabase/supabase-js')
    cliente = createClient(cfg.url, cfg.anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
    canal = cliente.channel(cfg.topico)
      .on('broadcast', { event: '*' }, (m) => emitir(m.event, m.payload))
      .subscribe((estado) => {
        if (estado === 'SUBSCRIBED') { mudarEstado('ligado'); emitir('ligado', {}) }
        else if (estado === 'CHANNEL_ERROR' || estado === 'TIMED_OUT' || estado === 'CLOSED') mudarEstado('indisponivel')
      })
  } catch {
    mudarEstado('indisponivel')
  } finally {
    aLigar = false
  }
}

export function desligarTempoReal() {
  if (canal && cliente) cliente.removeChannel(canal)
  canal = null
  mudarEstado('desligado')
}

// Chama `accao(evento, payload)` quando chega um sinal com um dos eventos (ou qualquer um).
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
