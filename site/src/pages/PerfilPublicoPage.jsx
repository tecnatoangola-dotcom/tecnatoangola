import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { conta } from '../lib/conta.js'
import { useSeo } from '../lib/seo.jsx'
import { useIdioma } from '../i18n/idioma.jsx'

const T = {
  pt: {
    label: 'Perfil TECNATO', projectos: 'Projectos aprovados', semProjectos: 'Ainda sem projectos aprovados — os próximos aparecem aqui.',
    naoPublico: 'Este perfil não é público.', naoPublicoTexto: 'A pessoa escolheu não mostrar o seu perfil, ou o link está errado.',
    inicio: 'Ir para o início', aCarregar: 'A carregar…', selo: 'Selo Tecnocrata', whatsapp: 'Falar no WhatsApp',
    aprovado: 'Aprovado', aprovadoEm: (d) => `Aprovado em ${d}`, equipa: 'Equipa', votar: 'Ver e votar', luanda: 'Luanda',
    partilhar: 'Partilhar perfil', copiar: 'Copiar link', copiado: 'Link copiado ✓', sobre: 'Sobre',
    nProjectos: (n) => (n === 1 ? 'projecto aprovado' : 'projectos aprovados'), nSelos: (n) => (n === 1 ? 'com selo Tecnocrata' : 'com selo Tecnocrata'),
    cta: 'Também tens um projecto?', ctaTexto: 'Apresenta-o ao TECNATO e cria o teu perfil.', ctaBotao: 'Apresentar projecto',
    locale: 'pt-PT',
  },
  en: {
    label: 'TECNATO profile', projectos: 'Approved projects', semProjectos: 'No approved projects yet — the next ones will show up here.',
    naoPublico: 'This profile is not public.', naoPublicoTexto: 'The person chose not to show their profile, or the link is wrong.',
    inicio: 'Go to home', aCarregar: 'Loading…', selo: 'Tecnocrata seal', whatsapp: 'Chat on WhatsApp',
    aprovado: 'Approved', aprovadoEm: (d) => `Approved on ${d}`, equipa: 'Team', votar: 'See and vote', luanda: 'Luanda',
    partilhar: 'Share profile', copiar: 'Copy link', copiado: 'Link copied ✓', sobre: 'About',
    nProjectos: (n) => (n === 1 ? 'approved project' : 'approved projects'), nSelos: () => 'with Tecnocrata seal',
    cta: 'Do you have a project too?', ctaTexto: 'Present it to TECNATO and create your profile.', ctaBotao: 'Present project',
    locale: 'en-GB',
  },
}

function Estrela({ className = 'h-3 w-3' }) {
  return <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><path d="M12 2l2.2 6.1L20 6l-3.4 5.3L22 14l-6.1.9L15 22l-3-5.6L9 22l-.9-7.1L2 14l5.4-2.7L4 6l5.8 2.1z" /></svg>
}

