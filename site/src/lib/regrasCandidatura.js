// Regras da candidatura partilhadas pelo browser (formulário, Tecnocrata) e pelas
// funções do servidor (/api/tecnocrata). Sem dependências: funciona nos dois lados.

export const MUNICIPIOS = [
  'Belas', 'Cacuaco', 'Camama', 'Cazenga', 'Hoji ya Henda', 'Ingombotas', 'Kilamba', 'Kilamba Kiaxi',
  'Maianga', 'Mulenvos', 'Mussulo', 'Rangel', 'Samba', 'Sambizanga', 'Talatona', 'Viana',
]

export const AREAS = [
  'Gestão e Administração',
  'Ciência e Investigação',
  'Tecnologia e Inovação',
  'Empreendedorismo e Negócios',
  'Impacto Social e Comunitário',
  'Invenções e Criações Próprias',
  'Outra área',
]

export const VIDEO_MAX_MB = 50
export const VIDEO_MAX_SEGUNDOS = 60
export const FOTO_MAX_MB = 10
export const DESCRICAO_MIN = 40
export const DESCRICAO_MAX = 800

// Campos de texto da candidatura, pela ordem em que a Tecnocrata os pede.
export const CAMPOS = [
  { chave: 'equipa', rotulo: 'Nome da equipa', pergunta: 'Como se chama a tua equipa? (Se trabalhas sozinho, podes usar o teu nome.)' },
  { chave: 'projecto', rotulo: 'Nome do projecto', pergunta: 'Qual é o nome do projecto?' },
  { chave: 'area', rotulo: 'Área', pergunta: `Em que área se encaixa o projecto? Opções: ${AREAS.join(', ')}.` },
  { chave: 'municipio', rotulo: 'Município', pergunta: `Que município de Luanda representas? (${MUNICIPIOS.join(', ')})` },
  { chave: 'descricao', rotulo: 'Descrição', pergunta: 'Conta-me, por palavras tuas: que problema queres resolver, como o projecto o resolve e que impacto esperas?' },
  { chave: 'whatsapp', rotulo: 'WhatsApp', pergunta: 'Qual é o número de WhatsApp para a equipa TECNATO te contactar?' },
  { chave: 'email', rotulo: 'Email (opcional)', pergunta: 'Queres deixar um email de contacto? (É opcional — podes responder "não".)', opcional: true },
]

// Sugestões de documentos de apoio por área (não obrigatórios: só vídeo e foto são).
export const DOCUMENTOS_POR_AREA = {
  'Gestão e Administração': ['Organograma ou divisão de funções da equipa', 'Orçamento simples do projecto', 'Plano de actividades (3 a 6 meses)'],
  'Ciência e Investigação': ['Resumo da investigação (1 página)', 'Metodologia usada', 'Resultados preliminares, gráficos ou fotos do trabalho'],
  'Tecnologia e Inovação': ['Fotos ou demonstração do protótipo', 'Descrição técnica curta (como funciona)', 'Link para repositório ou aplicação, se existir'],
  'Empreendedorismo e Negócios': ['Modelo de negócio (quem paga e porquê)', 'Estimativa de custos e receitas', 'Clientes ou parceiros já contactados'],
  'Impacto Social e Comunitário': ['Comunidade beneficiada e quantas pessoas', 'Fotos ou testemunhos de acções já feitas', 'Parcerias locais (escolas, igrejas, associações)'],
  'Invenções e Criações Próprias': ['Esboços, desenhos ou esquemas da invenção', 'Fotos do protótipo', 'Prova de autoria (datas, rascunhos, registos)'],
  'Outra área': ['Fotos do trabalho já feito', 'Resumo do projecto em 1 página'],
}
export const DOCUMENTOS_BASE = [
  `Vídeo da equipa (até ${VIDEO_MAX_SEGUNDOS} s e ${VIDEO_MAX_MB} MB) — obrigatório`,
  'Foto da equipa (JPG, PNG ou WebP) — obrigatória',
]

