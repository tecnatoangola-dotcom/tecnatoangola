import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import MarkdownSimples from '../components/MarkdownSimples.jsx'
import VideoCaptura from '../components/tecnocrata/VideoCaptura.jsx'
import { useAuth } from '../lib/authContext.js'
import { uploadFile } from '../lib/candidaturas.js'
import { actualizarContadores, pedirApi } from '../lib/conta.js'
import { AREAS, CAMPOS, FOTO_MAX_MB, MUNICIPIOS, validarCampo } from '../lib/regrasCandidatura.js'
import { useSeo } from '../lib/seo.jsx'
import { track } from '../lib/track.js'
import { useIdioma } from '../i18n/idioma.jsx'

const T = {
  pt: {
    seo: 'Candidatar com a Tecnocrata',
    etiqueta: 'Agente de candidatura',
    titulo: 'Candidata-te a conversar com a ',
    intro: 'Tu contas a ideia, a Tecnocrata pergunta, organiza e submete — só com os dados que deres. Tudo fica guardado: podes fechar o navegador e voltar depois.',
    precisaConta: 'Entra na tua conta para começar',
    precisaContaTexto: 'Com conta, a Tecnocrata lembra-se de ti entre sessões, guarda o rascunho automaticamente e mostra o estado da candidatura no teu perfil.',
    entrar: 'Entrar',
    criarConta: 'Criar conta',
    preferirFormulario: 'Prefiro preencher o formulário',
    aCarregar: 'A preparar a Tecnocrata…',
    escreve: 'Escreve a tua mensagem…',
    enviar: 'Enviar',
    aPensar: 'A Tecnocrata está a escrever…',
    rascunho: 'Rascunho',
    conversa: 'Conversa',
    guardado: 'Guardado automaticamente',
    referencia: 'Referência reservada',
    emFalta: 'em falta',
    editar: 'Editar',
    guardar: 'Guardar',
    cancelar: 'Cancelar',
    vazio: '—',
    documentos: 'Documentos sugeridos',
    documentosNota: 'Com base na área escolhida. Só o vídeo e a foto são obrigatórios.',
    foto: 'Foto da equipa',
    fotoEscolher: 'Escolher foto',
    fotoEnviada: 'Foto enviada ✓',
    fotoTrocar: 'Trocar',
    fotoErroTipo: 'Escolhe uma imagem (JPG, PNG ou WebP).',
    fotoErroTamanho: `A foto passa de ${FOTO_MAX_MB} MB.`,
    consentimento: 'Autorizo o TECNATO a tratar os meus dados e o vídeo para efeitos de candidatura e divulgação da plataforma.',
    politica: 'Política de privacidade',
    submeter: 'Submeter candidatura',
    aSubmeter: 'A submeter…',
    faltam: (n) => `Faltam ${n} ${n === 1 ? 'passo' : 'passos'} para submeter`,
    pronto: 'Tudo pronto para submeter',
    recomecar: 'Começar nova candidatura',
    confirmarRecomecar: 'Abandonar este rascunho e começar outro?',
    pdfSim: 'Sim, quero o PDF',
    pdfNao: 'Não, obrigado',
    pdfAGerar: 'A gerar o PDF…',
    pdfDeNovo: 'Descarregar comprovativo (PDF)',
    verPerfil: 'Ver no meu perfil',
    selo: 'Selo Tecnocrata',
    seloTexto: 'As candidaturas feitas aqui levam o selo Tecnocrata.',
    naoInventa: 'A Tecnocrata não cria ideias: só organiza o que tu disseres.',
    lembrou: 'A Tecnocrata lembra-se de ti',
    sugestoes: ['Tenho um projecto e quero candidatar-me', 'Ainda não sei bem como explicar a minha ideia', 'Quero continuar o meu rascunho'],
  },
  en: {
    seo: 'Apply with Tecnocrata',
    etiqueta: 'Application agent',
    titulo: 'Apply by chatting with ',
    intro: 'You explain the idea, Tecnocrata asks, organises and submits — using only the data you give. Everything is saved: you can close the browser and come back later.',
    precisaConta: 'Sign in to start',
    precisaContaTexto: 'With an account, Tecnocrata remembers you between sessions, saves the draft automatically and shows the application status in your profile.',
    entrar: 'Sign in',
    criarConta: 'Create account',
    preferirFormulario: 'I prefer the form',
    aCarregar: 'Getting Tecnocrata ready…',
    escreve: 'Type your message…',
    enviar: 'Send',
    aPensar: 'Tecnocrata is typing…',
    rascunho: 'Draft',
    conversa: 'Chat',
    guardado: 'Saved automatically',
    referencia: 'Reserved reference',
    emFalta: 'missing',
    editar: 'Edit',
    guardar: 'Save',
    cancelar: 'Cancel',
    vazio: '—',
    documentos: 'Suggested documents',
    documentosNota: 'Based on the chosen field. Only the video and photo are required.',
    foto: 'Team photo',
    fotoEscolher: 'Choose photo',
    fotoEnviada: 'Photo uploaded ✓',
    fotoTrocar: 'Change',
    fotoErroTipo: 'Choose an image (JPG, PNG or WebP).',
    fotoErroTamanho: `The photo is over ${FOTO_MAX_MB} MB.`,
    consentimento: 'I authorise TECNATO to process my data and video for application purposes and promotion of the platform.',
    politica: 'Privacy policy',
    submeter: 'Submit application',
    aSubmeter: 'Submitting…',
    faltam: (n) => `${n} ${n === 1 ? 'step' : 'steps'} left before submitting`,
    pronto: 'Ready to submit',
    recomecar: 'Start a new application',
    confirmarRecomecar: 'Abandon this draft and start another?',
    pdfSim: 'Yes, I want the PDF',
    pdfNao: 'No, thanks',
    pdfAGerar: 'Generating PDF…',
    pdfDeNovo: 'Download receipt (PDF)',
    verPerfil: 'View in my profile',
    selo: 'Tecnocrata seal',
    seloTexto: 'Applications made here carry the Tecnocrata seal.',
    naoInventa: 'Tecnocrata does not create ideas: it only organises what you say.',
    lembrou: 'Tecnocrata remembers you',
    sugestoes: ['I have a project and want to apply', "I'm not sure how to explain my idea yet", 'I want to continue my draft'],
  },
}

