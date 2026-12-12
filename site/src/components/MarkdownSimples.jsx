// Markdown para mensagens de chat (Tecnocrata, mensagens do perfil):
// parágrafos, títulos, listas (com sub-níveis), tabelas, citações, blocos de código,
// linhas, **negrito**, *itálico*, `código` e [links](https://…).
function linkSeguro(href) {
  try {
    const u = new URL(href, 'https://tecnatoangola.com')
    return ['https:', 'http:', 'mailto:', 'tel:'].includes(u.protocol) ? u.href : null
  } catch {
    return null
  }
}

function inline(texto, prefixo) {
  const partes = []
  const regex = /\*\*([^*]+)\*\*|__([^_]+)__|\*([^*\s][^*]*)\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s)]+)/g
  let ultimo = 0
  let m
  let k = 0
  while ((m = regex.exec(texto)) !== null) {
    if (m.index > ultimo) partes.push(texto.slice(ultimo, m.index))
    const chave = `${prefixo}-${k++}`
    if (m[1] !== undefined || m[2] !== undefined) partes.push(<strong key={chave} className="font-semibold text-ink">{m[1] ?? m[2]}</strong>)
    else if (m[3] !== undefined) partes.push(<em key={chave}>{m[3]}</em>)
    else if (m[4] !== undefined) partes.push(<code key={chave} className="bg-ink/[0.06] px-1 py-0.5 font-mono text-[13px]">{m[4]}</code>)
    else {
      const href = linkSeguro(m[6] ?? m[7])
      const rotulo = m[5] ?? m[7]
      partes.push(href
        ? <a key={chave} href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer" className="font-medium underline decoration-brand decoration-2 underline-offset-2 hover:text-brand-deep">{rotulo}</a>
        : rotulo)
    }
    ultimo = regex.lastIndex
  }
  if (ultimo < texto.length) partes.push(texto.slice(ultimo))
  return partes
}

const celulas = (linha) => linha.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
const ehSeparadorTabela = (linha) => /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/.test(linha.trim())

// Índice da próxima linha não vazia (os modelos às vezes deixam linhas em branco dentro das tabelas).
function proximaCheia(linhas, desde) {
  let j = desde
  while (j < linhas.length && !linhas[j].trim()) j += 1
  return j
}
const ehLinhaTabela = (l) => /^\s*\|.*\|\s*$/.test(l || '')

