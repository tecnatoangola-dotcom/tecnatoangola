import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import BotaoVotar from '../components/votacao/BotaoVotar.jsx'
import { useIdioma } from '../i18n/idioma.jsx'
import { useSeo } from '../lib/seo.jsx'
import { votos } from '../lib/votos.js'

const T = {
  pt: {
    seoTitulo: 'Votação — escolhe os projectos do TECNATO',
    seoDescricao: 'Conhece os projectos seleccionados pelo TECNATO e vota nos teus favoritos. Um voto por dia em cada projecto.',
    etiqueta: 'Votação pública · TECNATO',
    titulo1: 'Escolhe os projectos que vão ',
    destaque: 'mudar',
    titulo2: ' Angola.',
    texto: 'Conhece os projectos seleccionados, visita o trabalho de cada equipa e apoia os teus favoritos. Podes votar uma vez por dia em cada projecto.',
    passos: [['01', 'Escolhe', 'Abre o projecto e conhece a equipa.'], ['02', 'Confirma', 'Recebes um código por WhatsApp ou email — só da primeira vez.'], ['03', 'Volta amanhã', 'Cada dia é um novo voto em cada projecto.']],
    aberta: 'Votação aberta',
    abertaAte: (d) => `Votação aberta até ${d}`,
    fechada: 'Votação fechada',
    encerrada: 'A votação terminou. Obrigado a todos!',
    procurar: 'Procurar projecto, equipa ou município…',
    todas: 'Todas as áreas',
    verProjecto: 'Conhecer o projecto',
    destaqueSelo: 'Em destaque',
    vazioTitulo: 'Os projectos seleccionados chegam em breve',
    vazioTexto: 'Assim que a equipa TECNATO publicar os projectos aprovados, podes votar aqui.',
    semResultados: 'Nenhum projecto corresponde à pesquisa.',
    limpar: 'Limpar filtros',
    aCarregar: 'A carregar projectos…',
    erro: 'Não foi possível carregar a votação.',
    tentar: 'Tentar de novo',
    projectos: (n) => `${n} ${n === 1 ? 'projecto' : 'projectos'} em votação`,
    ctaTitulo: 'Também tens um projecto?',
    ctaTexto: 'Candidata-te ao TECNATO e o próximo projecto em votação pode ser o teu.',
    ctaBotao: 'Apresentar projecto',
    equipa: 'Equipa',
  },
  en: {
    seoTitulo: 'Voting — choose the TECNATO projects',
    seoDescricao: 'Meet the projects selected by TECNATO and vote for your favourites. One vote per day for each project.',
    etiqueta: 'Public vote · TECNATO',
    titulo1: 'Choose the projects that will ',
    destaque: 'change',
    titulo2: ' Angola.',
    texto: 'Meet the selected projects, see each team’s work and support your favourites. You can vote once a day for each project.',
    passos: [['01', 'Choose', 'Open the project and meet the team.'], ['02', 'Confirm', 'Get a code by WhatsApp or email — only the first time.'], ['03', 'Come back', 'Every day is a new vote for each project.']],
    aberta: 'Voting open',
    abertaAte: (d) => `Voting open until ${d}`,
    fechada: 'Voting closed',
    encerrada: 'Voting has ended. Thank you all!',
    procurar: 'Search project, team or municipality…',
    todas: 'All fields',
    verProjecto: 'See the project',
    destaqueSelo: 'Featured',
    vazioTitulo: 'The selected projects are coming soon',
    vazioTexto: 'As soon as the TECNATO team publishes the approved projects, you can vote here.',
    semResultados: 'No project matches your search.',
    limpar: 'Clear filters',
    aCarregar: 'Loading projects…',
    erro: 'Could not load the vote.',
    tentar: 'Try again',
    projectos: (n) => `${n} ${n === 1 ? 'project' : 'projects'} in the vote`,
    ctaTitulo: 'Do you have a project too?',
    ctaTexto: 'Apply to TECNATO and the next project in the vote could be yours.',
    ctaBotao: 'Present project',
    equipa: 'Team',
  },
}

