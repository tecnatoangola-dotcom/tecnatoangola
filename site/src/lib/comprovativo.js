// Comprovativo de candidatura em PDF (A4), gerado no browser.
// jsPDF só é descarregado quando o utilizador pede o comprovativo.

const COR = {
  noite: [18, 19, 19],
  tinta: [40, 41, 39],
  suave: [110, 111, 106],
  linha: [214, 214, 206],
  papel: [245, 244, 240],
  amarelo: [255, 196, 0],
  amareloEscuro: [168, 98, 0],
  verde: [21, 128, 61],
}

const ESTADOS = {
  pt: { submetida: 'Enviada — em análise', em_verificacao: 'Em verificação', aprovada: 'Aprovada', rejeitada: 'Não seleccionada' },
  en: { submetida: 'Submitted — under review', em_verificacao: 'Under review', aprovada: 'Approved', rejeitada: 'Not selected' },
}

const T = {
  pt: {
    titulo: 'Comprovativo de candidatura',
    referencia: 'Referência',
    projecto: 'Projecto', equipa: 'Equipa', area: 'Área', municipio: 'Município',
    whatsapp: 'WhatsApp', email: 'Email', submetida: 'Submetida em', estado: 'Estado actual', titular: 'Conta',
    descricao: 'Descrição do projecto',
    percurso: 'Próximos passos',
    passos: ['Recebida', 'Verificação pela equipa', 'Decisão comunicada no perfil'],
    seloTitulo: 'SELO TECNOCRATA',
    seloTexto: 'Candidatura preparada com a ajuda da Tecnocrata, a partir das respostas do candidato.',
    nota: 'Este comprovativo confirma que a candidatura foi recebida. Não representa selecção automática.',
    acompanhar: 'Acompanha o estado em tecnatoangola.com/perfil',
    gerado: 'Gerado em',
    ficheiro: 'comprovativo',
  },
  en: {
    titulo: 'Application receipt',
    referencia: 'Reference',
    projecto: 'Project', equipa: 'Team', area: 'Field', municipio: 'Municipality',
    whatsapp: 'WhatsApp', email: 'Email', submetida: 'Submitted on', estado: 'Current status', titular: 'Account',
    descricao: 'Project description',
    percurso: 'Next steps',
    passos: ['Received', 'Review by the team', 'Decision shown in your profile'],
    seloTitulo: 'TECNOCRATA SEAL',
    seloTexto: "Application prepared with Tecnocrata's help, from the applicant's own answers.",
    nota: 'This receipt confirms the application was received. It does not mean automatic selection.',
    acompanhar: 'Follow its status at tecnatoangola.com/perfil',
    gerado: 'Generated on',
    ficheiro: 'receipt',
  },
}

