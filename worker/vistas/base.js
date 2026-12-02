// Plantilla común: cabecera, pie y piezas que se repiten (escudos, tarjetas de partido).
import { e, fechaCorta } from '../util.js';
import { ESTADOS, FASES, disciplina, minutoActual } from '../datos.js';
import { simbolo, iconoDeporte, escudoSvg } from './logo.js';

export const NOMBRE = 'La Liga Lev';

const NAV = [
  ['inicio', '/', 'Inicio'],
  ['calendario', '/calendario/', 'Calendario'],
  ['fixture', '/fixture/', 'Fixture'],
  ['posiciones', '/posiciones/', 'Posiciones'],
  ['equipos', '/equipos/', 'Equipos'],
  ['reglamento', '/reglamento/', 'Reglamento'],
];


export function pagina({ titulo, actual = '', cuerpo, scripts = [], descripcion, clase = '', enVivo = false, sinCabecera = false }) {
  const t = titulo ? `${titulo} · ${NOMBRE}` : `${NOMBRE} · Campeonato interno del Lev`;
  const nav = NAV.map(([id, href, txt]) =>
    `<a href="${href}"${id === actual ? ' aria-current="page"' : ''}>${txt}</a>`).join('');
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(t)}</title>
<meta name="description" content="${e(descripcion || 'Fixture, posiciones, goleadores y partidos en vivo del campeonato interno de la Unidad Educativa Lev Vygotsky.')}">
<meta name="theme-color" content="#120b24">
<link rel="icon" href="/_app/favicon.svg" type="image/svg+xml">
<link rel="manifest" href="/_app/manifest.webmanifest">
<link rel="apple-touch-icon" href="/_app/icono-180.png">
<link rel="stylesheet" href="/_app/estilos.css">
${[...scripts, '/_app/comun.js', ...(sinCabecera ? [] : ['/_app/cinta.js'])].map((s) => `<script src="${s}" defer></script>`).join('\n')}
</head>
<body class="${e(clase)}">
<a class="saltar" href="#contenido">Saltar al contenido</a>
${sinCabecera ? '' : `<header class="cabecera">
<div class="contenedor cabecera-fila">
<a class="logo" href="/" aria-label="La Liga Lev, inicio">${simbolo(42)}<span class="logo-texto" aria-hidden="true"><small>LA LIGA</small>LEV</span></a>
<nav class="nav" aria-label="Principal">${nav}<a href="/vivo/" class="nav-vivo${actual === 'vivo' ? ' activo' : ''}"${actual === 'vivo' ? ' aria-current="page"' : ''}>${enVivo ? '<span class="punto-vivo" aria-hidden="true"></span>' : ''}En vivo</a></nav>
<a class="boton-encargados" href="/panel/">Encargados</a>
</div>
</header>
<section class="cinta-res" id="cinta" aria-label="Resultados: en juego y jugados" hidden></section>`}
<main id="contenido" class="${sinCabecera ? '' : 'principal'}">
${cuerpo}
</main>
${sinCabecera ? '' : `<footer class="pie contenedor">
<span>Unidad Educativa Lev Vygotsky · Campeonato interno</span>
<span class="pie-enlaces"><a href="/reglamento/">Reglamento</a><a href="/tv/">Modo TV</a><a href="/panel/">Encargados</a><a href="https://lev.edu.ec">lev.edu.ec</a></span>
</footer>
<nav class="pestanas" aria-label="Secciones">
<a href="/"${actual === 'inicio' ? ' aria-current="page"' : ''}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>Hoy${enVivo ? '<span class="pestana-vivo" aria-label="hay partidos en vivo"></span>' : ''}</a>
<a href="/calendario/"${actual === 'calendario' || actual === 'fixture' ? ' aria-current="page"' : ''}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>Calendario</a>
<a href="/posiciones/"${actual === 'posiciones' ? ' aria-current="page"' : ''}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg>Tablas</a>
<a href="/equipos/"${actual === 'equipos' ? ' aria-current="page"' : ''}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M16 4.5a3.5 3.5 0 0 1 0 7M18 14c2 .6 3 2.8 3 6"/></svg>Equipos</a>
</nav>
<dialog class="hoja-cursos" id="hoja-cursos" aria-labelledby="hc-titulo">
<form method="dialog" class="hc-caja">
<h2 id="hc-titulo">¿Cuál es tu curso?</h2>
<p>Se guarda solo en este celular. La portada te mostrará sus partidos y su puesto en cada tabla.</p>
<input type="search" id="hc-buscar" placeholder="Buscar curso o paralelo" aria-label="Buscar curso">
<div class="hc-lista" id="hc-lista"><p class="nota">Cargando cursos…</p></div>
<div class="hc-pie"><button value="quitar" class="boton boton-borde boton-chico" id="hc-quitar" type="button">Quitar mi curso</button><button value="cerrar" class="boton boton-oro boton-chico">Listo</button></div>
</form>
</dialog>`}
</body>
</html>`;
}

// En los marcadores grandes, el grado va en una línea pequeña sobre el paralelo:
// «3RO BGU VANGUARDISTAS» → 3RO BGU / VANGUARDISTAS. Devuelve HTML ya escapado.
export function nombreGrande(nombre) {
  const m = String(nombre || '').match(/^(\d+\S*\s+(?:EGB|BGU))\s+(.+)$/i);
  return m ? `<small class="mg-grado">${e(m[1])}</small>${e(m[2])}` : e(nombre);
}

// En filas y tarjetas de partidos: grado pequeño arriba, paralelo abajo.
export function nombreFila(nombre) {
  const m = String(nombre || '').match(/^(\d+\S*\s+(?:EGB|BGU))\s+(.+)$/i);
  return m ? `<span class="nf"><small class="nf-grado">${e(m[1])}</small><span>${e(m[2])}</span></span>` : `<span class="nf">${e(nombre)}</span>`;
}

export function nombreLocal(p) {
  return p.local_nombre || p.etiqueta_local || 'Por definir';
}

export function nombreVisita(p) {
  return p.visita_nombre || p.etiqueta_visita || 'Por definir';
}

// "Hoy · 13:45", o "Día de juego 12 · 13:45" si el día aún no tiene fecha.
export function cuando(p, { hora = true } = {}) {
  if (p.pospuesto && !p.dia) return 'Pospuesto';
  if (p.fecha) return fechaCorta(p.fecha, { hora });
  if (p.dia) return `Día de juego ${p.dia}${hora && p.hora ? ' · ' + p.hora : ''}`;
  return 'Fecha por definir';
}

// Fecha aún no aprobada por el Comité (o sin fecha): etiqueta ámbar "Fecha por confirmar".
export function fechaPorConfirmar(p) {
  return p.estado === 'programado' && p.dia != null && !p.fecha_confirmada;
}
export function chipPorConfirmar(p, corto = false) {
  return chipCambio(p, corto) + (fechaPorConfirmar(p) ? `<span class="chip-confirmar">${corto ? 'Por confirmar' : 'Fecha por confirmar'}</span>` : '');
}
// Pospuesto (sin nueva fecha) o reprogramado (con la fecha que tenía antes). Se quita al jugarse.
export function chipCambio(p, corto = false) {
  if (p.estado !== 'programado') return '';
  if (p.pospuesto && !p.dia) return `<span class="chip-pospuesto">Pospuesto${corto ? '' : ` · ${e(p.pospuesto)} · nueva fecha por definir`}</span>`;
  if (p.antes) return `<span class="chip-reprog">Reprogramado${corto ? '' : ` · antes: ${e(p.antes)}`}</span>`;
  return '';
}

// Resultado anotado solo con el ganador (sin goles).
// Cinta de resultados bajo el menú: partidos en juego y los ya jugados (más recientes primero).
// Cada tarjeta lleva los cursos de los dos equipos para que el celular ponga primero los de "Mi curso".
// Primera tarjeta de la cinta: "Elige tu curso" o el curso elegido con su puesto y su próximo partido.
export function tarjetaMiCurso(mc) {
  if (!mc) {
    return `<button type="button" class="ci ci-curso ci-elegir" data-mi-curso><span class="ci-elegir-cab"><span class="ci-mas-ic" aria-hidden="true">+</span><b>Elige tu curso</b></span><span class="ci-elegir-txt">Sus partidos primero y su puesto en cada tabla</span></button>`;
  }
  return `<button type="button" class="ci ci-curso" data-mi-curso aria-label="Mi curso: ${e(mc.nivel)} ${e(mc.nombre)}. Cambiar">
