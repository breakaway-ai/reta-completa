/**
 * Única fuente de la paleta. El layout la publica como variables CSS
 * (`--token-*`) y los iconos la leen directo. Para cambiar colores, edita solo este archivo.
 */
export const tokens = {
  crema: "#FFFFFF",
  papel: "#FFFFFF",
  /** Mismo azul, más oscuro, solo para texto largo. */
  tinta: "#0E2A86",
  tintaSuave: "#1E4FD8",
  cancha: "#1E4FD8",
  canchaDeep: "#1E4FD8",
  pitch: "#1E4FD8",
  menta: "#F4F4F4",
  sol: "#FFFFFF",
  solDeep: "#1E4FD8",
  arcilla: "#0E2A86",
  arcillaSoft: "#F4F4F4",
  line: "#E6E6E6",
  exito: "#1E4FD8",
} as const;

export const tokenStyle = {
  "--token-crema": tokens.crema,
  "--token-papel": tokens.papel,
  "--token-tinta": tokens.tinta,
  "--token-tinta-suave": tokens.tintaSuave,
  "--token-cancha": tokens.cancha,
  "--token-cancha-deep": tokens.canchaDeep,
  "--token-pitch": tokens.pitch,
  "--token-menta": tokens.menta,
  "--token-sol": tokens.sol,
  "--token-sol-deep": tokens.solDeep,
  "--token-arcilla": tokens.arcilla,
  "--token-arcilla-soft": tokens.arcillaSoft,
  "--token-line": tokens.line,
  "--token-exito": tokens.exito,
} as import("react").CSSProperties;

export function markSvg(size = 64): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">
  <rect width="64" height="64" rx="16" fill="${tokens.cancha}"/>
  <circle cx="32" cy="32" r="14" fill="${tokens.papel}"/>
  <path d="M32 18v28M18 32h28M22 22l20 20M42 22L22 42" stroke="${tokens.cancha}" stroke-width="1.6" fill="none"/>
  <circle cx="32" cy="32" r="14" fill="none" stroke="${tokens.papel}" stroke-width="3"/>
</svg>`;
}