const MAX_MSG = 3000

function Selo({ className = 'h-9 w-9' }) {
  return (
    <span className={`relative inline-flex shrink-0 items-center justify-center redondo bg-brand text-night ${className}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" className="h-1/2 w-1/2" fill="currentColor"><path d="M12 2l2.2 6.1L20 6l-3.4 5.3L22 14l-6.1.9L15 22l-3-5.6L9 22l-.9-7.1L2 14l5.4-2.7L4 6l5.8 2.1z" /></svg>
    </span>
  )
}

function Bolha({ m }) {
  if (m.papel === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] bg-ink px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap text-paper">{m.conteudo}</div>
      </div>
    )
  }
  return (
    <div className="flex gap-3">
      <Selo className="mt-0.5 h-8 w-8" />
      <div className="min-w-0 flex-1 text-[15px] leading-7 text-ink/90">
        <MarkdownSimples texto={m.conteudo} />
        {m.erro && <p className="mt-1 text-xs text-red-600">{m.erro}</p>}
      </div>
    </div>
  )
}

function Campo({ campo, valor, emFalta, onGuardar, c }) {
  const [editar, setEditar] = useState(false)
  const [rascunho, setRascunho] = useState(valor || '')
  const [erro, setErro] = useState('')
  const [busy, setBusy] = useState(false)
  const opcoes = campo.chave === 'area' ? AREAS : campo.chave === 'municipio' ? MUNICIPIOS : null

  async function guardar() {
    const { erro: e } = validarCampo(campo.chave, rascunho)
    if (e) return setErro(e)
    setBusy(true)
    setErro('')
    try {
      await onGuardar(campo.chave, rascunho)
      setEditar(false)
    } catch (err) {
      setErro(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="border-b border-line py-3 last:border-b-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 font-mono text-[10px] tracking-[0.12em] text-ink/50 uppercase">
            <span className={`h-1.5 w-1.5 ${emFalta ? 'bg-line' : 'bg-ok'}`} aria-hidden="true" />
            {campo.rotulo}
            {emFalta && !campo.opcional && <span className="text-brand-deep">· {c.emFalta}</span>}
          </p>
          {!editar && (
            <p className={`mt-1 text-sm break-words ${valor ? 'text-ink' : 'text-ink/35'} ${campo.chave === 'descricao' ? 'line-clamp-4 leading-relaxed' : ''}`}>
              {valor || c.vazio}
            </p>
          )}
        </div>
        {!editar && (
          <button type="button" onClick={() => { setRascunho(valor || ''); setEditar(true) }} className="shrink-0 font-mono text-[10px] tracking-[0.1em] text-ink/50 uppercase hover:text-ink">
            {c.editar}
          </button>
        )}
      </div>
      {editar && (
        <div className="mt-2 space-y-2">
          {opcoes ? (
            <select value={rascunho} onChange={(e) => setRascunho(e.target.value)} className="min-h-10 w-full border border-line bg-surface px-3 text-sm focus:border-ink focus:outline-none">
              <option value="">—</option>
              {opcoes.map((o) => <option key={o}>{o}</option>)}
            </select>
          ) : campo.chave === 'descricao' ? (
            <textarea rows={5} maxLength={800} value={rascunho} onChange={(e) => setRascunho(e.target.value)} className="w-full border border-line bg-surface px-3 py-2 text-sm focus:border-ink focus:outline-none" />
          ) : (
            <input value={rascunho} onChange={(e) => setRascunho(e.target.value)} className="min-h-10 w-full border border-line bg-surface px-3 text-sm focus:border-ink focus:outline-none" />
          )}
          {erro && <p className="text-xs text-red-600">{erro}</p>}
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={guardar} className="min-h-9 bg-ink px-4 text-xs font-semibold text-paper disabled:opacity-50">{busy ? '…' : c.guardar}</button>
            <button type="button" onClick={() => setEditar(false)} className="min-h-9 border border-line px-4 text-xs font-semibold">{c.cancelar}</button>
          </div>
        </div>
      )}
    </li>
  )
}

function FotoCaptura({ referencia, enviada, onEnviada, c }) {
  const ref = useRef(null)
  const [previa, setPrevia] = useState('')
  const [previaFalhou, setPreviaFalhou] = useState(false)
  const [progresso, setProgresso] = useState(null)
  const [erro, setErro] = useState('')

  async function escolher(f) {
    if (!f) return
    setErro('')
    if (!f.type.startsWith('image/')) return setErro(c.fotoErroTipo)
    if (f.size > FOTO_MAX_MB * 1024 * 1024) return setErro(c.fotoErroTamanho)
    if (previa) URL.revokeObjectURL(previa)
    setPreviaFalhou(false)
    setPrevia(URL.createObjectURL(f))
    setProgresso(0)
    try {
      const caminho = await uploadFile({ file: f, reference: referencia, onProgress: setProgresso })
      onEnviada(caminho)
    } catch (e) {
      setErro(e.message)
    } finally {
      setProgresso(null)
      if (ref.current) ref.current.value = ''
    }
  }

  return (
    <div className="border border-line bg-surface">
      <p className="section-label border-b border-line px-4 py-3 text-ink/60">{c.foto}</p>
      <div className="flex items-center gap-3 p-4">
        <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => escolher(e.target.files?.[0])} />
        {previa && !previaFalhou ? (
          <img src={previa} alt="" onError={() => setPreviaFalhou(true)} className="h-14 w-14 shrink-0 border border-line object-cover" />
        ) : enviada ? (
          <span className="flex h-14 w-14 shrink-0 items-center justify-center border border-ok/40 bg-ok/10 text-ok" aria-hidden="true">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="5" width="18" height="14" /><circle cx="9" cy="11" r="2" /><path d="m21 17-5-5-8 7" /></svg>
          </span>
        ) : (
          <span className="flex h-14 w-14 shrink-0 items-center justify-center border-2 border-dashed border-line text-ink/30">+</span>
        )}
        <div className="min-w-0 flex-1">
          {progresso !== null ? (
            <div className="h-1.5 bg-line"><div className="h-full bg-brand transition-[width] text-night" style={{ width: `${Math.max(4, progresso)}%` }} /></div>
          ) : enviada ? (
            <p className="text-sm font-semibold text-ok">{c.fotoEnviada}</p>
          ) : null}
          {erro && <p className="mt-1 text-xs text-red-600">{erro}</p>}
        </div>
        <button type="button" onClick={() => ref.current?.click()} disabled={progresso !== null} className="min-h-10 shrink-0 border border-line px-4 text-xs font-semibold hover:border-ink disabled:opacity-50">
          {enviada ? c.fotoTrocar : c.fotoEscolher}
        </button>
      </div>
    </div>
  )
}

export default function TecnocrataPage() {
  const { lang } = useIdioma()
  const c = T[lang]
  useSeo({ titulo: c.seo, caminho: '/tecnocrata', noindex: true, lang })
  const { user, loading } = useAuth()

  const [estado, setEstado] = useState(null)
  const [mensagens, setMensagens] = useState([])
  const [texto, setTexto] = useState('')
  const [aPensar, setAPensar] = useState(false)
  const [erroGeral, setErroGeral] = useState('')
  const [aba, setAba] = useState('conversa')
  const [videoPath, setVideoPath] = useState('')
  const [fotoPath, setFotoPath] = useState('')
  const [consentimento, setConsentimento] = useState(false)
  const [aSubmeter, setASubmeter] = useState(false)
  const [submetida, setSubmetida] = useState(null)
  const [pdf, setPdf] = useState('pergunta') // pergunta | a_gerar | feito | recusado
  const fimRef = useRef(null)
  const inputRef = useRef(null)

  const rascunho = estado?.rascunho
  const chaveLocal = rascunho ? `tecnato:tec:${rascunho.referencia}` : null

  const carregar = useCallback(async (accao) => {
    setErroGeral('')
    try {
      const r = accao === 'reiniciar'
        ? await pedirApi('/api/tecnocrata', { metodo: 'POST', corpo: { accao: 'reiniciar' } })
        : await pedirApi('/api/tecnocrata')
      setEstado(r)
      setMensagens(r.mensagens || [])
      setSubmetida(null)
      setPdf('pergunta')
    } catch (e) {
      setErroGeral(e.message)
    }
  }, [])

  useEffect(() => {
    if (user) carregar()
  }, [user, carregar])

  // Caminhos dos ficheiros já enviados ficam no browser (por referência)
  useEffect(() => {
    if (!chaveLocal) return
    try {
      const guardado = JSON.parse(localStorage.getItem(chaveLocal) || '{}')
      setVideoPath(guardado.videoPath || '')
      setFotoPath(guardado.fotoPath || '')
    } catch {
      /* ignorar */
    }
  }, [chaveLocal])

  useEffect(() => {
    if (!chaveLocal) return
    try { localStorage.setItem(chaveLocal, JSON.stringify({ videoPath, fotoPath })) } catch { /* ignorar */ }
  }, [chaveLocal, videoPath, fotoPath])

  useEffect(() => {
    fimRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [mensagens, aPensar, pdf])

  async function enviar(conteudo) {
    const msg = (typeof conteudo === 'string' ? conteudo : texto).trim()
    if (!msg || aPensar) return
    setTexto('')
    setMensagens((m) => [...m, { papel: 'user', conteudo: msg }])
    setAPensar(true)
    try {
      const r = await pedirApi('/api/tecnocrata', { metodo: 'POST', corpo: { accao: 'mensagem', mensagem: msg, anexos: { video: Boolean(videoPath), foto: Boolean(fotoPath), consentimento } } })
      setMensagens((m) => [...m, { papel: 'assistant', conteudo: r.resposta }])
      setEstado((e) => ({ ...e, rascunho: r.rascunho }))
      if (r.alterados?.length) actualizarContadores()
    } catch (e) {
      setMensagens((m) => [...m, { papel: 'assistant', conteudo: lang === 'en' ? 'I could not answer right now.' : 'Não consegui responder agora.', erro: e.message }])
    } finally {
      setAPensar(false)
      inputRef.current?.focus()
    }
  }

  async function guardarCampo(campo, valor) {
    const r = await pedirApi('/api/tecnocrata', { metodo: 'POST', corpo: { accao: 'campo', campo, valor } })
    setEstado((e) => ({ ...e, rascunho: r.rascunho }))
  }

  async function videoFalhou(motivo) {
    try {
      return await pedirApi('/api/tecnocrata', { metodo: 'POST', corpo: { accao: 'video_falhou', motivo } })
    } catch {
      return null
    }
  }

  async function submeter() {
    setASubmeter(true)
    setErroGeral('')
    try {
      const r = await pedirApi('/api/tecnocrata', { metodo: 'POST', corpo: { accao: 'submeter', videoPath, fotoPath, consentimento } })
      setSubmetida(r.candidatura)
      setMensagens((m) => [...m, { papel: 'assistant', conteudo: r.mensagem }])
      setAba('conversa')
      track('candidatura_plataforma', r.candidatura.municipio)
      try { localStorage.removeItem(chaveLocal) } catch { /* ignorar */ }
      actualizarContadores()
    } catch (e) {
      setErroGeral(e.message)
    } finally {
      setASubmeter(false)
    }
  }

  async function descarregarPdf() {
    setPdf('a_gerar')
    try {
      const { gerarComprovativo } = await import('../lib/comprovativo.js')
      await gerarComprovativo(submetida, { nome: estado?.nome, email: user?.email, lang })
      setPdf('feito')
    } catch (e) {
      setErroGeral(e.message)
      setPdf('pergunta')
    }
  }

  if (loading) return null

  // ── Sem sessão ──
  if (!user) {
    return (
      <section className="mx-auto max-w-3xl px-5 py-14 sm:px-8 sm:py-20">
        <div className="flex items-center gap-3"><Selo className="h-11 w-11" /><p className="section-label text-ink/55">{c.etiqueta}</p></div>
        <h1 className="mt-5 text-4xl leading-[0.95] font-semibold tracking-[-0.05em] sm:text-5xl">
          {c.titulo}<em className="editorial-serif font-normal">Tecnocrata</em>.
        </h1>
        <p className="mt-5 max-w-xl text-base leading-relaxed text-ink/70">{c.intro}</p>
        <div className="mt-8 border border-line bg-surface p-6">
          <p className="text-lg font-semibold">{c.precisaConta}</p>
          <p className="mt-2 text-sm leading-relaxed text-ink/65">{c.precisaContaTexto}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link to="/entrar?voltar=/tecnocrata" className="inline-flex min-h-12 items-center bg-ink px-6 text-sm font-semibold text-paper hover:bg-brand hover:text-night">{c.entrar}</Link>
            <Link to="/registar?voltar=/tecnocrata" className="inline-flex min-h-12 items-center border border-ink/25 px-6 text-sm font-semibold hover:border-ink">{c.criarConta}</Link>
            <Link to="/candidatura" className="inline-flex min-h-12 items-center px-3 text-sm font-semibold text-ink/60 underline underline-offset-2 hover:text-ink">{c.preferirFormulario}</Link>
          </div>
        </div>
        <p className="mt-5 flex items-center gap-2 text-xs text-ink/55"><Selo className="h-5 w-5" />{c.seloTexto} {c.naoInventa}</p>
      </section>
    )
  }

  if (!estado) {
    return (
      <section className="mx-auto max-w-3xl px-5 py-20 text-center sm:px-8">
        {erroGeral ? (
          <div className="border border-red-300 bg-red-500/10 p-6 text-sm" role="alert">
            <p>{erroGeral}</p>
            <div className="mt-4 flex justify-center gap-3">
              <button type="button" onClick={() => carregar()} className="min-h-11 bg-ink px-5 text-sm font-semibold text-paper">{lang === 'en' ? 'Try again' : 'Tentar de novo'}</button>
              <Link to="/candidatura" className="inline-flex min-h-11 items-center border border-line px-5 text-sm font-semibold">{c.preferirFormulario}</Link>
            </div>
          </div>
        ) : (
          <p className="font-mono text-xs tracking-[0.12em] text-ink/50 uppercase" role="status">{c.aCarregar}</p>
        )}
      </section>
    )
  }

  const emFalta = rascunho?.em_falta || []
  const passosEmFalta = emFalta.filter((k) => k !== 'email').length + (videoPath ? 0 : 1) + (fotoPath ? 0 : 1) + (consentimento ? 0 : 1)
  const podeSubmeter = passosEmFalta === 0 && !submetida
  const progressoTotal = Math.round(((CAMPOS.length - emFalta.length + (videoPath ? 1 : 0) + (fotoPath ? 1 : 0)) / (CAMPOS.length + 2)) * 100)

  const painel = (
    <div className="space-y-4">
      <div className="border border-line bg-surface">
        <div className="border-b border-line px-4 py-3">
          <div className="flex items-baseline justify-between gap-3">
            <p className="section-label text-ink/60">{c.rascunho}</p>
            <p className="font-mono text-[10px] text-ink/45">{c.guardado}</p>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <div className="h-2 flex-1 bg-line"><div className="h-full bg-brand transition-[width] duration-500 text-night" style={{ width: `${Math.max(3, progressoTotal)}%` }} /></div>
            <span className="font-mono text-xs font-semibold">{progressoTotal}%</span>
          </div>
          <p className="mt-2 font-mono text-[10px] tracking-[0.1em] text-ink/45 uppercase">{c.referencia}: <span className="text-ink">{rascunho.referencia}</span></p>
        </div>
        <ul className="px-4">
          {CAMPOS.map((campo) => (
            <Campo key={campo.chave} campo={campo} valor={rascunho.dados?.[campo.chave]} emFalta={emFalta.includes(campo.chave)} onGuardar={guardarCampo} c={c} />
          ))}
        </ul>
      </div>

      <div className="border border-line bg-paper p-4">
        <p className="section-label text-ink/60">{c.documentos}</p>
        <ul className="mt-2 space-y-1.5 text-sm text-ink/75">
          {(rascunho.documentos || []).map((d) => <li key={d} className="flex gap-2"><span className="mt-2 h-1 w-1 shrink-0 bg-brand text-night" aria-hidden="true" />{d}</li>)}
        </ul>
        <p className="mt-2 text-xs text-ink/50">{c.documentosNota}</p>
      </div>

      {!submetida && (
        <>
          <VideoCaptura referencia={rascunho.referencia} enviado={Boolean(videoPath)} onEnviado={(r) => setVideoPath(r?.caminho || '')} onFalha={videoFalhou} whatsapp={estado.whatsapp} />
          <FotoCaptura referencia={rascunho.referencia} enviada={Boolean(fotoPath)} onEnviada={setFotoPath} c={c} />
          <div className="border border-line bg-surface p-4">
            <label className="flex items-start gap-3 text-sm leading-relaxed text-ink/75">
              <input type="checkbox" checked={consentimento} onChange={(e) => setConsentimento(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand" />
              <span>{c.consentimento} <Link to="/politica-de-privacidade" className="font-semibold underline underline-offset-2">{c.politica}</Link>.</span>
            </label>
            <p className={`mt-4 font-mono text-[10px] tracking-[0.1em] uppercase ${podeSubmeter ? 'text-ok' : 'text-ink/50'}`}>{podeSubmeter ? c.pronto : c.faltam(passosEmFalta)}</p>
            <button type="button" onClick={submeter} disabled={!podeSubmeter || aSubmeter} className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 bg-ink px-6 text-sm font-semibold text-paper transition-colors hover:bg-brand hover:text-night disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-ink disabled:hover:text-paper">
              <Selo className="h-5 w-5" />
              {aSubmeter ? c.aSubmeter : c.submeter}
            </button>
          </div>
        </>
      )}

      <button type="button" onClick={() => window.confirm(c.confirmarRecomecar) && carregar('reiniciar')} className="w-full py-2 text-center font-mono text-[10px] tracking-[0.12em] text-ink/45 uppercase hover:text-ink">
        {c.recomecar}
      </button>
    </div>
  )

  return (
    <section className="mx-auto max-w-[1280px] px-4 py-6 sm:px-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3"><Selo className="h-10 w-10" /><p className="section-label text-ink/55">{c.etiqueta}</p></div>
          <h1 className="mt-3 text-3xl leading-[0.95] font-semibold tracking-[-0.05em] sm:text-4xl">
            {c.titulo}<em className="editorial-serif font-normal">Tecnocrata</em>.
          </h1>
        </div>
        {estado.memoria?.reconhecido && (
          <p className="flex items-center gap-2 border border-line bg-surface px-3 py-2 font-mono text-[10px] tracking-[0.1em] text-ink/60 uppercase">
            <span className="h-1.5 w-1.5 bg-ok" aria-hidden="true" />{c.lembrou}
          </p>
        )}
      </div>

      {/* Abas no telemóvel */}
      <div className="mt-5 grid grid-cols-2 border border-line bg-surface lg:hidden" role="tablist">
        {['conversa', 'rascunho'].map((id) => (
          <button key={id} type="button" role="tab" aria-selected={aba === id} onClick={() => setAba(id)} className={`min-h-11 font-mono text-[11px] tracking-[0.1em] uppercase ${aba === id ? 'bg-ink text-paper' : 'text-ink/60'}`}>
            {id === 'conversa' ? c.conversa : `${c.rascunho} · ${progressoTotal}%`}
          </button>
        ))}
      </div>

      {erroGeral && <p className="mt-4 border-l-2 border-red-500 bg-red-500/10 px-4 py-3 text-sm" role="alert">{erroGeral}</p>}

      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className={`${aba === 'conversa' ? 'flex' : 'hidden'} h-[calc(100dvh-16rem)] min-h-[440px] flex-col border border-line bg-surface lg:sticky lg:top-24 lg:flex lg:h-[calc(100dvh-14rem)]`}>
          <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6" aria-live="polite">
            {mensagens.map((m, i) => <Bolha key={i} m={m} />)}

            {mensagens.length <= 1 && !aPensar && (
              <div className="flex flex-wrap gap-2 pl-11">
                {c.sugestoes.map((s) => (
                  <button key={s} type="button" onClick={() => enviar(s)} className="border border-line px-3 py-2 text-left text-xs text-ink/75 transition-colors hover:border-ink hover:text-ink">{s}</button>
                ))}
              </div>
            )}

            {aPensar && (
              <div className="flex items-center gap-3 text-sm text-ink/55" role="status">
                <Selo className="h-8 w-8" />
                <span className="flex gap-1">{[0, 150, 300].map((d) => <span key={d} className="h-1.5 w-1.5 animate-bounce bg-ink/40" style={{ animationDelay: `${d}ms` }} />)}</span>
                <span className="sr-only">{c.aPensar}</span>
              </div>
            )}

            {submetida && (
              <div className="ml-11 border border-brand bg-brand/10 p-4">
                {pdf === 'pergunta' && (
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={descarregarPdf} className="min-h-11 bg-ink px-5 text-sm font-semibold text-paper hover:bg-brand hover:text-night">{c.pdfSim}</button>
                    <button type="button" onClick={() => setPdf('recusado')} className="min-h-11 border border-line px-5 text-sm font-semibold">{c.pdfNao}</button>
                  </div>
                )}
                {pdf === 'a_gerar' && <p className="text-sm" role="status">{c.pdfAGerar}</p>}
                {(pdf === 'feito' || pdf === 'recusado') && (
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={descarregarPdf} className="min-h-11 border border-ink/30 px-5 text-sm font-semibold hover:border-ink">{c.pdfDeNovo}</button>
                    <Link to="/perfil?aba=candidaturas" className="inline-flex min-h-11 items-center bg-ink px-5 text-sm font-semibold text-paper">{c.verPerfil}</Link>
                    <button type="button" onClick={() => carregar('reiniciar')} className="min-h-11 px-3 text-sm font-semibold underline underline-offset-2">{c.recomecar}</button>
                  </div>
                )}
              </div>
            )}
            <div ref={fimRef} />
          </div>

          {!submetida && (
            <form onSubmit={(e) => { e.preventDefault(); enviar() }} className="border-t border-line p-3">
              <div className="flex items-end gap-2">
                <textarea
                  ref={inputRef}
                  rows={1}
                  value={texto}
                  maxLength={MAX_MSG}
                  onChange={(e) => setTexto(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar() } }}
                  placeholder={c.escreve}
                  aria-label={c.escreve}
                  className="max-h-40 min-h-12 flex-1 resize-none border border-line bg-paper px-4 py-3 text-[15px] focus:border-ink focus:outline-none"
                />
                <button type="submit" disabled={!texto.trim() || aPensar} className="min-h-12 bg-ink px-5 font-mono text-[11px] tracking-[0.1em] text-paper uppercase transition-colors hover:bg-brand hover:text-night disabled:opacity-40">
                  {c.enviar}
                </button>
              </div>
              <p className="mt-2 px-1 text-[11px] text-ink/45">{c.naoInventa}</p>
            </form>
          )}
        </div>

        <aside className={`${aba === 'rascunho' ? 'block' : 'hidden'} lg:block`}>{painel}</aside>
      </div>
    </section>
  )
}
