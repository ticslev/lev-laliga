// Panel de encargados: torneos, equipos, jugadores, partidos, usuarios e historial.
import { e, fechaCorta, COLORES } from '../util.js';
import { escudo, NOMBRE } from './base.js';
import { DISCIPLINAS, FASES, ESTADOS, RAMAS, disciplina, porGrupo } from '../datos.js';
import { ROLES } from '../auth.js';
import { simbolo, iconoDeporte } from './logo.js';
import { BARRAS, llevaVocal, textoOrden } from '../reglamento.js';

export function opciones(obj, actual) {
  return Object.entries(obj).map(([v, t]) => `<option value="${e(v)}"${String(v) === String(actual ?? '') ? ' selected' : ''}>${e(t)}</option>`).join('');
}

export function campo(etiqueta, control, ayuda = '') {
  return `<label class="campo"><span>${e(etiqueta)}</span>${control}${ayuda ? `<small>${e(ayuda)}</small>` : ''}</label>`;
}

export function texto(nombre, valor = '', extra = '') {
  return `<input name="${nombre}" value="${e(valor ?? '')}" ${extra}>`;
}

export function panelPagina({ titulo, actual = '', yo, cuerpo, aviso, errorTexto, scripts = [] }) {
  const enlaces = yo.editor
    ? [['inicio', '/panel/', 'Inicio'], ['dias', '/panel/dias/', 'Días de juego'], ['torneos', '/panel/torneos/', 'Torneos y equipos'], ['partidos', '/panel/partidos/', 'Partidos'],
      ['asignar', '/panel/asignar/', 'Árbitros y vocales'], ['publicaciones', '/panel/publicaciones/', 'Publicaciones'], ...(yo.comite ? [['comite', '/panel/comite/', 'Comité Organizador']] : []),
      ...(yo.admin ? [['importar', '/panel/importar/', 'Importar desde Excel'], ['usuarios', '/panel/usuarios/', 'Usuarios y roles']] : []), ['historial', '/panel/historial/', 'Historial']]
    : [['inicio', '/panel/', 'Mis partidos'], ['arbitrar', '/panel/arbitrar/', 'Partidos de hoy']];
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(titulo)} · Panel · ${NOMBRE}</title>
<meta name="robots" content="noindex">
<link rel="icon" href="/_app/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/_app/estilos.css">
<script src="/_app/panel.js" defer></script>
${scripts.map((s) => `<script src="${s}" defer></script>`).join('')}
</head>
<body class="panel">
<div class="panel-marco">
<aside class="panel-menu">
<a class="panel-logo" href="/panel/">${simbolo(40)}<span><small class="pl-liga">LA LIGA</small>LEV<small>Panel de encargados</small></span></a>
<nav aria-label="Panel">${enlaces.map(([id, href, t]) => `<a href="${href}"${id === actual ? ' aria-current="page"' : ''}>${t}</a>`).join('')}
<a href="/" target="_blank" rel="noopener">Ver el sitio ↗</a></nav>
<div class="panel-yo">${yo.foto ? `<img src="${e(yo.foto)}" alt="" width="32" height="32" referrerpolicy="no-referrer">` : ''}<span>${e(yo.email)}<small>${e(ROLES[yo.rol])}</small></span><a href="/auth/salir">Salir</a></div>
</aside>
<main class="panel-contenido" id="contenido">
<h1 class="panel-titulo">${e(titulo)}</h1>
<span class="panel-guardado" id="panel-guardado" hidden></span>
${aviso ? `<p class="aviso aviso-ok" role="status">${e(aviso)}</p>` : ''}
${errorTexto ? `<p class="aviso aviso-error" role="alert">${e(errorTexto)}</p>` : ''}
${cuerpo}
</main>
</div>
${yo.editor ? `<nav class="panel-pestanas" aria-label="Panel">
${[['inicio', '/panel/', 'Hoy', '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'],
    ['dias', '/panel/resultados/', 'Resultados', '<path d="M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>'],
    ['arbitrar', '/panel/arbitrar/', 'Arbitrar', '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>'],
    ['mas', '/panel/mas/', 'Más', '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>']]
    .map(([id, href, t, ic]) => `<a href="${href}"${id === actual || (id === 'mas' && !['inicio', 'dias', 'arbitrar'].includes(actual)) ? ' aria-current="page"' : ''}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">${ic}</svg>${t}</a>`).join('')}
</nav>` : ''}
</body>
</html>`;
}

function chipEstado(p) {
  const clases = { en_vivo: 'chip-vivo', entretiempo: 'chip-vivo', finalizado: 'chip-ok', suspendido: 'chip-gris', programado: 'chip-lila' };
  return `<span class="chip-estado ${clases[p.estado] || ''}">${e(ESTADOS[p.estado] || p.estado)}</span>`;
}

// Etiquetas de asignación: «Árbitro: Nombre» / «Vocal: Nombre», en rojo si falta y en gris si el vocal es opcional.
const IC_ARB = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="14" r="5"/><path d="M14 11h7V7H10"/></svg>';
const IC_VOC = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9zM9 11h6M9 15h4"/></svg>';
const corto = (nombre, email) => {
  if (!nombre) return String(email || '').split('@')[0];
  const [a, b] = String(nombre).trim().split(/\s+/);
  return b ? `${a} ${b[0]}.` : a;
};
export function pillsAsignacion(p) {
  const pend = p.estado === 'programado' || p.estado === 'en_vivo' || p.estado === 'entretiempo';
  const pill = (ic, rol, email, nombre, opcional) => email
    ? `<span class="pill-asig">${ic}<b>${rol}:</b> ${e(corto(nombre, email))}</span>`
    : opcional ? `<span class="pill-asig pill-opc">${ic}<b>${rol}:</b> opcional</span>`
      : `<span class="pill-asig${pend ? ' pill-falta' : ' pill-opc'}">${ic}<b>${rol}:</b> sin agendar</span>`;
  return `<span class="pills-asig">${pill(IC_ARB, 'Árbitro', p.arbitro_email, p.arbitro_nombre)}${pill(IC_VOC, 'Vocal', p.vocal_email, p.vocal_nombre, !llevaVocal(p))}</span>`;
}

function chipCambioPanel(p) {
  if (p.estado !== 'programado') return '';
  if (p.pospuesto && !p.dia) return `<span class="chip-estado chip-pos">Pospuesto</span>`;
  if (p.antes) return `<span class="chip-estado chip-reprog">Reprogramado</span>`;
  return '';
}

function filaPanelPartido(p, yo) {
  const marcador = p.estado === 'programado' ? 'vs' : p.marcador ? `${p.goles_local} – ${p.goles_visita}` : p.ganador === 'empate' ? 'empate' : p.ganador === 'local' ? '✓ ganó –' : p.ganador === 'visita' ? '– ganó ✓' : `${p.goles_local} – ${p.goles_visita}`;
  return `<div class="pp-fila">
<span class="pp-fecha">${p.pospuesto && !p.dia ? `<s>${e(p.antes || 'Sin fecha')}</s>` : p.fecha ? e(fechaCorta(p.fecha)) : p.dia ? `Día ${p.dia}${p.hora ? ' · ' + e(p.hora) : ''}` : 'Sin fecha'}</span>
<span class="pp-partido">${iconoDeporte(p.disciplina, p.rama, 'l')}<b>${e(p.local_nombre || p.etiqueta_local || 'Por definir')} <span class="pp-marcador">${marcador}</span> ${e(p.visita_nombre || p.etiqueta_visita || 'Por definir')}</b><small>${e(p.torneo_nombre)}${p.lugar ? ' · ' + e(p.lugar) : ''}${p.fase !== 'grupos' ? ' · ' + e(FASES[p.fase]) : p.jornada ? ' · J' + p.jornada : ''}${p.pospuesto && !p.dia ? ' · ' + e(p.pospuesto) + ' · nueva fecha por definir' : p.antes && p.estado === 'programado' ? ' · antes: ' + e(p.antes) : ''}</small>${pillsAsignacion(p)}</span>
${chipCambioPanel(p) || chipEstado(p)}${p.hoja_estado === 'cerrada' ? '<span class="chip-estado chip-lila">Hoja cerrada</span>' : p.hoja_estado === 'validada' ? '<span class="chip-estado chip-ok">Hoja validada</span>' : ''}
<span class="pp-acciones">${p.local_id && p.visita_id && !(p.pospuesto && !p.dia) ? accionesMesa(p, yo) : ''}${yo.editor ? `<a class="boton boton-chico boton-claro" href="/panel/partidos/${p.id}/">Editar</a>` : ''}</span>
</div>`;
}

// Botones del partido según el rol y el momento: verificar (vocal), arbitrar/anotar, hoja.
function accionesMesa(p, yo) {
  const vocal = yo.rol === 'vocal';
  const conVocal = llevaVocal(p);
  const b = [];
  if (p.estado === 'programado' && conVocal && !p.verificado && (vocal || yo.editor)) b.push(`<a class="boton boton-chico boton-dorado" href="/arbitro/${p.id}/verificar/">Verificar</a>`);
  if (p.estado !== 'finalizado') b.push(`<a class="boton boton-chico boton-morado" href="/arbitro/${p.id}/">${vocal ? 'Anotar' : 'Arbitrar'}</a>`);
  if (p.estado === 'finalizado' || p.estado === 'suspendido') b.push(`<a class="boton boton-chico boton-morado" href="/arbitro/${p.id}/cierre/">Hoja</a>`);
  return b.join('');
}

// ---------- Inicio ----------

