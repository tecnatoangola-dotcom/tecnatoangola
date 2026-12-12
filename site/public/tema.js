// Aplica o modo claro/escuro antes de a página pintar (evita o "flash" branco).
// Preferência guardada em localStorage; sem preferência, segue o sistema.
;(function () {
  try {
    var guardado = localStorage.getItem('tecnato:tema')
    var escuro = guardado ? guardado === 'escuro' : window.matchMedia('(prefers-color-scheme: dark)').matches
    if (escuro) document.documentElement.classList.add('dark')
  } catch (e) {
    /* localStorage indisponível */
  }
})()
