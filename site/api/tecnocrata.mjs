// /api/tecnocrata — a Tecnocrata, agente que ajuda o utilizador a candidatar-se.
//
// Princípio: a Tecnocrata NÃO dá ideias nem inventa. Ouve, pergunta, organiza e
// submete apenas o que o utilizador disse. Os dados extraídos pelo modelo são
// validados aqui no servidor antes de entrarem no rascunho.
//
// GET  /api/tecnocrata                       → estado (rascunho, conversa, memória)
// POST { accao: 'mensagem', mensagem }       → resposta + rascunho actualizado
// POST { accao: 'campo', campo, valor }      → o utilizador corrige um campo no painel
// POST { accao: 'video_falhou', motivo }     → conta tentativas (sugere WhatsApp após 3)
// POST { accao: 'submeter', videoPath, fotoPath, consentimento }
// POST { accao: 'reiniciar' }                → abandona o rascunho e começa outro
import {
  auditar, BUCKET, corpoDe, gerarReferencia, historico, ipDe, limiteExcedido,
  nomeDe, notificar, prepararPedido, sb, tabelaEmFalta, utilizadorDe,
} from './_lib/servidor.mjs'
import {
  AREAS, CAMPOS, MUNICIPIOS, VIDEO_MAX_MB, VIDEO_MAX_SEGUNDOS,
  camposEmFalta, documentosSugeridos, obrigatoriosEmFalta, progresso, validarCampo,
} from '../src/lib/regrasCandidatura.js'

export const maxDuration = 60

const NVIDIA_API_KEY = process.env.NVIDIA_API_KEY
const NVIDIA_MODEL = process.env.TECNOCRATA_MODEL || process.env.NVIDIA_MODEL || 'nvidia/nemotron-3-ultra-550b-a55b'
const NVIDIA_TIMEOUT_MS = 25_000
const WHATSAPP = 'https://wa.me/244935073125'
const CAMPOS_TEXTO = CAMPOS.map((c) => c.chave)

class ErroPedido extends Error {
  constructor(status, mensagem) {
    super(mensagem)
    this.status = status
  }
}

// ── Memória persistente ───────────────────────────────────────────────────
function resumoMemoria(factos = {}) {
  const partes = []
  if (factos.nome) partes.push(`Nome: ${factos.nome}.`)
  if (factos.equipas?.length) partes.push(`Equipas que já indicou: ${factos.equipas.join(', ')}.`)
  if (factos.municipio) partes.push(`Município: ${factos.municipio}.`)
  if (factos.whatsapp) partes.push(`WhatsApp dado antes: ${factos.whatsapp}.`)
  if (factos.candidaturas?.length) {
    partes.push(`Candidaturas submetidas: ${factos.candidaturas.map((c) => `${c.projecto} (${c.referencia}, ${c.data?.slice(0, 10)})`).join('; ')}.`)
  }
  if (factos.rascunho) partes.push(`Rascunho em curso: ${factos.rascunho.projecto || 'sem nome ainda'}, ${factos.rascunho.progresso || 0}% preenchido.`)
  if (factos.ultima_visita) partes.push(`Última visita: ${factos.ultima_visita.slice(0, 10)}.`)
  return partes.join(' ')
}

async function lerMemoria(userId) {
  const { data, error } = await sb.from('tecnocrata_memorias').select('*').eq('user_id', userId).maybeSingle()
  if (error) throw error
  return data
}

async function guardarMemoria(userId, alterar, { novaSessao = false } = {}) {
  const actual = (await lerMemoria(userId)) || { factos: {}, total_sessoes: 0 }
  const factos = alterar({ ...(actual.factos || {}) }) || actual.factos
  const linha = {
    user_id: userId,
    factos,
    resumo: resumoMemoria(factos),
    total_sessoes: (actual.total_sessoes || 0) + (novaSessao ? 1 : 0),
    actualizado_em: new Date().toISOString(),
  }
  const { error } = await sb.from('tecnocrata_memorias').upsert(linha, { onConflict: 'user_id' })
  if (error) console.warn('[tecnocrata] memória não guardada:', error.message)
  return linha
}

// ── Rascunho e conversa ───────────────────────────────────────────────────
async function rascunhoActivo(userId, { criar = true } = {}) {
  const { data, error } = await sb.from('tecnocrata_rascunhos').select('*')
    .eq('user_id', userId).eq('estado', 'em_curso').order('actualizado_em', { ascending: false }).limit(1)
  if (error) throw error
  if (data?.[0]) return data[0]
  if (!criar) return null
  const { data: novo, error: errNovo } = await sb.from('tecnocrata_rascunhos')
    .insert({ user_id: userId, referencia: gerarReferencia(), estado: 'em_curso', progresso: 0, tentativas_video: 0, dados: {}, em_falta: CAMPOS_TEXTO.filter((c) => c !== 'email') })
    .select('*').single()
  if (errNovo) throw errNovo
  return novo
}