export function vistaInicio({ yo, enJuego, hoy, mios, sinArbitro, hayTorneos, pendientes, pospuestos = 0, dia, canchas = [], sinResultado = [], panorama = null, fechaHoy = '', aviso, errorTexto }) {
  if (!yo.editor) {
    return panelPagina({ titulo: 'Mis partidos', actual: 'inicio', yo, cuerpo: `
<a class="boton-grande boton-grande-claro" href="/panel/arbitrar/"><span><b>Partidos de hoy</b><small>Si falta el ${yo.rol === 'vocal' ? 'vocal' : 'árbitro'} asignado, puedes tomar cualquier partido</small></span><span class="flecha-grande">›</span></a>
<p class="nota-panel">${yo.rol === 'vocal' ? 'Estos son los partidos donde eres vocal. Llega 10 minutos antes, toca “Verificar” para la nómina y los tutores, anota durante el partido y al final recoge las firmas (Arts. 9 y 10).' : 'Estos son los partidos que te asignaron. Toca “Arbitrar” desde tu celular en la cancha.'}</p>
<div class="caja">${mios.length ? mios.map((p) => filaPanelPartido(p, yo)).join('') : '<p class="vacio-panel">No tienes partidos asignados por ahora.</p>'}</div>` });
  }
  const pct = dia && dia.total ? dia.hechos / dia.total : 0;
  const circ = 2 * Math.PI * 32;
  const pd = panorama || { atrasados: [], porConfirmar: [], sinProgramar: 0, proximo: null };
  const fechaLargaHoy = fechaHoy ? (() => { const d = new Date(fechaHoy + 'T12:00:00Z'); return `${['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`; })() : '';
  const fechaDe = (f) => { const d = new Date(f + 'T12:00:00Z'); return `${['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`; };
  // Sin día de juego hoy: lo dice y muestra el próximo programado (o invita a programar).
  const sinHoy = `<section class="dia-resumen dia-sin-hoy">
<svg width="84" height="84" viewBox="0 0 76 76" aria-hidden="true"><circle cx="38" cy="38" r="32" fill="none" stroke="#2e2350" stroke-width="9"/><path d="M27 38h22" stroke="#9f95c4" stroke-width="5" stroke-linecap="round"/></svg>
<div><p class="dr-fecha">HOY · ${e(fechaLargaHoy.toUpperCase())}</p><h2>${pd.proximo ? 'SIN PARTIDOS HOY' : 'SIN FECHAS PROGRAMADAS'}</h2>
<p class="dr-sub">${pd.proximo ? `Próximo: <b>Día ${pd.proximo.numero}</b> · ${e(fechaDe(pd.proximo.fecha))} · ${pd.proximo.pendientes} ${pd.proximo.pendientes === 1 ? 'partido' : 'partidos'}${pd.proximo.confirmada ? '' : ' <span class="chip-pend">Por confirmar</span>'}` : 'Hoy no hay partidos programados.'}</p></div>
</section>
${pd.proximo ? `<a class="boton-grande boton-grande-claro" href="/panel/dias/${pd.proximo.numero}/"><span><b>Ver el día ${pd.proximo.numero}</b><small>${e(fechaDe(pd.proximo.fecha))}</small></span><span class="flecha-grande">›</span></a>`
    : `<a class="boton-grande" href="/panel/dias/"><span><b>Programar semana</b><small>Elige qué día de juego va cada día; el Comité lo confirma</small></span><span class="flecha-grande">›</span></a>`}`;
  // Tareas pendientes (solo las que existen).
  const tareas = [
    ...pd.atrasados.slice(0, 4).map((d) => ({ texto: `<b>Día ${d.numero}</b> · ${e(fechaDe(d.fecha))} · ${d.pendientes} ${d.pendientes === 1 ? 'partido' : 'partidos'} sin resultado`, boton: 'Cargar resultados', href: `/panel/dias/${d.numero}/`, tono: 'rojo' })),
    ...(pd.atrasados.length > 4 ? [{ texto: `Y ${pd.atrasados.length - 4} días más con resultados pendientes`, boton: 'Ver días', href: '/panel/dias/', tono: 'rojo' }] : []),
    ...(yo.comite && pd.porConfirmar.length ? [{ texto: `<b>${pd.porConfirmar.length} ${pd.porConfirmar.length === 1 ? 'día programado espera' : 'días programados esperan'}</b> la confirmación del Comité`, boton: 'Confirmar', href: '/panel/comite/?v=fechas', tono: 'oro' }] : []),
    ...(!yo.comite && pd.porConfirmar.length ? [{ texto: `${pd.porConfirmar.length} ${pd.porConfirmar.length === 1 ? 'día programado está' : 'días programados están'} por confirmar (los aprueba el Comité)`, boton: 'Ver', href: '/panel/dias/', tono: 'oro' }] : []),
    ...(pd.sinProgramar ? [{ texto: `<b>${pd.sinProgramar} ${pd.sinProgramar === 1 ? 'día de juego' : 'días de juego'}</b> sin fecha`, boton: 'Programar semana', href: '/panel/dias/', tono: '' }] : []),
    ...(pospuestos ? [{ texto: `<b>${pospuestos}</b> ${pospuestos === 1 ? 'partido pospuesto' : 'partidos pospuestos'} sin nueva fecha`, boton: 'Reprogramar', href: '/panel/partidos/?f=pospuestos', tono: 'oro' }] : []),
    ...(sinArbitro ? [{ texto: `<b>${sinArbitro}</b> ${sinArbitro === 1 ? 'partido próximo' : 'partidos próximos'} sin árbitro`, boton: 'Asignar', href: '/panel/asignar/', tono: '' }] : []),
    ...(pendientes ? [{ texto: `<b>${pendientes}</b> ${pendientes === 1 ? 'persona espera' : 'personas esperan'} un rol`, boton: 'Revisar', href: '/panel/usuarios/', tono: '' }] : []),
  ];
  const listaTareas = tareas.length ? `<h2 class="subtitulo-panel">Pendientes</h2><div class="caja tareas">${tareas.map((t) => `<div class="tarea${t.tono ? ' tarea-' + t.tono : ''}"><span>${t.texto}</span><a class="boton boton-chico boton-claro" href="${t.href}">${t.boton}</a></div>`).join('')}</div>` : '';
  const cuerpo = `
${!dia && hayTorneos ? sinHoy : ''}
${dia ? `<section class="dia-resumen">
<svg width="84" height="84" viewBox="0 0 76 76" role="img" aria-label="${dia.hechos} de ${dia.total} resultados cargados"><circle cx="38" cy="38" r="32" fill="none" stroke="#2e2350" stroke-width="9"/><circle cx="38" cy="38" r="32" fill="none" stroke="#f5b82e" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(pct * circ).toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 38 38)"/><text x="38" y="44" text-anchor="middle" fill="#fff" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="20">${dia.hechos}/${dia.total}</text></svg>
<div><p class="dr-fecha">HOY · ${e(fechaLargaHoy.toUpperCase())}${dia.confirmada ? '' : ' <span class="chip-pend">Por confirmar</span>'}</p><h2>DÍA DE JUEGO ${dia.numero}</h2><p class="dr-sub">${dia.vivos ? `${dia.vivos} en vivo · ` : ''}${dia.total - dia.hechos} sin resultado</p></div>
</section>
<a class="boton-grande" href="/panel/dias/${dia.numero}/"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/></svg><span><b>Cargar resultados</b><small>${sinResultado.length ? `${sinResultado.length} ${sinResultado.length === 1 ? 'partido ya jugado espera' : 'partidos ya jugados esperan'} quién ganó` : 'Toca al equipo que ganó, en un toque'}</small></span><span class="flecha-grande">›</span></a>
${canchas.length > 1 ? `<div class="por-cancha">${canchas.map((c) => `<div><b>${e(c.lugar.replace(/^Cancha (de )?/i, ''))}</b><span>${c.hechos || 0}/${c.total}</span></div>`).join('')}</div>` : ''}` : ''}
${!hayTorneos ? `<div class="caja caja-destacada"><h2>Empecemos</h2><p>Crea el primer torneo (por ejemplo “Fútbol · Básica Superior”), agrega los equipos y genera el fixture automático.</p>
<div class="fila-botones"><a class="boton boton-morado" href="/panel/torneos/">Crear un torneo</a>
${yo.admin ? `<form method="post" action="/panel/ejemplo"><button class="boton boton-claro">Cargar datos de ejemplo</button></form>` : ''}</div></div>` : ''}
${listaTareas}
<div class="cifras">
<div class="cifra"><span>En vivo ahora</span><b class="${enJuego.length ? 'rojo' : ''}">${enJuego.length}</b></div>
<div class="cifra"><span>Partidos de hoy</span><b>${hoy.length}</b></div>
<div class="cifra"><span>Próximos sin árbitro</span><b>${sinArbitro}</b></div>
</div>
${enJuego.length ? `<h2 class="subtitulo-panel">En vivo</h2><div class="caja">${enJuego.map((p) => filaPanelPartido(p, yo)).join('')}</div>` : ''}
<h2 class="subtitulo-panel">Hoy</h2>
<div class="caja">${hoy.length ? hoy.map((p) => filaPanelPartido(p, yo)).join('') : '<p class="vacio-panel">No hay partidos programados para hoy.</p>'}</div>
${mios.length ? `<h2 class="subtitulo-panel">Asignados a ti</h2><div class="caja">${mios.map((p) => filaPanelPartido(p, yo)).join('')}</div>` : ''}
${dia && dia.hechos < dia.total ? `<form method="post" action="/panel/dias/" class="caja formulario" data-confirmar="¿Posponer el día ${dia.numero}? Este día y los siguientes se corren al próximo día de clases.">
<h2 class="subtitulo-caja">¿Llueve o se suspende?</h2>
<p class="nota-panel">Los partidos del día ${dia.numero} pasan al siguiente día de clases y todo el calendario se corre.</p>
<input type="hidden" name="accion" value="posponer"><input type="hidden" name="dia" value="${dia.numero}">
<button class="boton boton-claro">Posponer el día ${dia.numero}</button></form>` : ''}`;
  return panelPagina({ titulo: 'Hoy', actual: 'inicio', yo, cuerpo, aviso, errorTexto });
}

// ---------- Torneos ----------

export function vistaTorneos({ yo, torneos, aviso, errorTexto }) {
  const cuerpo = `
<div class="caja">${torneos.length ? torneos.map((t) => `<a class="fila-enlace" href="/panel/torneos/${t.id}/">
<span><b>${e(t.nombre)}</b><small>${t.temporada ? e(t.temporada) + ' · ' : ''}${t.equipos} equipos · ${t.partidos} partidos</small></span>
${t.visible ? '<span class="chip-estado chip-ok">Público</span>' : '<span class="chip-estado chip-gris">Oculto</span>'}</a>`).join('') : '<p class="vacio-panel">Todavía no hay torneos.</p>'}</div>
<p class="nota-panel">Un torneo es una competencia en un nivel (por ejemplo, Fútbol masculino · 7mo de básica). Para cargar todo el campeonato de una vez usa <a href="/panel/importar/">Importar desde Excel</a>.</p>
<h2 class="subtitulo-panel">Nuevo torneo</h2>
<form method="post" class="caja formulario">
<input type="hidden" name="accion" value="crear">
<div class="grilla-campos">
${campo('Disciplina', `<select name="disciplina">${opciones(Object.fromEntries(Object.entries(DISCIPLINAS).map(([k, v]) => [k, v.nombre])), 'futbol')}</select>`)}
${campo('Rama', `<select name="rama">${opciones(RAMAS, 'masculino')}</select>`)}
${campo('Nivel o categoría', texto('nivel', '', 'required maxlength="60" placeholder="7mo de básica"'))}
${campo('Temporada', texto('temporada', String(new Date().getFullYear()), 'maxlength="20"'))}
</div>
<button class="boton boton-morado">Crear torneo</button>
</form>`;
  return panelPagina({ titulo: 'Torneos y equipos', actual: 'torneos', yo, cuerpo, aviso, errorTexto });
}