function CartaoProjecto({ p, c, indice }) {
  const data = p.avaliado_em ? new Date(p.avaliado_em).toLocaleDateString(c.locale, { day: 'numeric', month: 'long', year: 'numeric' }) : null
  const iniciaisProjecto = String(p.projecto || '?').split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase()
  const Wrapper = p.votacao_slug ? Link : 'div'
  const props = p.votacao_slug ? { to: `/votar/${p.votacao_slug}` } : {}
  return (
    <li className="voto-entra group flex flex-col border border-line bg-surface transition-all duration-300 hover:-translate-y-1 hover:border-ink hover:shadow-[6px_6px_0_0_var(--color-ink)]" style={{ animationDelay: `${indice * 70}ms` }}>
      <Wrapper {...props} className="relative block aspect-[16/10] overflow-hidden bg-night">
        {p.capa_url ? (
          <img src={p.capa_url} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.05]" />
        ) : (
          <span className="absolute inset-0 flex items-end justify-between p-5" aria-hidden="true">
            <span className="technical-grid absolute inset-0 opacity-20" />
            <span className="absolute top-0 left-0 h-1.5 w-1/3 bg-brand" />
            <span className="relative text-7xl leading-none font-semibold tracking-[-0.06em] text-white/90">{iniciaisProjecto}</span>
            <span className="relative font-mono text-[10px] tracking-[0.14em] text-white/50 uppercase">TECNATO · {String(indice + 1).padStart(2, '0')}</span>
          </span>
        )}
        {p.capa_url && <span className="absolute inset-0 bg-gradient-to-t from-night/70 to-transparent" aria-hidden="true" />}
        <span className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <span className="inline-flex items-center gap-1.5 bg-ok px-2.5 py-1 font-mono text-[10px] tracking-[0.1em] text-white uppercase">✓ {c.aprovado}</span>
          {p.selo_tecnocrata && <span className="inline-flex items-center gap-1 bg-brand px-2.5 py-1 font-mono text-[10px] tracking-[0.1em] text-night uppercase"><Estrela /> {c.selo}</span>}
        </span>
      </Wrapper>
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <p className="font-mono text-[10px] tracking-[0.12em] text-ink/50 uppercase">{[p.area, p.municipio].filter(Boolean).join(' · ')}</p>
        <h3 className="mt-2 text-2xl leading-tight font-semibold tracking-[-0.04em]">{p.projecto}</h3>
        {p.equipa && <p className="mt-1 text-sm text-ink/60">{c.equipa} {p.equipa}</p>}
        {p.resumo && <p className="mt-3 line-clamp-3 text-[15px] leading-relaxed text-ink/70">{p.resumo}</p>}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-5">
          {data && <span className="text-xs text-ink/45">{c.aprovadoEm(data)}</span>}
          {p.votacao_slug && (
            <Link to={`/votar/${p.votacao_slug}`} className="inline-flex min-h-10 items-center bg-brand px-4 font-mono text-[10px] tracking-[0.12em] text-night uppercase transition-transform hover:-translate-y-0.5">{c.votar} →</Link>
          )}
        </div>
      </div>
    </li>
  )
}

