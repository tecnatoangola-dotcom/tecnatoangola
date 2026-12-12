import { useEffect, useState } from 'react'

// O botão "Votar" só aparece quando o admin ligou a votação e há projectos publicados.
let cache = null
let pedido = null
const VALIDADE_MS = 2 * 60_000

function obterEstado() {
  if (cache && Date.now() - cache.em < VALIDADE_MS) return Promise.resolve(cache.valor)
  if (!pedido) {
    pedido = fetch('/api/votos?accao=estado')
      .then((r) => (r.ok ? r.json() : { visivel: false }))
      .catch(() => ({ visivel: false }))
      .then((valor) => { cache = { valor, em: Date.now() }; pedido = null; return valor })
  }
  return pedido
}

export function useVotacaoVisivel() {
  const [visivel, setVisivel] = useState(Boolean(cache?.valor?.visivel))
  useEffect(() => {
    let activo = true
    obterEstado().then((v) => activo && setVisivel(Boolean(v.visivel)))
    return () => { activo = false }
  }, [])
  return visivel
}
