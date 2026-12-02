/**
 * Íconos de rubro como SVG en texto: se usan tanto en componentes React
 * como dentro de los marcadores del mapa (que se arman con HTML plano).
 * Todos usan stroke="currentColor" para heredar el color del contenedor.
 */
const TRAZOS: Record<string, string> = {
  utensils:
    '<path d="M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10"/><path d="M17 21V3c-2 1-3 4-3 8h3"/>',
  shirt: '<path d="M8 3 3 6l2 4 2-1v12h10V9l2 1 2-4-5-3a4 4 0 0 1-8 0z"/>',
  laptop: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
  sparkles:
    '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  wrench:
    '<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3z"/><path d="M14.5 6.5 17 4l3 3-2.5 2.5"/>',
  tag: '<path d="M3 12V4h8l9 9-8 8z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
};

export function trazosRubro(icono: string): string {
  return TRAZOS[icono] ?? TRAZOS.tag;
}

export function svgRubro(icono: string, tam = 16): string {
  return `<svg aria-hidden="true" width="${tam}" height="${tam}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex:none">${trazosRubro(icono)}</svg>`;
}
