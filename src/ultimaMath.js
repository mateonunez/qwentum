// Inputs are the pre-requantization affine coefficients on the original prefix.
export const margin = ([base, h1, mirror], alpha, beta) => base + h1 * alpha + mirror * beta

export function crossing(event, alpha, beta) {
  const { terms, t, h1 } = event
  const at = margin(terms[t], alpha, beta)
  const first = terms.findIndex((row) => margin(row, alpha, beta) > 0)
  const early = first >= 0 && first < t
  return { at, first, early, met: !early && (h1 === 'correct' ? at > 0 : at < 0) }
}

export function boundary(event, beta) {
  const [base, u, v] = event.terms[event.t]
  return -(base + v * beta) / u
}