export function vistaTorneo({ yo, t, equipos, partidos, tabla, avisosEmpate, cursos, aviso, errorTexto }) {
  const d = disciplina(t);
  const hayGrupos = partidos.some((p) => p.fase === 'grupos');
  const hayFinales = partidos.some((p) => p.fase !== 'grupos' && p.fase !== 'amistoso');
  const grupos = [...new Set(equipos.map((q) => q.grupo).filter(Boolean))].sort();
  const cuerpo = `
<p class="migas"><a href="/panel/torneos/">Torneos</a> › ${e(t.nombre)} · <a href="/fixture/?t=${e(t.slug)}" target="_blank" rel="noopener">ver en el sitio ↗</a></p>
${avisosEmpate.length ? `<p class="aviso" role="alert"><b>Empate total por resolver</b> (la fase final no se llena hasta resolverlo): ${avisosEmpate.map((a) => `${e(a.equipos.join(' y '))} por el ${a.puesto}.º puesto${a.grupo ? ' del grupo ' + e(a.grupo) : ''}`).join('; ')}. Quedaron iguales en todos los criterios: hagan el sorteo público y anota el orden en la columna “Sorteo” (1 = primero).</p>` : ''}
${tabla.some((f) => f.sinMarcador) ? '<p class="aviso">Hay partidos cargados solo con el ganador: la tabla no puede usar la diferencia de goles o puntos de esos partidos. Carga el marcador (hoja de marcador o vocalía).</p>' : ''}
<div class="dos-columnas">
<section>
<h2 class="subtitulo-panel">Tabla y sorteo</h2>
${tabla.length ? `<form method="post" class="caja formulario">
<input type="hidden" name="accion" value="sorteo">
${porGrupo(tabla).map(({ grupo, filas }) => `${grupo ? `<h3 class="subtitulo-caja">Grupo ${e(grupo)}</h3>` : ''}
<div class="tabla-panel"><div class="tp-cab"><span>#</span><span>Equipo</span><span>PJ</span><span>DIF</span><span>Pts</span><span>Sorteo</span></div>
${filas.map((f) => `<div class="tp-fila${f.pos <= t.clasifican ? ' tp-clasifica' : ''}"><span>${f.pos}</span><span>${e(f.nombre)}${f.empateCon ? ' <small class="en-linea">· empate total</small>' : ''}</span><span>${f.pj}</span><span>${f.dg > 0 ? '+' : ''}${f.dg}</span><b>${f.pts}</b>
<input type="number" name="sorteo_${f.id}" value="${f.sorteo || ''}" min="0" max="20" aria-label="Orden del sorteo de ${e(f.nombre)}"></div>`).join('')}</div>`).join('')}
<p class="nota-panel">Orden: ${e(textoOrden(t.disciplina))}. El sorteo solo se usa si dos equipos quedan iguales en todo: escribe el orden que salió (1 = primero).</p>
<button class="boton boton-claro">Guardar sorteo</button>
</form>` : '<p class="vacio-panel">Sin equipos todavía.</p>'}

<h2 class="subtitulo-panel">Equipos (${equipos.length})</h2>
<div class="caja">${equipos.length ? equipos.map((q) => `<a class="fila-enlace" href="/panel/equipos/${q.id}/">${escudo(q.nombre, q.sigla, q.color, 's', t.nivel)}<span><b>${e(q.nombre)}${q.grupo ? ` <small class="en-linea">· Grupo ${e(q.grupo)}</small>` : ''}</b><small>${q.exhibicion ? 'Exhibición (no cuenta en la tabla) · ' : ''}${q.curso_id ? `Curso ${e(cursos.get(q.curso_id) || '')} · ${q.convocados} convocados` : `${q.jugadores} jugadores`}</small></span><span class="flecha">›</span></a>`).join('') : '<p class="vacio-panel">Agrega los equipos de este torneo.</p>'}</div>
<form method="post" class="caja formulario">
<input type="hidden" name="accion" value="agregar_equipos">
${campo('Agregar equipos (uno por línea)', '<textarea name="nombres" rows="4" required placeholder="Responsables\nRespetuosos\nReflexivos\nResilientes"></textarea>', 'Si el nombre coincide con un paralelo de la lista de alumnos, el equipo queda unido a su curso.')}
<button class="boton boton-morado">Agregar</button>
</form>

<h2 class="subtitulo-panel">Generar fixture automático</h2>
<form method="post" class="caja formulario">
<input type="hidden" name="accion" value="generar_fixture">
<p class="nota-panel">Todos contra todos${grupos.length ? ' dentro de cada grupo' : ''}. Cada ronda se juega en un día; los partidos del día se separan por el tiempo indicado.</p>
<div class="grilla-campos">
${campo('Primera fecha', '<input type="date" name="inicio" required>')}
${campo('Hora del primer partido', '<input type="time" name="hora" value="10:00" required>')}
${campo('Minutos entre partidos', `<input type="number" name="separacion" value="${Math.max(30, t.periodos * t.minutos_periodo + 10)}" min="0" max="600">`)}
${campo('Días entre rondas', '<input type="number" name="dias" value="7" min="1" max="60">')}
${campo('Canchas (separadas por coma)', texto('lugares', 'Cancha 1', 'maxlength="200"'), 'Si pones varias, los partidos se reparten a la misma hora.')}
</div>
<label class="casilla"><input type="checkbox" name="vuelta" value="1"> Ida y vuelta</label>
${hayGrupos ? '<label class="casilla"><input type="checkbox" name="reemplazar" value="1"> Borrar el fixture anterior de fase de grupos (se pierden sus resultados)</label>' : ''}
<button class="boton boton-morado"${equipos.length < 2 ? ' disabled' : ''}>Generar fixture</button>
</form>

<h2 class="subtitulo-panel">Fase final</h2>
<form method="post" class="caja formulario">
<input type="hidden" name="accion" value="fase_final">
<p class="nota-panel">Crea los cruces con lugares por definir (por ejemplo “1.º vs 2.º”). Se llenan solos cuando termina la fase de grupos, y la final con los ganadores de las semifinales.${hayFinales ? ' <b>Este torneo ya tiene partidos de fase final.</b>' : ''}</p>
<div class="grilla-campos">${campo('Tipo', `<select name="tipo">
<option value="final">Final: 1.º vs 2.º</option>
<option value="semis">Semifinales 1.º–4.º y 2.º–3.º + final</option>
${grupos.length >= 2 ? `<option value="cruzadas" selected>Semifinales cruzadas: 1.º ${e(grupos[0])}–2.º ${e(grupos[1])} y 1.º ${e(grupos[1])}–2.º ${e(grupos[0])} + final</option>` : ''}
</select>`)}
${campo('Día de juego de la final (opcional)', '<input type="number" name="dia" min="1" max="999">')}</div>
<button class="boton boton-claro">Crear cruces</button>
</form>
</section>

<section>
<h2 class="subtitulo-panel">Configuración</h2>
<form method="post" class="caja formulario">
<input type="hidden" name="accion" value="guardar">
<div class="grilla-campos">
${campo('Disciplina', `<select name="disciplina">${opciones(Object.fromEntries(Object.entries(DISCIPLINAS).map(([k, v]) => [k, v.nombre])), t.disciplina)}</select>`)}
${campo('Rama', `<select name="rama">${opciones(RAMAS, t.rama)}</select>`)}
${campo('Nivel o categoría', texto('nivel', t.nivel, 'required maxlength="60"'))}
${campo('Temporada', texto('temporada', t.temporada, 'maxlength="20"'))}
${campo('Orden en el sitio', `<input type="number" name="orden" value="${t.orden}" min="0" max="999">`)}
${campo(`Número de ${d.periodoNombre}s`, `<input type="number" name="periodos" value="${t.periodos}" min="1" max="9">`)}
${campo(`Minutos por ${d.periodoNombre}`, `<input type="number" name="minutos_periodo" value="${t.minutos_periodo}" min="0" max="90">`, '0 = sin reloj')}
${campo('Puntos por ganar', `<input type="number" name="puntos_ganar" value="${t.puntos_ganar}" min="0" max="10">`)}
${campo('Puntos por empatar', `<input type="number" name="puntos_empatar" value="${t.puntos_empatar}" min="0" max="10">`)}
${campo('Puntos por perder', `<input type="number" name="puntos_perder" value="${t.puntos_perder}" min="0" max="10">`)}
${campo(grupos.length ? 'Clasifican por grupo' : 'Clasifican a la fase final', `<input type="number" name="clasifican" value="${t.clasifican}" min="0" max="16">`)}
<p class="nota-panel">Orden de la tabla y tarjetas según el reglamento: ${e(textoOrden(t.disciplina))}. Las amarillas no se acumulan entre partidos; dos en un partido o una roja dejan al jugador sin el siguiente partido hasta que revise el Comité (Arts. 26 y 36).</p>
</div>
${campo('Reglamento (se muestra en Posiciones)', `<textarea name="reglamento" rows="5" maxlength="5000">${e(t.reglamento || '')}</textarea>`)}
<label class="casilla"><input type="checkbox" name="visible" value="1"${t.visible ? ' checked' : ''}> Público en el sitio</label>
<button class="boton boton-morado">Guardar</button>
</form>
${yo.admin ? `<form method="post" class="caja formulario zona-peligro" data-confirmar="Se borrará el torneo con todos sus equipos, jugadores, partidos y registros. ¿Continuar?">
<input type="hidden" name="accion" value="borrar"><button class="boton boton-peligro">Borrar torneo</button></form>` : ''}
</section>
</div>`;
  return panelPagina({ titulo: t.nombre, actual: 'torneos', yo, cuerpo, aviso, errorTexto });
}

// ---------- Equipo ----------

