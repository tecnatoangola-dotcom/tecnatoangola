import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/authContext.js'
import {
  FOTO_MAX_MB,
  MAX_DURATION_SECONDS,
  MAX_SIZE_MB,
  formatDuration,
  makeReference,
  readVideoDuration,
  saveCandidatura,
  uploadFile,
} from '../lib/candidaturas.js'
import { isSupabaseConfigured } from '../lib/supabase.js'
import { conta } from '../lib/conta.js'
import { comprimirVideo, podeComprimir } from '../lib/video.js'
import { fonteVideo, useConteudo } from '../lib/conteudo.js'
import { useSeo } from '../lib/seo.jsx'
import { track } from '../lib/track.js'
import { useIdioma } from '../i18n/idioma.jsx'

const T = {
  pt: {
    seoTitulo: 'Candidatura — apresente o teu projecto',
    seoDescricao:
      'Submete a tua candidatura em vídeo e fotografia ao TECNATO: gestão, administração, ciência, inovação, empreendedorismo e tecnologia. Sê visto e representa o teu município.',
    aValidar: 'A validar o vídeo…',
    aEnviarFoto: (progresso) => `A enviar a foto da equipa… ${progresso}%`,
    aEnviarVideo: (progresso) => `A enviar o vídeo para a nuvem… ${progresso}%`,
    aConcluir: 'A concluir a candidatura…',
    erroVideoTamanho: (tamanho, limite) =>
      `O vídeo tem ${tamanho}. O limite é ${limite} MB.`,
    erroVideoDuracao: (duracao, limite) =>
      `O vídeo tem ${duracao}. O limite é ${limite}.`,
    erroFotoFormato: 'O ficheiro tem de ser uma imagem (JPG, PNG ou WebP).',
    erroFotoTamanho: (tamanho, limite) => `A foto tem ${tamanho}. O limite é ${limite} MB.`,
    erroEquipa: 'Indica o nome da equipa.',
    erroProjecto: 'Indica o nome do projecto.',
    erroMunicipio: 'Escolhe o município que representas.',
    erroArea: 'Escolhe a área do projecto.',
    erroWhatsapp: 'Indica um WhatsApp válido.',
    erroEmail: 'Email inválido.',
    erroDescricao: 'Descreve o projecto com pelo menos 40 caracteres.',
    erroVideoFalta: (limite) => `Selecciona o vídeo da candidatura (até ${limite}).`,
    erroFotoFalta: 'Adiciona uma foto da equipa (obrigatória).',
    erroConsentimento: 'É preciso autorizar o tratamento dos dados.',
    erroEnvio: 'O envio falhou. Tenta novamente.',
    sucessoTitulo: 'Envio bem-sucedido!',
    sucessoTexto:
      'O vídeo e a foto da equipa foram guardados na nossa nuvem em segurança. A equipa do TECNATO vai analisar a candidatura.',
    referencia: 'Referência',
    estadoActual: 'Estado actual: em verificação',
    copiado: 'Copiado ✓',
    copiarReferencia: 'Copiar referência',
    verCandidaturaPerfil: 'Ver a minha candidatura no perfil',
    voltarInicio: 'Voltar ao início',
    enviarOutra: 'Enviar outra candidatura',
    inicio: '← Início',
    etiqueta: 'Candidatura · Vídeo',
    titulo1: 'Apresenta a tua equipa e o teu ',
    destaque: 'projecto',
    titulo2: '.',
    intro: (minutos) =>
      `Preenche o formulário e junta o vídeo (até ${minutos} min) e a foto da equipa. No fim recebes um código de referência.`,
    videoTitulo: 'Vídeo TECNATO',
    etiquetaVideo: 'Mostra quem és',
    silenciar: 'Silenciar',
    ligarSom: 'Ligar som',
    legendaVideo: 'O próximo vídeo a ser visto pode ser o teu.',
    equipaLabel: 'Nome da equipa *',
    equipaPlaceholder: 'Ex.: Equipa KixiCasa',
    projectoLabel: 'Nome do projecto *',
    projectoPlaceholder: 'Ex.: KixiCasa',
    municipioLabel: 'Município de Luanda *',
    municipioPlaceholder: 'Selecciona o município',
    areaLabel: 'Área do projecto *',
    areaPlaceholder: 'Selecciona a área',
    whatsappLabel: 'WhatsApp *',
    emailLabel: 'Email (opcional)',
    emailPlaceholder: 'equipa@email.com',
    descricaoLabel: 'O que o projecto pretende fazer? *',
    descricaoPlaceholder:
      'Explica o problema que procuras resolver, a solução proposta e o impacto que queres gerar.',
    videoLabel: 'Vídeo da candidatura *',
    trocarVideo: 'Trocar vídeo',
    escolherVideo: 'Toque para escolher o vídeo',
    videoAjuda: (minutos, megas) => `MP4, MOV ou WebM · até ${minutos} min · ${megas} MB`,
    pronto: 'Pronto ✓',
    fotoLabel: 'Foto da equipa *',
    trocarFoto: 'Trocar foto',
    escolherFoto: 'Toque para escolher a foto da equipa',
    fotoAjuda: (megas) => `JPG, PNG ou WebP · até ${megas} MB`,
    fotoAlt: 'Pré-visualização da foto da equipa',
    consentimento:
      'Autorizo a organização do TECNATO a tratar os meus dados e o vídeo para efeitos de candidatura e divulgação da plataforma. *',
    consentimentoNota1: 'Ao autorizar, reconheço os termos da ',
    consentimentoNotaLink: 'Política de privacidade e protecção de projectos',
    consentimentoNota2: '.',
    enviar: 'Enviar candidatura',
    aEnviar: 'A enviar…',
    rodape1: 'Ao enviar, fica associada à tua conta para acompanhares o estado no ',
    rodapeLink: 'perfil',
    rodape2: '. O envio não significa selecção automática.',
    aComprimir: (p) => `O vídeo passa do limite — a comprimir automaticamente… ${p}%`,
    tecnocrataTitulo: 'Preferes ajuda para preencher?',
    tecnocrataTexto: 'A Tecnocrata conversa contigo, organiza os dados e submete a candidatura com o selo Tecnocrata. A ideia continua a ser tua.',
    tecnocrataBotao: 'Candidatar com a Tecnocrata',
    // Só para apresentação: o valor guardado em cada opção continua em português.
    areas: [
      'Gestão e Administração',
      'Ciência e Investigação',
      'Tecnologia e Inovação',
      'Empreendedorismo e Negócios',
      'Impacto Social e Comunitário',
      'Invenções e Criações Próprias',
      'Outra área',
    ],
  },
  en: {
    seoTitulo: 'Application — present your project',
    seoDescricao:
      'Submit your application by video and photo to TECNATO: management, administration, science, innovation, entrepreneurship and technology. Be seen and represent your municipality.',
    aValidar: 'Validating the video…',
    aEnviarFoto: (progresso) => `Uploading the team photo… ${progresso}%`,
    aEnviarVideo: (progresso) => `Uploading the video to the cloud… ${progresso}%`,
    aConcluir: 'Finishing your application…',
    erroVideoTamanho: (tamanho, limite) =>
      `The video is ${tamanho}. The limit is ${limite} MB.`,
    erroVideoDuracao: (duracao, limite) =>
      `The video is ${duracao} long. The limit is ${limite}.`,
    erroFotoFormato: 'The file must be an image (JPG, PNG or WebP).',
    erroFotoTamanho: (tamanho, limite) => `The photo is ${tamanho}. The limit is ${limite} MB.`,
    erroEquipa: 'Enter the team name.',
    erroProjecto: 'Enter the project name.',
    erroMunicipio: 'Choose the municipality you represent.',
    erroArea: 'Choose the project field.',
    erroWhatsapp: 'Enter a valid WhatsApp number.',
    erroEmail: 'Invalid email.',
    erroDescricao: 'Describe the project in at least 40 characters.',
    erroVideoFalta: (limite) => `Select the application video (up to ${limite}).`,
    erroFotoFalta: 'Add a team photo (required).',
    erroConsentimento: 'You must authorise the processing of your data.',
    erroEnvio: 'The upload failed. Try again.',
    sucessoTitulo: 'Successfully sent!',
    sucessoTexto:
      'The video and the team photo have been stored securely in our cloud. The TECNATO team will review the application.',
    referencia: 'Reference',
    estadoActual: 'Current status: under review',
    copiado: 'Copied ✓',
    copiarReferencia: 'Copy reference',
    verCandidaturaPerfil: 'View my application in my profile',
    voltarInicio: 'Back to home',
    enviarOutra: 'Send another application',
    inicio: '← Home',
    etiqueta: 'Application · Video',
    titulo1: 'Present your team and your ',
    destaque: 'project',
    titulo2: '.',
    intro: (minutos) =>
      `Fill in the form and add the video (up to ${minutos} min) and the team photo. At the end you get a reference code.`,
    videoTitulo: 'TECNATO video',
    etiquetaVideo: 'Show who you are',
    silenciar: 'Mute',
    ligarSom: 'Turn on sound',
    legendaVideo: 'The next video to be watched could be yours.',
    equipaLabel: 'Team name *',
    equipaPlaceholder: 'e.g. Team KixiCasa',
    projectoLabel: 'Project name *',
    projectoPlaceholder: 'e.g. KixiCasa',
    municipioLabel: 'Luanda municipality *',
    municipioPlaceholder: 'Select a municipality',
    areaLabel: 'Project field *',
    areaPlaceholder: 'Select a field',
    whatsappLabel: 'WhatsApp *',
    emailLabel: 'Email (optional)',
    emailPlaceholder: 'team@email.com',
    descricaoLabel: 'What is the project meant to do? *',
    descricaoPlaceholder:
      'Explain the problem you want to solve, the proposed solution and the impact you want to create.',
    videoLabel: 'Application video *',
    trocarVideo: 'Change video',
    escolherVideo: 'Tap to choose the video',
    videoAjuda: (minutos, megas) => `MP4, MOV or WebM · up to ${minutos} min · ${megas} MB`,
    pronto: 'Ready ✓',
    fotoLabel: 'Team photo *',
    trocarFoto: 'Change photo',
    escolherFoto: 'Tap to choose the team photo',
    fotoAjuda: (megas) => `JPG, PNG or WebP · up to ${megas} MB`,
    fotoAlt: 'Team photo preview',
    consentimento:
      'I authorise the TECNATO organisation to process my data and the video for application purposes and promotion of the platform. *',
    consentimentoNota1: 'By authorising, I acknowledge the terms of the ',
    consentimentoNotaLink: 'Privacy and project protection policy',
    consentimentoNota2: '.',
    enviar: 'Send application',
    aEnviar: 'Sending…',
    rodape1: 'When you submit, it is linked to your account so you can follow its status in your ',
    rodapeLink: 'profile',
    rodape2: '. Submitting does not mean automatic selection.',
    aComprimir: (p) => `The video is over the limit — compressing automatically… ${p}%`,
    tecnocrataTitulo: 'Would you like help filling it in?',
    tecnocrataTexto: 'Tecnocrata chats with you, organises the data and submits the application with the Tecnocrata seal. The idea is still yours.',
    tecnocrataBotao: 'Apply with Tecnocrata',
    areas: [
      'Management and Administration',
      'Science and Research',
      'Technology and Innovation',
      'Entrepreneurship and Business',
      'Social and Community Impact',
      'Inventions and Own Creations',
      'Other field',
    ],
  },
}

