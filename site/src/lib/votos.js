// Cliente da votação pública (/api/votos).
// Depois de confirmar o contacto com um código, o browser guarda um "passe de
// eleitor" (assinado pelo servidor, válido 30 dias) para votar com um só clique.
const CHAVE_PASSE = 'tecnato_voto_passe'

export function passeGuardado() {
  try {
    const p = JSON.parse(localStorage.getItem(CHAVE_PASSE) || 'null')
    if (!p?.passe || (p.expira && p.expira < Date.now())) return null
    return p
  } catch {
    return null
  }
}

export function guardarPasse({ passe, validoDias = 30, contacto, canal }) {
  try {
    localStorage.setItem(CHAVE_PASSE, JSON.stringify({ passe, contacto, canal, expira: Date.now() + validoDias * 86400_000 }))
  } catch {
    // modo privado sem armazenamento: o passe fica só nesta visita
  }
}

export function esquecerPasse() {
  try { localStorage.removeItem(CHAVE_PASSE) } catch { /* ignorar */ }
}

async function pedir(metodo, { query, corpo } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  const p = passeGuardado()
  if (p) headers['X-Voto-Passe'] = p.passe
  let res
  try {
    res = await fetch(`/api/votos${query ? `?${new URLSearchParams(query)}` : ''}`, {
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
    erro.dados = json
    throw erro
  }
  return json
}

export const votos = {
  lista: () => pedir('GET', { query: { accao: 'lista' } }),
  projeto: (slug) => pedir('GET', { query: { accao: 'projeto', slug } }),
  pedirCodigo: (canal, destino) => pedir('POST', { corpo: { accao: 'pedir_codigo', canal, destino } }),
  verificar: (canal, destino, codigo) => pedir('POST', { corpo: { accao: 'verificar', canal, destino, codigo } }),
  votar: (projetoId) => pedir('POST', { corpo: { accao: 'votar', projeto_id: projetoId } }),
}

// Link para partilhar um projecto (WhatsApp é o canal principal em Angola).
export function linkProjeto(slug) {
  return `https://tecnatoangola.com/votar/${slug}`
}

export function partilharWhatsapp(nome, slug, lang = 'pt') {
  const texto = lang === 'en'
    ? `Vote for "${nome}" on TECNATO 🇦🇴 — it takes 1 minute: ${linkProjeto(slug)}`
    : `Vota no projecto "${nome}" no TECNATO 🇦🇴 — leva 1 minuto: ${linkProjeto(slug)}`
  return `https://wa.me/?text=${encodeURIComponent(texto)}`
}

// Vídeo do projecto com controlos (YouTube/Vimeo).
export function embedVideo(url) {
  if (!url) return null
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/)
  if (yt) return `https://www.youtube.com/embed/${yt[1]}?rel=0&modestbranding=1&playsinline=1`
  const vimeo = url.match(/vimeo\.com\/(\d+)/)
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`
  return null
}