function analisar(texto) {
  const linhas = String(texto || '').replace(/\r\n?/g, '\n').split('\n')
  const blocos = []
  let i = 0
  while (i < linhas.length) {
    const linha = linhas[i]
    const t = linha.trim()
    if (!t) { i += 1; continue }

    if (t.startsWith('```')) {
      const codigo = []
      i += 1
      while (i < linhas.length && !linhas[i].trim().startsWith('```')) codigo.push(linhas[i++])
      i += 1
      blocos.push({ tipo: 'code', texto: codigo.join('\n') })
      continue
    }
    const sep = proximaCheia(linhas, i + 1)
    if (t.includes('|') && sep < linhas.length && ehSeparadorTabela(linhas[sep])) {
      const cabecalho = celulas(t)
      const corpo = []
      i = sep + 1
      while (i < linhas.length) {
        const j = proximaCheia(linhas, i)
        if (j >= linhas.length || !ehLinhaTabela(linhas[j])) break
        corpo.push(celulas(linhas[j]))
        i = j + 1
      }
      blocos.push({ tipo: 'table', cabecalho, corpo })
      continue
    }
    const titulo = t.match(/^(#{1,6})\s+(.+)/)
    if (titulo) { blocos.push({ tipo: 'h', nivel: titulo[1].length, texto: titulo[2].replace(/#+$/, '').trim() }); i += 1; continue }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(t)) { blocos.push({ tipo: 'hr' }); i += 1; continue }
    if (t.startsWith('>')) {
      const cit = []
      while (i < linhas.length && linhas[i].trim().startsWith('>')) cit.push(linhas[i++].trim().replace(/^>\s?/, ''))
      blocos.push({ tipo: 'quote', texto: cit.join(' ') })
      continue
    }
    if (/^([-*•+]|\d+[.)])\s+/.test(t)) {
      const itens = []
      const numerada = /^\d/.test(t)
      const inicio = numerada ? Number(t.match(/^(\d+)/)[1]) : 1
      while (i < linhas.length) {
        const l = linhas[i]
        const lt = l.trim()
        if (!lt) {
          // Lista continua se a próxima linha não vazia também for item
          const seguinte = linhas.slice(i + 1).find((x) => x.trim())
          if (seguinte && /^\s*([-*•+]|\d+[.)])\s+/.test(seguinte)) { i += 1; continue }
          break
        }
        const item = l.match(/^(\s*)([-*•+]|\d+[.)])\s+(.*)/)
        if (!item) {
          if (/^\s{2,}/.test(l) && itens.length) { itens[itens.length - 1].texto += ` ${lt}`; i += 1; continue }
          break
        }
        const recuo = item[1].replace(/\t/g, '    ').length
        // Um item de outro tipo (numerado vs. marcador) no nível de topo começa outra lista.
        if (recuo < 2 && itens.length && /^\d/.test(item[2]) !== numerada) break
        if (recuo >= 2 && itens.length) itens[itens.length - 1].filhos.push(item[3])
        else itens.push({ texto: item[3], filhos: [] })
        i += 1
      }
      blocos.push({ tipo: numerada ? 'ol' : 'ul', inicio, itens })
      continue
    }
    const para = [t]
    i += 1
    while (i < linhas.length) {
      const prox = linhas[i].trim()
      if (!prox || /^(#{1,6}\s|```|>|[-*•+]\s|\d+[.)]\s|(-{3,}|\*{3,})$)/.test(prox) || (prox.includes('|') && ehSeparadorTabela(linhas[proximaCheia(linhas, i + 1)] || ''))) break
      para.push(prox)
      i += 1
    }
    blocos.push({ tipo: 'p', linhas: para })
  }
  return blocos
}

export default function MarkdownSimples({ texto }) {
  return analisar(texto).map((b, i) => {
    const k = String(i)
    switch (b.tipo) {
      case 'h':
        return <p key={k} className={`mt-4 mb-1.5 font-semibold tracking-[-0.02em] text-ink first:mt-0 ${b.nivel <= 2 ? 'text-lg' : 'text-base'}`}>{inline(b.texto, k)}</p>
      case 'hr':
        return <hr key={k} className="my-4 border-line" />
      case 'quote':
        return <blockquote key={k} className="my-3 border-l-2 border-brand bg-brand/[0.07] px-4 py-2 text-ink/85">{inline(b.texto, k)}</blockquote>
      case 'code':
        return <pre key={k} className="my-3 overflow-x-auto border border-line bg-ink/[0.04] p-3 font-mono text-[13px] leading-relaxed">{b.texto}</pre>
      case 'table':
        return (
          <div key={k} className="my-3 overflow-x-auto border border-line">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-ink/[0.04]">
                <tr>{b.cabecalho.map((c, j) => <th key={j} className="border-b border-line px-3 py-2 font-mono text-[10px] font-medium tracking-[0.1em] text-ink/60 uppercase">{inline(c, `${k}-h${j}`)}</th>)}</tr>
              </thead>
              <tbody>
                {b.corpo.map((linha, r) => (
                  <tr key={r} className="border-b border-line last:border-b-0 even:bg-ink/[0.02]">
                    {b.cabecalho.map((_, j) => <td key={j} className="px-3 py-2 align-top">{inline(linha[j] || '', `${k}-${r}-${j}`)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      case 'ul':
      case 'ol': {
        const Lista = b.tipo
        return (
          <Lista key={k} start={b.tipo === 'ol' && b.inicio !== 1 ? b.inicio : undefined} className={`my-2 ml-5 space-y-1 ${b.tipo === 'ul' ? 'list-disc marker:text-brand' : 'list-decimal marker:font-mono marker:text-[13px] marker:text-ink/50'}`}>
            {b.itens.map((it, j) => (
              <li key={j} className="pl-1">
                {inline(it.texto, `${k}-${j}`)}
                {it.filhos.length > 0 && (
                  <ul className="mt-1 ml-4 list-[circle] space-y-0.5 marker:text-ink/40">
                    {it.filhos.map((f, n) => <li key={n}>{inline(f, `${k}-${j}-${n}`)}</li>)}
                  </ul>
                )}
              </li>
            ))}
          </Lista>
        )
      }
      default:
        return (
          <p key={k} className="my-2 first:mt-0 last:mb-0">
            {b.linhas.map((l, j) => <span key={j}>{j > 0 && <br />}{inline(l, `${k}-${j}`)}</span>)}
          </p>
        )
    }
  })
}