export function vistaEquipo({ yo, q, t, jugadores, cursos, alumnos, aviso, errorTexto }) {
  const manuales = jugadores.filter((j) => !j.alumno_id);
  const porAlumno = new Map(jugadores.filter((j) => j.alumno_id).map((j) => [j.alumno_id, j]));
  const cuerpo = `
<p class="migas"><a href="/panel/torneos/">Torneos</a> › <a href="/panel/torneos/${t.id}/">${e(t.nombre)}</a> › ${e(q.nombre)} · <a href="/equipos/${q.id}/" target="_blank" rel="noopener">ver ficha ↗</a></p>
<div class="dos-columnas">
<section>
${q.curso_id ? `<h2 class="subtitulo-panel">Convocados del curso (${[...porAlumno.values()].filter((j) => j.convocado).length} de ${alumnos.length})</h2>
<form method="post" class="caja formulario">
<input type="hidden" name="accion" value="convocados">
<p class="nota-panel">Opcional. Si marcas convocados, el árbitro los ve primero y la ficha pública muestra solo a ellos. Si no marcas a nadie, el árbitro elige entre todo el curso.</p>
<div class="convocados">
${alumnos.map((a) => {
    const j = porAlumno.get(a.id);
    return `<div class="conv-fila"><label class="casilla"><input type="checkbox" name="c_${a.id}" value="1"${j?.convocado ? ' checked' : ''}> ${e(a.completo)}</label>
<input type="number" name="d_${a.id}" value="${j?.dorsal ?? ''}" min="0" max="999" placeholder="N.º" aria-label="Número de ${e(a.completo)}"></div>`;
  }).join('') || '<p class="vacio-panel">El curso no tiene alumnos activos.</p>'}
</div>
<button class="boton boton-morado">Guardar convocados</button>
</form>` : ''}

<h2 class="subtitulo-panel">${q.curso_id ? 'Jugadores agregados a mano' : 'Nómina'} (${manuales.length})</h2>
<div class="caja">
${manuales.length ? `<div class="jug-cabeza"><span>N.º</span><span>Nombre</span><span>Posición</span><span>Cap.</span><span>Activo</span><span></span></div>` : ''}
${manuales.map((j) => `<form method="post" class="jug-fila">
<input type="hidden" name="accion" value="guardar_jugador"><input type="hidden" name="jugador" value="${j.id}">
<input name="dorsal" type="number" min="0" max="999" value="${j.dorsal ?? ''}" aria-label="Número de ${e(j.nombre)}">
<input name="nombre" value="${e(j.nombre)}" required maxlength="60" aria-label="Nombre">
<input name="posicion" value="${e(j.posicion || '')}" maxlength="30" aria-label="Posición de ${e(j.nombre)}">
<input type="checkbox" name="capitan" value="1"${j.capitan ? ' checked' : ''} aria-label="Capitán">
<input type="checkbox" name="activo" value="1"${j.activo ? ' checked' : ''} aria-label="Activo">
<span class="jug-botones"><button class="boton boton-chico boton-claro">Guardar</button><button class="boton boton-chico boton-texto" name="accion" value="borrar_jugador" data-confirmar="¿Quitar a ${e(j.nombre)}? Sus goles y tarjetas también se borran.">Quitar</button></span>
</form>`).join('') || `<p class="vacio-panel">${q.curso_id ? 'Para equipos con curso no hace falta: usa la lista de convocados.' : 'Sin jugadores todavía.'}</p>`}
</div>
<form method="post" class="caja formulario">
<input type="hidden" name="accion" value="agregar_jugadores">
${campo('Agregar jugadores (uno por línea: número, nombre, posición)', '<textarea name="lista" rows="4" required placeholder="10, Carlos M., Delantero\n1, Marco S., Arquero"></textarea>', 'Para equipos de profes o personas que no están en la lista de alumnos.')}
<button class="boton boton-claro">Agregar</button>
</form>
</section>
<section>
<h2 class="subtitulo-panel">Datos del equipo</h2>
<form method="post" class="caja formulario">
<input type="hidden" name="accion" value="guardar_equipo">
<div class="vista-escudo">${escudo(q.nombre, q.sigla, q.color, 'l', t.nivel)}</div>
${campo('Nombre', texto('nombre', q.nombre, 'required maxlength="60"'))}
<div class="grilla-campos">
${campo('Sigla', texto('sigla', q.sigla, 'required maxlength="4"'))}
${campo('Color', `<select name="color">${opciones(COLORES, q.color)}</select>`)}
${campo('Grupo', texto('grupo', q.grupo, 'maxlength="2" placeholder="A"'), 'Vacío si el nivel no tiene grupos.')}
${campo('Curso', `<select name="curso"><option value="">Sin curso</option>${cursos.map((c) => `<option value="${c.id}"${c.id === q.curso_id ? ' selected' : ''}>${e(c.nivel)} · ${e(c.nombre)}</option>`).join('')}</select>`)}
</div>
${campo('Tutor', texto('tutor', q.tutor, 'maxlength="80"'))}
${campo('Descripción', `<textarea name="descripcion" rows="3" maxlength="600">${e(q.descripcion || '')}</textarea>`)}
<label class="casilla"><input type="checkbox" name="exhibicion" value="1"${q.exhibicion ? ' checked' : ''}> Exhibición (juega, pero no cuenta en la tabla ni clasifica)</label>
<button class="boton boton-morado">Guardar</button>
</form>
<form method="post" class="caja formulario zona-peligro" data-confirmar="Se borrará el equipo, su nómina y sus partidos. ¿Continuar?">
<input type="hidden" name="accion" value="borrar_equipo"><button class="boton boton-peligro">Borrar equipo</button></form>
</section>
</div>`;
  return panelPagina({ titulo: q.nombre, actual: 'torneos', yo, cuerpo, aviso, errorTexto });
}

// ---------- Partidos ----------

function formularioPartido({ p = {}, torneos, equiposPorTorneo, arbitros, accion }) {
  const torneoId = p.torneo_id || torneos[0]?.id;
  const equipos = equiposPorTorneo[torneoId] || [];
  const listaEquipos = (actual) => `<option value="">Por definir</option>${equipos.map((q) => `<option value="${q.id}"${q.id === actual ? ' selected' : ''}>${e(q.nombre)}</option>`).join('')}`;
  return `<input type="hidden" name="accion" value="${accion}">
<div class="grilla-campos">
${campo('Torneo', `<select name="torneo" data-equipos='${e(JSON.stringify(equiposPorTorneo))}'>${torneos.map((t) => `<option value="${t.id}"${t.id === torneoId ? ' selected' : ''}>${e(t.nombre)}</option>`).join('')}</select>`)}
${campo('Fase', `<select name="fase">${opciones(FASES, p.fase || 'grupos')}</select>`)}
${campo('Local', `<select name="local" data-lista-equipos>${listaEquipos(p.local_id)}</select>`)}
${campo('Visita', `<select name="visita" data-lista-equipos>${listaEquipos(p.visita_id)}</select>`)}
${campo('Día de juego', `<input type="number" name="dia" value="${p.dia ?? ''}" min="1" max="999">`, 'La fecha sale del día de juego. Déjalo vacío para poner una fecha a mano.')}
${campo('Hora', `<input type="time" name="hora" value="${e(p.hora || '')}">`)}
${campo('Fecha (solo si no tiene día de juego)', `<input type="datetime-local" name="fecha" value="${e(!p.dia && p.fecha ? (p.fecha.length > 10 ? p.fecha : p.fecha + 'T00:00') : '')}">`)}
${campo('Cancha', texto('lugar', p.lugar, 'maxlength="60" placeholder="Cancha sintética"'))}
${campo('Ronda', `<input type="number" name="jornada" value="${p.jornada ?? ''}" min="1" max="99">`)}
${campo('Árbitro', `<select name="arbitro"><option value="">Sin asignar</option>${arbitros.filter((a) => a.rol !== 'vocal').map((a) => `<option value="${e(a.email)}"${a.email === p.arbitro_email ? ' selected' : ''}>${e(a.nombre || a.email)} (${e(ROLES[a.rol] || a.rol)})</option>`).join('')}</select>`, 'Cuentas con rol de árbitro, editor, Comité o administrador.')}
${campo('Vocal', `<select name="vocal"><option value="">Sin asignar</option>${arbitros.map((a) => `<option value="${e(a.email)}"${a.email === p.vocal_email ? ' selected' : ''}>${e(a.nombre || a.email)} (${e(ROLES[a.rol] || a.rol)})</option>`).join('')}</select>`, 'Obligatorio en Básica Superior y Bachillerato (Art. 9).')}
</div>`;
}

