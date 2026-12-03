// Só deixa passar links seguros: caminhos internos ("/..."), https/http,
// mailto: e tel:. Bloqueia javascript:, data:, "//outro-site" e afins.
export function urlSegura(url) {
  const u = String(url || '').trim()
  if (!u) return null
  if (u.startsWith('/') && !u.startsWith('//') && !u.startsWith('/\\')) return u
  try {
    const p = new URL(u)
    if (['https:', 'http:', 'mailto:', 'tel:'].includes(p.protocol)) return p.href
  } catch {
    // URL inválida
  }
  return null
}
