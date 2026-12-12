import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useIdioma } from '../../i18n/idioma.jsx'
import { esquecerPasse, guardarPasse, linkProjeto, partilharWhatsapp, passeGuardado, votos } from '../../lib/votos.js'

const T = {
  pt: {
    votar: 'Votar neste projecto',
    votarCurto: 'Votar',
    aVotar: 'A registar o voto…',
    votasteHoje: 'Votaste hoje',
    fechada: 'Votação fechada',
    confirmarTitulo: 'Confirma que és tu',
    confirmarTexto: 'Para que cada voto seja de uma pessoa real, enviamos-te um código. Só precisas de fazer isto uma vez — depois votas com um clique durante 30 dias.',
    email: 'Email',
    whatsapp: 'WhatsApp',
    emailPh: 'o-teu@email.com',
    whatsappPh: '9XX XXX XXX',
    enviar: 'Enviar código',
    aEnviar: 'A enviar…',
    codigoTitulo: 'Escreve o código',
    codigoTexto: (para) => `Enviámos um código de 6 dígitos para ${para}.`,
    confirmarVotar: 'Confirmar e votar',
    aConfirmar: 'A confirmar…',
    reenviar: 'Reenviar código',
    reenviarEm: (s) => `Reenviar em ${s}s`,
    mudarContacto: 'Usar outro contacto',
    sucessoTitulo: 'Voto registado!',
    sucessoTexto: (nome) => `Obrigado por apoiares “${nome}”. Podes voltar amanhã e votar outra vez.`,
    partilhar: 'Pedir votos no WhatsApp',
    copiar: 'Copiar link',
    copiado: 'Link copiado ✓',
    fechar: 'Fechar',
    privacidade: 'Usamos o contacto só para confirmar o voto. Não o mostramos a ninguém nem enviamos publicidade.',
    semCanal: 'A confirmação de votos ainda não está disponível. Volta mais tarde.',
    devCodigo: (c) => `(teste local) código: ${c}`,
    votadoPor: (c) => `A votar como ${c}`,
    trocar: 'Trocar',
  },
  en: {
    votar: 'Vote for this project',
    votarCurto: 'Vote',
    aVotar: 'Saving your vote…',
    votasteHoje: 'You voted today',
    fechada: 'Voting closed',
    confirmarTitulo: 'Confirm it’s you',
    confirmarTexto: 'To make sure every vote comes from a real person, we send you a code. You only do this once — then you vote with one click for 30 days.',
    email: 'Email',
    whatsapp: 'WhatsApp',
    emailPh: 'your@email.com',
    whatsappPh: '+244 9XX XXX XXX',
    enviar: 'Send code',
    aEnviar: 'Sending…',
    codigoTitulo: 'Enter the code',
    codigoTexto: (para) => `We sent a 6-digit code to ${para}.`,
    confirmarVotar: 'Confirm and vote',
    aConfirmar: 'Confirming…',
    reenviar: 'Resend code',
    reenviarEm: (s) => `Resend in ${s}s`,
    mudarContacto: 'Use another contact',
    sucessoTitulo: 'Vote saved!',
    sucessoTexto: (nome) => `Thanks for supporting “${nome}”. Come back tomorrow to vote again.`,
    partilhar: 'Ask for votes on WhatsApp',
    copiar: 'Copy link',
    copiado: 'Link copied ✓',
    fechar: 'Close',
    privacidade: 'We only use your contact to confirm the vote. We never show it or send ads.',
    semCanal: 'Vote confirmation is not available yet. Please come back later.',
    devCodigo: (c) => `(local test) code: ${c}`,
    votadoPor: (c) => `Voting as ${c}`,
    trocar: 'Change',
  },
}

function IconeVoto({ className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="m9 12 2 2 4-4" />
      <path d="M5 7c0-1.1.9-2 2-2h10a2 2 0 0 1 2 2v12H5V7Z" />
      <path d="M22 19H2" />
    </svg>
  )
}

function Modal({ aberto, onFechar, children, rotulo }) {
  useEffect(() => {
    if (!aberto) return undefined
    const esc = (e) => e.key === 'Escape' && onFechar()
    document.addEventListener('keydown', esc)
    const anterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = anterior }
  }, [aberto, onFechar])
  if (!aberto) return null
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-night/70 backdrop-blur-sm sm:items-center sm:p-6" onClick={onFechar}>
      <div role="dialog" aria-modal="true" aria-label={rotulo} onClick={(e) => e.stopPropagation()} className="voto-sobe relative w-full max-w-md border border-line bg-surface p-6 text-ink shadow-2xl sm:p-8">
        <button type="button" onClick={onFechar} aria-label="Fechar" className="absolute top-3 right-3 flex h-10 w-10 items-center justify-center text-ink/50 hover:text-ink">✕</button>
        {children}
      </div>
    </div>,
    document.body,
  )
}

