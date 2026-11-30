// Símbolo de La Liga Lev (opción A: monograma LL con balón). Se usa en cabecera, panel y modo TV.
const INTERIOR = '<path d="M28 26h16v52h34v16H28z" fill="#f5b82e"/><path d="M92 70H76V42H50V26h42z" fill="#26b0a4"/><g><circle cx="60" cy="60" r="13" fill="#fff" stroke="#17112b" stroke-width="0.9"/><clipPath id="cf606013"><circle cx="60" cy="60" r="13"/></clipPath><g fill="#17112b" stroke="#17112b" stroke-width="0.9" stroke-linejoin="round"><polygon points="60.0,55.3 64.5,58.6 62.8,63.8 57.2,63.8 55.5,58.6"/><path d="M60.0 55.3L60.0 47.3"/><path d="M64.5 58.6L72.1 56.1"/><path d="M62.8 63.8L67.5 70.3"/><path d="M57.2 63.8L52.5 70.3"/><path d="M55.5 58.6L47.9 56.1"/></g><g fill="#17112b" clip-path="url(#cf606013)"><polygon points="65.3,52.6 64.3,49.4 67.0,47.5 69.7,49.4 68.7,52.6"/><polygon points="68.7,62.8 71.4,60.8 74.1,62.8 73.1,66.0 69.7,66.0"/><polygon points="60.0,69.1 62.7,71.1 61.7,74.3 58.3,74.3 57.3,71.1"/><polygon points="51.3,62.8 50.3,66.0 46.9,66.0 45.9,62.8 48.6,60.8"/><polygon points="54.7,52.6 51.3,52.6 50.3,49.4 53.0,47.5 55.7,49.4"/></g></g>';

import { categoriaNivel } from '../reglamento.js';

// ---------- Escudos de los paralelos (opción A: escudo por nivel) ----------
// La forma dice el nivel, el color es el del paralelo y al centro van sus 3 letras.
export const COLOR_HEX = {
  turquesa: '#1d8f85', morado: '#6a38d8', dorado: '#b07f10', rojo: '#b52a3c', azul: '#2459c4', verde: '#22803f',
  naranja: '#c45e18', rosa: '#c04683', celeste: '#2a8fbc', gris: '#554e6d', negro: '#2a2238', blanco: '#8c86a3',
};
export const FORMAS_ESCUDO = {
  preescolar: 'M50 8a46 46 0 1 0 0.01 0z',
  elemental: 'M50 8a46 46 0 1 0 0.01 0z',
  media: 'M50 6L92 19V54C92 80 72 98 50 106C28 98 8 80 8 54V19Z',
  superior: 'M50 5L93 29V79L50 104L7 79V29Z',
  bachillerato: 'M8 16H34L50 5L66 16H92V58C92 84 72 100 50 108C28 100 8 84 8 58Z',
};
// "2do de básica" → "2DO", "Bachillerato" → "BGU"
export function cintaNivel(nivel) {
  const t = String(nivel || '');
  if (/bach|bgu/i.test(t)) return 'BGU';
  const m = t.match(/^\s*(\d+\s*[a-zº°.]*)/i);
  return m ? m[1].replace(/\s+/g, '').toUpperCase() : '';
}
export function formaEscudo(nivel) {
  return nivel ? FORMAS_ESCUDO[categoriaNivel(nivel)] : FORMAS_ESCUDO.elemental;
}