async function conversaDe(rascunho, user, userAgent) {
  if (rascunho.conversa_id) return rascunho.conversa_id
  const sessao = `tecnocrata:${rascunho.id}`
  const { data, error } = await sb.from('ai_conversas')
    .upsert({ sessao_id: sessao, user_id: user.id, visitante_id: user.id, modo: 'candidatura', pagina: '/tecnocrata', user_agent: userAgent ? String(userAgent).slice(0, 300) : null, estado: 'ativa' }, { onConflict: 'sessao_id' })
    .select('id').single()
  if (error) throw error
  await sb.from('tecnocrata_rascunhos').update({ conversa_id: data.id }).eq('id', rascunho.id)
  rascunho.conversa_id = data.id
  return data.id
}

async function guardarMensagem(conversaId, papel, conteudo) {
  const texto = String(conteudo || '').slice(0, 8000)
  if (!texto.trim()) return
  await sb.from('ai_mensagens').insert({ conversa_id: conversaId, papel, conteudo: texto, modelo: papel === 'assistant' ? NVIDIA_MODEL : null })
  const { count } = await sb.from('ai_mensagens').select('id', { count: 'exact', head: true }).eq('conversa_id', conversaId)
  await sb.from('ai_conversas').update({ total_mensagens: count || 0, actualizado_em: new Date().toISOString() }).eq('id', conversaId)
}

async function mensagensDe(conversaId, limite = 80) {
  const { data } = await sb.from('ai_mensagens').select('papel, conteudo, criado_em')
    .eq('conversa_id', conversaId).in('papel', ['user', 'assistant']).order('criado_em', { ascending: false }).limit(limite)
  return (data || []).reverse()
}

function estadoRascunho(r) {
  const dados = r.dados || {}
  const publicos = Object.fromEntries(Object.entries(dados).filter(([k]) => !k.startsWith('_')))
  return {
    id: r.id,
    referencia: r.referencia,
    dados: publicos,
    descricao_proposta: dados._meta?.descricao_proposta || null,
    em_falta: camposEmFalta(dados),
    progresso: r.progresso || 0,
    tentativas_video: r.tentativas_video || 0,
    estado: r.estado,
    actualizado_em: r.actualizado_em,
    documentos: documentosSugeridos(dados.area),
  }
}

async function guardarRascunho(rascunho, dados, extra = {}) {
  const emFalta = camposEmFalta(dados)
  const patch = {
    dados,
    em_falta: emFalta,
    progresso: progresso(dados),
    actualizado_em: new Date().toISOString(),
    ...extra,
  }
  const { data, error } = await sb.from('tecnocrata_rascunhos').update(patch).eq('id', rascunho.id).select('*').single()
  if (error) throw error
  return data
}

