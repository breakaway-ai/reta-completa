/**
 * Única fuente de la paleta. El layout la publica como variables CSS
 * (`--token-*`) y los iconos la leen directo. Para cambiar colores, edita solo este archivo.
 */
export const tokens = {
  crema: "#f6f4ee",
  papel: "#fffcf7",
  tinta: "#1a1f1c",
  tintaSuave: "#5c665f",
  cancha: "#1f7a45",
  canchaDeep: "#123c28",
  pitch: "#145c36",
  menta: "#e5f4ea",
  sol: "#f0b429",
  solDeep: "#6e4e0c",
  arcilla: "#c4543a",
  arcillaSoft: "#f8e6e0",
  line: "#e4e0d4",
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
} as import("react").CSSProperties;

export function markSvg(size = 64): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">
  <rect width="64" height="64" rx="16" fill="${tokens.cancha}"/>
  <circle cx="32" cy="32" r="14" fill="${tokens.papel}"/>
  <path d="M32 18v28M18 32h28M22 22l20 20M42 22L22 42" stroke="${tokens.cancha}" stroke-width="1.6" fill="none"/>
  <circle cx="32" cy="32" r="14" fill="none" stroke="${tokens.sol}" stroke-width="3"/>
</svg>`;
}