// Botão de voto + fluxo de confirmação (contacto → código → voto → partilha).
export default function BotaoVotar({ projeto, votadoHoje, onVotado, canais = {}, aberta = true, tamanho = 'md', className = '' }) {
  const { lang } = useIdioma()
  const c = T[lang] || T.pt
  const [passo, setPasso] = useState(null) // null | contacto | codigo | sucesso
  const [canal, setCanal] = useState(canais.whatsapp && !canais.email ? 'whatsapp' : 'email')
  const [destino, setDestino] = useState('')
  const [codigo, setCodigo] = useState('')
  const [enviadoPara, setEnviadoPara] = useState('')
  const [codigoDev, setCodigoDev] = useState('')
  const [espera, setEspera] = useState(0)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const [copiado, setCopiado] = useState(false)
  const inputCodigo = useRef(null)
  const passe = passeGuardado()
  const algumCanal = canais.email || canais.whatsapp

  useEffect(() => {
    if (espera <= 0) return undefined
    const t = setTimeout(() => setEspera((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [espera])

  useEffect(() => { if (passo === 'codigo') inputCodigo.current?.focus() }, [passo])

  async function registarVoto() {
    setOcupado(true)
    setErro('')
    try {
      await votos.votar(projeto.id)
      onVotado?.(projeto.id)
      setPasso('sucesso')
    } catch (e) {
      if (e.dados?.precisaConfirmar) { esquecerPasse(); setPasso('contacto') }
      else if (e.dados?.jaVotou) { onVotado?.(projeto.id); setPasso(null) }
      else { setErro(e.message); if (!passo) setPasso('erro') }
    } finally {
      setOcupado(false)
    }
  }

  function clicar() {
    setErro('')
    if (passeGuardado()) registarVoto()
    else setPasso('contacto')
  }

  async function enviarCodigo(e) {
    e?.preventDefault()
    setOcupado(true)
    setErro('')
    try {
      const r = await votos.pedirCodigo(canal, destino)
      setEnviadoPara(r.enviadoPara)
      setCodigoDev(r.codigo_dev || '')
      setCodigo('')
      setEspera(30)
      setPasso('codigo')
    } catch (err) {
      setErro(err.message)
    } finally {
      setOcupado(false)
    }
  }

  async function confirmar(e) {
    e?.preventDefault()
    setOcupado(true)
    setErro('')
    try {
      const r = await votos.verificar(canal, destino, codigo)
      guardarPasse({ ...r, canal })
      await registarVoto()
    } catch (err) {
      setErro(err.message)
      setOcupado(false)
    }
  }

  const fechar = () => { setPasso(null); setErro('') }
  const grande = tamanho === 'lg'
  const base = `inline-flex items-center justify-center gap-2.5 font-mono font-medium tracking-[0.12em] uppercase transition-all ${grande ? 'min-h-14 px-7 text-xs' : 'min-h-11 px-5 text-[10px]'} ${className}`

  let botao
  if (!aberta) {
    botao = <span className={`${base} cursor-not-allowed border border-line text-ink/45`}>{c.fechada}</span>
  } else if (votadoHoje) {
    botao = (
      <span className={`${base} border border-ok/50 bg-ok/10 text-ok`} role="status">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="m5 12 5 5L20 7" /></svg>
        {c.votasteHoje}
      </span>
    )
  } else {
    botao = (
      <button type="button" onClick={clicar} disabled={ocupado} className={`${base} bg-brand text-night shadow-[4px_4px_0_0_var(--color-night)] hover:-translate-y-0.5 hover:shadow-[6px_6px_0_0_var(--color-night)] active:translate-y-0 active:shadow-none disabled:opacity-60 dark:shadow-[4px_4px_0_0_var(--color-ink)]`}>
        <IconeVoto className={grande ? 'h-5 w-5' : 'h-4 w-4'} />
        {ocupado && !passo ? c.aVotar : grande ? c.votar : c.votar}
      </button>
    )
  }

  return (
    <>
      {botao}
      {passe && aberta && !votadoHoje && grande && (
        <p className="mt-2 text-xs text-ink/50">
          {c.votadoPor(passe.contacto)} · <button type="button" className="underline underline-offset-2" onClick={() => { esquecerPasse(); setPasso('contacto') }}>{c.trocar}</button>
        </p>
      )}

      <Modal aberto={Boolean(passo)} onFechar={fechar} rotulo={projeto.nome}>
        <p className="section-label text-brand-deep">{projeto.nome}</p>

        {passo === 'erro' && <p role="alert" className="mt-6 text-sm text-red-700 dark:text-red-400">{erro}</p>}

        {passo === 'contacto' && (
          !algumCanal ? <p className="mt-6 text-sm text-ink/70">{c.semCanal}</p> : (
            <form onSubmit={enviarCodigo} className="mt-4">
              <h2 className="text-2xl font-bold tracking-[-0.03em]">{c.confirmarTitulo}</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink/65">{c.confirmarTexto}</p>
              {canais.email && canais.whatsapp && (
                <div className="mt-5 grid grid-cols-2 border border-line" role="radiogroup">
                  {['whatsapp', 'email'].map((k) => (
                    <button key={k} type="button" role="radio" aria-checked={canal === k} onClick={() => { setCanal(k); setDestino(''); setErro('') }} className={`min-h-11 font-mono text-[11px] tracking-[0.1em] uppercase transition-colors ${canal === k ? 'bg-night text-paper dark:bg-brand dark:text-night' : 'text-ink/60 hover:text-ink'}`}>
                      {c[k]}
                    </button>
                  ))}
                </div>
              )}
              <label className="mt-4 block">
                <span className="mb-1.5 block text-sm font-semibold text-ink/80">{c[canal]}</span>
                <input
                  type={canal === 'email' ? 'email' : 'tel'}
                  inputMode={canal === 'email' ? 'email' : 'tel'}
                  autoComplete={canal === 'email' ? 'email' : 'tel'}
                  required
                  autoFocus
                  value={destino}
                  onChange={(e) => setDestino(e.target.value)}
                  placeholder={canal === 'email' ? c.emailPh : c.whatsappPh}
                  className="w-full border border-line bg-paper px-4 py-3.5 text-base text-ink placeholder:text-ink/35 focus:border-ink focus:outline-none"
                />
              </label>
              {erro && <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">{erro}</p>}
              <button type="submit" disabled={ocupado || !destino.trim()} className="mt-5 flex min-h-12 w-full items-center justify-center bg-night font-mono text-[11px] tracking-[0.12em] text-paper uppercase transition-colors hover:bg-brand hover:text-night disabled:opacity-50 dark:bg-brand dark:text-night">
                {ocupado ? c.aEnviar : c.enviar}
              </button>
              <p className="mt-4 text-[11px] leading-relaxed text-ink/50">{c.privacidade}</p>
            </form>
          )
        )}

        {passo === 'codigo' && (
          <form onSubmit={confirmar} className="mt-4">
            <h2 className="text-2xl font-bold tracking-[-0.03em]">{c.codigoTitulo}</h2>
            <p className="mt-2 text-sm text-ink/65">{c.codigoTexto(enviadoPara)}</p>
            {codigoDev && <p className="mt-2 bg-brand/20 px-2 py-1 font-mono text-xs">{c.devCodigo(codigoDev)}</p>}
            <input
              ref={inputCodigo}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={6}
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))}
              aria-label={c.codigoTitulo}
              className="mt-5 w-full border-2 border-ink bg-paper px-4 py-4 text-center font-mono text-3xl tracking-[0.5em] text-ink focus:border-brand-deep focus:outline-none"
              placeholder="••••••"
            />
            {erro && <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">{erro}</p>}
            <button type="submit" disabled={ocupado || codigo.length !== 6} className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 bg-brand font-mono text-[11px] tracking-[0.12em] text-night uppercase transition-all hover:brightness-95 disabled:opacity-50">
              <IconeVoto /> {ocupado ? c.aConfirmar : c.confirmarVotar}
            </button>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
              <button type="button" onClick={() => { setPasso('contacto'); setErro('') }} className="text-ink/60 underline underline-offset-2 hover:text-ink">{c.mudarContacto}</button>
              <button type="button" disabled={espera > 0 || ocupado} onClick={enviarCodigo} className="text-ink/60 underline underline-offset-2 hover:text-ink disabled:no-underline disabled:opacity-50">
                {espera > 0 ? c.reenviarEm(espera) : c.reenviar}
              </button>
            </div>
          </form>
        )}

        {passo === 'sucesso' && (
          <div className="mt-4 text-center">
            <span className="voto-pop redondo mx-auto flex h-20 w-20 items-center justify-center bg-brand text-night">
              <svg viewBox="0 0 24 24" className="h-10 w-10" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><path d="m5 12 5 5L20 7" /></svg>
            </span>
            <h2 className="mt-5 text-2xl font-bold tracking-[-0.03em]">{c.sucessoTitulo}</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink/65">{c.sucessoTexto(projeto.nome)}</p>
            <a href={partilharWhatsapp(projeto.nome, projeto.slug, lang)} target="_blank" rel="noopener noreferrer" className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 bg-[#25D366] font-mono text-[11px] tracking-[0.12em] text-night uppercase hover:brightness-95">
              {c.partilhar}
            </a>
            <button
              type="button"
              onClick={async () => { try { await navigator.clipboard.writeText(linkProjeto(projeto.slug)); setCopiado(true); setTimeout(() => setCopiado(false), 2000) } catch { /* sem permissão */ } }}
              className="mt-2 flex min-h-11 w-full items-center justify-center border border-line font-mono text-[11px] tracking-[0.12em] uppercase hover:border-ink"
            >
              {copiado ? c.copiado : c.copiar}
            </button>
            <button type="button" onClick={fechar} className="mt-4 text-xs text-ink/55 underline underline-offset-2">{c.fechar}</button>
          </div>
        )}
      </Modal>
    </>
  )
}
