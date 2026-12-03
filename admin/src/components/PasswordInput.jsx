import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

// Campo de palavra-passe com botão para mostrar/ocultar o texto.
// Aceita as mesmas props de um <input>; o `className` aplica-se ao input.
export default function PasswordInput({ className = '', ...props }) {
  const [visivel, setVisivel] = useState(false)
  const Icone = visivel ? EyeOff : Eye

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
        aria-label={visivel ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
        aria-pressed={visivel}
        aria-controls={props.id}
        title={visivel ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-white/50 transition-colors hover:text-white focus-visible:text-brand focus-visible:outline-none"
      >
        <Icone className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  )
}
