// Exportação de relatórios de cada aba do painel: CSV (Excel/Sheets) e PDF.
// colunas: [{ chave, titulo, largura?, formato?(valor, linha) }]

function valorDe(coluna, linha) {
  const bruto = typeof coluna.chave === 'function' ? coluna.chave(linha) : linha[coluna.chave]
  return coluna.formato ? coluna.formato(bruto, linha) : bruto
}

function descarregar(blob, nome) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const hoje = () => new Date().toISOString().slice(0, 10)

export function exportarCsv({ nome, colunas, linhas }) {
  const aspas = (v) => `"${String(v ?? '').replaceAll('"', '""').replace(/\r?\n/g, ' ')}"`
  const conteudo = [
    colunas.map((c) => aspas(c.titulo)).join(';'),
    ...linhas.map((l) => colunas.map((c) => aspas(valorDe(c, l))).join(';')),
  ].join('\r\n')
  // BOM para o Excel abrir os acentos correctamente
  descarregar(new Blob(['﻿', conteudo], { type: 'text/csv;charset=utf-8' }), `tecnato-${nome}-${hoje()}.csv`)
}

export async function exportarPdf({ nome, titulo, subtitulo, colunas, linhas, resumo = [] }) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ orientation: colunas.length > 5 ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' })
  const L = doc.internal.pageSize.getWidth()
  const A = doc.internal.pageSize.getHeight()

  doc.setFillColor(18, 19, 18)
  doc.rect(0, 0, L, 26, 'F')
  doc.setFillColor(255, 196, 0)
  doc.rect(0, 26, L, 1.2, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  doc.text(titulo, 14, 13)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(200, 200, 194)
  doc.text(`TECNATO · Painel de administração · ${subtitulo || ''}`.trim(), 14, 20)
  doc.text(new Date().toLocaleString('pt-PT'), L - 14, 13, { align: 'right' })

  let y = 34
  if (resumo.length) {
    const larg = (L - 28) / resumo.length
    resumo.forEach(([rotulo, valor], i) => {
      const x = 14 + i * larg
      doc.setDrawColor(214, 214, 206)
      doc.rect(x, y, larg - 3, 15)
      doc.setFontSize(7)
      doc.setTextColor(110, 111, 106)
      doc.text(String(rotulo).toUpperCase(), x + 3, y + 5)
      doc.setFontSize(12)
      doc.setTextColor(18, 19, 18)
      doc.setFont('helvetica', 'bold')
      doc.text(String(valor), x + 3, y + 12)
      doc.setFont('helvetica', 'normal')
    })
    y += 21
  }

  autoTable(doc, {
    startY: y,
    head: [colunas.map((c) => c.titulo)],
    body: linhas.map((l) => colunas.map((c) => String(valorDe(c, l) ?? '—'))),
    styles: { font: 'helvetica', fontSize: 8, cellPadding: 2.2, textColor: [40, 41, 39], lineColor: [226, 226, 220], lineWidth: 0.1 },
    headStyles: { fillColor: [18, 19, 18], textColor: [255, 196, 0], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [247, 247, 243] },
    columnStyles: Object.fromEntries(colunas.map((c, i) => [i, c.largura ? { cellWidth: c.largura } : {}])),
    margin: { left: 14, right: 14 },
    didDrawPage: () => {
      doc.setFontSize(7.5)
      doc.setTextColor(140, 140, 134)
      doc.text(`Página ${doc.internal.getNumberOfPages()} · ${linhas.length} registos · confidencial`, 14, A - 8)
    },
  })

  doc.save(`tecnato-${nome}-${hoje()}.pdf`)
}
