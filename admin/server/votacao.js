// Aba "Voto" do CRM: montra dos projectos aprovados e votação pública.
//
// - Cada candidatura "aprovada" ganha automaticamente um rascunho em votacao_projetos
//   (sincronizado sempre que a aba é aberta — cobre aprovações individuais e em massa).
// - O admin melhora a capa, descrição, equipa (com fotos), protótipo e redes sociais
//   e só depois publica. O site mostra apenas projectos "publicado".
// - Os totais de votos só existem aqui (o site nunca os mostra).

const ESTADOS_PROJETO = ['rascunho', 'publicado', 'oculto']
const REDES = ['instagram', 'facebook', 'linkedin', 'tiktok', 'youtube', 'x', 'site']
const TIPOS_IMAGEM = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function erroHttp(status, mensagem) {
  const e = new Error(mensagem)
  e.status = status
  return e
}

function tabelaEmFalta(error) {
  const msg = String(error?.message || '')
  return error?.code === '42P01' || error?.code === 'PGRST205' || /does not exist|could not find the table/i.test(msg)
}

export function slugificar(texto) {
  return String(texto || 'projecto')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'projecto'
}

function texto(v, max) {
  return typeof v === 'string' ? v.trim().slice(0, max) : ''
}

// Aceita só links http(s); devolve '' para vazio e null para inválido.
function urlSegura(v) {
  const s = texto(v, 500)
  if (!s) return ''
  try {
    const u = new URL(s)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null
  } catch {
    return null
  }
}

function validarEdicao(corpo) {
  const patch = {}
  const erros = []
  if ('nome' in corpo) {
    patch.nome = texto(corpo.nome, 120)
    if (!patch.nome) erros.push('O nome do projecto é obrigatório.')
  }
  for (const [campo, max] of [['equipa', 120], ['municipio', 80], ['area', 80], ['resumo', 220], ['descricao', 6000]]) {
    if (campo in corpo) patch[campo] = texto(corpo[campo], max) || null
  }
  if ('slug' in corpo) {
    patch.slug = slugificar(corpo.slug)
  }
  if ('capa_url' in corpo) {
    const u = urlSegura(corpo.capa_url)
    if (u === null) erros.push('A imagem de capa tem um link inválido.')
    else patch.capa_url = u || null
  }
  if ('video_url' in corpo) {
    const u = urlSegura(corpo.video_url)
    if (u === null) erros.push('O link do vídeo é inválido.')
    else patch.video_url = u || null
  }
  if ('prototipo_urls' in corpo) {
    const lista = Array.isArray(corpo.prototipo_urls) ? corpo.prototipo_urls.slice(0, 8) : []
    const limpas = lista.map(urlSegura)
    if (limpas.some((u) => u === null)) erros.push('Há uma foto de protótipo com link inválido.')
    else patch.prototipo_urls = limpas.filter(Boolean)
  }
  if ('membros' in corpo) {
    const lista = Array.isArray(corpo.membros) ? corpo.membros.slice(0, 12) : []
    const membros = []
    for (const m of lista) {
      const nome = texto(m?.nome, 80)
      if (!nome) continue
      const foto = urlSegura(m?.foto_url)
      if (foto === null) { erros.push(`A foto de ${nome} tem um link inválido.`); continue }
      membros.push({ nome, papel: texto(m?.papel, 80) || null, foto_url: foto || null })
    }
    patch.membros = membros
  }
  if ('redes' in corpo) {
    const redes = {}
    for (const rede of REDES) {
      const u = urlSegura(corpo.redes?.[rede])
      if (u === null) erros.push(`O link de ${rede} é inválido (usa o endereço completo, com https://).`)
      else if (u) redes[rede] = u
    }
    patch.redes = redes
  }
  if ('destaque' in corpo) patch.destaque = Boolean(corpo.destaque)
  if ('ordem' in corpo) patch.ordem = Math.max(-999, Math.min(999, Number(corpo.ordem) || 0))
  return { patch, erros }
}