export function escudoSvg(sigla, color, nivel, { cinta = true } = {}) {
  const hex = COLOR_HEX[color] || COLOR_HEX.morado;
  const d = formaEscudo(nivel);
  const etiqueta = cinta ? cintaNivel(nivel) : '';
  const s = String(sigla || '?').slice(0, 4).replace(/[<>&"]/g, '');
  return `<svg viewBox="0 0 100 110" aria-hidden="true"><path d="${d}" fill="${hex}"/><path d="${d}" fill="#fff" fill-opacity=".14" transform="translate(50 30) scale(.98 .5) translate(-50 -30)"/>`
    + `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="2.5" transform="translate(50 55) scale(.84) translate(-50 -55)"/>`
    + `<text x="50" y="${etiqueta ? 62 : 68}" text-anchor="middle" font-family="Barlow Condensed, Arial Narrow, sans-serif" font-weight="800" font-size="${s.length > 3 ? 28 : 34}" fill="#fff">${s}</text>`
    + (etiqueta ? `<rect x="${50 - (etiqueta.length * 4 + 8)}" y="72" width="${etiqueta.length * 8 + 16}" height="15" rx="4" fill="#f5b82e"/><text x="50" y="83.5" text-anchor="middle" font-family="Inter, sans-serif" font-weight="800" font-size="10" fill="#17112b">${etiqueta}</text>` : '')
    + '</svg>';
}

export function simbolo(tam = 40, clase = 'logo-simbolo') {
  return `<svg class="${clase}" width="${tam}" height="${tam}" viewBox="0 0 120 120" aria-hidden="true"><rect width="120" height="120" rx="30" fill="#8750f7"/>${INTERIOR}</svg>`;
}

// Ícono del deporte de cada partido (opción B): balón real (fútbol blanco y negro, básquet naranja)
// con una marca M / F según la rama. Tamaños: s (22 px), m (30 px), l (40 px).
export const BALONES = {
  futbol: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><clipPath id="ic-cb"><circle cx="12" cy="12" r="10"/></clipPath></defs><circle cx="12" cy="12" r="10" fill="#fff"/><g clip-path="url(#ic-cb)" fill="#17112b"><polygon points="12.00,8.10 15.71,10.79 14.29,15.16 9.71,15.16 8.29,10.79"/><polygon points="12.00,5.40 8.67,2.98 9.94,-0.93 14.06,-0.93 15.33,2.98"/><polygon points="18.28,9.96 19.55,6.05 23.66,6.05 24.93,9.96 21.61,12.38"/><polygon points="15.88,17.34 19.99,17.34 21.27,21.25 17.94,23.67 14.61,21.25"/><polygon points="8.12,17.34 9.39,21.25 6.06,23.67 2.73,21.25 4.01,17.34"/><polygon points="5.72,9.96 2.39,12.38 -0.93,9.96 0.34,6.05 4.45,6.05"/></g><path d="M12.00 8.10L12.00 5.20M15.71 10.79L18.47 9.90M14.29 15.16L16.00 17.50M9.71 15.16L8.00 17.50M8.29 10.79L5.53 9.90" stroke="#17112b" stroke-width="1.3"/><circle cx="12" cy="12" r="10" fill="none" stroke="#17112b" stroke-width="1.6"/></svg>',
  basquet: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#ef8a2e" stroke="#5a2a08" stroke-width="1.6"/><path d="M2 12h20M12 2v20M5 4.8c3 2.4 4.4 4.8 4.4 7.2S8 16.8 5 19.2M19 4.8c-3 2.4-4.4 4.8-4.4 7.2s1.4 4.8 4.4 7.2" stroke="#5a2a08" stroke-width="1.4" fill="none"/></svg>',
};
const RAMA = { masculino: ['M', 'masculino'], femenino: ['F', 'femenino'] };

export function iconoDeporte(disciplina, rama, tam = 'm') {
  const balon = BALONES[disciplina === 'basquet' ? 'basquet' : 'futbol'];
  const r = RAMA[rama];
  const nombre = `${disciplina === 'basquet' ? 'Básquet' : 'Fútbol'}${r ? ' ' + r[1] : ''}`;
  return `<span class="ic-dep ic-dep-${tam}" role="img" aria-label="${nombre}" title="${nombre}">${balon}${r ? `<b class="ic-rama ic-${r[1]}">${r[0]}</b>` : ''}</span>`;
}