export function dataCurta(iso, lang) {
  return new Date(iso).toLocaleDateString(lang === 'en' ? 'en-GB' : 'pt-PT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
}

export function EstadoVotacao({ config, c, lang }) {
  if (!config) return null
  const aberta = config.aberta
  return (
    <span className={`inline-flex items-center gap-2 border px-3 py-1.5 font-mono text-[10px] tracking-[0.12em] uppercase ${aberta ? 'border-ok/40 text-ok' : 'border-line text-ink/55'}`}>
      <span className={`redondo h-2 w-2 ${aberta ? 'animate-pulse bg-ok' : 'bg-ink/30'}`} aria-hidden="true" />
      {aberta ? (config.encerra_em ? c.abertaAte(dataCurta(config.encerra_em, lang)) : c.aberta) : c.fechada}
    </span>
  )
}

function CartaoProjeto({ projeto, votadoHoje, onVotado, canais, aberta, c, indice }) {
  const membros = projeto.membros || []
  return (
    <li className="voto-entra group flex flex-col border border-line bg-surface transition-colors hover:border-ink/50" style={{ animationDelay: `${Math.min(indice, 8) * 60}ms` }}>
      <Link to={`/votar/${projeto.slug}`} className="relative block aspect-[16/10] overflow-hidden bg-night" aria-label={`${c.verProjecto}: ${projeto.nome}`}>
        {projeto.capa_url && <img src={projeto.capa_url} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />}
        <span className="absolute inset-0 bg-gradient-to-t from-night/70 via-transparent to-transparent" aria-hidden="true" />
        {projeto.area && <span className="absolute top-3 left-3 bg-paper/95 px-2.5 py-1 font-mono text-[10px] tracking-[0.1em] text-ink uppercase">{projeto.area}</span>}
        {projeto.destaque && <span className="absolute top-3 right-3 bg-brand px-2.5 py-1 font-mono text-[10px] tracking-[0.1em] text-night uppercase">★ {c.destaqueSelo}</span>}
        {membros.length > 0 && (
          <span className="absolute bottom-3 left-3 flex -space-x-2">
            {membros.slice(0, 4).map((m, i) => (
              <span key={i} className="redondo flex h-8 w-8 items-center justify-center overflow-hidden border-2 border-night bg-brand text-[10px] font-bold text-night">
                {m.foto_url ? <img src={m.foto_url} alt="" className="h-full w-full object-cover" /> : m.nome[0]}
              </span>
            ))}
            {membros.length > 4 && <span className="redondo flex h-8 w-8 items-center justify-center border-2 border-night bg-paper text-[10px] font-bold text-ink">+{membros.length - 4}</span>}
          </span>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <Link to={`/votar/${projeto.slug}`} className="block">
          <h2 className="text-2xl leading-tight font-semibold tracking-[-0.04em] decoration-brand decoration-2 underline-offset-4 group-hover:underline">{projeto.nome}</h2>
        </Link>
        <p className="mt-1 font-mono text-[10px] tracking-[0.1em] text-ink/50 uppercase">{[projeto.equipa, projeto.municipio].filter(Boolean).join(' · ')}</p>
        {projeto.resumo && <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-ink/70">{projeto.resumo}</p>}
        <div className="mt-auto flex flex-wrap items-center gap-3 pt-5">
          <BotaoVotar projeto={projeto} votadoHoje={votadoHoje} onVotado={onVotado} canais={canais} aberta={aberta} />
          <Link to={`/votar/${projeto.slug}`} className="font-mono text-[10px] tracking-[0.12em] text-ink/60 uppercase underline-offset-4 hover:text-ink hover:underline">
            {c.verProjecto} →
          </Link>
        </div>
      </div>
    </li>
  )
}

export default function VotarPage() {
  const { lang } = useIdioma()
  const c = T[lang] || T.pt
  useSeo({ titulo: c.seoTitulo, descricao: c.seoDescricao, caminho: '/votar', lang })
  const [dados, setDados] = useState(null)
  const [erro, setErro] = useState('')
  const [busca, setBusca] = useState('')
  const [area, setArea] = useState('')

  const carregar = () => {
    setErro('')
    votos.lista().then(setDados).catch((e) => setErro(e.message))
  }
  useEffect(carregar, [])

  const projetos = useMemo(() => dados?.projetos || [], [dados])
  const areas = useMemo(() => [...new Set(projetos.map((p) => p.area).filter(Boolean))].sort(), [projetos])
  const visiveis = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return projetos.filter((p) => (!area || p.area === area)
      && (!q || [p.nome, p.equipa, p.municipio, p.resumo, p.area].some((v) => String(v || '').toLowerCase().includes(q))))
  }, [projetos, busca, area])
  const votados = useMemo(() => new Set(dados?.votadosHoje || []), [dados])
  const marcarVotado = (id) => setDados((d) => ({ ...d, votadosHoje: [...new Set([...(d.votadosHoje || []), id])] }))
  const config = dados?.config

  return (
    <>
      <section className="border-b border-line">
        <div className="mx-auto max-w-[1440px] border-x border-line px-5 pt-12 pb-10 sm:px-8 sm:pt-16 lg:px-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="section-label text-ink/55">{c.etiqueta}</p>
            <EstadoVotacao config={config} c={c} lang={lang} />
          </div>
          <h1 className="mt-6 max-w-5xl text-5xl leading-[0.9] font-semibold tracking-[-0.06em] sm:text-7xl lg:text-8xl">
            {config?.titulo || (<>{c.titulo1}<em className="editorial-serif font-normal tracking-[-0.04em]">{c.destaque}</em>{c.titulo2}</>)}
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-ink/70 sm:text-lg">{config?.texto || c.texto}</p>
          {config?.encerrada && <p className="mt-4 inline-block bg-brand px-3 py-2 text-sm font-semibold text-night">{c.encerrada}</p>}
          <ol className="mt-10 grid border-t border-line sm:grid-cols-3">
            {c.passos.map(([n, titulo, texto]) => (
              <li key={n} className="flex gap-4 border-b border-line py-5 sm:border-r sm:border-b-0 sm:px-5 sm:first:pl-0 sm:last:border-r-0">
                <span className="font-mono text-xs text-brand-deep">{n}</span>
                <span>
                  <span className="block font-semibold">{titulo}</span>
                  <span className="mt-0.5 block text-sm text-ink/60">{texto}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] border-x border-line px-5 py-10 sm:px-8 lg:px-10">
        {erro && (
          <div className="border border-line bg-surface p-6 text-center">
            <p className="font-semibold">{c.erro}</p>
            <p className="mt-1 text-sm text-ink/60">{erro}</p>
            <button type="button" onClick={carregar} className="mt-4 min-h-11 bg-ink px-5 font-mono text-[10px] tracking-[0.12em] text-paper uppercase">{c.tentar}</button>
          </div>
        )}
        {!dados && !erro && (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label={c.aCarregar}>
            {[0, 1, 2].map((i) => <li key={i} className="h-[440px] animate-pulse border border-line bg-surface" />)}
          </ul>
        )}

        {dados && projetos.length === 0 && (
          <div className="border border-dashed border-line px-6 py-20 text-center">
            <p className="text-2xl font-semibold tracking-[-0.03em]">{c.vazioTitulo}</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink/60">{c.vazioTexto}</p>
          </div>
        )}

        {projetos.length > 0 && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="font-mono text-[11px] tracking-[0.12em] text-ink/55 uppercase">{c.projectos(visiveis.length)}</p>
              <label className="relative w-full sm:max-w-sm">
                <svg viewBox="0 0 24 24" className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink/40" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
                <span className="sr-only">{c.procurar}</span>
                <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder={c.procurar} className="min-h-12 w-full border border-line bg-surface pr-4 pl-10 text-sm text-ink placeholder:text-ink/40 focus:border-ink focus:outline-none" />
              </label>
            </div>
            {areas.length > 1 && (
              <div className="mt-4 flex gap-2 overflow-x-auto pb-1" role="tablist">
                {['', ...areas].map((a) => (
                  <button key={a || 'todas'} type="button" role="tab" aria-selected={area === a} onClick={() => setArea(a)} className={`min-h-10 shrink-0 px-4 font-mono text-[10px] tracking-[0.1em] uppercase transition-colors ${area === a ? 'bg-ink text-paper' : 'border border-line text-ink/65 hover:border-ink'}`}>
                    {a || c.todas}
                  </button>
                ))}
              </div>
            )}
            {visiveis.length === 0 ? (
              <div className="mt-8 border border-dashed border-line px-6 py-12 text-center">
                <p className="text-sm text-ink/60">{c.semResultados}</p>
                <button type="button" onClick={() => { setBusca(''); setArea('') }} className="mt-3 font-mono text-[10px] tracking-[0.12em] uppercase underline">{c.limpar}</button>
              </div>
            ) : (
              <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {visiveis.map((p, i) => (
                  <CartaoProjeto key={p.id} indice={i} projeto={p} votadoHoje={votados.has(p.id)} onVotado={marcarVotado} canais={dados.canais} aberta={config?.aberta} c={c} />
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      <section className="border-t border-line bg-night text-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-6 px-5 py-12 sm:px-8 lg:px-10">
          <div>
            <p className="text-3xl font-semibold tracking-[-0.04em]">{c.ctaTitulo}</p>
            <p className="mt-2 max-w-lg text-sm text-white/65">{c.ctaTexto}</p>
          </div>
          <Link to="/candidatura" className="inline-flex min-h-12 items-center bg-brand px-6 font-mono text-[11px] tracking-[0.12em] text-night uppercase transition-transform hover:-translate-y-0.5">{c.ctaBotao}</Link>
        </div>
      </section>
    </>
  )
}
