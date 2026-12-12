import { useState } from 'react'
import { useIdioma } from '../i18n/idioma.jsx'

const ROTULOS = {
  pt: { mostrar: 'Mostrar palavra-passe', ocultar: 'Ocultar palavra-passe' },
  en: { mostrar: 'Show password', ocultar: 'Hide password' },
}

// Campo de palavra-passe com botão para mostrar/ocultar o texto.
// Aceita as mesmas props de um <input>; o `className` aplica-se ao input.
export default function PasswordInput({ className = '', ...props }) {
  const [visivel, setVisivel] = useState(false)
  const { lang } = useIdioma()
  const r = ROTULOS[lang] || ROTULOS.pt
  const rotulo = visivel ? r.ocultar : r.mostrar

  return (
    <div className="relative">
      <input
        {...props}
        type={visivel ? 'text' : 'password'}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className={`${className} pr-12`}
      />
      <button
        type="button"
        onClick={() => setVisivel((v) => !v)}
        aria-label={rotulo}
        aria-pressed={visivel}
        aria-controls={props.id}
        title={rotulo}
        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-ink/45 transition-colors hover:text-ink focus-visible:text-ink focus-visible:outline-none"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
          {visivel && <path d="M3 3l18 18" />}
        </svg>
      </button>
    </div>
  )
}