<span class="ci-curso-cab">MI CURSO<span>Cambiar ›</span></span>
<span class="ci-curso-eq">${escudo(mc.equipo?.nombre || mc.nombre, mc.equipo?.sigla || '', mc.equipo?.color || 'gris', 's', mc.equipo?.nivel)}<span class="nf"><small class="nf-grado">${e(String(mc.nivel).toUpperCase())}</small><span>${e(String(mc.nombre).toUpperCase())}</span></span>${mc.puesto ? `<b class="ci-puesto">${mc.puesto}.º</b>` : ''}</span>
<span class="ci-curso-prox">${mc.proximo ? `${mc.proximo.etiqueta === 'En vivo' ? '<span class="ci-vivo-txt">En vivo</span> ' : ''}<b>${e(mc.proximo.texto)}</b>${mc.proximo.rival ? ` vs ${e(mc.proximo.rival)}` : ''}` : 'Sin partidos pendientes'}</span>
</button>`;
}

export function cintaResultados(lista, ahora = Date.now(), mc = null) {
  const primera = tarjetaMiCurso(mc);
  if (!lista.length) return `<div class="contenedor cinta-fila">${primera}</div>`;
  const tarjeta = (p) => {
    const vivo = p.estado === 'en_vivo' || p.estado === 'entretiempo';
    const sg = soloGanador(p);
    const min = vivo && (p.reloj_inicio || p.reloj_base) ? minutoActual(p, ahora) : null;
    const tope = (p.periodos || 2) * (p.minutos_periodo || 30) + 15; // reloj olvidado corriendo: no mostrar minutos absurdos
    const estado = p.estado === 'entretiempo' ? 'Descanso' : vivo ? `En vivo${min && min <= tope ? ` ${min}'` : ''}` : 'Final';
    const lado = (l) => {
      const nombre = l === 'local' ? nombreLocal(p) : nombreVisita(p);
      const gol = l === 'local' ? p.goles_local : p.goles_visita;
      const gano = sg ? p.ganador === l : !vivo && (l === 'local' ? p.goles_local > p.goles_visita : p.goles_visita > p.goles_local);
      return `<span class="ci-eq${gano ? ' ci-gano' : ''}">${escudo(p[`${l}_nombre`], p[`${l}_sigla`], p[`${l}_color`], 's', p.nivel)}${nombreFila(nombre)}<b class="ci-gol">${sg ? (p.ganador === l ? '✓' : '') : gol ?? ''}</b></span>`;
    };
    return `<a class="ci${vivo ? ' ci-vivo' : ''}" href="/partido/${p.id}/" data-cursos="${[p.local_curso, p.visita_curso].filter(Boolean).join(',')}">