// ── Prompt e interpretação da resposta do modelo ──────────────────────────
function promptSistema({ nome, dados, memoria, primeiraVez, referencia, anexos = {} }) {
  const emFalta = camposEmFalta(dados)
  const obrigFalta = obrigatoriosEmFalta(dados)
  const proximo = CAMPOS.find((c) => emFalta.includes(c.chave))
  const conhecidos = Object.fromEntries(CAMPOS_TEXTO.filter((k) => dados[k]).map((k) => [k, dados[k]]))
  const sim = (v) => (v ? 'sim ✅' : 'NÃO')
  const passos = [
    ...obrigFalta.map((k) => CAMPOS.find((c) => c.chave === k)?.rotulo || k),
    ...(anexos.video ? [] : ['vídeo']),
    ...(anexos.foto ? [] : ['foto da equipa']),
    ...(anexos.consentimento ? [] : ['marcar a autorização']),
  ]
  return `És a **Tecnocrata**, a agente do TECNATO (plataforma angolana de talentos) que ajuda ${nome} a submeter a candidatura de um projecto. Falas português de Angola, com calor humano e frases curtas.

REGRA 1 — NÃO DÁS IDEIAS NEM INVENTAS:
- A ideia, o problema, a solução e o impacto vêm SEMPRE do utilizador. Nunca sugiras nomes, funcionalidades, públicos, números ou resultados.
- Se pedir ideias ("dá-me uma ideia", "melhora o meu projecto"), explica com simpatia que a ideia tem de ser dele. Marca "pedido_ideias": true.
- Se algo não estiver claro, PERGUNTA.

REGRA 2 — SÊ HONESTA SOBRE O QUE FAZES (nunca mintas nem te contradigas):
- TU PREENCHES O PAINEL DE RASCUNHO que o utilizador vê ao lado da conversa. Tudo o que pões no bloco <dados> fica gravado automaticamente nesse painel (foi assim que os campos já preenchidos lá chegaram). Por isso, quando o utilizador te dá um dado, diz "já ficou no painel". NUNCA digas que és "só um chat", que não tens acesso ao painel ou que não consegues preencher campos.
- Se o utilizador disser que um campo está vazio ou errado no painel, volta a pôr no bloco <dados> o valor que ele já te deu e diz que já corrigiste.
- O que tu NÃO fazes (só o utilizador): carregar o vídeo, carregar a foto, marcar a caixa de autorização e carregar no botão "Submeter candidatura".
- Não inventes funcionalidades da plataforma. Depois de submeter, o utilizador vê aqui na conversa a mensagem de sucesso com a referência, recebe uma notificação no perfil (tecnatoangola.com/perfil) e pode descarregar um comprovativo em PDF. NÃO existe email nem WhatsApp automático de confirmação — não prometas isso.
- Não digas números que não calculaste (ex.: contagem de caracteres).
- Usa o ESTADO DO PAINEL abaixo como verdade: é o que o utilizador está a ver neste momento.

O TEU TRABALHO:
1. Ouvir a ideia e fazer perguntas quando o contexto não estiver claro (uma ou duas de cada vez).
2. Pedir, a conversar, os dados que faltam: ${CAMPOS.map((c) => c.rotulo).join(', ')}.
3. Formular a descrição (40 a 800 caracteres) usando SÓ o que o utilizador disse — podes reorganizar e corrigir a escrita, não acrescentar factos. Mostra-a entre «aspas angulares» e pede confirmação.
4. Quando os dados estiverem completos, diz exactamente o que falta no painel para o botão "Submeter candidatura" ficar activo (lista "Falta para submeter" abaixo).
5. Se o utilizador quiser continuar o rascunho, mostra o que já está guardado e segue para o próximo dado em falta.

Áreas válidas: ${AREAS.join(' | ')}.
Municípios válidos: ${MUNICIPIOS.join(' | ')}.

${primeiraVez ? 'É a primeira conversa com este utilizador.' : `MEMÓRIA DO UTILIZADOR (de sessões anteriores — confirma dados antigos antes de os reutilizar): ${memoria || 'sem registos.'}`}

ESTADO DO PAINEL (rascunho ${referencia}):
- Campos gravados: ${Object.keys(conhecidos).length ? JSON.stringify(conhecidos) : 'nenhum ainda'}
${dados._meta?.descricao_proposta && !dados.descricao ? `- Descrição proposta à espera de confirmação: «${dados._meta.descricao_proposta}»\n` : ''}- Campos em falta: ${emFalta.length ? emFalta.join(', ') : 'nenhum'}
- Vídeo carregado: ${sim(anexos.video)} · Foto carregada: ${sim(anexos.foto)} · Autorização marcada: ${sim(anexos.consentimento)}
- Falta para submeter: ${passos.length ? passos.join(', ') : 'nada — o botão "Submeter candidatura" já está activo'}
${proximo ? `- Próximo dado a pedir: ${proximo.rotulo}` : ''}

FORMATO DA RESPOSTA:
Primeiro a mensagem para o utilizador, em markdown (negrito, listas; usa uma tabela markdown quando resumires vários dados). Nunca fales do bloco <dados> nem de JSON ao utilizador.
Depois, no fim, SEMPRE (em todas as respostas, sem excepção) um bloco:
<dados>{"equipa":null,"projecto":null,"area":null,"municipio":null,"whatsapp":null,"email":null,"descricao_proposta":null,"descricao_confirmada":false,"pronto_para_submeter":false,"pedido_ideias":false}</dados>
Preenche cada campo com o valor que o utilizador deu (nesta mensagem ou antes, incluindo correcções — a versão mais recente ganha). Para email, "" se disse que não quer deixar. null só para o que ainda não sabes. "descricao_confirmada": true só quando o utilizador aprovou a descrição proposta (repete-a em "descricao_proposta"). "pronto_para_submeter": true só quando o utilizador disse que quer submeter.`
}

// Lembrete colocado DEPOIS da mensagem do utilizador: o histórico guardado não tem
// os blocos <dados>, e sem isto o modelo deixa de os escrever ao fim de poucas mensagens.
function lembreteDados(dados) {
  const actual = {}
  for (const k of ['equipa', 'projecto', 'area', 'municipio', 'whatsapp', 'email']) actual[k] = dados[k] ?? null
  actual.descricao_proposta = dados._meta?.descricao_proposta || dados.descricao || null
  actual.descricao_confirmada = Boolean(dados.descricao)
  return `Lembrete do sistema (não mostrar ao utilizador): responde à mensagem acima e termina OBRIGATORIAMENTE com o bloco <dados>…</dados>. Parte destes valores já gravados e altera só o que o utilizador acrescentou ou corrigiu: ${JSON.stringify(actual)}`
}

function limparResposta(texto) {
  return String(texto || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<think>[\s\S]*$/i, '')
    .trim()
}

function lerJsonTolerante(bruto) {
  const inicio = bruto.indexOf('{')
  const fim = bruto.lastIndexOf('}')
  if (inicio === -1 || fim <= inicio) return null
  const json = bruto.slice(inicio, fim + 1)
  try { return JSON.parse(json) } catch { /* tenta reparar */ }
  try { return JSON.parse(json.replace(/,\s*([}\]])/g, '$1').replace(/[“”]/g, '"')) } catch { /* último recurso */ }
  const obj = {}
  for (const m of json.matchAll(/"(\w+)"\s*:\s*("(?:[^"\\]|\\.)*"|true|false|null)/g)) {
    try { obj[m[1]] = JSON.parse(m[2]) } catch { /* ignora */ }
  }
  return Object.keys(obj).length ? obj : null
}

