import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import BotaoVotar from '../components/votacao/BotaoVotar.jsx'
import { useIdioma } from '../i18n/idioma.jsx'
import { useSeo } from '../lib/seo.jsx'
import { embedVideo, linkProjeto, partilharWhatsapp, votos } from '../lib/votos.js'
import { EstadoVotacao } from './VotarPage.jsx'

const T = {
  pt: {
    voltar: '← Todos os projectos',
    sobre: 'Sobre o projecto',
    prototipo: 'Protótipo e trabalho',
    equipa: 'A equipa',
    video: 'Vídeo',
    redes: 'Acompanha o projecto',
    partilhar: 'Partilhar',
    whatsapp: 'WhatsApp',
    copiar: 'Copiar link',
    copiado: 'Copiado ✓',
    apoio: 'Gostaste? Apoia com o teu voto — podes votar uma vez por dia.',
    naoEncontrado: 'Projecto não encontrado',
    naoEncontradoTexto: 'Este projecto não existe ou já não está em votação.',
    oculta: 'A votação ainda não abriu.',
    ocultaTexto: 'Quando a votação abrir, este projecto fica disponível aqui.',
    aCarregar: 'A carregar…',
    aberta: 'Votação aberta',
    abertaAte: (d) => `Votação aberta até ${d}`,
    fechada: 'Votação fechada',
    fecharFoto: 'Fechar',
    anterior: 'Anterior',
    seguinte: 'Seguinte',
  },
  en: {
    voltar: '← All projects',
    sobre: 'About the project',
    prototipo: 'Prototype and work',
    equipa: 'The team',
    video: 'Video',
    redes: 'Follow the project',
    partilhar: 'Share',
    whatsapp: 'WhatsApp',
    copiar: 'Copy link',
    copiado: 'Copied ✓',
    apoio: 'Like it? Support it with your vote — you can vote once a day.',
    naoEncontrado: 'Project not found',
    naoEncontradoTexto: 'This project does not exist or is no longer in the vote.',
    oculta: 'Voting has not opened yet.',
    ocultaTexto: 'When voting opens, this project will be available here.',
    aCarregar: 'Loading…',
    aberta: 'Voting open',
    abertaAte: (d) => `Voting open until ${d}`,
    fechada: 'Voting closed',
    fecharFoto: 'Close',
    anterior: 'Previous',
    seguinte: 'Next',
  },
}

const NOMES_REDES = { instagram: 'Instagram', facebook: 'Facebook', linkedin: 'LinkedIn', tiktok: 'TikTok', youtube: 'YouTube', x: 'X', site: 'Website' }

function Galeria({ fotos, c }) {
  const [aberta, setAberta] = useState(-1)
  useEffect(() => {
    if (aberta < 0) return undefined
    const tecla = (e) => {
      if (e.key === 'Escape') setAberta(-1)
      if (e.key === 'ArrowRight') setAberta((i) => (i + 1) % fotos.length)
      if (e.key === 'ArrowLeft') setAberta((i) => (i - 1 + fotos.length) % fotos.length)
    }
    document.addEventListener('keydown', tecla)
    return () => document.removeEventListener('keydown', tecla)
  }, [aberta, fotos.length])
  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {fotos.map((url, i) => (
          <li key={url} className={i === 0 && fotos.length > 2 ? 'col-span-2 row-span-2' : ''}>
            <button type="button" onClick={() => setAberta(i)} className="group block h-full w-full overflow-hidden border border-line bg-night">
              <img src={url} alt={`${c.prototipo} ${i + 1}`} loading="lazy" className="aspect-square h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
            </button>
          </li>
        ))}
      </ul>
      {aberta >= 0 && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-night/95 p-4" onClick={() => setAberta(-1)} role="dialog" aria-modal="true">
          <img src={fotos[aberta]} alt="" className="max-h-[85vh] max-w-full object-contain" onClick={(e) => e.stopPropagation()} />
          <button type="button" onClick={() => setAberta(-1)} className="absolute top-4 right-4 min-h-11 px-4 font-mono text-[10px] tracking-[0.12em] text-white uppercase">{c.fecharFoto} ✕</button>
          {fotos.length > 1 && (
            <>
              <button type="button" aria-label={c.anterior} onClick={(e) => { e.stopPropagation(); setAberta((i) => (i - 1 + fotos.length) % fotos.length) }} className="absolute left-2 flex h-12 w-12 items-center justify-center text-2xl text-white hover:text-brand">‹</button>
              <button type="button" aria-label={c.seguinte} onClick={(e) => { e.stopPropagation(); setAberta((i) => (i + 1) % fotos.length) }} className="absolute right-2 flex h-12 w-12 items-center justify-center text-2xl text-white hover:text-brand">›</button>
              <span className="absolute bottom-4 font-mono text-xs text-white/60">{aberta + 1} / {fotos.length}</span>
            </>
          )}
        </div>
      )}
    </>
  )
}