export function vistaPartidos({ yo, partidos, torneos, torneo, filtro = '', conteos = {}, total = 0, equiposPorTorneo, arbitros, aviso, errorTexto }) {
  const base = torneo ? `/panel/partidos/?t=${torneo.id}` : '/panel/partidos/';
  const conF = (f) => base + (f ? (torneo ? '&' : '?') + 'f=' + f : '');
  const filtros = [['', `Todos ${total}`, ''], ['sin_arbitro', `Sin árbitro ${conteos.sin_arbitro || 0}`, 'falta'], ['sin_vocal', `Sin vocal ${conteos.sin_vocal || 0}`, 'falta'], ['pospuestos', `Pospuestos ${conteos.pospuestos || 0}`, 'pos']];
  const cuerpo = `
<nav class="filtros-asig" aria-label="Filtrar por asignación">${filtros.map(([f, t, tono]) => `<a class="fa${tono && (f ? conteos[f] : 0) ? ' fa-' + tono : ''}" href="${conF(f)}"${filtro === f ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
<details class="torneos-filtro"${torneo ? ' open' : ''}><summary>${torneo ? e(torneo.nombre) : 'Todos los torneos'}</summary>
<nav class="pastillas-panel" aria-label="Filtrar por torneo"><a href="${filtro ? '/panel/partidos/?f=' + filtro : '/panel/partidos/'}"${!torneo ? ' aria-current="page"' : ''}>Todos</a>${torneos.map((t) => `<a href="/panel/partidos/?t=${t.id}${filtro ? '&f=' + filtro : ''}"${torneo?.id === t.id ? ' aria-current="page"' : ''}>${e(t.nombre)}</a>`).join('')}</nav></details>
<div class="caja">${partidos.length ? partidos.map((p) => filaPanelPartido(p, yo)).join('') : '<p class="vacio-panel">No hay partidos. Genera el fixture desde el torneo o crea uno aquí abajo.</p>'}</div>
${torneos.length ? `<h2 class="subtitulo-panel">Nuevo partido</h2>
<form method="post" class="caja formulario">${formularioPartido({ p: { torneo_id: torneo?.id }, torneos, equiposPorTorneo, arbitros, accion: 'crear' })}
<button class="boton boton-morado">Crear partido</button></form>` : ''}`;
  return panelPagina({ titulo: 'Partidos', actual: 'partidos', yo, cuerpo, aviso, errorTexto });
}

export function vistaPartido({ yo, p, dias = [], ultimoDiaJuego = 0, canchas = [], torneos, equiposPorTorneo, arbitros, aviso, errorTexto }) {
  const MOTIVOS = ['Lluvia o cancha insegura', 'Falta de árbitro o vocal', 'Actividad institucional', 'Otro'];
  const posponer = p.estado === 'programado' ? `<form method="post" class="caja formulario" id="posponer">
<h2 class="subtitulo-caja">${p.pospuesto && !p.dia ? 'Reprogramar partido pospuesto' : 'Posponer o reprogramar'}</h2>
${p.pospuesto && !p.dia ? `<p class="nota-panel">Pospuesto por <b>${e(p.pospuesto)}</b>${p.antes ? ` (antes: ${e(p.antes)})` : ''}. Elige el nuevo día para que vuelva al calendario.</p>` : `<p class="nota-panel">El público verá <b>Pospuesto</b> con el motivo, o <b>Reprogramado</b> con la fecha que tenía antes. La tabla no cambia y el post del partido queda para reenviar.</p>`}
<input type="hidden" name="accion" value="posponer">
<fieldset class="motivos"><legend>Motivo</legend>${MOTIVOS.map((m, i) => `<label class="opcion-pastilla"><input type="radio" name="motivo" value="${e(m)}"${(p.pospuesto ? p.pospuesto === m || (i === 3 && !MOTIVOS.includes(p.pospuesto)) : i === 0) ? ' checked' : ''}><span>${e(m)}</span></label>`).join('')}</fieldset>
${campo('Si es «Otro», ¿cuál?', `<input name="motivo_otro" maxlength="80" value="${p.pospuesto && !MOTIVOS.includes(p.pospuesto) ? e(p.pospuesto) : ''}" placeholder="Simulacro de evacuación">`)}
<div class="modos-pos">${p.pospuesto && !p.dia ? '' : '<label class="modo-pos"><input type="radio" name="modo" value="sin_fecha" checked><span><b>Sin fecha por ahora</b><small>Queda en «Pospuestos»</small></span></label>'}
<label class="modo-pos"><input type="radio" name="modo" value="reprogramar"${p.pospuesto && !p.dia ? ' checked' : ''}><span><b>Reprogramar ya</b><small>Nuevo día, hora y cancha</small></span></label></div>
<div class="grilla-campos">
${campo('Nuevo día de juego', `<select name="dia"><option value="">—</option>${dias.filter((d) => d.numero !== p.dia).map((d) => `<option value="${d.numero}">Día ${d.numero}${d.fecha ? ' · ' + e(fechaCorta(d.fecha, { hora: false })) : ' · sin fecha'}${d.fecha && !d.confirmada ? ' (por confirmar)' : ''}</option>`).join('')}<option value="nuevo">+ Crear Día ${ultimoDiaJuego + 1} (nuevo)</option></select>`)}
${campo('Hora', `<input type="time" name="hora" value="${e(p.hora || '')}">`)}
${campo('Cancha', `<input name="lugar" list="canchas-pos" maxlength="60" value="${e(p.lugar || '')}"><datalist id="canchas-pos">${canchas.map((c) => `<option value="${e(c)}">`).join('')}</datalist>`)}
</div>
<label class="check-linea"><input type="checkbox" name="mantener" value="1" checked><span>Mantener <b>Árbitro:</b> ${p.arbitro_email ? e(corto(p.arbitro_nombre, p.arbitro_email)) : 'sin agendar'} y <b>Vocal:</b> ${p.vocal_email ? e(corto(p.vocal_nombre, p.vocal_email)) : 'sin agendar'}</span></label>
<button class="boton boton-morado">${p.pospuesto && !p.dia ? 'Reprogramar' : 'Guardar'}</button>
</form>` : '';
  const cuerpo = `
<p class="migas"><a href="/panel/partidos/">Partidos</a> › ${e(p.local_nombre || p.etiqueta_local || '?')} vs ${e(p.visita_nombre || p.etiqueta_visita || '?')} · ${chipCambioPanel(p) || chipEstado(p)}${p.dia ? ` · <a href="/panel/dias/${p.dia}/">Día de juego ${p.dia}</a>` : ''}</p>
${p.codigo_local || p.codigo_visita ? '<p class="nota-panel">Este cruce se completa solo con la tabla o con el ganador de la semifinal. Si eliges los equipos a mano, se respetan.</p>' : ''}
<div class="dos-columnas">
<form method="post" class="caja formulario">
${formularioPartido({ p, torneos, equiposPorTorneo, arbitros, accion: 'guardar' })}
<button class="boton boton-morado">Guardar</button>
</form>
<section>
${posponer}
<div class="caja">
<h2 class="subtitulo-caja">Durante el partido</h2>
<p class="nota-panel">El marcador, las tarjetas y el reloj se manejan desde el panel del árbitro.</p>
${p.local_id && p.visita_id ? `<a class="boton boton-morado" href="/arbitro/${p.id}/">Abrir panel del árbitro</a>` : '<p class="nota-panel">Define los dos equipos para poder arbitrar.</p>'}
</div>
<form method="post" class="caja formulario">
<h2 class="subtitulo-caja">Resultado manual</h2>
<p class="nota-panel">Para partidos que no se registraron en vivo (o disciplinas sin árbitro en la app). Reemplaza el marcador.</p>
<input type="hidden" name="accion" value="resultado">
<div class="grilla-campos">
${campo(p.local_nombre || 'Local', `<input type="number" name="goles_local" value="${p.goles_local}" min="0" max="999">`)}
${campo(p.visita_nombre || 'Visita', `<input type="number" name="goles_visita" value="${p.goles_visita}" min="0" max="999">`)}
${campo('Estado', `<select name="estado">${opciones(ESTADOS, p.estado)}</select>`)}
${campo('Si empataron, ganó (penales)', `<select name="ganador"><option value="">—</option><option value="local"${p.ganador === 'local' && p.goles_local === p.goles_visita ? ' selected' : ''}>${e(p.local_nombre || 'Local')}</option><option value="visita"${p.ganador === 'visita' && p.goles_local === p.goles_visita ? ' selected' : ''}>${e(p.visita_nombre || 'Visita')}</option></select>`)}
</div>
${campo('Nota', texto('nota', p.nota, 'maxlength="200" placeholder="Ganó por walkover"'))}
<button class="boton boton-claro">Guardar resultado</button>
</form>
<form method="post" class="caja formulario zona-peligro" data-confirmar="Se borrará el partido y todo lo registrado en él. ¿Continuar?">
<input type="hidden" name="accion" value="borrar"><button class="boton boton-peligro">Borrar partido</button></form>
</section>
</div>`;
  return panelPagina({ titulo: 'Editar partido', actual: 'partidos', yo, cuerpo, aviso, errorTexto });
}

// ---------- Usuarios ----------

export function vistaUsuarios({ yo, usuarios, admins, aviso, errorTexto }) {
  const estados = { aprobado: 'Con acceso', pendiente: 'Pendiente', bloqueado: 'Bloqueado' };
  const cuerpo = `
<p class="nota-panel">Las personas entran con su cuenta @lev.edu.ec. La primera vez quedan pendientes hasta que les des un rol. <b>Comité Organizador</b>: todo lo del editor, más revisar hojas de vocalía, suspensiones, reclamos y sorteos. <b>Editor</b>: torneos, equipos y partidos. <b>Árbitro</b> y <b>Vocal</b>: solo los partidos que les asignen.</p>
<div class="caja">
${usuarios.map((u) => {
    const fijo = admins.includes(u.email);
    return `<form method="post" class="usu-fila">
<input type="hidden" name="accion" value="guardar"><input type="hidden" name="usuario" value="${u.id}">
<span class="usu-nombre"><b>${e(u.nombre || u.email.split('@')[0])}</b><small>${e(u.email)}${u.ultimo_acceso ? ' · último acceso ' + e(u.ultimo_acceso.slice(0, 10)) : ' · aún no entra'}</small></span>
${fijo ? '<span class="chip-estado chip-ok">Administrador fijo (ADMINS)</span>' : `<select name="rol" aria-label="Rol de ${e(u.email)}"><option value="ninguno">Sin rol</option>${opciones(ROLES, u.rol)}</select>
<select name="estado" aria-label="Estado de ${e(u.email)}">${opciones(estados, u.estado)}</select>
<button class="boton boton-chico boton-claro">Guardar</button>`}
</form>`;
  }).join('') || '<p class="vacio-panel">Nadie ha entrado todavía.</p>'}
</div>
<h2 class="subtitulo-panel">Autorizar a alguien antes de que entre</h2>
<form method="post" class="caja formulario">
<input type="hidden" name="accion" value="autorizar">
<div class="grilla-campos">
${campo('Correo @lev.edu.ec', '<input type="email" name="email" required maxlength="120">')}
${campo('Rol', `<select name="rol">${opciones(ROLES, 'arbitro')}</select>`)}
</div>
<button class="boton boton-morado">Autorizar</button>
</form>`;
  return panelPagina({ titulo: 'Usuarios y roles', actual: 'usuarios', yo, cuerpo, aviso, errorTexto });
}

export function vistaHistorial({ yo, filas }) {
  const cuerpo = `<div class="caja">${filas.map((f) => `<div class="hist-fila"><span class="hist-fecha">${e(f.fecha.slice(0, 16).replace('T', ' '))} UTC</span><b>${e(f.usuario || 'Sistema')}</b><span>${e(f.accion)}</span></div>`).join('') || '<p class="vacio-panel">Sin cambios registrados.</p>'}</div>`;
  return panelPagina({ titulo: 'Historial de cambios', actual: 'historial', yo, cuerpo });
}

// ---------- Panel del árbitro ----------

export function vistaArbitro({ yo, datos }) {
  const { p, disciplina: d } = datos;
  const varios = d.botones.length > 1;
  const cuerpo = `<div class="arbitro" id="arbitro">
<header class="arb-cabeza">
<div class="arb-meta"><a href="/panel/arbitrar/" aria-label="Volver">‹ Partidos</a><span>${iconoDeporte(p.disciplina, p.rama, 's')} ${e(p.nivel || p.torneo_nombre)}${p.fase !== 'grupos' ? ' · ' + e(FASES[p.fase]) : ''}${p.lugar ? ' · ' + e(p.lugar) : ''}</span>
<button type="button" class="arb-mas" id="arb-mas" aria-label="Más acciones"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg></button></div>
<div class="arb-marcador">
<b class="arb-equipo">${e(p.local_nombre)}</b>
<span class="arb-goles" id="arb-goles">${p.goles_local} – ${p.goles_visita}</span>
<b class="arb-equipo">${e(p.visita_nombre)}</b>
</div>
<button type="button" class="arb-reloj-boton" id="arb-reloj-boton"><b id="arb-reloj">00:00</b><span id="arb-reloj-texto"></span></button>
<p class="arb-conexion" id="arb-conexion" role="status"></p>
</header>
${['futbol', 'futsal', 'basquet'].includes(p.disciplina) ? `<div class="arb-pestanas" role="group" aria-label="Vista">
<button type="button" id="arb-ver-registro" aria-pressed="true">Registro</button>
<button type="button" id="arb-ver-est" aria-pressed="false">Estadísticas</button>
</div>
<section class="arb-est" id="arb-est" hidden>
<div class="arb-est-grilla" id="arb-est-grilla"></div>
<p class="arb-est-nota">${p.disciplina === 'basquet' ? 'Puntos, triples y faltas salen solos de lo que se anota en Registro. Aquí, si alguien los lleva: rebotes y robos.' : 'Un toque suma 1 al equipo. Cada gol cuenta solo como remate al arco.'}${llevaVocal(p) ? ' Las lleva el vocal.' : ' En este nivel son opcionales: las puede llevar cualquier usuario registrado desde su celular.'}</p>
<button type="button" class="arb-est-deshacer" id="arb-est-deshacer" disabled>Deshacer</button>
</section>` : ''}
<div class="arb-registro" id="arb-registro">
<div class="arb-equipos">
${['local', 'visita'].map((lado) => `<section class="arb-lado arb-${lado}">
<h2 class="arb-lado-nombre c-${e(lado === 'local' ? p.local_color : p.visita_color)}">${e(lado === 'local' ? p.local_nombre : p.visita_nombre)}</h2>
<div class="arb-botones-gol${varios ? ' varios' : ''}">${d.botones.map((b) => `<button type="button" class="arb-gol" data-tipo="gol" data-lado="${lado}" data-valor="${b.valor}"${b.sinJugador ? ' data-sin-jugador="1"' : ''}>${b.etiqueta === 'GOL' ? '+ GOL' : e(b.etiqueta)}${!varios && !b.sinJugador ? '<small>quién, después</small>' : ''}</button>`).join('')}</div>
${d.tarjetas ? `<div class="arb-tarjetas"><button type="button" class="arb-amarilla" data-tipo="amarilla" data-lado="${lado}">Amarilla</button><button type="button" class="arb-roja" data-tipo="roja" data-lado="${lado}">Roja</button></div>` : ''}
${d.faltas ? `<button type="button" class="arb-falta" data-tipo="falta" data-lado="${lado}">+ Falta</button><p class="arb-faltas" id="arb-faltas-${lado}"></p>` : ''}
</section>`).join('')}
</div>
<div class="arb-reglamento" id="arb-reglamento" role="status" hidden></div>
<div class="arb-duplicados" id="arb-duplicados" hidden></div>
<div class="arb-pendiente" id="arb-pendiente" hidden>
<div class="arb-pendiente-cab"><b id="arb-pendiente-texto"></b><button type="button" id="arb-pendiente-cerrar" aria-label="Cerrar">×</button></div>
<div class="arb-sugeridos" id="arb-sugeridos"></div>
</div>
<p class="arb-ultimo" id="arb-ultimo"></p>
</div>
<footer class="arb-pie">
${d.botones[0].sinJugador ? '<span></span>' : '<button type="button" id="arb-cambio">Cambio</button>'}
<button type="button" id="arb-novedad">Novedad</button>
<button type="button" id="arb-periodo-boton"></button>
<button type="button" id="arb-deshacer" class="arb-deshacer">Deshacer</button>
</footer>
<dialog class="hoja" id="hoja">
<form method="dialog" class="hoja-caja">
<h2 id="hoja-titulo">¿Quién?</h2>
<div class="hoja-lista" id="hoja-lista"></div>
<div class="hoja-pie"><button value="cancelar" class="boton boton-claro">Cerrar</button></div>
</form>
</dialog>
<dialog class="hoja" id="novedad"><form method="dialog" class="hoja-caja nov">
<h2>Novedad</h2>
<div class="nov-tipos">${[...(d.faltas ? [['tecnica', 'Falta técnica'], ['descalificante', 'Descalificante']] : []), ['lesion', 'Lesión'], ['conducta', 'Conducta'], ['barras', 'Barras'], ['nota', 'Nota']]
    .map(([v, t]) => `<button type="button" data-nov="${v}">${t}</button>`).join('')}</div>
<div class="nov-lados"><button type="button" data-nov-lado="local">${e(p.local_nombre)}</button><button type="button" data-nov-lado="visita">${e(p.visita_nombre)}</button></div>
<div class="nov-personas" id="nov-personas" hidden></div>
<div class="nov-barras" id="nov-barras" hidden>${BARRAS.map((t, i) => `<button type="button" data-nivel="${i}">${e(t)}</button>`).join('')}</div>
<label class="campo"><span>Qué pasó (hechos, sin opiniones · Art. 10)</span><textarea id="nov-detalle" rows="3" maxlength="300"></textarea></label>
<label class="campo"><span>Decisión del árbitro</span><input id="nov-decision" maxlength="140" list="nov-decisiones" placeholder="Advertencia, sigue el juego…"></label>
<datalist id="nov-decisiones"><option value="Advertencia"><option value="Sigue el juego"><option value="Detuvo el juego"><option value="Expulsión"><option value="Retiro de la persona"></datalist>
<p class="nota-panel" id="nov-efecto"></p>
<div class="hoja-pie"><button value="cancelar" class="boton boton-claro">Cancelar</button><button type="button" class="boton boton-morado" id="nov-guardar">Guardar novedad</button></div>
</form></dialog>
<script type="application/json" id="datos-arbitro">${JSON.stringify({ ...datos.estado, yo: { email: yo.email, rol: yo.rol }, nominas: datos.nominas, disciplina: { tarjetas: d.tarjetas, faltas: Boolean(d.faltas), periodoNombre: d.periodoNombre, marcador: d.marcador }, editor: yo.editor }).replace(/</g, '\\u003c')}</script>
</div>`;
  return panelPagina({ titulo: `Árbitro · ${p.local_nombre} vs ${p.visita_nombre}`, yo, cuerpo, scripts: ['/_app/eventos.js', '/_app/arbitro.js'] }).replace('<body class="panel">', '<body class="panel modo-arbitro">');
}

// ---------- Resultado rápido (como en el Excel: solo quién ganó) ----------

export function botonesGanador(p, empates) {
  if (!p.local_id || !p.visita_id) return '<span class="nota-panel">Por definir</span>';
  const boton = (valor, textoBoton, activo) => `<button class="boton boton-chico ${activo ? 'boton-morado' : 'boton-claro'}" name="valor" value="${valor}"${activo ? ' aria-pressed="true"' : ''}>${e(textoBoton)}</button>`;
  const fin = p.estado === 'finalizado';
  return `<form method="post" class="rapido">
<input type="hidden" name="accion" value="ganador"><input type="hidden" name="partido" value="${p.id}">
${boton('local', p.local_nombre, fin && p.ganador === 'local')}
${empates && (p.fase === 'grupos' || p.fase === 'amistoso') ? boton('empate', 'Empate', fin && p.ganador === 'empate') : ''}
${boton('visita', p.visita_nombre, fin && p.ganador === 'visita')}
${fin ? '<button class="boton boton-chico boton-texto" name="valor" value="borrar">Quitar resultado</button>' : ''}
</form>`;
}

// ---------- Días de juego ----------

const DIAS_SEMANA = { 1: 'Lun', 2: 'Mar', 3: 'Mié', 4: 'Jue', 5: 'Vie', 6: 'Sáb', 0: 'Dom' };

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
function masDias(fecha, n) { const d = new Date(fecha + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function lunesDe(fecha) { const d = new Date(fecha + 'T12:00:00Z'); return masDias(fecha, -((d.getUTCDay() + 6) % 7)); }
export function textoSemana(lunes, ultimo = 4) {
  const a = new Date(lunes + 'T12:00:00Z'); const b = new Date(masDias(lunes, ultimo) + 'T12:00:00Z');
  return a.getUTCMonth() === b.getUTCMonth()
    ? `Semana del ${a.getUTCDate()} al ${b.getUTCDate()} de ${MESES[b.getUTCMonth()]}`
    : `Semana del ${a.getUTCDate()} de ${MESES[a.getUTCMonth()]} al ${b.getUTCDate()} de ${MESES[b.getUTCMonth()]}`;
}

export function vistaDias({ yo, dias, diasSemana, feriados, aviso, errorTexto, semanaSel, hoy }) {
  const sinFecha = dias.filter((d) => !d.fecha).length;
  const proximo = dias.find((d) => d.pendientes > 0);
  const porConfirmar = dias.filter((d) => d.fecha && !d.confirmada && d.pendientes).length;
  const ultimoDia = Math.max(4, ...diasSemana.filter((n) => n >= 1 && n <= 6).map((n) => n - 1));

  // Semanas: la actual y las 8 siguientes, más las que ya tienen días.
  const lunesHoy = lunesDe(hoy);
  const lunesSet = new Set(Array.from({ length: 9 }, (_, i) => masDias(lunesHoy, i * 7)));
  dias.forEach((d) => { if (d.fecha) lunesSet.add(lunesDe(d.fecha)); });
  const semanas = [...lunesSet].sort();
  const sel = semanaSel && semanas.includes(lunesDe(semanaSel)) ? lunesDe(semanaSel) : (semanas.find((l) => l >= lunesHoy && dias.some((d) => d.pendientes && d.fecha && lunesDe(d.fecha) === l && !d.confirmada)) || semanas.find((l) => l >= lunesHoy) || lunesHoy);

  // Formulario de la semana elegida: lo que ya tiene, o la sugerencia (siguientes días pendientes sin fecha).
  const habiles = Array.from({ length: ultimoDia + 1 }, (_, i) => ({ i, fecha: masDias(sel, i) }))
    .filter((x) => diasSemana.includes(((x.i + 1) % 7)) && !feriados.includes(x.fecha));
  const enSemana = new Map();
  dias.filter((d) => d.fecha && lunesDe(d.fecha) === sel).forEach((d) => enSemana.set(d.fecha, [...(enSemana.get(d.fecha) || []), d.numero]));
  const yaEnSemana = [...enSemana.values()].flat();
  const libres = dias.filter((d) => d.pendientes && !d.fecha && !yaEnSemana.includes(d.numero)).map((d) => d.numero);
  const sugerir = !enSemana.size;
  const siguiente = Math.max(0, ...dias.map((d) => d.numero)) + 1;
  let k = 0;
  // Cada día de clases: uno o más días de juego (si ya hay varios en esa fecha, una lista por cada uno).
  const filasSemana = habiles.map((x) => {
    const actuales = enSemana.get(x.fecha) || (sugerir && libres[k] ? [libres[k++]] : [null]);
    const dd = new Date(x.fecha + 'T12:00:00Z');
    return actuales.map((actual, j) => {
      const opciones = dias.filter((d) => d.pendientes || !d.total || d.numero === actual)
        .map((d) => `<option value="${d.numero}"${d.numero === actual ? ' selected' : ''}>Día ${d.numero} · ${d.total ? `${d.pendientes} por jugar` : 'sin partidos'}${d.fecha && d.fecha !== x.fecha ? ` (ahora: ${fechaCorta(d.fecha)})` : ''}</option>`).join('');
      return `<label class="sem-fila"><span class="sem-dia">${j ? '' : `<b>${DIAS_SEMANA[dd.getUTCDay()]}</b> ${dd.getUTCDate()} ${MESES[dd.getUTCMonth()].slice(0, 3)}`}</span>
<select name="d${x.i}"><option value="">Sin día de juego</option>${opciones}<option value="nuevo">+ Nuevo día de juego (desde el ${siguiente})</option></select></label>`;
    }).join('');
  }).join('');

  const grupos = semanas.map((l) => ({ lunes: l, dias: dias.filter((d) => d.fecha && lunesDe(d.fecha) === l) })).filter((g) => g.dias.length);
  const estadoSemana = (g) => g.dias.every((d) => d.confirmada || !d.pendientes) ? 'ok' : 'pend';
  const filaDia = (d) => `<div class="dia-fila${proximo && proximo.numero === d.numero ? ' dia-proximo' : ''}">
<a href="/panel/dias/${d.numero}/"><b>Día ${d.numero}</b>${d.fecha ? (d.confirmada ? ' <span class="chip-ok">Confirmada</span>' : ' <span class="chip-pend">Por confirmar</span>') : ''}</a>
<form method="post" class="dia-fecha"><input type="hidden" name="accion" value="fecha"><input type="hidden" name="dia" value="${d.numero}">
<input type="date" name="fecha" value="${e(d.fecha || '')}" aria-label="Fecha del día ${d.numero}"><button class="boton boton-chico boton-claro">Guardar</button></form>
<span>${d.jugados}/${d.total} jugados</span>
<span class="dia-acciones"><a class="boton boton-chico boton-claro" href="/panel/dias/${d.numero}/">Resultados</a>
${yo.comite && d.fecha && !d.confirmada && d.pendientes ? `<form method="post"><input type="hidden" name="accion" value="confirmar_dia"><input type="hidden" name="dia" value="${d.numero}"><button class="boton boton-chico boton-claro">Confirmar</button></form>` : ''}
${!d.total ? `<form method="post" data-confirmar="¿Eliminar el día ${d.numero}? No tiene partidos."><input type="hidden" name="accion" value="eliminar"><input type="hidden" name="dia" value="${d.numero}"><button class="boton boton-chico boton-claro">Eliminar</button></form>` : ''}
${d.fecha && d.pendientes ? `<form method="post" data-confirmar="¿Posponer el día ${d.numero}? Este día y los siguientes se corren al próximo día de clases y quedan por confirmar."><input type="hidden" name="accion" value="posponer"><input type="hidden" name="dia" value="${d.numero}"><button class="boton boton-chico boton-claro">Posponer</button></form>` : ''}</span>
</div>`;

  const cuerpo = `
<p class="nota-panel">La planificación usa “Días de juego” (1, 2, 3…). Se programan <b>por semana</b>: el editor elige qué día de juego va cada día y queda <b>por confirmar</b>; el sitio lo muestra con la etiqueta “Fecha por confirmar” hasta que el Comité Organizador confirma la semana. Si una fecha cambia (Posponer, otra fecha), vuelve a quedar por confirmar.</p>
${porConfirmar ? `<p class="aviso">${porConfirmar} ${porConfirmar === 1 ? 'día con partidos está' : 'días con partidos están'} por confirmar.${yo.comite ? ' Confírmalos con “Confirmar semana”.' : ' Los confirma el Comité Organizador.'}</p>` : ''}
${sinFecha ? `<p class="nota-panel">${sinFecha} ${sinFecha === 1 ? 'día no tiene' : 'días no tienen'} fecha todavía: en el sitio salen como “Día de juego N · Fecha por confirmar”.</p>` : ''}
<details class="caja agregar-dias"><summary><b>+ Agregar días de juego</b> <span class="nota-panel">el siguiente es el Día ${siguiente}</span></summary>
<form method="post" class="formulario">
<input type="hidden" name="accion" value="agregar">
<div class="grilla-campos">${campo('¿Cuántos días?', '<input type="number" name="cantidad" value="1" min="1" max="30" required>')}</div>
<label class="check-linea"><input type="checkbox" name="con_fecha" value="1"><span>Ponerles fecha: los siguientes días de clases (${diasSemana.filter((n) => n >= 1 && n <= 6).map((n) => DIAS_SEMANA[n].slice(0, 3).toLowerCase()).join(', ') || 'sin días marcados'}, sin feriados). Quedan por confirmar.</span></label>
<button class="boton boton-morado">Agregar</button>
</form></details>
<form method="post" class="caja formulario sem-form">
<input type="hidden" name="accion" value="programar_semana"><input type="hidden" name="lunes" value="${sel}">
<h2 class="subtitulo-caja">Programar semana</h2>
<nav class="sem-nav" aria-label="Semana">${semanas.filter((l) => l >= masDias(lunesHoy, -14)).map((l) => `<a href="?semana=${l}"${l === sel ? ' aria-current="true"' : ''}>${new Date(l + 'T12:00:00Z').getUTCDate()} ${MESES[new Date(l + 'T12:00:00Z').getUTCMonth()].slice(0, 3)}${grupos.some((g) => g.lunes === l && estadoSemana(g) === 'pend') ? ' <span class="punto-pend" aria-label="por confirmar"></span>' : ''}</a>`).join('')}</nav>
<p class="sem-titulo"><b>${textoSemana(sel, ultimoDia)}</b>${sugerir && habiles.length ? ' · <span class="nota-panel">Sugerencia: los siguientes días de juego pendientes</span>' : ''}</p>
${filasSemana || '<p class="nota-panel">Esta semana no tiene días de clases marcados.</p>'}
<button class="boton boton-morado">Guardar semana (queda por confirmar)</button>
</form>
${grupos.map((g) => `<section class="caja sem-grupo"><div class="sem-cab"><h2 class="subtitulo-caja">${textoSemana(g.lunes, ultimoDia)}</h2>
${estadoSemana(g) === 'ok' ? '<span class="chip-ok">Confirmada</span>' : `<span class="chip-pend">Por confirmar</span>${yo.comite ? `<form method="post"><input type="hidden" name="accion" value="confirmar_semana"><input type="hidden" name="lunes" value="${g.lunes}"><button class="boton boton-chico boton-morado">Confirmar semana</button></form>` : ''}`}
<a class="boton boton-chico boton-claro" href="?semana=${g.lunes}">Editar</a></div>
${g.dias.map(filaDia).join('')}</section>`).join('')}
${dias.some((d) => !d.fecha) ? `<section class="caja sem-grupo"><div class="sem-cab"><h2 class="subtitulo-caja">Por programar</h2></div>${dias.filter((d) => !d.fecha).map(filaDia).join('')}</section>` : ''}
${!dias.length ? '<p class="vacio-panel">Todavía no hay días de juego. Se crean al importar el Excel o al poner un día de juego a un partido.</p>' : ''}
<details class="caja"><summary><b>Poner fechas automáticamente a todos los días</b> (desde un día de juego)</summary>
<form method="post" class="formulario">
<input type="hidden" name="accion" value="calcular">
<div class="grilla-campos">
${campo('Desde el día de juego', `<input type="number" name="desde" value="${proximo ? proximo.numero : 1}" min="1" max="999" required>`)}
${campo('Fecha de ese día', '<input type="date" name="fecha" required>')}
</div>
<fieldset class="dias-semana"><legend>Días en que se juega</legend>
${[1, 2, 3, 4, 5, 6].map((n) => `<label class="casilla"><input type="checkbox" name="semana" value="${n}"${diasSemana.includes(n) ? ' checked' : ''}> ${DIAS_SEMANA[n]}</label>`).join('')}
</fieldset>
${campo('Feriados y días sin clases (uno por línea, AAAA-MM-DD)', `<textarea name="feriados" rows="3" placeholder="2026-12-24">${e(feriados.join('\n'))}</textarea>`)}
<p class="nota-panel">Todas las fechas calculadas quedan por confirmar.</p>
<button class="boton boton-morado">Calcular fechas</button>
</form></details>`;
  return panelPagina({ titulo: 'Días de juego', actual: 'dias', yo, cuerpo, aviso, errorTexto });
}

export function vistaDia({ yo, dia, partidos, empatesPor, anterior, siguiente, aviso, errorTexto }) {
  const hechos = partidos.filter((p) => p.estado === 'finalizado').length;
  const canchas = [...new Set(partidos.map((p) => p.lugar).filter(Boolean))];
  const tarjeta = (p) => {
    const empate = empatesPor(p) && (p.fase === 'grupos' || p.fase === 'amistoso');
    const listo = p.local_id && p.visita_id;
    const l = p.local_nombre || p.etiqueta_local || '?';
    const v = p.visita_nombre || p.etiqueta_visita || '?';
    const resultado = p.estado !== 'finalizado' ? '' : p.ganador === 'empate' ? `${l} y ${v} empataron` : `Ganó ${p.ganador === 'visita' ? v : l}${p.marcador ? ` · ${p.goles_local}–${p.goles_visita}` : ''}`;
    return `<article class="rc" data-id="${p.id}" data-estado="${e(p.estado)}" data-ganador="${e(p.ganador || '')}" data-cancha="${e(p.lugar || '')}" data-fase="${e(p.fase)}"
data-local="${e(l)}" data-visita="${e(v)}" data-gl="${p.goles_local}" data-gv="${p.goles_visita}" data-marcador="${p.marcador ? 1 : 0}" data-empate="${empate ? 1 : 0}">
<div class="rc-cab"><span>${iconoDeporte(p.disciplina, p.rama, 's')}<b>${e(p.hora || '')}</b> · ${e(p.lugar || 'Sin cancha')}</span><span>${e(p.torneo_nombre.replace(' · ', ' · '))}${p.fase !== 'grupos' ? ' · ' + e(FASES[p.fase]) : ''}</span></div>
${listo ? `<form method="post" class="rc-botones${empate ? ' con-empate' : ''}">
<input type="hidden" name="accion" value="ganador"><input type="hidden" name="partido" value="${p.id}">
<button name="valor" value="local"${p.ganador === 'local' ? ' aria-pressed="true"' : ''}>${e(l)}</button>
${empate ? `<button name="valor" value="empate" class="rc-empate"${p.ganador === 'empate' ? ' aria-pressed="true"' : ''}>Empate</button>` : ''}
<button name="valor" value="visita"${p.ganador === 'visita' ? ' aria-pressed="true"' : ''}>${e(v)}</button>
</form>
<div class="rc-hecho"><span class="rc-check" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M5 12l5 5 9-10"/></svg></span><b class="rc-texto">${e(resultado)}</b><button type="button" class="rc-cambiar">Cambiar</button></div>
<div class="rc-pie"><button type="button" class="rc-marcador">Marcador o penales</button>${p.estado === 'en_vivo' || p.estado === 'entretiempo' ? '<span class="chip-estado chip-vivo">En vivo</span>' : ''}<a href="/arbitro/${p.id}/">Arbitrar</a></div>`
    : `<p class="rc-espera">${e(l)} vs ${e(v)} · se completa solo al terminar la fase anterior</p>`}
</article>`;
  };
  const cuerpo = `
<div class="dia-barra">
<p class="migas"><a href="/panel/dias/">Días</a> · ${dia.fecha ? e(fechaCorta(dia.fecha, { hora: false })) : 'sin fecha'}
${anterior ? ` · <a href="/panel/dias/${anterior}/">‹ ${anterior}</a>` : ''}${siguiente ? ` · <a href="/panel/dias/${siguiente}/">${siguiente} ›</a>` : ''}</p>
<div class="dia-progreso"><svg width="100%" height="8" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="8" rx="4" fill="#ece6fb"/><rect id="barra-avance" width="${partidos.length ? Math.round((hechos / partidos.length) * 100) : 0}" height="8" rx="4" fill="#5b2fc9"/></svg><b id="conteo" data-total="${partidos.length}">${hechos}/${partidos.length}</b></div>
<div class="filtros-dia" role="group" aria-label="Filtrar">
<button type="button" data-filtro="pendientes" aria-pressed="true">Pendientes</button><button type="button" data-filtro="todos" aria-pressed="false">Todos</button>
${canchas.map((c) => `<button type="button" data-filtro="cancha" data-valor="${e(c)}" aria-pressed="false">${e(c.replace(/^Cancha (de )?/i, ''))}</button>`).join('')}
</div>
</div>
<p class="nota-panel rc-ayuda">Toca al equipo que ganó. Se guarda al instante y puedes deshacerlo.</p>
<div class="rc-lista" id="rc-lista">${partidos.map(tarjeta).join('') || '<p class="vacio-panel">Este día no tiene partidos.</p>'}</div>
<p class="vacio-panel rc-vacio" id="rc-vacio" hidden>¡Listo! Todos los resultados de este día están cargados.</p>
<div class="toast" id="toast" role="status" hidden><span id="toast-texto"></span><button type="button" id="toast-deshacer">Deshacer</button></div>
<dialog class="hoja hoja-marcador" id="hoja-marcador" aria-labelledby="hm-titulo">
<form method="dialog" class="hoja-caja">
<h2 id="hm-titulo">Marcador</h2>
<div class="hm-equipo"><b id="hm-local"></b><span class="hm-stepper"><button type="button" data-paso="l" data-delta="-1" aria-label="Restar al local">−</button><output id="hm-gl">0</output><button type="button" data-paso="l" data-delta="1" aria-label="Sumar al local">+</button></span></div>
<div class="hm-equipo"><b id="hm-visita"></b><span class="hm-stepper"><button type="button" data-paso="v" data-delta="-1" aria-label="Restar a la visita">−</button><output id="hm-gv">0</output><button type="button" data-paso="v" data-delta="1" aria-label="Sumar a la visita">+</button></span></div>
<div class="hm-penales" id="hm-penales" hidden><b>Empate: ¿quién ganó en penales?</b><div><button type="button" data-penal="local" id="hm-pl"></button><button type="button" data-penal="visita" id="hm-pv"></button></div></div>
<div class="hoja-pie"><button value="cancelar" class="boton boton-claro">Cancelar</button><button type="button" class="boton boton-morado" id="hm-guardar">Guardar</button></div>
</form>
</dialog>`;
  return panelPagina({ titulo: `Día de juego ${dia.numero}`, actual: 'dias', yo, cuerpo, aviso, errorTexto, scripts: ['/_app/resultados.js'] });
}

// ---------- Importar desde Excel ----------

export function vistaImportar({ yo, hayTorneos, resumen }) {
  const cuerpo = `
<p class="nota-panel">Sube el Excel del campeonato (con la hoja <b>Calendario</b>) y, si quieres, la lista de alumnos. Los archivos se leen en tu navegador: no se guardan en ningún lado y los correos de los alumnos no se envían.</p>
${resumen.alumnos ? `<p class="nota-panel">Ahora hay ${resumen.cursos} cursos y ${resumen.alumnos} alumnos cargados. Subir otra lista actualiza los nombres y deja inactivos a los que ya no están.</p>` : ''}
<div class="dos-columnas">
<div class="caja formulario">
<h2 class="subtitulo-caja">1. Campeonato</h2>
<label class="campo"><span>Excel del campeonato (.xlsx)</span><input type="file" id="archivo-campeonato" accept=".xlsx"></label>
<p id="estado-campeonato" class="nota-panel">Se leen: N.°, Día de juego, Horario, Cancha, Deporte, Rama, Nivel / Grupo, Fase, Equipo 1 y Equipo 2.</p>
${campo('Temporada', texto('temporada', String(new Date().getFullYear()), 'id="temporada" maxlength="20"'))}
${hayTorneos ? '<label class="casilla"><input type="checkbox" id="reemplazar"> Reemplazar el campeonato actual (se borran torneos, partidos y registros)</label>' : ''}
</div>
<div class="caja formulario">
<h2 class="subtitulo-caja">2. Lista de alumnos (opcional)</h2>
<label class="campo"><span>Excel de alumnos (.xlsx)</span><input type="file" id="archivo-alumnos" accept=".xlsx"></label>
<p id="estado-alumnos" class="nota-panel">Se leen: Nivel, Paralelo y Estudiante.</p>
</div>
</div>
<div class="caja formulario">
<h2 class="subtitulo-caja">Vista previa</h2>
<div id="vista-previa"><p class="vacio-panel">Elige los archivos para ver qué se va a cargar.</p></div>
<button class="boton boton-morado" id="importar" type="button" disabled>Importar</button>
<div id="resultado" hidden></div>
</div>`;
  return panelPagina({ titulo: 'Importar desde Excel', actual: 'importar', yo, cuerpo, scripts: ['/_app/importar.js'] });
}

export function vistaArbitrar({ yo, enJuego, deHoy }) {
  const cuerpo = `<p class="nota-panel">La asignación es opcional: cualquier árbitro o vocal registrado puede registrar cualquier partido. Quien empieza un partido sin asignar queda a cargo; si estaba asignado a otra persona, dentro del partido usa ⋯ → “Tomar el partido”.</p>
${enJuego.length ? `<h2 class="subtitulo-panel">En juego</h2><div class="caja">${enJuego.map((p) => filaPanelPartido(p, yo)).join('')}</div>` : ''}
<h2 class="subtitulo-panel">Por empezar hoy</h2>
<div class="caja">${deHoy.length ? deHoy.map((p) => filaPanelPartido(p, yo)).join('') : '<p class="vacio-panel">No hay más partidos programados para hoy.</p>'}</div>`;
  return panelPagina({ titulo: 'Arbitrar', actual: 'arbitrar', yo, cuerpo });
}

export function vistaMas({ yo }) {
  const enlaces = [
    ['/panel/dias/', 'Días de juego', 'Fechas, feriados y posponer'],
    ['/panel/torneos/', 'Torneos y equipos', 'Tablas, desempate, equipos y convocados'],
    ['/panel/partidos/', 'Partidos', 'Editar horarios, canchas y árbitros'],
    ['/panel/asignar/', 'Árbitros y vocales', 'Asignar por día de juego'],
    ['/panel/publicaciones/', 'Publicaciones', 'Post del día e historia de la semana por paralelo'],
    ...(yo.comite ? [['/panel/comite/', 'Comité Organizador', 'Hojas, suspensiones, reclamos y sorteos']] : []),
    ['/reglamento/', 'Reglamento', 'Los 44 artículos y el PDF'],
    ...(yo.admin ? [['/panel/importar/', 'Importar desde Excel', 'Campeonato y lista de alumnos'], ['/panel/usuarios/', 'Usuarios y roles', 'Comité, editores, árbitros y vocales']] : []),
    ['/panel/historial/', 'Historial', 'Quién cambió qué'],
    ['/', 'Ver el sitio', 'laliga.lev.edu.ec'],
  ];
  const cuerpo = `<div class="caja">${enlaces.map(([href, t, sub]) => `<a class="fila-enlace" href="${href}"><span><b>${e(t)}</b><small>${e(sub)}</small></span><span class="flecha">›</span></a>`).join('')}</div>
<div class="caja formulario"><p class="nota-panel">${e(yo.email)} · ${e(ROLES[yo.rol])}</p><a class="boton boton-claro" href="/auth/salir">Salir</a></div>`;
  return panelPagina({ titulo: 'Más', actual: 'mas', yo, cuerpo });
}
