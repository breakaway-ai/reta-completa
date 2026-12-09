/**
 * Antes de pintar: con JS y sin movimiento reducido, `data-motion` esconde lo que GSAP va a mostrar.
 * Si GSAP no arranca en 4 s, se quita y todo queda visible.
 */
export const MOTION_BOOT = `(function(){var d=document.documentElement;if(!matchMedia("(prefers-reduced-motion: reduce)").matches){d.dataset.motion="";setTimeout(function(){if(!window.__landingMotion)delete d.dataset.motion},4000)}})()`;