export default function VotarProjetoPage() {
  const { slug } = useParams()
  const { lang } = useIdioma()
  const c = T[lang] || T.pt
  const [dados, setDados] = useState(null)
  const [erro, setErro] = useState(null)
  const [copiado, setCopiado] = useState(false)
  const projeto = dados?.projeto

  useSeo({
    titulo: projeto ? `${projeto.nome} — Votação TECNATO` : 'Votação TECNATO',
    descricao: projeto?.resumo || 'Conhece este projecto e vota no TECNATO.',
    caminho: `/votar/${slug}`,
    imagem: projeto?.capa_url,
    noindex: Boolean(erro),
    lang,
  })

  useEffect(() => {
    setDados(null)
    setErro(null)
    votos.projeto(slug).then(setDados).catch((e) => setErro(e))
    window.scrollTo(0, 0)
  }, [slug])

  if (erro) {
    return (
      <section className="mx-auto max-w-[1440px] border-x border-line px-5 py-24 text-center sm:px-8">
        <p className="text-4xl font-semibold tracking-[-0.05em]">{erro.dados?.oculta ? c.oculta : erro.status === 404 ? c.naoEncontrado : erro.message}</p>
        {erro.status === 404 && <p className="mt-3 text-ink/60">{erro.dados?.oculta ? c.ocultaTexto : c.naoEncontradoTexto}</p>}
        <Link to={erro.dados?.oculta ? '/' : '/votar'} className="mt-8 inline-flex min-h-12 items-center bg-ink px-6 font-mono text-[11px] tracking-[0.12em] text-paper uppercase">{c.voltar}</Link>
      </section>
    )
  }

  if (!projeto) {
    return (
      <section className="mx-auto max-w-[1440px] border-x border-line" aria-busy="true" aria-label={c.aCarregar}>
        <div className="aspect-[21/9] max-h-[70vh] w-full animate-pulse bg-surface" />
        <div className="space-y-3 p-8"><div className="h-10 w-1/2 animate-pulse bg-surface" /><div className="h-4 w-2/3 animate-pulse bg-surface" /></div>
      </section>
    )
  }

  const votarProps = {
    projeto,
    votadoHoje: dados.votadoHoje,
    onVotado: () => setDados((d) => ({ ...d, votadoHoje: true })),
    canais: dados.canais,
    aberta: dados.config?.aberta,
  }
  const redes = Object.entries(projeto.redes || {}).filter(([, url]) => url)
  const video = embedVideo(projeto.video_url)
  const paragrafos = String(projeto.descricao || '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)

  return (
    <>
      {/* Capa */}
      <section className="relative isolate overflow-hidden border-b border-line bg-night text-white">
        {projeto.capa_url && <img src={projeto.capa_url} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-55" />}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-night via-night/60 to-night/10" aria-hidden="true" />
        <div className="mx-auto flex min-h-[62vh] max-w-[1440px] flex-col justify-between px-5 pt-8 pb-10 sm:px-8 lg:px-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link to="/votar" className="font-mono text-[10px] tracking-[0.12em] text-white/75 uppercase hover:text-brand">{c.voltar}</Link>
            <span className="[&>span]:border-white/30 [&>span]:text-white"><EstadoVotacao config={dados.config} c={c} lang={lang} /></span>
          </div>
          <div className="voto-entra mt-20">
            <div className="flex flex-wrap gap-2">
              {projeto.area && <span className="bg-brand px-2.5 py-1 font-mono text-[10px] tracking-[0.1em] text-night uppercase">{projeto.area}</span>}
              {projeto.municipio && <span className="border border-white/40 px-2.5 py-1 font-mono text-[10px] tracking-[0.1em] uppercase">{projeto.municipio}</span>}
            </div>
            <h1 className="mt-5 max-w-5xl text-5xl leading-[0.9] font-semibold tracking-[-0.06em] sm:text-7xl lg:text-8xl">{projeto.nome}</h1>
            {projeto.equipa && <p className="mt-4 font-mono text-[11px] tracking-[0.12em] text-white/70 uppercase">{projeto.equipa}</p>}
            {projeto.resumo && <p className="mt-5 max-w-2xl text-lg leading-relaxed text-white/85">{projeto.resumo}</p>}
            <div className="mt-8 [&_p]:text-white/60"><BotaoVotar {...votarProps} tamanho="lg" /></div>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-[1440px] border-x border-line lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 lg:border-r lg:border-line">
          {paragrafos.length > 0 && (
            <section className="border-b border-line px-5 py-12 sm:px-8 lg:px-10">
              <p className="section-label text-ink/55">01 · {c.sobre}</p>
              <div className="mt-6 max-w-3xl space-y-5 text-lg leading-relaxed text-ink/80">
                {paragrafos.map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}
              </div>
            </section>
          )}

          {video && (
            <section className="border-b border-line px-5 py-12 sm:px-8 lg:px-10">
              <p className="section-label text-ink/55">{c.video}</p>
              <div className="mt-6 aspect-video w-full overflow-hidden border border-line bg-night">
                <iframe src={video} title={`${c.video} — ${projeto.nome}`} className="h-full w-full" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen />
              </div>
            </section>
          )}

          {projeto.prototipo_urls?.length > 0 && (
            <section className="border-b border-line px-5 py-12 sm:px-8 lg:px-10">
              <p className="section-label text-ink/55">02 · {c.prototipo}</p>
              <div className="mt-6"><Galeria fotos={projeto.prototipo_urls} c={c} /></div>
            </section>
          )}

          {projeto.membros?.length > 0 && (
            <section className="border-b border-line px-5 py-12 sm:px-8 lg:border-b-0 lg:px-10">
              <p className="section-label text-ink/55">03 · {c.equipa}</p>
              <ul className="mt-6 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 xl:grid-cols-4">
                {projeto.membros.map((m, i) => (
                  <li key={i}>
                    <div className="aspect-[4/5] overflow-hidden border border-line bg-night">
                      {m.foto_url ? <img src={m.foto_url} alt={m.nome} loading="lazy" className="h-full w-full object-cover grayscale transition-all duration-500 hover:grayscale-0" /> : (
                        <span className="flex h-full items-center justify-center text-5xl font-semibold text-brand">{m.nome[0]}</span>
                      )}
                    </div>
                    <p className="mt-3 font-semibold tracking-[-0.02em]">{m.nome}</p>
                    {m.papel && <p className="font-mono text-[10px] tracking-[0.1em] text-ink/55 uppercase">{m.papel}</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="px-5 py-10 sm:px-8 lg:px-8">
          <div className="space-y-8 lg:sticky lg:top-24">
            <div className="border border-line bg-surface p-6">
              <p className="text-lg leading-snug font-semibold tracking-[-0.02em]">{c.apoio}</p>
              <div className="mt-5"><BotaoVotar {...votarProps} tamanho="lg" className="w-full" /></div>
            </div>

            {redes.length > 0 && (
              <div>
                <p className="section-label text-ink/55">{c.redes}</p>
                <ul className="mt-3 divide-y divide-line border-y border-line">
                  {redes.map(([rede, url]) => (
                    <li key={rede}>
                      <a href={url} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center justify-between text-sm font-medium hover:text-brand-deep">
                        {NOMES_REDES[rede] || rede} <span aria-hidden="true">↗</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <p className="section-label text-ink/55">{c.partilhar}</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <a href={partilharWhatsapp(projeto.nome, projeto.slug, lang)} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center justify-center bg-[#25D366] font-mono text-[10px] tracking-[0.12em] text-night uppercase hover:brightness-95">{c.whatsapp}</a>
                <button
                  type="button"
                  onClick={async () => { try { await navigator.clipboard.writeText(linkProjeto(projeto.slug)); setCopiado(true); setTimeout(() => setCopiado(false), 2000) } catch { /* sem permissão */ } }}
                  className="min-h-11 border border-line font-mono text-[10px] tracking-[0.12em] uppercase hover:border-ink"
                >
                  {copiado ? c.copiado : c.copiar}
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Barra fixa de voto no telemóvel */}
      <div className="sticky bottom-0 z-30 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-sm font-semibold">{projeto.nome}</p>
          <BotaoVotar {...votarProps} />
        </div>
      </div>
    </>
  )
}
