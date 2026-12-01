// Chapter 4 (mobility ratio) equations from the slides. λ in mD/cP.
export const lambda = (k, kr, mu) => (k * kr) / mu;
export const resistance = (x, L, li, lo) => x / li + (L - x) / lo;

/** Front position after time t (SI) along one path at constant ΔP; analytic inverse of
 *  t = φΔS/ΔP · ∫(x/λi + (L − x)/λo) dx from x0. λ here in m²/(Pa·s). */
export function frontAt(t, x0, { L, li, lo, phi, dS, dP }) {
  const K = (phi * dS) / dP;
  const a = 0.5 * (1 / li - 1 / lo), b = L / lo;
  const c = t / K + a * x0 * x0 + b * x0;
  let x;
  if (Math.abs(a) < 1e-30) x = c / b;
  else x = (-b + Math.sqrt(Math.max(0, b * b + 4 * a * c))) / (2 * a);
  return Math.min(L, x);
}
export function timeTo(x, x0, { L, li, lo, phi, dS, dP }) {
  const K = (phi * dS) / dP;
  const F = (z) => z * z / (2 * li) + (L * z - z * z / 2) / lo;
  return K * (F(x) - F(x0));
}
export const MD = 9.869233e-16; // m² per mD
