/**
 * Única fuente de la paleta. El layout la publica como variables CSS
 * (`--token-*`) y los iconos la leen directo. Para cambiar colores, edita solo este archivo.
 */
export const tokens = {
  crema: "#F7F3EC",
  papel: "#FFFCF8",
  tinta: "#14213D",
  tintaSuave: "#3D4C66",
  cancha: "#1E4FD8",
  canchaDeep: "#14213D",
  pitch: "#1E4FD8",
  menta: "#E6EEFB",
  sol: "#FF6B4A",
  solDeep: "#14213D",
  arcilla: "#C2412A",
  arcillaSoft: "#FDE8E2",
  line: "#E4D9C8",
  /** Verde de éxito. No sigue al azul de la cancha: «Ya pagó» tiene que leerse como pagado. */
  exito: "#157347",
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
  <circle cx="32" cy="32" r="14" fill="none" stroke="${tokens.sol}" stroke-width="3"/>
</svg>`;
}