export function registarRotasVotacao(app, ctx) {
  const { sb, requireAdmin, requireService, asyncRoute, registos, ipDe, SUPABASE_URL, BUCKET } = ctx
  const urlPublica = (caminho) => `${SUPABASE_URL}/storage/v1/object/public/site/${caminho}`

  async function slugLivre(base, ignorarId) {
    let slug = slugificar(base)
    for (let i = 2; i < 50; i++) {
      const { data } = await sb.from('votacao_projetos').select('id').eq('slug', slug).maybeSingle()
      if (!data || data.id === ignorarId) return slug
      slug = `${slugificar(base).slice(0, 55)}-${i}`
    }
    return `${slugificar(base).slice(0, 50)}-${Date.now().toString(36)}`
  }

  // Copia a foto da candidatura (bucket privado) para o bucket público "site".
  async function copiarFoto(referencia, fotoPath) {
    if (!fotoPath) return null
    try {
      const { data: blob, error } = await sb.storage.from(BUCKET).download(fotoPath)
      if (error || !blob) return null
      const tipo = blob.type && TIPOS_IMAGEM[blob.type] ? blob.type : 'image/jpeg'
      const caminho = `votacao/${referencia}/capa-candidatura.${TIPOS_IMAGEM[tipo]}`
      const buffer = Buffer.from(await blob.arrayBuffer())
      const { error: errUp } = await sb.storage.from('site').upload(caminho, buffer, { contentType: tipo, upsert: true })
      if (errUp) return null
      return urlPublica(caminho)
    } catch {
      return null
    }
  }

  // Cria um rascunho para cada candidatura aprovada que ainda não tem montra.
  async function sincronizarAprovadas() {
    const [{ data: aprovadas, error: e1 }, { data: existentes, error: e2 }] = await Promise.all([
      sb.from('candidaturas').select('referencia, projecto, equipa, municipio, area, descricao, foto_path').eq('status', 'aprovada'),
      sb.from('votacao_projetos').select('referencia'),
    ])
    if (e1) throw e1
    if (e2) throw e2
    const ja = new Set((existentes || []).map((p) => p.referencia))
    const novas = (aprovadas || []).filter((c) => !ja.has(c.referencia))
    for (const c of novas) {
      const capa = await copiarFoto(c.referencia, c.foto_path)
      const descricao = texto(c.descricao, 6000)
      const { error } = await sb.from('votacao_projetos').insert({
        referencia: c.referencia,
        slug: await slugLivre(c.projecto || c.referencia),
        nome: texto(c.projecto, 120) || c.referencia,
        equipa: texto(c.equipa, 120) || null,
        municipio: c.municipio || null,
        area: c.area || null,
        resumo: descricao ? `${descricao.slice(0, 200)}${descricao.length > 200 ? '…' : ''}` : null,
        descricao: descricao || null,
        capa_url: capa,
        estado: 'rascunho',
      })
      if (error && error.code !== '23505') throw error
    }
    return novas.length
  }

  async function lerConfig() {
    const { data } = await sb.from('site_conteudo').select('valor, actualizado_em, actualizado_por').eq('chave', 'votacao').maybeSingle()
    return { ativa: false, titulo: '', texto: '', encerra_em: null, ...(data?.valor || {}), actualizado_em: data?.actualizado_em || null, actualizado_por: data?.actualizado_por || null }
  }

  // ── Lista completa (com totais de votos) ──
  app.get('/api/votacao', requireAdmin, requireService, asyncRoute(async (_req, res) => {
    let criados = 0
    try {
      criados = await sincronizarAprovadas()
    } catch (e) {
      if (tabelaEmFalta(e)) return res.json({ migracaoPendente: true, projetos: [], config: await lerConfig() })
      throw e
    }
    const [{ data: projetos, error }, { data: totais }, { data: cands }] = await Promise.all([
      sb.from('votacao_projetos').select('*').order('destaque', { ascending: false }).order('ordem').order('criado_em', { ascending: false }),
      sb.from('votacao_totais').select('*'),
      sb.from('candidaturas').select('referencia, status, selo_tecnocrata, user_id'),
    ])
    if (error) throw error
    const porId = new Map((totais || []).map((t) => [t.projeto_id, t]))
    const porRef = new Map((cands || []).map((c) => [c.referencia, c]))
    res.json({
      criados,
      config: await lerConfig(),
      projetos: (projetos || []).map((p) => ({
        ...p,
        votos: porId.get(p.id) || { total: 0, hoje: 0, semana: 0, eleitores: 0 },
        candidatura_status: porRef.get(p.referencia)?.status || null,
        selo_tecnocrata: Boolean(porRef.get(p.referencia)?.selo_tecnocrata),
      })),
    })
  }))

  // ── Votos por dia de um projecto (últimos 30 dias) ──
  app.get('/api/votacao/:id/votos', requireAdmin, requireService, asyncRoute(async (req, res) => {
    if (!UUID.test(req.params.id)) throw erroHttp(400, 'Projecto inválido.')
    const desde = new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10)
    const { data, error } = await sb.from('votacao_votos').select('dia, canal').eq('projeto_id', req.params.id).gte('dia', desde).limit(50000)
    if (error) throw error
    const dias = {}
    const canais = { email: 0, whatsapp: 0 }
    for (const v of data || []) {
      dias[v.dia] = (dias[v.dia] || 0) + 1
      canais[v.canal] = (canais[v.canal] || 0) + 1
    }
    res.json({ dias: Object.entries(dias).sort(([a], [b]) => a.localeCompare(b)).map(([dia, total]) => ({ dia, total })), canais })
  }))

  // ── Editar a montra ──
  app.patch('/api/votacao/:id', requireAdmin, requireService, asyncRoute(async (req, res) => {
    if (!UUID.test(req.params.id)) throw erroHttp(400, 'Projecto inválido.')
    const { patch, erros } = validarEdicao(req.body || {})
    if (erros.length) return res.status(400).json({ error: erros[0], erros })
    if (patch.slug) patch.slug = await slugLivre(patch.slug, req.params.id)
    patch.actualizado_em = new Date().toISOString()
    patch.actualizado_por = req.admin.email
    const { data, error } = await sb.from('votacao_projetos').update(patch).eq('id', req.params.id).select().single()
    if (error) throw error
    await registos.auditar({
      actor: req.admin.email, actor_nome: req.admin.name, accao: 'votacao.editar',
      alvo_tipo: 'votacao', alvo_id: data.referencia || data.id, detalhes: { campos: Object.keys(patch).filter((k) => !k.startsWith('actualizado')) }, ip: ipDe(req),
    })
    res.json({ ok: true, projeto: data })
  }))

  // ── Publicar / ocultar / voltar a rascunho ──
  app.post('/api/votacao/:id/estado', requireAdmin, requireService, asyncRoute(async (req, res) => {
    if (!UUID.test(req.params.id)) throw erroHttp(400, 'Projecto inválido.')
    const estado = String(req.body?.estado || '')
    if (!ESTADOS_PROJETO.includes(estado)) throw erroHttp(400, 'Estado inválido.')
    const { data: actual, error: errLer } = await sb.from('votacao_projetos').select('*').eq('id', req.params.id).maybeSingle()
    if (errLer) throw errLer
    if (!actual) throw erroHttp(404, 'Projecto não encontrado.')
    if (estado === 'publicado') {
      const faltam = []
      if (!actual.nome) faltam.push('nome')
      if (!actual.capa_url) faltam.push('foto de capa')
      if (!actual.resumo) faltam.push('resumo')
      if (faltam.length) return res.status(400).json({ error: `Antes de publicar, preenche: ${faltam.join(', ')}.` })
    }
    const patch = { estado, actualizado_em: new Date().toISOString(), actualizado_por: req.admin.email }
    const primeiraVez = estado === 'publicado' && !actual.publicado_em
    if (primeiraVez) patch.publicado_em = patch.actualizado_em
    const { data, error } = await sb.from('votacao_projetos').update(patch).eq('id', req.params.id).select().single()
    if (error) throw error

    const tarefas = [registos.auditar({
      actor: req.admin.email, actor_nome: req.admin.name, accao: `votacao.${estado}`,
      alvo_tipo: 'votacao', alvo_id: data.referencia || data.id, detalhes: { de: actual.estado, para: estado, nome: data.nome }, ip: ipDe(req),
    })]
    if (primeiraVez && data.referencia) {
      const { data: cand } = await sb.from('candidaturas').select('user_id').eq('referencia', data.referencia).maybeSingle()
      if (cand?.user_id) {
        tarefas.push(registos.notificar({
          destino: 'utilizador', user_id: cand.user_id, tipo: 'votacao',
          titulo: 'O teu projecto está em votação!',
          corpo: `${data.nome} já aparece na votação pública do TECNATO. Partilha o link e pede apoio.`,
          link: `/votar/${data.slug}`,
        }))
      }
    }
    await Promise.all(tarefas)
    res.json({ ok: true, projeto: data })
  }))

  // ── Imagens da montra (capa, protótipo, membros) → bucket público "site" ──
  app.post('/api/votacao/upload', requireAdmin, requireService, asyncRoute(async (req, res) => {
    const { projetoId, tipo, contentType, dataBase64 } = req.body || {}
    if (!UUID.test(String(projetoId || ''))) throw erroHttp(400, 'Projecto inválido.')
    if (!['capa', 'prototipo', 'membro'].includes(tipo)) throw erroHttp(400, 'Tipo de imagem inválido.')
    const ext = TIPOS_IMAGEM[contentType]
    if (!ext) throw erroHttp(400, 'Usa uma imagem JPG, PNG ou WEBP.')
    const buffer = Buffer.from(String(dataBase64 || ''), 'base64')
    if (!buffer.length) throw erroHttp(400, 'Ficheiro vazio.')
    if (buffer.length > 3_000_000) throw erroHttp(400, 'Imagem demasiado grande (máx. 3 MB).')
    const caminho = `votacao/${projetoId}/${tipo}-${Date.now()}.${ext}`
    const { error } = await sb.storage.from('site').upload(caminho, buffer, { contentType, upsert: false })
    if (error) throw error
    res.json({ ok: true, url: urlPublica(caminho) })
  }))

  // ── Configuração da votação (aparece no site) ──
  app.put('/api/votacao/config', requireAdmin, requireService, asyncRoute(async (req, res) => {
    const corpo = req.body || {}
    let encerra = null
    if (corpo.encerra_em) {
      const d = new Date(corpo.encerra_em)
      if (Number.isNaN(d.getTime())) throw erroHttp(400, 'Data de encerramento inválida.')
      encerra = d.toISOString()
    }
    const valor = { ativa: corpo.ativa === true, botao_menu: corpo.botao_menu !== false, votos_abertos: corpo.votos_abertos !== false, titulo: texto(corpo.titulo, 120), texto: texto(corpo.texto, 600), encerra_em: encerra }
    const { error } = await sb.from('site_conteudo').upsert(
      { chave: 'votacao', valor, actualizado_em: new Date().toISOString(), actualizado_por: req.admin.email },
      { onConflict: 'chave' },
    )
    if (error) throw error
    await registos.auditar({ actor: req.admin.email, actor_nome: req.admin.name, accao: 'votacao.config', alvo_tipo: 'votacao', alvo_id: 'config', detalhes: valor, ip: ipDe(req) })
    res.json({ ok: true, config: await lerConfig() })
  }))
}