async function imagemComoDataUrl(url) {
  try {
    const r = await fetch(url)
    if (!r.ok) return null
    const blob = await r.blob()
    return await new Promise((resolve) => {
      const leitor = new FileReader()
      leitor.onload = () => resolve(leitor.result)
      leitor.onerror = () => resolve(null)
      leitor.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

function dataLonga(iso, lang) {
  const d = iso ? new Date(iso) : new Date()
  return d.toLocaleString(lang === 'en' ? 'en-GB' : 'pt-PT', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function desenharSelo(doc, cx, cy, r, texto) {
  doc.setFillColor(...COR.amarelo)
  doc.circle(cx, cy, r, 'F')
  doc.setDrawColor(...COR.noite)
  doc.setLineWidth(0.5)
  doc.circle(cx, cy, r - 1.6, 'S')
  doc.setLineWidth(0.2)
  doc.circle(cx, cy, r - 2.6, 'S')
  // estrela de 8 pontas no centro
  const pontos = []
  for (let i = 0; i < 16; i += 1) {
    const ang = (Math.PI / 8) * i - Math.PI / 2
    const raio = i % 2 === 0 ? r * 0.34 : r * 0.15
    pontos.push([cx + Math.cos(ang) * raio, cy - r * 0.12 + Math.sin(ang) * raio])
  }
  doc.setFillColor(...COR.noite)
  const linhas = pontos.slice(1).map((p, i) => [p[0] - pontos[i][0], p[1] - pontos[i][1]])
  doc.lines(linhas, pontos[0][0], pontos[0][1], [1, 1], 'F', true)
  doc.setTextColor(...COR.noite)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(5.6)
  const [a, b] = texto.split(' ')
  doc.text(a, cx, cy + r * 0.42, { align: 'center' })
  doc.text(b || '', cx, cy + r * 0.62, { align: 'center' })
}

export async function gerarComprovativo(candidatura, { nome, email, lang = 'pt' } = {}) {
  const { jsPDF } = await import('jspdf')
  const t = T[lang] || T.pt
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const L = 210
  const M = 18
  const c = candidatura
  const logo = await imagemComoDataUrl('/logo/TECNATO.png')

  doc.setProperties({ title: `${t.titulo} ${c.referencia}`, subject: c.projecto, author: 'TECNATO', creator: 'tecnatoangola.com' })

  // Cabeçalho
  if (logo) {
    try { doc.addImage(logo, 'PNG', M, 14, 34, 17.4) } catch { /* ignora logo inválido */ }
  } else {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.setTextColor(...COR.noite)
    doc.text('TECNATO', M, 26)
  }
  doc.setFont('courier', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...COR.suave)
  doc.text(t.titulo.toUpperCase(), L - M, 20, { align: 'right' })
  doc.text(`${t.gerado} ${dataLonga(null, lang)}`, L - M, 25, { align: 'right' })

  // Bloco principal escuro com a referência
  const topo = 38
  doc.setFillColor(...COR.noite)
  doc.rect(M, topo, L - 2 * M, 46, 'F')
  doc.setFillColor(...COR.amarelo)
  doc.rect(M, topo, 3, 46, 'F')
  doc.setFont('courier', 'normal'); doc.setFontSize(8); doc.setTextColor(200, 200, 194)
  doc.text(t.referencia.toUpperCase(), M + 10, topo + 11)
  doc.setFont('helvetica', 'bold'); doc.setFontSize(30); doc.setTextColor(...COR.amarelo)
  doc.text(c.referencia, M + 10, topo + 25)
  doc.setFontSize(13); doc.setTextColor(255, 255, 255)
  const tituloProj = doc.splitTextToSize(c.projecto || '', c.selo_tecnocrata ? 110 : 160)
  doc.text(tituloProj.slice(0, 2), M + 10, topo + 35)
  if (c.selo_tecnocrata) desenharSelo(doc, L - M - 22, topo + 23, 15, t.seloTitulo)

  // Campos
  let y = topo + 58
  const campos = [
    [t.equipa, c.equipa], [t.area, c.area],
    [t.municipio, c.municipio], [t.submetida, dataLonga(c.created_at, lang)],
    [t.whatsapp, c.whatsapp], [t.email, c.email || email || '—'],
    [t.estado, (ESTADOS[lang] || ESTADOS.pt)[c.status] || c.status], [t.titular, nome || email || '—'],
  ]
  const colL = (L - 2 * M - 8) / 2
  campos.forEach(([rotulo, valor], i) => {
    const x = M + (i % 2) * (colL + 8)
    const yy = y + Math.floor(i / 2) * 15
    doc.setDrawColor(...COR.linha); doc.setLineWidth(0.3)
    doc.line(x, yy + 7.5, x + colL, yy + 7.5)
    doc.setFont('courier', 'normal'); doc.setFontSize(7); doc.setTextColor(...COR.suave)
    doc.text(String(rotulo).toUpperCase(), x, yy)
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor(...COR.tinta)
    doc.text(doc.splitTextToSize(String(valor || '—'), colL)[0], x, yy + 5.2)
  })
  y += Math.ceil(campos.length / 2) * 15 + 6

  // Descrição
  doc.setFont('courier', 'normal'); doc.setFontSize(7); doc.setTextColor(...COR.suave)
  doc.text(t.descricao.toUpperCase(), M, y)
  doc.setFillColor(...COR.papel)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(...COR.tinta)
  const linhas = doc.splitTextToSize(c.descricao || '—', L - 2 * M - 12).slice(0, 14)
  const altura = linhas.length * 4.8 + 10
  doc.rect(M, y + 3, L - 2 * M, altura, 'F')
  doc.text(linhas, M + 6, y + 10)
  y += altura + 14

  // Selo explicado
  if (c.selo_tecnocrata) {
    doc.setDrawColor(...COR.amarelo); doc.setLineWidth(0.6)
    doc.rect(M, y - 4, L - 2 * M, 14, 'S')
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(...COR.amareloEscuro)
    doc.text(t.seloTitulo, M + 5, y + 1.5)
    doc.setFont('helvetica', 'normal'); doc.setTextColor(...COR.tinta)
    doc.text(t.seloTexto, M + 5, y + 6.5)
    y += 18
  }

  // Próximos passos (linha do tempo)
  doc.setFont('courier', 'normal'); doc.setFontSize(7); doc.setTextColor(...COR.suave)
  doc.text(t.percurso.toUpperCase(), M, y)
  const largura = L - 2 * M
  const passoX = (i) => M + 4 + (i * (largura - 8)) / (t.passos.length - 1)
  doc.setDrawColor(...COR.linha); doc.setLineWidth(0.8)
  doc.line(passoX(0), y + 9, passoX(t.passos.length - 1), y + 9)
  t.passos.forEach((passo, i) => {
    const feito = i === 0
    doc.setFillColor(...(feito ? COR.amarelo : [255, 255, 255]))
    doc.setDrawColor(...(feito ? COR.noite : COR.linha))
    doc.circle(passoX(i), y + 9, 2.6, 'FD')
    doc.setFont('helvetica', feito ? 'bold' : 'normal'); doc.setFontSize(8.5)
    doc.setTextColor(...(feito ? COR.noite : COR.suave))
    const alinhamento = i === 0 ? 'left' : i === t.passos.length - 1 ? 'right' : 'center'
    const x = i === 0 ? passoX(i) - 2.6 : i === t.passos.length - 1 ? passoX(i) + 2.6 : passoX(i)
    doc.text(passo, x, y + 17, { align: alinhamento })
  })

  // Rodapé
  doc.setDrawColor(...COR.linha); doc.setLineWidth(0.3)
  doc.line(M, 272, L - M, 272)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...COR.suave)
  doc.text(t.nota, M, 278)
  doc.text(t.acompanhar, M, 283)
  doc.setFont('courier', 'normal')
  doc.text('tecnatoangola.com', L - M, 283, { align: 'right' })
  doc.setFillColor(...COR.amarelo)
  doc.rect(0, 293, L, 4, 'F')

  doc.save(`tecnato-${t.ficheiro}-${c.referencia}.pdf`)
}