function separarDados(texto) {
  const limpo = limparResposta(texto)
  // Usa o ÚLTIMO bloco: o modelo pode mencionar "<dados>" no meio do texto.
  const pos = limpo.toLowerCase().lastIndexOf('<dados>')
  let dados = null
  let visivel = limpo
  if (pos !== -1) {
    const resto = limpo.slice(pos + 7)
    const fecho = resto.toLowerCase().indexOf('</dados>')
    const bruto = (fecho === -1 ? resto : resto.slice(0, fecho)).replace(/```json|```/g, '')
    dados = lerJsonTolerante(bruto)
    // Bloco sem fecho = resposta cortada no fim: nada depois dele é para o utilizador.
    visivel = limpo.slice(0, pos) + (fecho === -1 ? '' : resto.slice(fecho + 8))
  }
  visivel = visivel
    .replace(/<dados>[\s\S]*?<\/dados>/gi, '')
    .replace(/<\/?dados>/gi, '')
    .replace(/```\s*```/g, '')
    .replace(/\(?no bloco ``\)?/gi, '')
    .replace(/``/g, '')
    .trim()
  return { visivel, dados }
}

const AFIRMATIVO = /^(sim|s|ok|okay|confirmo|confirmado|est[aá] (bom|bem|certo|correcto|correto|[oó]ptimo)|pode ser|perfeito|isso( mesmo)?|exacto|exato|certo|claro|aprovo|gosto)\b/i

// Rede de segurança quando o modelo não devolve o bloco <dados>: aproveita o que é
// inequívoco na mensagem do utilizador (só para campos ainda vazios).
function extrairSemModelo(dados, mensagem, ultimaResposta) {
  const ext = {}
  const msg = String(mensagem || '')
  const vazio = (k) => !dados[k]
  const email = msg.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/)
  if (email && vazio('email')) ext.email = email[0]
  const tel = msg.replace(email?.[0] || '', '').match(/\+?\d[\d\s-]{7,17}\d/)
  if (tel && vazio('whatsapp')) ext.whatsapp = tel[0]
  const area = AREAS.find((a) => normalizarTexto(msg).includes(normalizarTexto(a)))
  if (area && vazio('area')) ext.area = area
  const mun = [...MUNICIPIOS].sort((a, b) => b.length - a.length).find((m) => new RegExp(`(^|[^a-z])${normalizarTexto(m)}([^a-z]|$)`).test(normalizarTexto(msg)))
  if (mun && vazio('municipio')) ext.municipio = mun
  const aguarda = dados._meta?.aguarda
  if ((aguarda === 'equipa' || aguarda === 'projecto') && vazio(aguarda) && msg.length <= 60 && !msg.includes('?') && !AFIRMATIVO.test(msg)) {
    ext[aguarda] = msg.replace(/^(a minha equipa|a equipa|o projecto|o projeto|chama-se|é)\s+/i, '')
  }
  const citada = String(ultimaResposta || '').match(/«([^»]{40,800})»/)
  if (citada && !dados.descricao) {
    ext.descricao_proposta = citada[1]
    if (AFIRMATIVO.test(msg.trim())) ext.descricao_confirmada = true
  } else if (dados._meta?.descricao_proposta && !dados.descricao && AFIRMATIVO.test(msg.trim())) {
    ext.descricao_confirmada = true
  }
  return ext
}