<span class="ci-arriba">${iconoDeporte(p.disciplina, p.rama, 's')}<span class="ci-estado">${vivo ? '<span class="punto-vivo" aria-hidden="true"></span>' : ''}${e(estado)}</span></span>
${lado('local')}${lado('visita')}</a>`;
  };
  return `<div class="contenedor cinta-fila">${primera}${lista.map(tarjeta).join('')}<a class="ci ci-mas" href="/calendario/">Ver todos<span aria-hidden="true">›</span></a></div>`;
}

export function soloGanador(p) {
  return p.estado === 'finalizado' && !p.marcador;
}

// Escudo del paralelo (opción A): forma según el nivel, color del paralelo y sus 3 letras.
// En tamaños chicos se omite la cinta del curso para que se lean las letras.
export function escudo(nombre, sigla, color, tam = 'm', nivel = null) {
  return `<span class="escudo escudo-svg escudo-${tam}" aria-hidden="true">${escudoSvg(sigla, color, nivel, { cinta: !['xs', 's'].includes(tam) })}</span>`;
}

export function etiquetaEstado(p) {
  if (p.estado === 'en_vivo') return '<span class="estado estado-vivo"><span class="punto-vivo" aria-hidden="true"></span>En vivo</span>';
  if (p.estado === 'entretiempo') return '<span class="estado estado-vivo">Descanso</span>';
  if (p.estado === 'finalizado') return '<span class="estado estado-final">Final</span>';
  if (p.estado === 'suspendido') return '<span class="estado estado-susp">Suspendido</span>';
  return `<span class="estado">${e(cuando(p))}</span>`;
}

export function centroMarcador(p) {
  if (p.estado === 'programado') {
    return `<span class="m-hora">${e(p.hora || (p.fecha && p.fecha.length > 10 ? p.fecha.slice(11, 16) : 'vs'))}</span>`;
  }
  if (soloGanador(p)) {
    return `<span class="m-goles m-ganador">${p.ganador === 'empate' ? 'EMP' : p.ganador === 'local' ? '◀ G' : 'G ▶'}</span>`;
  }
  return `<span class="m-goles${p.estado === 'en_vivo' || p.estado === 'entretiempo' ? ' m-vivo' : ''}" data-marcador="${p.id}">${p.goles_local} – ${p.goles_visita}</span>`;
}

// Fila de partido para listas (fixture, ficha de equipo).
export function filaPartido(p, { mostrarTorneo = false } = {}) {
  const gano = p.estado === 'finalizado' ? p.ganador || (p.goles_local > p.goles_visita ? 'local' : p.goles_local < p.goles_visita ? 'visita' : 'empate') : null;
  const info = [
    p.estado === 'programado' ? cuando(p) : soloGanador(p) ? (p.ganador === 'empate' ? 'Empate' : `Ganó ${p.ganador === 'local' ? nombreLocal(p) : nombreVisita(p)}`) : ESTADOS[p.estado],
    p.lugar,
    mostrarTorneo ? p.torneo_nombre : null,
    p.fase && p.fase !== 'grupos' ? FASES[p.fase] : null,
  ].filter(Boolean).map(e).join(' · ');
  return `<a class="fila-partido${p.estado === 'en_vivo' ? ' fila-vivo' : ''}" href="/partido/${p.id}/">
