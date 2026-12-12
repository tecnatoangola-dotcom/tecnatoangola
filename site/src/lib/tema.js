import { useCallback, useEffect, useState } from 'react'

// Modo claro/escuro do site. A classe .dark é aplicada cedo por /tema.js;
// este hook só lê e altera a preferência (guardada em localStorage).
const CHAVE = 'tecnato:tema'

function escuroActivo() {
  return typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
}

export function useTema() {
  const [escuro, setEscuro] = useState(escuroActivo)

  useEffect(() => {
    const sincronizar = () => setEscuro(escuroActivo())
    window.addEventListener('tecnato:tema', sincronizar)
    return () => window.removeEventListener('tecnato:tema', sincronizar)
  }, [])

  const alternar = useCallback(() => {
    const novo = !escuroActivo()
    document.documentElement.classList.toggle('dark', novo)
    try {
      localStorage.setItem(CHAVE, novo ? 'escuro' : 'claro')
    } catch {
      /* ignorar */
    }
    window.dispatchEvent(new Event('tecnato:tema'))
  }, [])

  return { escuro, alternar }
}