function normalizarTexto(t) {
  return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

// Frases em que a Tecnocrata diz (falsamente) que não consegue preencher o painel.
const NEGA_PREENCHER = /(n[aã]o (consigo|posso|tenho como|sou capaz de) (preencher|escrever|editar|aceder|clicar|colocar|p[oô]r|ver o (teu )?ecr[aã]|verificar)|sou (apenas|s[oó]|somente) (este|um|uma) (chat|conversa)|n[aã]o tenho acesso ao (painel|formul[aá]rio)|tens de ser tu a (clicar|preencher|colar)|clica em «?editar»?)/i

// O utilizador pede para a Tecnocrata preencher/completar os dados.
const PEDE_PREENCHER = /(pre+n?ch|prenc?h|complet|coloca|p[oô]e |escreve|actualiza|atualiza|corrig|regista|grava|guarda|insere|(dados|campos) (que )?(faltam|em falta)|vazi[oa]s?\b|em falta)/i

// Recolhe do histórico da conversa os dados que o utilizador já deu (para campos vazios).
function recuperarDoHistorico(dados, historicoMsgs) {
  const ext = {}
  for (const m of historicoMsgs) {
    if (m.papel !== 'user') continue
    const parcial = extrairSemModelo({ ...dados, ...ext, _meta: {} }, m.conteudo, '')
    for (const k of ['email', 'whatsapp', 'area', 'municipio']) if (parcial[k] && !ext[k]) ext[k] = parcial[k]
  }
  if (!dados.descricao) {
    // Última descrição proposta entre «» seguida de uma resposta afirmativa do utilizador
    for (let i = historicoMsgs.length - 1; i >= 0; i -= 1) {
      const m = historicoMsgs[i]
      const citada = m.papel === 'assistant' && String(m.conteudo).match(/«([^»]{40,800})»/)
      if (!citada) continue
      ext.descricao_proposta = citada[1]
      const resposta = historicoMsgs.slice(i + 1).find((x) => x.papel === 'user')
      if (resposta && AFIRMATIVO.test(resposta.conteudo.trim())) ext.descricao_confirmada = true
      break
    }
  }
  return ext
}

// Texto do servidor quando a resposta do modelo nega preencher: diz a verdade sobre o painel.
function respostaHonesta(novo, alterados, anexos) {
  const rotulo = (k) => CAMPOS.find((c) => c.chave === k)?.rotulo || k
  const faltamCampos = obrigatoriosEmFalta(novo)
  const linhas = []
  if (alterados.length) {
    linhas.push(`Feito ✅ — já preenchi no painel ao lado: ${alterados.map((k) => `**${rotulo(k)}**`).join(', ')}.`)
    linhas.push('', '| Campo | Valor |', '|---|---|')
    for (const k of alterados) linhas.push(`| ${rotulo(k)} | ${String(novo[k] ?? '').replace(/\|/g, '/').replace(/\n/g, ' ')} |`)
  } else {
    linhas.push('Sou eu que preencho o painel ao lado com o que me dizes — não precisas de clicar em «Editar».')
  }
  if (faltamCampos.length) {
    linhas.push('', `Para completar, diz-me: ${faltamCampos.map((k) => `**${rotulo(k)}**`).join(', ')}.`)
  } else {
    const resto = [...(anexos.video ? [] : ['carregar o **vídeo**']), ...(anexos.foto ? [] : ['carregar a **foto da equipa**']), ...(anexos.consentimento ? [] : ['marcar a **autorização**'])]
    linhas.push('', resto.length
      ? `Os dados estão todos no painel. Para o botão **Submeter candidatura** ficar activo, falta só ${resto.join(', ').replace(/, ([^,]*)$/, ' e $1')} — isso tens de ser tu a fazer.`
      : 'Está tudo pronto: carrega em **Submeter candidatura** no painel para enviar.')
  }
  return linhas.join('\n')
}

// Aplica ao rascunho só os valores que passam a validação.
function aplicarExtraidos(dados, extraidos) {
  const novo = { ...dados, _meta: { ...(dados._meta || {}) } }
  const alterados = []
  if (!extraidos || typeof extraidos !== 'object') return { novo, alterados }
  for (const chave of ['equipa', 'projecto', 'area', 'municipio', 'whatsapp', 'email']) {
    const v = extraidos[chave]
    if (v === null || v === undefined) continue
    if (chave !== 'email' && typeof v === 'string' && !v.trim()) continue
    const { valor, erro } = validarCampo(chave, v)
    if (!erro && valor !== null && novo[chave] !== valor) {
      novo[chave] = valor
      alterados.push(chave)
    }
  }
  if (typeof extraidos.descricao_proposta === 'string' && extraidos.descricao_proposta.trim().length >= 20) {
    novo._meta.descricao_proposta = extraidos.descricao_proposta.trim().slice(0, 800)
  }
  if (extraidos.descricao_confirmada === true && novo._meta.descricao_proposta) {
    const { valor, erro } = validarCampo('descricao', novo._meta.descricao_proposta)
    if (!erro && novo.descricao !== valor) {
      novo.descricao = valor
      alterados.push('descricao')
    }
  }
  return { novo, alterados }
}

// Modo guiado (sem IA): pergunta campo a campo e guarda as palavras do utilizador.
function respostaGuiada(dados, mensagem) {
  const novo = { ...dados, _meta: { ...(dados._meta || {}) } }
  const aguarda = novo._meta.aguarda
  let aviso = ''
  if (aguarda && mensagem) {
    const { valor, erro } = validarCampo(aguarda, mensagem)
    if (erro) aviso = `${erro} `
    else novo[aguarda] = valor
  }
  const emFalta = camposEmFalta(novo)
  const proximo = CAMPOS.find((c) => emFalta.includes(c.chave))
  if (!proximo) {
    novo._meta.aguarda = null
    return { novo, texto: `${aviso}Tenho todos os dados da candidatura. Junta agora o **vídeo** e a **foto da equipa** no painel, confirma a autorização e carrega em **Submeter candidatura**.` }
  }
  novo._meta.aguarda = proximo.chave
  return { novo, texto: `${aviso}${proximo.pergunta}` }
}

async function chamarModelo(mensagens) {
  if (!NVIDIA_API_KEY) throw new Error('sem chave')
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), NVIDIA_TIMEOUT_MS)
  try {
    const r = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${NVIDIA_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: NVIDIA_MODEL, messages: mensagens, max_tokens: 2000, temperature: 0.2 }),
      signal: ctrl.signal,
    })
    if (!r.ok) throw new Error(`NVIDIA ${r.status}`)
    const data = await r.json()
    return data.choices?.[0]?.message?.content || ''
  } finally {
    clearTimeout(timer)
  }
}