const MUNICIPIOS = [
  'Belas',
  'Cacuaco',
  'Camama',
  'Cazenga',
  'Hoji ya Henda',
  'Ingombotas',
  'Kilamba',
  'Kilamba Kiaxi',
  'Maianga',
  'Mulenvos',
  'Mussulo',
  'Rangel',
  'Samba',
  'Sambizanga',
  'Talatona',
  'Viana',
]

const AREAS = [
  'Gestão e Administração',
  'Ciência e Investigação',
  'Tecnologia e Inovação',
  'Empreendedorismo e Negócios',
  'Impacto Social e Comunitário',
  'Invenções e Criações Próprias',
  'Outra área',
]

const EMPTY_FORM = {
  equipa: '',
  projecto: '',
  municipio: '',
  area: '',
  whatsapp: '',
  email: '',
  descricao: '',
  consent: false,
}

const FIELD_CLASS =
  'w-full rounded-xl border border-line bg-surface px-4 py-3.5 text-base text-ink placeholder:text-ink/35 focus:border-ink focus:outline-none'

const LABEL_CLASS = 'mb-1.5 block text-sm font-semibold text-ink/80'

function formatSize(bytes) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function CandidaturaPage() {
  const { lang } = useIdioma()
  const c = T[lang]

  useSeo({
    titulo: c.seoTitulo,
    descricao: c.seoDescricao,
    caminho: '/candidatura',
  })

  const { user } = useAuth()
  const conteudo = useConteudo()
  const [somLigado, setSomLigado] = useState(false)
  const figureVideoRef = useRef(null)
  const navigate = useNavigate()
  const [form, setForm] = useState(EMPTY_FORM)
  const [video, setVideo] = useState(null)
  const [videoDuration, setVideoDuration] = useState(null)
  const [photo, setPhoto] = useState(null)
  const [photoUrl, setPhotoUrl] = useState('')
  const [errors, setErrors] = useState({})
  const [phase, setPhase] = useState('idle')
  const [progress, setProgress] = useState(0)
  const [uploadTarget, setUploadTarget] = useState('video')
  const [submitError, setSubmitError] = useState('')
  const [reference, setReference] = useState('')
  const [copied, setCopied] = useState(false)

  function alternarSom() {
    const ligar = !somLigado
    const caixa = figureVideoRef.current
    const fonte = fonteVideo(conteudo.candidatura.videoUrl)
    const iframe = caixa?.querySelector('iframe')
    const videoNat = caixa?.querySelector('video')
    if (iframe && fonte?.src.includes('youtube.com')) {
      const cmd = (func, args = []) =>
        iframe.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), '*')
      if (ligar) {
        cmd('unMute')
        cmd('setVolume', [100])
        cmd('playVideo')
      } else {
        cmd('mute')
      }
    } else if (iframe && fonte?.src.includes('vimeo.com')) {
      iframe.contentWindow?.postMessage(
        JSON.stringify({ method: 'setVolume', value: ligar ? 1 : 0 }),
        '*',
      )
    } else if (videoNat) {
      videoNat.muted = !ligar
      if (ligar) videoNat.play().catch(() => {})
    }
    setSomLigado(ligar)
  }
  const fileInputRef = useRef(null)
  const photoInputRef = useRef(null)

  const busy = phase === 'compressing' || phase === 'validating' || phase === 'uploading' || phase === 'saving'

  const phaseLabel = useMemo(() => {
    if (phase === 'compressing') return c.aComprimir(progress)
    if (phase === 'validating') return c.aValidar
    if (phase === 'uploading')
      return uploadTarget === 'foto' ? c.aEnviarFoto(progress) : c.aEnviarVideo(progress)
    if (phase === 'saving') return c.aConcluir
    return ''
  }, [c, phase, progress, uploadTarget])

  function setValue(name, value) {
    setForm((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: undefined }))
  }

  async function handleFile(ficheiro) {
    let file = ficheiro
    setSubmitError('')
    setErrors((current) => ({ ...current, video: undefined }))

    if (!file) {
      setVideo(null)
      setVideoDuration(null)
      return
    }

    if (file.size > MAX_SIZE_MB * 1024 * 1024 && podeComprimir()) {
      // Compressão automática antes de validar (volta a codificar com bitrate menor)
      try {
        setPhase('compressing')
        setProgress(0)
        file = await comprimirVideo(file, { onProgresso: setProgress })
      } catch (error) {
        setErrors((current) => ({ ...current, video: error.message }))
      } finally {
        setPhase('idle')
        setProgress(0)
      }
    }

    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      setVideo(null)
      setVideoDuration(null)
      setErrors((current) => ({
        ...current,
        video: c.erroVideoTamanho(formatSize(file.size), MAX_SIZE_MB),
      }))
      return
    }

    try {
      const duration = await readVideoDuration(file)
      if (duration > MAX_DURATION_SECONDS) {
        setVideo(null)
        setVideoDuration(null)
        setErrors((current) => ({
          ...current,
          video: c.erroVideoDuracao(
            formatDuration(duration),
            formatDuration(MAX_DURATION_SECONDS),
          ),
        }))
        return
      }
      setVideo(file)
      setVideoDuration(duration)
      setErrors((current) => ({ ...current, video: undefined }))
    } catch (error) {
      setErrors((current) => ({ ...current, video: error.message }))
    }
  }

  async function handlePhoto(file) {
    setSubmitError('')
    setErrors((current) => ({ ...current, photo: undefined }))

    if (!file) {
      if (photoUrl) URL.revokeObjectURL(photoUrl)
      setPhoto(null)
      setPhotoUrl('')
      return
    }

    if (!file.type.startsWith('image/')) {
      setPhoto(null)
      setPhotoUrl('')
      setErrors((current) => ({ ...current, photo: c.erroFotoFormato }))
      return
    }

    if (file.size > FOTO_MAX_MB * 1024 * 1024) {
      setPhoto(null)
      setPhotoUrl('')
      setErrors((current) => ({
        ...current,
        photo: c.erroFotoTamanho(formatSize(file.size), FOTO_MAX_MB),
      }))
      return
    }

    if (photoUrl) URL.revokeObjectURL(photoUrl)
    setPhoto(file)
    setPhotoUrl(URL.createObjectURL(file))
  }

  function validate() {
    const next = {}

    if (form.equipa.trim().length < 2) next.equipa = c.erroEquipa
    if (form.projecto.trim().length < 2) next.projecto = c.erroProjecto
    if (!form.municipio) next.municipio = c.erroMunicipio
    if (!form.area) next.area = c.erroArea
    if (form.whatsapp.replace(/\D/g, '').length < 9) next.whatsapp = c.erroWhatsapp
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) next.email = c.erroEmail
    if (form.descricao.trim().length < 40) next.descricao = c.erroDescricao
    if (!video) next.video = c.erroVideoFalta(formatDuration(MAX_DURATION_SECONDS))
    if (!photo) next.photo = c.erroFotoFalta
    if (!form.consent) next.consent = c.erroConsentimento

    setErrors(next)
    return Object.keys(next).length === 0
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitError('')

    if (!validate()) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }

    const ref = makeReference()

    try {
      setPhase('validating')
      setUploadTarget('video')
      const videoPath = await uploadFile({
        file: video,
        reference: ref,
        onProgress: (value) => {
          setPhase('uploading')
          setUploadTarget('video')
          setProgress(value)
        },
      })

      setUploadTarget('foto')
      const fotoPath = await uploadFile({
        file: photo,
        reference: ref,
        onProgress: (value) => {
          setPhase('uploading')
          setUploadTarget('foto')
          setProgress(value)
        },
      })

      setPhase('saving')
      await saveCandidatura({
        reference: ref,
        videoPath,
        fotoPath,
        form,
        userId: user?.id,
      })

      // Histórico + aviso ao admin (melhor esforço — não bloqueia o sucesso)
      conta.candidaturaRegistada(ref).catch(() => {})
      setReference(ref)
      setPhase('done')
      track('candidatura_plataforma', form.municipio)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (error) {
      setPhase('idle')
      setProgress(0)
      setSubmitError(error.message || c.erroEnvio)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  function reset() {
    setForm(EMPTY_FORM)
    setVideo(null)
    setVideoDuration(null)
    if (photoUrl) URL.revokeObjectURL(photoUrl)
    setPhoto(null)
    setPhotoUrl('')
    setErrors({})
    setPhase('idle')
    setProgress(0)
    setUploadTarget('video')
    setSubmitError('')
    setReference('')
    setCopied(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
    if (photoInputRef.current) photoInputRef.current.value = ''
  }

  async function copyReference() {
    try {
      await navigator.clipboard.writeText(reference)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard indisponível */
    }
  }

  if (phase === 'done') {
    return (
      <section className="mx-auto max-w-2xl px-5 py-14 sm:px-8 sm:py-24">
        <div
          role="status"
          className="rounded-2xl border border-green-300 bg-green-500/10 p-6 text-center sm:p-8"
        >
          <p className="flex items-center justify-center gap-2 text-lg font-semibold text-green-900">
            <span aria-hidden="true">✓</span> {c.sucessoTitulo}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-green-900/80">{c.sucessoTexto}</p>
        </div>

        <div className="mt-6 rounded-2xl border border-line bg-surface p-6 text-center">
          <p className="text-xs tracking-widest text-ink/50 uppercase">{c.referencia}</p>
          <p className="mt-2 font-display text-3xl font-bold tracking-widest">{reference}</p>
          <p className="mt-2 text-sm text-ink/60">{c.estadoActual}</p>
          <button
            type="button"
            onClick={copyReference}
            className="mt-4 min-h-11 rounded-full border border-ink/20 px-5 py-2.5 text-sm font-semibold transition-colors hover:border-ink"
          >
            {copied ? c.copiado : c.copiarReferencia}
          </button>
        </div>

        <div className="mt-8 flex flex-col gap-3">
          {user && (
            <Link
              to="/perfil"
              className="flex min-h-12 items-center justify-center rounded-full bg-ink px-6 py-3.5 text-sm font-semibold text-paper"
            >
              {c.verCandidaturaPerfil}
            </Link>
          )}
          <Link
            to="/"
            className={`flex min-h-12 items-center justify-center rounded-full px-6 py-3.5 text-sm font-semibold ${
              user ? 'border border-ink/25' : 'bg-ink text-paper'
            }`}
          >
            {c.voltarInicio}
          </Link>
          <button
            type="button"
            onClick={reset}
            className="flex min-h-12 items-center justify-center rounded-full border border-ink/25 px-6 py-3.5 text-sm font-semibold"
          >
            {c.enviarOutra}
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-16">
      <Link to="/" className="text-sm font-semibold text-ink/60 hover:text-ink">
        {c.inicio}
      </Link>

      <div className="mt-8 grid gap-8 lg:grid-cols-2 lg:gap-x-16 lg:gap-y-8">
        <div>
          <p className="section-label text-ink/55">{c.etiqueta}</p>
          <h1 className="mt-5 text-4xl leading-[0.92] font-semibold tracking-[-0.055em] sm:text-5xl">
            {c.titulo1}
            <em className="editorial-serif font-normal tracking-[-0.04em]">{c.destaque}</em>
            {c.titulo2}
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-ink/70">
            {c.intro(MAX_DURATION_SECONDS / 60)}
          </p>
        </div>

        {/* No telemóvel o vídeo promocional vem depois do formulário */}
        <div className="order-last lg:order-none">
          {(() => {
            const videoCandidatura = fonteVideo(conteudo.candidatura.videoUrl)
            if (!videoCandidatura) return null
            return (
              <figure ref={figureVideoRef} className="relative overflow-hidden border border-line bg-ink">
                {videoCandidatura.tipo === 'iframe' ? (
                  <iframe
                    src={videoCandidatura.src}
                    title={c.videoTitulo}
                    className="aspect-video w-full"
                    allow="autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <video
                    src={videoCandidatura.src}
                    autoPlay
                    muted
                    loop
                    playsInline
                    className="aspect-video w-full object-cover"
                  />
                )}
                <p className="absolute top-4 left-4 bg-brand px-3 py-2 font-mono text-[10px] tracking-[0.14em] uppercase text-night">
                  {c.etiquetaVideo}
                </p>
                <button
                  type="button"
                  onClick={alternarSom}
                  className="absolute top-4 right-4 bg-night/85 px-3 py-2 font-mono text-[10px] tracking-[0.14em] text-white uppercase backdrop-blur-sm transition-colors hover:bg-brand hover:text-night"
                >
                  {somLigado ? c.silenciar : c.ligarSom}
                </button>
                <figcaption className="absolute right-4 bottom-4 max-w-52 text-right font-mono text-[10px] leading-relaxed tracking-[0.1em] uppercase text-white/85">
                  {c.legendaVideo}
                </figcaption>
              </figure>
            )
          })()}
        </div>

        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
      <Link
        to="/tecnocrata"
        className="group mb-5 flex items-center gap-4 border border-brand bg-brand/10 p-4 transition-colors hover:bg-brand/20"
      >
        <span className="redondo flex h-10 w-10 shrink-0 items-center justify-center bg-brand text-night" aria-hidden="true">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor"><path d="M12 2l2.2 6.1L20 6l-3.4 5.3L22 14l-6.1.9L15 22l-3-5.6L9 22l-.9-7.1L2 14l5.4-2.7L4 6l5.8 2.1z" /></svg>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{c.tecnocrataTitulo}</span>
          <span className="mt-0.5 block text-xs leading-relaxed text-ink/65">{c.tecnocrataTexto}</span>
        </span>
        <span className="hidden shrink-0 font-mono text-[10px] tracking-[0.1em] uppercase sm:block">{c.tecnocrataBotao} →</span>
      </Link>
      {submitError && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-red-300 bg-red-500/10 px-4 py-3.5 text-sm text-red-700 dark:text-red-300"
        >
          {submitError}
        </div>
      )}

        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-2xl border border-line bg-surface p-5 sm:p-7"
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-1">
              <label className={LABEL_CLASS} htmlFor="equipa">
                {c.equipaLabel}
              </label>
              <input
                id="equipa"
                className={FIELD_CLASS}
                value={form.equipa}
                onChange={(event) => setValue('equipa', event.target.value)}
                placeholder={c.equipaPlaceholder}
                autoComplete="organization"
              />
              {errors.equipa && <p className="mt-1.5 text-xs text-red-600">{errors.equipa}</p>}
            </div>

            <div className="sm:col-span-1">
              <label className={LABEL_CLASS} htmlFor="projecto">
                {c.projectoLabel}
              </label>
              <input
                id="projecto"
                className={FIELD_CLASS}
                value={form.projecto}
                onChange={(event) => setValue('projecto', event.target.value)}
                placeholder={c.projectoPlaceholder}
              />
              {errors.projecto && <p className="mt-1.5 text-xs text-red-600">{errors.projecto}</p>}
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="municipio">
                {c.municipioLabel}
              </label>
              <select
                id="municipio"
                className={FIELD_CLASS}
                value={form.municipio}
                onChange={(event) => setValue('municipio', event.target.value)}
              >
                <option value="">{c.municipioPlaceholder}</option>
                {MUNICIPIOS.map((municipio) => (
                  <option key={municipio} value={municipio}>
                    {municipio}
                  </option>
                ))}
              </select>
              {errors.municipio && <p className="mt-1.5 text-xs text-red-600">{errors.municipio}</p>}
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="area">
                {c.areaLabel}
              </label>
              <select
                id="area"
                className={FIELD_CLASS}
                value={form.area}
                onChange={(event) => setValue('area', event.target.value)}
              >
                <option value="">{c.areaPlaceholder}</option>
                {AREAS.map((area, index) => (
                  <option key={area} value={area}>
                    {c.areas[index]}
                  </option>
                ))}
              </select>
              {errors.area && <p className="mt-1.5 text-xs text-red-600">{errors.area}</p>}
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="whatsapp">
                {c.whatsappLabel}
              </label>
              <input
                id="whatsapp"
                type="tel"
                inputMode="tel"
                className={FIELD_CLASS}
                value={form.whatsapp}
                onChange={(event) => setValue('whatsapp', event.target.value)}
                placeholder="+244 900 000 000"
                autoComplete="tel"
              />
              {errors.whatsapp && <p className="mt-1.5 text-xs text-red-600">{errors.whatsapp}</p>}
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="email">
                {c.emailLabel}
              </label>
              <input
                id="email"
                type="email"
                inputMode="email"
                className={FIELD_CLASS}
                value={form.email}
                onChange={(event) => setValue('email', event.target.value)}
                placeholder={c.emailPlaceholder}
                autoComplete="email"
              />
              {errors.email && <p className="mt-1.5 text-xs text-red-600">{errors.email}</p>}
            </div>

            <div className="sm:col-span-2">
              <label className={LABEL_CLASS} htmlFor="descricao">
                {c.descricaoLabel}
              </label>
              <textarea
                id="descricao"
                rows={5}
                maxLength={800}
                className={`${FIELD_CLASS} resize-y`}
                value={form.descricao}
                onChange={(event) => setValue('descricao', event.target.value)}
                placeholder={c.descricaoPlaceholder}
              />
              <div className="mt-1.5 flex items-baseline justify-between gap-3">
                {errors.descricao ? (
                  <p className="text-xs text-red-600">{errors.descricao}</p>
                ) : (
                  <span />
                )}
                <span className="text-xs text-ink/40">{form.descricao.length}/800</span>
              </div>
            </div>

            <div className="sm:col-span-2">
              <span className={LABEL_CLASS}>{c.videoLabel}</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*"
                className="sr-only"
                onChange={(event) => handleFile(event.target.files?.[0] || null)}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-24 w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line bg-paper px-4 py-6 text-center transition-colors hover:border-ink/40"
              >
                <span className="text-sm font-semibold">
                  {video ? c.trocarVideo : c.escolherVideo}
                </span>
                <span className="text-xs text-ink/50">
                  {c.videoAjuda(MAX_DURATION_SECONDS / 60, MAX_SIZE_MB)}
                </span>
              </button>

              {video && (
                <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-line bg-paper px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{video.name}</p>
                    <p className="text-xs text-ink/55">
                      {formatSize(video.size)} · {formatDuration(videoDuration)}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">
                    {c.pronto}
                  </span>
                </div>
              )}

              {errors.video && <p className="mt-1.5 text-xs text-red-600">{errors.video}</p>}
            </div>

            <div className="sm:col-span-2">
              <span className={LABEL_CLASS}>{c.fotoLabel}</span>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(event) => handlePhoto(event.target.files?.[0] || null)}
              />
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="flex min-h-24 w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line bg-paper px-4 py-6 text-center transition-colors hover:border-ink/40"
              >
                <span className="text-sm font-semibold">
                  {photo ? c.trocarFoto : c.escolherFoto}
                </span>
                <span className="text-xs text-ink/50">{c.fotoAjuda(FOTO_MAX_MB)}</span>
              </button>

              {photo && (
                <div className="mt-3 flex items-center gap-3 rounded-xl border border-line bg-paper px-4 py-3">
                  <img
                    src={photoUrl}
                    alt={c.fotoAlt}
                    className="h-14 w-14 shrink-0 rounded-lg border border-line object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{photo.name}</p>
                    <p className="text-xs text-ink/55">{formatSize(photo.size)}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">
                    {c.pronto}
                  </span>
                </div>
              )}

              {errors.photo && <p className="mt-1.5 text-xs text-red-600">{errors.photo}</p>}
            </div>

            <div className="sm:col-span-2">
              <label className="flex min-h-11 items-start gap-3 text-sm leading-relaxed text-ink/70">
                <input
                  type="checkbox"
                  checked={form.consent}
                  onChange={(event) => setValue('consent', event.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-brand"
                />
                <span>{c.consentimento}</span>
              </label>
              <p className="mt-1.5 text-xs text-ink/60">
                {c.consentimentoNota1}
                <Link to="/politica-de-privacidade" className="font-semibold underline underline-offset-2 hover:text-ink">
                  {c.consentimentoNotaLink}
                </Link>
                {c.consentimentoNota2}
              </p>
              {errors.consent && <p className="mt-1.5 text-xs text-red-600">{errors.consent}</p>}
            </div>
          </div>

          {busy && (
            <div className="mt-6">
              <div className="h-2 overflow-hidden rounded-full bg-line">
                <div
                  className="h-full rounded-full bg-brand transition-[width] duration-300 text-night"
                  style={{ width: `${phase === 'validating' ? 8 : progress}%` }}
                />
              </div>
              <p className="mt-2 text-xs font-medium text-ink/60">{phaseLabel}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={busy || !isSupabaseConfigured}
            className="mt-6 flex min-h-12 w-full items-center justify-center rounded-full bg-ink px-6 py-4 text-sm font-semibold text-paper transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? c.aEnviar : c.enviar}
          </button>

          <p className="mt-3 text-xs leading-relaxed text-ink/50">
            {c.rodape1}
            <button
              type="button"
              onClick={() => navigate('/perfil')}
              className="font-semibold text-ink underline underline-offset-2"
            >
              {c.rodapeLink}
            </button>
            {c.rodape2}
          </p>
        </form>
        </div>
      </div>
    </section>
  )
}
