// Markdown leve para mensagens de chat: parágrafos, listas, **negrito**, *itálico* e `código`.
function inline(texto, prefixo) {
  const partes = []
  const regex = /\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`/g
  let ultimo = 0
  let m
  let k = 0
  while ((m = regex.exec(texto)) !== null) {
    if (m.index > ultimo) partes.push(texto.slice(ultimo, m.index))
    if (m[1] !== undefined) partes.push(<strong key={`${prefixo}-b${k++}`} className="font-semibold">{m[1]}</strong>)
    else if (m[2] !== undefined) partes.push(<em key={`${prefixo}-i${k++}`}>{m[2]}</em>)
    else partes.push(<code key={`${prefixo}-c${k++}`} className="bg-ink/5 px-1 py-0.5 text-[13px]">{m[3]}</code>)
    ultimo = regex.lastIndex
  }
  if (ultimo < texto.length) partes.push(texto.slice(ultimo))
  return partes
}

export default function MarkdownSimples({ texto }) {
  const blocos = []
  let lista = null
  const fechar = () => {
    if (lista) blocos.push(lista)
    lista = null
  }
  for (const linha of String(texto || '').split('\n')) {
    const t = linha.trim()
    if (!t) {
      fechar()
      continue
    }
    const bullet = t.match(/^[-*•]\s+(.+)/)
    const numero = t.match(/^(\d+)[.)]\s+(.+)/)
    if (bullet || numero) {
      const tipo = bullet ? 'ul' : 'ol'
      if (!lista || lista.tipo !== tipo) {
        fechar()
        lista = { tipo, itens: [] }
      }
      lista.itens.push(bullet ? bullet[1] : numero[2])
      continue
    }
    fechar()
    blocos.push({ tipo: 'p', texto: t.replace(/^#+\s*/, '') })
  }
  fechar()
  return blocos.map((b, i) => {
    if (b.tipo === 'p') return <p key={i} className="my-1.5 first:mt-0 last:mb-0">{inline(b.texto, String(i))}</p>
    const Lista = b.tipo
    return (
      <Lista key={i} className={`my-2 ml-5 space-y-1 ${b.tipo === 'ul' ? 'list-disc marker:text-brand' : 'list-decimal marker:text-ink/50'}`}>
        {b.itens.map((it, j) => <li key={j}>{inline(it, `${i}-${j}`)}</li>)}
      </Lista>
    )
  })
}