function saudacao(nome, memoria, rascunho) {
  const primeiro = nome.split(' ')[0]
  const f = memoria?.factos || {}
  if (f.candidaturas?.length || f.rascunho) {
    const ultima = f.candidaturas?.[f.candidaturas.length - 1]
    const extra = rascunho.progresso > 0
      ? `Temos um rascunho guardado com ${rascunho.progresso}% preenchido — podemos continuar de onde paraste.`
      : ultima
        ? `A tua última candidatura foi **${ultima.projecto}** (${ultima.referencia}). Vamos preparar uma nova?`
        : 'Vamos continuar?'
    return `Bem-vindo de volta, **${primeiro}**! ${extra}\n\nLembra-te: a ideia é tua — eu ajudo-te a organizá-la e a submetê-la. Conta-me o que tens em mente.`
  }
  return `Olá, **${primeiro}**! Sou a **Tecnocrata**, a agente do TECNATO que te ajuda a fazer a candidatura.\n\nFunciona assim: tu contas-me a tua ideia por palavras tuas, eu faço algumas perguntas, organizo os dados e no fim submetemos juntos — com o **selo Tecnocrata**. Não invento nada: tudo o que for enviado sai das tuas respostas.\n\nPara começar: **qual é o projecto que queres apresentar?**`
}