<span class="fp-equipo fp-local${gano === 'local' ? ' fp-gano' : ''}">${nombreFila(nombreLocal(p))}${escudo(p.local_nombre, p.local_sigla, p.local_color, 's', p.nivel)}</span>
${centroMarcador(p)}
<span class="fp-equipo${gano === 'visita' ? ' fp-gano' : ''}">${escudo(p.visita_nombre, p.visita_sigla, p.visita_color, 's', p.nivel)}${nombreFila(nombreVisita(p))}</span>
<span class="fp-info">${iconoDeporte(p.disciplina, p.rama, 's')}${p.estado === 'en_vivo' ? '<span class="punto-vivo" aria-hidden="true"></span>' : ''}${info}${chipPorConfirmar(p)}</span>
</a>`;
}

// Tarjeta compacta (próximos partidos en portada).
export function tarjetaPartido(p) {
  return `<a class="tarjeta tarjeta-partido" href="/partido/${p.id}/">
<span class="tp-arriba"><span>${e(cuando(p))}${chipPorConfirmar(p, true)}</span><span>${e(p.lugar || '')}</span></span>
<span class="tp-equipo">${escudo(p.local_nombre, p.local_sigla, p.local_color, 's', p.nivel)}${nombreFila(nombreLocal(p))}</span>
<span class="tp-equipo">${escudo(p.visita_nombre, p.visita_sigla, p.visita_color, 's', p.nivel)}${nombreFila(nombreVisita(p))}</span>
<span class="tp-torneo">${iconoDeporte(p.disciplina, p.rama, 's')}${e(p.competencia || disciplina(p).nombre)} · ${e(p.nivel || p.torneo_nombre)}</span>
</a>`;
}

export function vacio(texto) {
  return `<p class="vacio">${e(texto)}</p>`;
}
