import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { conta } from '../lib/conta.js'
import { useSeo } from '../lib/seo.jsx'
import { useIdioma } from '../i18n/idioma.jsx'

const T = {
  pt: { label: 'Perfil TECNATO', projectos: 'Projectos aprovados', semProjectos: 'Ainda sem projectos aprovados.', naoPublico: 'Este perfil não é público.', naoPublicoTexto: 'A pessoa escolheu não mostrar o seu perfil, ou o link está errado.', inicio: 'Ir para o início', aCarregar: 'A carregar…', selo: 'Selo Tecnocrata', whatsapp: 'WhatsApp' },
  en: { label: 'TECNATO profile', projectos: 'Approved projects', semProjectos: 'No approved projects yet.', naoPublico: 'This profile is not public.', naoPublicoTexto: 'The person chose not to show their profile, or the link is wrong.', inicio: 'Go to home', aCarregar: 'Loading…', selo: 'Tecnocrata seal', whatsapp: 'WhatsApp' },
}

export default function PerfilPublicoPage() {
  const { id } = useParams()
  const { lang } = useIdioma()
  const c = T[lang]
  const [perfil, setPerfil] = useState(null)
  const [erro, setErro] = useState(false)
  useSeo({ titulo: perfil?.nome || c.label, caminho: `/p/${id}`, noindex: true, lang })

  useEffect(() => {
    conta.publico(id).then((r) => setPerfil(r.perfil)).catch(() => setErro(true))
  }, [id])

  if (erro) {
    return (
      <section className="mx-auto max-w-xl px-5 py-20 text-center">
        <p className="text-xl font-semibold">{c.naoPublico}</p>
        <p className="mt-2 text-sm text-ink/60">{c.naoPublicoTexto}</p>
        <Link to="/" className="mt-6 inline-flex min-h-11 items-center bg-ink px-6 text-sm font-semibold text-paper">{c.inicio}</Link>
      </section>
    )
  }
  if (!perfil) return <p className="py-20 text-center font-mono text-xs tracking-[0.12em] text-ink/50 uppercase">{c.aCarregar}</p>

  const iniciais = perfil.nome.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase()
  return (
    <section className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
      <p className="section-label text-brand-deep">{c.label}</p>
      <div className="mt-5 flex items-center gap-5">
        <span className="redondo flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden bg-night text-2xl font-bold text-brand">
          {perfil.foto_url ? <img src={perfil.foto_url} alt="" className="h-full w-full object-cover" /> : iniciais}
        </span>
        <div className="min-w-0">
          <h1 className="text-3xl font-bold tracking-[-0.04em] sm:text-4xl">{perfil.nome}</h1>
          {perfil.municipio && <p className="mt-1 text-sm text-ink/60">{perfil.municipio}, Luanda</p>}
          {perfil.whatsapp && <a href={`https://wa.me/${perfil.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="mt-1 inline-block text-sm font-semibold underline underline-offset-2">{c.whatsapp}</a>}
        </div>
      </div>
      {perfil.bio && <p className="mt-6 max-w-2xl text-base leading-relaxed text-ink/75">{perfil.bio}</p>}
      {perfil.projectos && (
        <div className="mt-10">
          <p className="section-label text-ink/55">{c.projectos}</p>
          {perfil.projectos.length === 0 ? (
            <p className="mt-3 text-sm text-ink/55">{c.semProjectos}</p>
          ) : (
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {perfil.projectos.map((p, i) => (
                <li key={i} className="border border-line bg-surface p-4">
                  <p className="font-semibold">{p.projecto}</p>
                  <p className="mt-1 text-xs text-ink/55">{p.area} · {p.municipio}</p>
                  {p.selo_tecnocrata && <p className="mt-2 inline-block bg-brand px-2 py-0.5 font-mono text-[10px] tracking-[0.08em] text-night uppercase">{c.selo}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}