export default function PerfilPublicoPage() {
  const { id } = useParams()
  const { lang } = useIdioma()
  const c = T[lang]
  const [perfil, setPerfil] = useState(null)
  const [erro, setErro] = useState(false)
  const [copiado, setCopiado] = useState(false)
  useSeo({ titulo: perfil?.nome ? `${perfil.nome} — TECNATO` : c.label, descricao: perfil?.bio || undefined, imagem: perfil?.foto_url || undefined, caminho: `/p/${id}`, noindex: true, lang })

  useEffect(() => {
    conta.publico(id).then((r) => setPerfil(r.perfil)).catch(() => setErro(true))
  }, [id])

  if (erro) {
    return (
      <section className="relative isolate overflow-hidden bg-night text-white">
        <div className="technical-grid absolute inset-0 -z-10 opacity-20" aria-hidden="true" />
        <div className="mx-auto flex min-h-[60vh] max-w-3xl flex-col items-center justify-center px-5 py-20 text-center">
          <p className="section-label text-brand">{c.label}</p>
          <p className="mt-5 text-4xl font-semibold tracking-[-0.05em] sm:text-5xl">{c.naoPublico}</p>
          <p className="mt-3 max-w-md text-white/65">{c.naoPublicoTexto}</p>
          <Link to="/" className="mt-8 inline-flex min-h-12 items-center bg-brand px-6 font-mono text-[11px] tracking-[0.12em] text-night uppercase">{c.inicio}</Link>
        </div>
      </section>
    )
  }

  if (!perfil) {
    return (
      <div aria-busy="true" aria-label={c.aCarregar}>
        <div className="h-[340px] animate-pulse bg-night" />
        <div className="mx-auto grid max-w-6xl gap-5 px-5 py-10 sm:grid-cols-2 sm:px-8">{[0, 1].map((i) => <div key={i} className="h-80 animate-pulse border border-line bg-surface" />)}</div>
      </div>
    )
  }

  const iniciais = perfil.nome.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase()
  const projectos = perfil.projectos || null
  const selos = (projectos || []).filter((p) => p.selo_tecnocrata).length
  const link = typeof window !== 'undefined' ? window.location.href : ''

  return (
    <>
      <section className="relative isolate overflow-hidden border-b border-line bg-night text-white">
        <div className="technical-grid absolute inset-0 -z-10 opacity-[0.15]" aria-hidden="true" />
        <div className="absolute -bottom-32 -left-20 -z-10 h-80 w-80 bg-brand/25 blur-3xl" aria-hidden="true" />
        <div className="mx-auto max-w-6xl px-5 pt-12 pb-12 sm:px-8 sm:pt-16">
          <p className="section-label text-brand">{c.label}</p>
          <div className="mt-8 flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-end">
              <span className="voto-pop redondo flex h-32 w-32 shrink-0 items-center justify-center overflow-hidden border-4 border-brand bg-brand text-4xl font-bold text-night sm:h-40 sm:w-40">
                {perfil.foto_url ? <img src={perfil.foto_url} alt={perfil.nome} className="h-full w-full object-cover" /> : iniciais}
              </span>
              <div className="min-w-0">
                <h1 className="text-5xl leading-[0.9] font-semibold tracking-[-0.06em] sm:text-7xl">{perfil.nome}</h1>
                <div className="mt-4 flex flex-wrap gap-2">
                  {perfil.municipio && <span className="border border-white/25 px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] text-white/80 uppercase">{perfil.municipio} · {c.luanda}</span>}
                  {selos > 0 && <span className="inline-flex items-center gap-1.5 bg-brand px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] text-night uppercase"><Estrela /> {c.selo}</span>}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {perfil.whatsapp && (
                <a href={`https://wa.me/${perfil.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center bg-[#25D366] px-5 font-mono text-[11px] tracking-[0.12em] text-night uppercase hover:brightness-95">{c.whatsapp}</a>
              )}
              <a href={`https://wa.me/?text=${encodeURIComponent(`${perfil.nome} — TECNATO: ${link}`)}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center border border-white/30 px-5 font-mono text-[11px] tracking-[0.12em] uppercase hover:border-white">{c.partilhar}</a>
              <button type="button" onClick={() => navigator.clipboard?.writeText(link).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 2000) })} className="inline-flex min-h-12 items-center px-4 font-mono text-[11px] tracking-[0.12em] text-white/70 uppercase hover:text-white">
                {copiado ? c.copiado : c.copiar}
              </button>
            </div>
          </div>
          {projectos && (
            <dl className="mt-10 flex flex-wrap gap-x-10 gap-y-4 border-t border-white/15 pt-5">
              <div><dd className="text-4xl font-semibold tracking-[-0.05em]">{projectos.length}</dd><dt className="mt-1 font-mono text-[10px] tracking-[0.12em] text-white/50 uppercase">{c.nProjectos(projectos.length)}</dt></div>
              {selos > 0 && <div><dd className="text-4xl font-semibold tracking-[-0.05em]">{selos}</dd><dt className="mt-1 font-mono text-[10px] tracking-[0.12em] text-white/50 uppercase">{c.nSelos(selos)}</dt></div>}
            </dl>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        {perfil.bio && (
          <section className="grid gap-6 border-b border-line py-12 md:grid-cols-[200px_1fr]">
            <p className="section-label text-ink/55">{c.sobre}</p>
            <p className="editorial-serif max-w-3xl text-2xl leading-snug text-ink/85 sm:text-3xl">“{perfil.bio}”</p>
          </section>
        )}

        {projectos && (
          <section className="py-12">
            <div className="flex items-end justify-between gap-4">
              <h2 className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">{c.projectos}</h2>
              <span className="font-mono text-[11px] text-ink/45">{String(projectos.length).padStart(2, '0')}</span>
            </div>
            {projectos.length === 0 ? (
              <p className="mt-6 border border-dashed border-line px-6 py-12 text-center text-sm text-ink/55">{c.semProjectos}</p>
            ) : (
              <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {projectos.map((p, i) => <CartaoProjecto key={`${p.projecto}-${i}`} p={p} c={c} indice={i} />)}
              </ul>
            )}
          </section>
        )}
      </div>

      <section className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-5 px-5 py-10 sm:px-8">
          <div>
            <p className="text-2xl font-semibold tracking-[-0.03em]">{c.cta}</p>
            <p className="mt-1 text-sm text-ink/60">{c.ctaTexto}</p>
          </div>
          <Link to="/candidatura" className="inline-flex min-h-12 items-center bg-ink px-6 font-mono text-[11px] tracking-[0.12em] text-paper uppercase hover:bg-brand hover:text-night">{c.ctaBotao}</Link>
        </div>
      </section>
    </>
  )
}