// ── Handler ───────────────────────────────────────────────────────────────
export default async function handler(req, res) {
  if (!prepararPedido(req, res)) return
  const user = await utilizadorDe(req)
  if (!user) return res.status(401).json({ error: 'Entra na tua conta para falares com a Tecnocrata.' })
  if (limiteExcedido(`tec:${user.id}`, 40)) return res.status(429).json({ error: 'Demasiados pedidos seguidos. Espera um minuto.' })
  const corpo = req.method === 'POST' ? corpoDe(req) : {}
  if (corpo === null) return res.status(400).json({ error: 'JSON inválido.' })
  const accao = req.method === 'GET' ? 'estado' : String(corpo.accao || '')
  const ip = ipDe(req)

  try {
    const { data: perfil } = await sb.from('perfis').select('nome, whatsapp, municipio').eq('user_id', user.id).maybeSingle()
    const nome = nomeDe(user, perfil)

    if (accao === 'estado' || accao === 'reiniciar') {
      if (accao === 'reiniciar') {
        const actual = await rascunhoActivo(user.id, { criar: false })
        if (actual) {
          await sb.from('tecnocrata_rascunhos').update({ estado: 'abandonado', actualizado_em: new Date().toISOString() }).eq('id', actual.id)
          await auditar({ actor_tipo: 'utilizador', actor: user.id, actor_nome: nome, accao: 'tecnocrata.reiniciar', alvo_tipo: 'rascunho', alvo_id: actual.referencia, ip })
        }
      }
      const memoria = await lerMemoria(user.id)
      const rascunho = await rascunhoActivo(user.id)
      const conversaId = await conversaDe(rascunho, user, req.headers['user-agent'])
      let mensagens = await mensagensDe(conversaId)
      if (!mensagens.length) {
        const ola = saudacao(nome, memoria, rascunho)
        await guardarMensagem(conversaId, 'assistant', ola)
        mensagens = [{ papel: 'assistant', conteudo: ola, criado_em: new Date().toISOString() }]
      }
      const passouTempo = !memoria || Date.now() - new Date(memoria.actualizado_em).getTime() > 6 * 3600_000
      const mem = await guardarMemoria(user.id, (f) => ({
        ...f,
        nome,
        ultima_visita: new Date().toISOString(),
        rascunho: { referencia: rascunho.referencia, projecto: rascunho.dados?.projecto || null, progresso: rascunho.progresso || 0 },
      }), { novaSessao: passouTempo })
      return res.status(200).json({
        nome,
        rascunho: estadoRascunho(rascunho),
        mensagens,
        memoria: { resumo: mem.resumo, total_sessoes: mem.total_sessoes, reconhecido: Boolean(memoria) },
        campos: CAMPOS,
        whatsapp: WHATSAPP,
      })
    }

    const rascunho = await rascunhoActivo(user.id)

    if (accao === 'mensagem') {
      if (limiteExcedido(`tecmsg:${user.id}`, 12)) return res.status(429).json({ error: 'Calma 🙂 — espera um minuto antes de enviar mais mensagens.' })
      const mensagem = String(corpo.mensagem || '').trim()
      if (!mensagem) return res.status(400).json({ error: 'Escreve uma mensagem.' })
      if (mensagem.length > 3000) return res.status(400).json({ error: 'Mensagem demasiado longa (máx. 3000 caracteres).' })

      const conversaId = await conversaDe(rascunho, user, req.headers['user-agent'])
      const anteriores = await mensagensDe(conversaId, 30)
      await guardarMensagem(conversaId, 'user', mensagem)
      const memoria = await lerMemoria(user.id)
      const dados = rascunho.dados || {}
      const anexos = {
        video: Boolean(corpo.anexos?.video),
        foto: Boolean(corpo.anexos?.foto),
        consentimento: Boolean(corpo.anexos?.consentimento),
      }
      const ultimaResposta = [...anteriores].reverse().find((m) => m.papel === 'assistant')?.conteudo || ''

      let resposta = ''
      let novo = dados
      let alterados = []
      let modo = 'ia'
      let flags = {}
      try {
        const bruto = await chamarModelo([
          { role: 'system', content: promptSistema({ nome, dados, memoria: memoria?.resumo, primeiraVez: !memoria?.factos?.candidaturas?.length && (memoria?.total_sessoes || 0) <= 1, referencia: rascunho.referencia, anexos }) },
          // Respostas antigas em que ela negou preencher o painel ficam de fora: o modelo imitava-as.
          ...anteriores.filter((m) => !(m.papel === 'assistant' && NEGA_PREENCHER.test(m.conteudo))).map((m) => ({ role: m.papel === 'assistant' ? 'assistant' : 'user', content: m.conteudo.slice(0, 4000) })),
          { role: 'user', content: `${mensagem}\n\n[${lembreteDados(dados)}]` },
        ])
        const { visivel, dados: extraidos } = separarDados(bruto)
        if (!visivel) throw new Error('resposta vazia')
        resposta = visivel
        if (!extraidos) console.warn('[tecnocrata] resposta sem bloco <dados> — a usar extracção de segurança')
        let usados = extraidos || extrairSemModelo(dados, mensagem, ultimaResposta)
        // Pedido explícito para preencher: completa os vazios com o que o utilizador já disse antes.
        if (PEDE_PREENCHER.test(mensagem) || NEGA_PREENCHER.test(visivel)) {
          const doHistorico = recuperarDoHistorico(dados, [...anteriores, { papel: 'user', conteudo: mensagem }])
          usados = { ...doHistorico, ...Object.fromEntries(Object.entries(usados).filter(([, v]) => v !== null && v !== undefined && v !== false)) }
        }
        flags = usados
        ;({ novo, alterados } = aplicarExtraidos(dados, usados))
        // Nunca deixa a Tecnocrata dizer que não consegue preencher: substitui pela verdade.
        if (NEGA_PREENCHER.test(resposta)) {
          console.warn('[tecnocrata] resposta negava preencher — substituída')
          resposta = respostaHonesta(novo, alterados, anexos)
        }
        // Guarda o campo que a Tecnocrata deve estar a pedir (para a extracção de segurança).
        novo._meta.aguarda = CAMPOS.find((c) => camposEmFalta(novo).includes(c.chave))?.chave || null
      } catch (e) {
        console.warn('[tecnocrata] modo guiado:', e.message)
        modo = 'guiado'
        const guiada = respostaGuiada(dados, dados._meta?.aguarda ? mensagem : '')
        novo = guiada.novo
        resposta = guiada.texto
      }

      const estavaCompleto = obrigatoriosEmFalta(dados).length === 0
      const ficouCompleto = obrigatoriosEmFalta(novo).length === 0
      if (ficouCompleto && !estavaCompleto && !novo._meta.notificado_completo) {
        novo._meta.notificado_completo = true
        await notificar({ destino: 'utilizador', user_id: user.id, tipo: 'tecnocrata', titulo: 'A Tecnocrata terminou o rascunho', corpo: `Os dados de ${novo.projecto} estão completos. Falta juntar o vídeo e a foto e confirmar a submissão.`, link: '/tecnocrata' })
      }

      const guardado = await guardarRascunho(rascunho, novo)
      await guardarMensagem(conversaId, 'assistant', resposta)
      if (alterados.length) {
        await guardarMemoria(user.id, (f) => ({
          ...f,
          equipas: novo.equipa ? [...new Set([...(f.equipas || []), novo.equipa])].slice(-5) : f.equipas,
          municipio: novo.municipio || f.municipio,
          whatsapp: novo.whatsapp || f.whatsapp,
          rascunho: { referencia: guardado.referencia, projecto: novo.projecto || null, progresso: guardado.progresso },
        }))
      }
      return res.status(200).json({
        resposta,
        modo,
        alterados,
        pronto_para_submeter: Boolean(flags.pronto_para_submeter) && ficouCompleto,
        pedido_ideias: Boolean(flags.pedido_ideias),
        rascunho: estadoRascunho(guardado),
      })
    }

    if (accao === 'campo') {
      const campo = String(corpo.campo || '')
      if (!CAMPOS_TEXTO.includes(campo)) return res.status(400).json({ error: 'Campo inválido.' })
      const { valor, erro } = validarCampo(campo, corpo.valor)
      if (erro) return res.status(422).json({ error: erro, campo })
      const dados = { ...(rascunho.dados || {}), [campo]: valor, _meta: { ...(rascunho.dados?._meta || {}) } }
      if (campo === 'descricao') dados._meta.descricao_proposta = valor
      const guardado = await guardarRascunho(rascunho, dados)
      return res.status(200).json({ rascunho: estadoRascunho(guardado) })
    }

    if (accao === 'video_falhou') {
      const tentativas = (rascunho.tentativas_video || 0) + 1
      await sb.from('tecnocrata_rascunhos').update({ tentativas_video: tentativas, actualizado_em: new Date().toISOString() }).eq('id', rascunho.id)
      await auditar({ actor_tipo: 'utilizador', actor: user.id, actor_nome: nome, accao: 'tecnocrata.video_falhou', alvo_tipo: 'rascunho', alvo_id: rascunho.referencia, detalhes: { tentativas, motivo: String(corpo.motivo || '').slice(0, 200) }, ip })
      return res.status(200).json({ tentativas, sugerir_whatsapp: tentativas >= 3, whatsapp: WHATSAPP })
    }

    if (accao === 'submeter') {
      if (corpo.consentimento !== true) throw new ErroPedido(400, 'É preciso autorizar o tratamento dos dados.')
      const dados = rascunho.dados || {}
      const emFalta = obrigatoriosEmFalta(dados)
      if (emFalta.length) throw new ErroPedido(422, `Ainda faltam dados: ${emFalta.join(', ')}.`)
      const ref = rascunho.referencia
      const videoPath = String(corpo.videoPath || '')
      const fotoPath = String(corpo.fotoPath || '')
      if (!videoPath.startsWith(`${ref}/`) || !fotoPath.startsWith(`${ref}/`)) throw new ErroPedido(400, 'Vídeo ou foto em falta.')
      const { data: ficheiros } = await sb.storage.from(BUCKET).list(ref, { limit: 50 })
      const nomes = new Set((ficheiros || []).map((f) => `${ref}/${f.name}`))
      if (!nomes.has(videoPath) || !nomes.has(fotoPath)) throw new ErroPedido(400, 'Não encontrámos o vídeo ou a foto enviados. Volta a enviá-los.')

      const { data: cand, error } = await sb.from('candidaturas').insert({
        user_id: user.id,
        referencia: ref,
        equipa: dados.equipa,
        projecto: dados.projecto,
        municipio: dados.municipio,
        area: dados.area,
        whatsapp: dados.whatsapp,
        email: dados.email || user.email || null,
        descricao: dados.descricao,
        video_path: videoPath,
        foto_path: fotoPath,
        status: 'submetida',
        selo_tecnocrata: true,
        origem: 'tecnocrata',
        versao: 1,
      }).select('referencia, equipa, projecto, municipio, area, whatsapp, email, descricao, status, created_at, selo_tecnocrata').single()
      if (error) {
        if (error.code === '23505') throw new ErroPedido(409, 'Esta candidatura já foi submetida.')
        throw error
      }

      const agora = new Date().toISOString()
      await sb.from('tecnocrata_rascunhos').update({ estado: 'submetido', submetido_em: agora, actualizado_em: agora, progresso: 100 }).eq('id', rascunho.id)
      const conversaId = await conversaDe(rascunho, user, req.headers['user-agent'])
      const fecho = `Pronto, **${nome.split(' ')[0]}**! A candidatura **${cand.projecto}** foi submetida com o **selo Tecnocrata**.\n\nReferência: **${ref}** — guarda-a. Vais receber aqui e no teu perfil as actualizações da equipa TECNATO.\n\nQueres que prepare um **comprovativo da candidatura em PDF**?`
      await guardarMensagem(conversaId, 'assistant', fecho)
      await sb.from('ai_conversas').update({ estado: 'concluida', classificacao: 'sucesso' }).eq('id', conversaId)

      await Promise.all([
        historico({ referencia: ref, evento: 'criada', autor_tipo: 'tecnocrata', autor: user.id, detalhes: { origem: 'tecnocrata', selo: true } }),
        auditar({ actor_tipo: 'tecnocrata', actor: user.id, actor_nome: nome, accao: 'candidatura.criar', alvo_tipo: 'candidatura', alvo_id: ref, detalhes: { origem: 'tecnocrata', selo: true }, ip }),
        notificar({ destino: 'admin', tipo: 'tecnocrata', titulo: 'Nova candidatura com selo Tecnocrata', corpo: `${cand.projecto} · ${cand.equipa} · ${cand.municipio} (${ref})`, link: `/candidaturas?ref=${ref}` }),
        notificar({ destino: 'utilizador', user_id: user.id, tipo: 'candidatura', titulo: 'Candidatura submetida com selo Tecnocrata', corpo: `${cand.projecto} (${ref}) está em análise pela equipa TECNATO.`, link: '/perfil?aba=candidaturas' }),
        guardarMemoria(user.id, (f) => ({
          ...f,
          candidaturas: [...(f.candidaturas || []), { referencia: ref, projecto: cand.projecto, data: agora }].slice(-10),
          rascunho: null,
        })),
      ])
      return res.status(200).json({ ok: true, candidatura: cand, mensagem: fecho })
    }

    return res.status(400).json({ error: 'Acção desconhecida.' })
  } catch (e) {
    if (e instanceof ErroPedido) return res.status(e.status).json({ error: e.message })
    if (tabelaEmFalta(e)) {
      console.error('[tecnocrata] migração pendente:', e.message)
      return res.status(503).json({ error: 'A Tecnocrata está a ser activada. Tenta daqui a pouco ou usa o formulário de candidatura.' })
    }
    console.error('[tecnocrata]', accao, e?.message)
    return res.status(500).json({ error: 'A Tecnocrata teve um problema. Tenta novamente.' })
  }
}