export function normalizar(texto) {
  return String(texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
}

export function escolherDaLista(valor, lista) {
  const alvo = normalizar(valor)
  if (!alvo) return null
  const exacto = lista.find((item) => normalizar(item) === alvo)
  if (exacto) return exacto
  // Prefere a opção mais longa contida no texto ("Kilamba Kiaxi" antes de "Kilamba")
  const contidas = lista.filter((item) => alvo.includes(normalizar(item))).sort((a, b) => b.length - a.length)
  if (contidas.length) return contidas[0]
  const prefixo = lista.find((item) => alvo.length >= 4 && normalizar(item).startsWith(alvo))
  if (prefixo) return prefixo
  const primeiraPalavra = lista.find((item) => alvo.length >= 4 && normalizar(item).split(' ')[0] === alvo.split(' ')[0])
  return primeiraPalavra || null
}

// Devolve { valor, erro } — valor normalizado ou erro em português.
export function validarCampo(chave, bruto) {
  const texto = typeof bruto === 'string' ? bruto.trim() : bruto == null ? '' : String(bruto).trim()
  switch (chave) {
    case 'equipa':
    case 'projecto':
      if (texto.length < 2) return { valor: null, erro: 'Precisa de pelo menos 2 caracteres.' }
      return { valor: texto.slice(0, 120), erro: null }
    case 'municipio': {
      const m = escolherDaLista(texto, MUNICIPIOS)
      return m ? { valor: m, erro: null } : { valor: null, erro: 'Escolhe um dos municípios de Luanda da lista.' }
    }
    case 'area': {
      const a = escolherDaLista(texto, AREAS)
      return a ? { valor: a, erro: null } : { valor: null, erro: 'Escolhe uma das áreas da lista.' }
    }
    case 'whatsapp': {
      const digitos = texto.replace(/\D/g, '')
      if (digitos.length < 9 || digitos.length > 15) return { valor: null, erro: 'Número de WhatsApp inválido (mínimo 9 dígitos).' }
      return { valor: texto.replace(/[^\d+\s]/g, '').replace(/\s+/g, ' ').slice(0, 24), erro: null }
    }
    case 'email': {
      if (!texto || /^(nao|não|no|sem|nenhum)\b/i.test(texto)) return { valor: '', erro: null }
      if (!/^\S+@\S+\.\S+$/.test(texto)) return { valor: null, erro: 'Email inválido.' }
      return { valor: texto.toLowerCase().slice(0, 160), erro: null }
    }
    case 'descricao':
      if (texto.length < DESCRICAO_MIN) return { valor: null, erro: `A descrição precisa de pelo menos ${DESCRICAO_MIN} caracteres.` }
      return { valor: texto.slice(0, DESCRICAO_MAX), erro: null }
    default:
      return { valor: null, erro: 'Campo desconhecido.' }
  }
}

// Campos obrigatórios ainda por preencher (o email é opcional, mas conta como
// "respondido" quando o utilizador disse que não quer deixar).
export function camposEmFalta(dados = {}) {
  return CAMPOS.filter((c) => {
    const v = dados[c.chave]
    if (c.opcional) return v === undefined || v === null
    return !v || validarCampo(c.chave, v).erro
  }).map((c) => c.chave)
}

// Só os obrigatórios (o email pode ficar por responder sem bloquear a submissão).
export function obrigatoriosEmFalta(dados = {}) {
  return camposEmFalta(dados).filter((k) => k !== 'email')
}

export function progresso(dados = {}, { video = false, foto = false } = {}) {
  const obrigatorios = CAMPOS.length + 2
  const feitos = CAMPOS.length - camposEmFalta(dados).length + (video ? 1 : 0) + (foto ? 1 : 0)
  return Math.round((feitos / obrigatorios) * 100)
}

export function documentosSugeridos(area) {
  return [...DOCUMENTOS_BASE, ...(DOCUMENTOS_POR_AREA[area] || [])]
}
