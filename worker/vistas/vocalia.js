// Pantallas de la vocalía: verificación antes del partido, cierre con firmas y hoja oficial (Anexo 1).
import { e, fechaCorta, ahoraEcuador } from '../util.js';

// Hora de Ecuador de una marca UTC guardada en la base.
const local = (iso) => (iso ? ahoraEcuador(new Date(iso)) : '');
// "09/12/2026 10:43" para la hoja impresa (sin "Hoy" ni "Ayer").
const fechaFija = (t) => (t ? `${t.slice(8, 10)}/${t.slice(5, 7)}/${t.slice(0, 4)}${t.length > 10 ? ' ' + t.slice(11, 16) : ''}` : '');
import { panelPagina } from './panel.js';
import { iconoDeporte } from './logo.js';
import { NOMBRE } from './base.js';
import { FASES } from '../datos.js';
import { FIRMAS, BARRAS, MAX_NOMINA, CATEGORIAS, categoriaNivel } from '../reglamento.js';

function cabeceraMesa(p, torneo, etiqueta, paso) {
  const pasos = [['verificar', 'Antes'], ['', 'Durante'], ['cierre', 'Cierre']];
  return `<header class="mesa-cabeza">
<div class="mesa-meta"><a href="/arbitro/${p.id}/">‹ Partido</a><span class="mesa-chip">${e(etiqueta)}</span><span>N.º ${p.id}</span></div>
<h2 class="mesa-titulo">${e(p.local_nombre)} <span>vs</span> ${e(p.visita_nombre)}</h2>
<p class="mesa-sub">${iconoDeporte(torneo.disciplina, torneo.rama, 's')} ${e(torneo.competencia || torneo.nombre)} · ${e(torneo.nivel)}${p.fase !== 'grupos' ? ' · ' + e(FASES[p.fase] || p.fase) : ''}</p>
<p class="mesa-sub">${p.fecha ? e(fechaCorta(p.fecha)) : p.dia ? `Día de juego ${p.dia}${p.hora ? ' · ' + e(p.hora) : ''}` : 'Sin fecha'}${p.lugar ? ' · ' + e(p.lugar) : ''}</p>
<nav class="mesa-pasos" aria-label="Pasos de la vocalía">${pasos.map(([ruta, t]) => `<a href="/arbitro/${p.id}/${ruta ? ruta + '/' : ''}"${ruta === paso ? ' aria-current="step"' : ''}>${t}</a>`).join('')}</nav>
</header>`;
}

// ---------- Antes del partido (Arts. 7, 9, 13, 15–18, 20 y 28) ----------

export function vistaVerificar({ yo, p, torneo, local, visita, arbitro, reglas, conVocal, aviso, errorTexto }) {
  const bloqueada = p.hoja_estado && p.hoja_estado !== 'abierta' && !yo.comite;
  const equipo = (lado, letra) => `<section class="caja mesa-equipo" data-equipo="${lado.clave}" data-minimo="${reglas.minimo}" data-maximo="${MAX_NOMINA}">
<div class="mesa-equipo-cab"><h3>Equipo ${letra} · ${e(lado.equipo.nombre)}</h3><b class="mesa-cuenta" data-cuenta>0/${MAX_NOMINA}</b></div>
<p class="nota-panel">Toca a quien vino y escribe su camiseta. Mínimo ${reglas.minimo} para iniciar; ${reglas.cancha} en cancha (Art. ${torneo.disciplina === 'basquet' ? 28 : 20}).</p>
<div class="mesa-lista">
${lado.alumnos.map((a) => `<label class="mesa-jugador${a.suspendido ? ' bloqueado' : ''}">
<input type="checkbox" name="${lado.clave}_${a.id}" value="1"${a.elegido && !a.suspendido ? ' checked' : ''}${a.suspendido ? ' disabled' : ''}>
<span class="mesa-nombre">${e(a.nombre)}${a.suspendido ? `<small>No puede jugar: ${e(a.suspendido)}</small>` : ''}</span>
<input type="number" class="mesa-camiseta" name="${lado.clave}_c_${a.id}" value="${a.camiseta ?? ''}" min="0" max="99" inputmode="numeric" placeholder="#" aria-label="Camiseta de ${e(a.nombre)}"${a.suspendido ? ' disabled' : ''}>
</label>`).join('') || (lado.sinCurso ? '<p class="vacio-panel">Este equipo no tiene jugadores cargados: agrégalos en Panel → Equipos.</p>' : '<p class="vacio-panel">Este equipo no está unido a un curso: carga la lista de alumnos.</p>')}
</div>
<fieldset class="mesa-tutor"><legend>Tutor del equipo (Art. 7)</legend>
<div class="mesa-opciones">${[['presente', 'Presente'], ['delegado', 'Docente delegado'], ['no', 'No está']].map(([v, t]) => `<label><input type="radio" name="tutor_${lado.clave}" value="${v}"${lado.tutor === v ? ' checked' : ''}> ${t}</label>`).join('')}</div>
<input name="tutor_${lado.clave}_nombre" value="${e(lado.tutorNombre)}" maxlength="80" placeholder="Nombre del tutor o docente" aria-label="Nombre del tutor de ${e(lado.equipo.nombre)}">
</fieldset>
</section>`;
  const cuerpo = `<div class="mesa">
${cabeceraMesa(p, torneo, 'VOCALÍA · ANTES', 'verificar')}
${!conVocal ? '<p class="aviso">Este nivel no lleva vocal: el árbitro puede verificar y llenar la hoja.</p>' : ''}
${p.verificado ? '<p class="aviso aviso-ok">Nóminas verificadas. Puedes corregirlas hasta que termine el partido.</p>' : ''}
${bloqueada ? '<p class="aviso aviso-error">La hoja ya se cerró: solo el Comité puede corregirla (Art. 10).</p>' : ''}
<form method="post" class="mesa-form" id="form-verificar">
${equipo(local, 'A')}
${equipo(visita, 'B')}
<section class="caja mesa-otros">
<label class="casilla"><input type="checkbox" name="uniforme" value="1"${p.uniforme ? ' checked' : ''}> Uniforme y objetos retirados revisados (Arts. 15 y 16)</label>
<p class="nota-panel">Árbitro: <b>${e(arbitro?.nombre || arbitro?.email || 'sin asignar')}</b> · ${e(CATEGORIAS[categoriaNivel(torneo.nivel)])}: ${reglas.periodos} tiempos de ${reglas.minutos} min · balón ${e(reglas.balon)}</p>
</section>
<div class="mesa-pie">
<button type="button" class="boton boton-peligro-claro" id="no-se-presento" data-partido="${p.id}"${p.estado === 'finalizado' ? ' disabled' : ''}>No se presentó<small>tras 5 min · Arts. 21 y 29</small></button>
<button class="boton boton-dorado"${bloqueada || p.estado === 'finalizado' ? ' disabled' : ''}>Guardar verificación</button>
</div>
</form>
<dialog class="hoja" id="hoja-ausente"><form method="dialog" class="hoja-caja">
<h2>¿Qué equipo no se presentó?</h2>
<p class="nota-panel">Se aplica tras los 5 minutos de espera: ${torneo.disciplina === 'basquet' ? 'pierde 20-0 y recibe 0 puntos (Art. 29)' : 'pierde 3-0 (Art. 21)'}.</p>
<div class="hoja-lista">
<button value="local" class="otro">${e(p.local_nombre)}</button>
<button value="visita" class="otro">${e(p.visita_nombre)}</button>
<button value="ambos" class="otro">Ninguno de los dos</button>
</div>
<div class="hoja-pie"><button value="cancelar" class="boton boton-claro">Cancelar</button></div>
</form></dialog>
</div>`;
  return panelPagina({ titulo: 'Vocalía · antes del partido', yo, cuerpo, aviso, errorTexto, scripts: ['/_app/vocalia.js'] }).replace('<body class="panel">', '<body class="panel modo-mesa">');
}

// ---------- Cierre y firmas ----------

function trazoSvg(f, clase = 'firma-trazo') {
  if (!f || f.estado !== 'firmo' || !f.trazo) return '';
  return `<svg class="${clase}" viewBox="0 0 300 120" aria-hidden="true"><path d="${e(f.trazo)}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

function tablaMarcador(p, m, d) {
  const cols = Array.from({ length: m.periodos }, (_, i) => (i < m.regulares ? `${i + 1}.º T` : 'Prórr.'));
  const penales = p.penales_local != null || p.penales_visita != null;
  return `<div class="tabla-caja"><table class="tabla tabla-mesa"><thead><tr><th class="izq">Marcador</th>${cols.map((c) => `<th>${c}</th>`).join('')}<th>${d.faltas ? 'TL' : 'Pen.'}</th><th>Final</th><th>Pts tabla</th></tr></thead>
<tbody>${[['local', p.local_nombre, m.local, m.puntosLocal, p.penales_local], ['visita', p.visita_nombre, m.visita, m.puntosVisita, p.penales_visita]].map(([, nombre, por, pts, pen]) => `<tr><td class="izq"><b>${e(nombre)}</b></td>${por.map((x) => `<td>${x}</td>`).join('')}<td>${penales ? (pen ?? '—') : '—'}</td><td class="pts">${nombre === p.local_nombre ? p.goles_local : p.goles_visita}</td><td>${pts ?? '—'}</td></tr>`).join('')}</tbody></table></div>`;
}

export function vistaCierre({ yo, p, torneo, d, marcador, novedades, firmas, nombres, barras, sinJugador, golesSinJugador = 0, duplicados, roles = FIRMAS }) {
  const obligatorio = roles.some(([r]) => r === 'vocal') ? 'vocal' : 'arbitro';
  const cerrada = p.hoja_estado && p.hoja_estado !== 'abierta';
  const puede = !cerrada || yo.comite;
  const terminado = p.estado === 'finalizado' || p.estado === 'suspendido';
  const fila = ([rol, etiqueta]) => {
    const f = firmas.get(rol);
    return `<div class="firma-fila" data-rol="${rol}">
<div class="firma-quien"><small>${e(etiqueta)}</small><b>${e(f?.nombre || nombres[rol] || '—')}</b></div>
<div class="firma-estado">${f?.estado === 'firmo' ? trazoSvg(f) : f?.estado === 'nego' ? '<span class="firma-nego">Se negó a firmar</span>' : ''}</div>
${puede ? `<div class="firma-acciones">${f ? `<button type="button" class="boton boton-chico boton-texto" data-borrar="${rol}">Cambiar</button>` : `<button type="button" class="boton boton-chico boton-morado" data-firmar="${rol}" data-nombre="${e(nombres[rol] || '')}" data-etiqueta="${e(etiqueta)}">Firmar</button>${rol !== obligatorio ? `<button type="button" class="boton boton-chico boton-texto" data-nego="${rol}" data-nombre="${e(nombres[rol] || '')}">No firma</button>` : ''}`}</div>` : ''}
</div>`;
  };
  const listas = roles.filter(([r]) => firmas.has(r)).length;
  const cuerpo = `<div class="mesa" id="mesa-cierre" data-partido="${p.id}">
${cabeceraMesa(p, torneo, cerrada ? 'HOJA CERRADA' : 'VOCALÍA · CIERRE', 'cierre')}
${cerrada ? `<p class="aviso aviso-ok">Hoja ${p.hoja_estado === 'validada' ? 'validada por el Comité' : 'cerrada y enviada al Comité'}${p.hoja_cerrada ? ' el ' + e(fechaCorta(local(p.hoja_cerrada))) : ''}. <a href="/arbitro/${p.id}/hoja/">Ver la hoja oficial</a></p>` : ''}
${!terminado ? '<p class="aviso">El partido todavía no termina. Puedes ir firmando; la hoja se cierra cuando el partido finaliza o se suspende.</p>' : ''}
${golesSinJugador && !d?.botones?.[0]?.sinJugador ? `<p class="aviso">${golesSinJugador === 1 ? 'Hay 1 gol' : `Hay ${golesSinJugador} goles`} sin goleador. <a href="/arbitro/${p.id}/">Complétalos en el partido</a> (Más → Ver registro completo → Elegir jugador).</p>` : ''}
${sinJugador ? `<p class="aviso">Hay ${sinJugador} ${sinJugador === 1 ? 'tarjeta o falta' : 'tarjetas o faltas'} sin jugador: <a href="/arbitro/${p.id}/">asígnalas en el partido</a> para que la suspensión quede a su nombre.</p>` : ''}
${duplicados ? `<p class="aviso">Hay ${duplicados} ${duplicados === 1 ? 'registro' : 'registros'} que árbitro y vocal marcaron a la vez: revisa en el partido si son el mismo.</p>` : ''}
<section class="caja">
<h3 class="subtitulo-caja">Resultado</h3>
${tablaMarcador(p, marcador, d)}
<p class="nota-panel">Ganador: <b>${e(marcador.ganador || 'por definir')}</b>${p.incomparecencia ? ` · Incomparecencia: ${p.incomparecencia === 'ambos' ? 'ambos equipos' : e(p.incomparecencia === 'local' ? p.local_nombre : p.visita_nombre)}` : ''}${p.estado === 'suspendido' ? ` · Suspendido: ${e(p.motivo_suspension || '')}` : ''} · Inicio ${p.inicio_real ? e(fechaCorta(local(p.inicio_real))) : '—'} · Fin ${p.fin_real ? e(fechaCorta(local(p.fin_real))) : '—'}</p>
${p.fase !== 'grupos' || p.penales_local != null || p.penales_visita != null ? `<div class="grilla-campos mesa-penales">
<label class="campo"><span>${d.faltas ? 'Tiros libres' : 'Penales'} · ${e(p.local_nombre)}</span><input type="number" id="penales-local" min="0" max="99" value="${p.penales_local ?? ''}"${puede ? '' : ' disabled'}></label>
<label class="campo"><span>${d.faltas ? 'Tiros libres' : 'Penales'} · ${e(p.visita_nombre)}</span><input type="number" id="penales-visita" min="0" max="99" value="${p.penales_visita ?? ''}"${puede ? '' : ' disabled'}></label>
</div>` : ''}
</section>
<section class="caja">
<h3 class="subtitulo-caja">Novedades (${novedades.length})</h3>
${novedades.length ? `<ol class="mesa-novedades">${novedades.map((ev) => `<li><b>${ev.minuto ?? '—'}'</b> <span>${e(textoNovedad(ev))}${ev.decision ? ` <em>· ${e(ev.decision)}</em>` : ''}</span></li>`).join('')}</ol>` : '<p class="nota-panel">Sin novedades.</p>'}
<p class="nota-panel">Control de barras: <b>${e(BARRAS[barras.nivel])}</b></p>
<p class="nota-panel">Para agregar una novedad, vuelve al partido y toca “Novedad”.</p>
</section>
<section class="caja">
<label class="campo"><span>Observaciones objetivas del ${obligatorio === 'vocal' ? 'vocal' : 'árbitro'} (hechos, sin opiniones · Art. 10)</span><textarea id="observaciones" rows="4" maxlength="2000"${puede ? '' : ' disabled'}>${e(p.observaciones || '')}</textarea></label>
${puede ? '<button type="button" class="boton boton-claro" id="guardar-cierre">Guardar</button>' : ''}
</section>
<section class="caja">
<div class="mesa-equipo-cab"><h3 class="subtitulo-caja">Firmas</h3><b>${listas} de ${roles.length}</b></div>
${roles.map(fila).join('')}
<p class="nota-panel">Si alguien no firma, queda constancia y la hoja sigue siendo válida (Art. 12).</p>
</section>
<div class="mesa-pie">
<a class="boton boton-claro" href="/arbitro/${p.id}/hoja/">Ver hoja oficial</a>
${!cerrada ? `<button type="button" class="boton boton-dorado" id="cerrar-hoja"${terminado ? '' : ' disabled'}>Cerrar hoja y enviar al Comité</button>` : ''}
</div>
<dialog class="hoja hoja-firma" id="hoja-firma"><form method="dialog" class="hoja-caja">
<small id="firma-rol"></small>
<input id="firma-nombre" maxlength="80" placeholder="Nombre de quien firma" aria-label="Nombre de quien firma">
<div class="firma-lienzo"><canvas id="firma-canvas" width="600" height="240" aria-label="Espacio para firmar con el dedo"></canvas><span>Firma con el dedo</span></div>
<div class="hoja-pie"><button type="button" class="boton boton-texto" id="firma-borrar">Borrar</button><button value="cancelar" class="boton boton-claro">Cancelar</button><button type="button" class="boton boton-morado" id="firma-listo">Listo</button></div>
</form></dialog>
<div class="toast" id="toast" role="status" hidden><span id="toast-texto"></span></div>
</div>`;
  return panelPagina({ titulo: 'Vocalía · cierre y firmas', yo, cuerpo, scripts: ['/_app/vocalia.js'] }).replace('<body class="panel">', '<body class="panel modo-mesa">');
}

export function textoNovedad(ev) {
  const quien = [ev.jugador, ev.equipo].filter(Boolean).join(' · ');
  const tipos = {
    amarilla: 'Amarilla', roja: 'Roja', tecnica: 'Falta técnica', descalificante: 'Falta descalificante', lesion: 'Lesión',
    conducta: 'Conducta', barras: `Barras: ${BARRAS[ev.valor] || ''}`, nota: 'Nota', fin: 'Final',
  };
  return `${tipos[ev.tipo] || ev.tipo}${quien ? ' · ' + quien : ''}${ev.detalle && ev.tipo !== 'fin' ? ' — ' + ev.detalle : ''}`;
}

// ---------- Hoja oficial para imprimir (Anexo 1) ----------

export function vistaHoja({ p, torneo, d, marcador, novedades, nominas, firmas, arbitro, vocal, barras, estadisticas = [], roles = FIRMAS, correcciones = [] }) {
  const filas = (lista) => Array.from({ length: MAX_NOMINA }, (_, i) => {
    const j = lista[i];
    return `<tr><td class="c">${i + 1}</td><td>${j ? e(j.nombre) : ''}</td><td class="c">${j?.camiseta ?? ''}</td><td class="c">${j ? (d.faltas ? j.faltas : `${j.amarillas ? 'A' + (j.amarillas > 1 ? '×' + j.amarillas : '') : ''}${j.rojas ? ' R' : ''}`) : ''}</td><td class="c">${j && j.puntos ? j.puntos : ''}</td><td class="c">${j && j.cambios ? '✓' : ''}</td></tr>`;
  }).join('');
  const cabNomina = (letra) => `<tr><th class="c">N.º</th><th>EQUIPO ${letra} – APELLIDOS Y NOMBRES</th><th class="c">Camiseta</th><th class="c">${d.faltas ? 'Faltas' : 'Tarjetas'}</th><th class="c">${d.faltas ? 'Pts' : 'Goles'}</th><th class="c">Cambio</th></tr>`;
  const cols = Array.from({ length: marcador.periodos }, (_, i) => i);
  const firma = ([rol, etiqueta]) => {
    const f = firmas.get(rol);
    return `<div class="ho-firma"><b>${e(etiqueta.toUpperCase())}</b><div class="ho-trazo">${f?.estado === 'firmo' ? trazoSvg(f, 'ho-svg') : f?.estado === 'nego' ? '<span>Se negó a firmar (Art. 12)</span>' : ''}</div><small>${e(f?.nombre || '')}</small></div>`;
  };
  const marca = (i) => (barras.nivel === i ? '☒' : '☐');
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Hoja de vocalía N.º ${p.id} · ${NOMBRE}</title>
<meta name="robots" content="noindex">
<link rel="icon" href="/_app/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/_app/estilos.css">
<script src="/_app/vocalia.js" defer></script>
</head>
<body class="hoja-oficial">
<div class="ho-acciones"><a href="/arbitro/${p.id}/cierre/">‹ Volver</a><button type="button" id="imprimir">Imprimir o guardar PDF</button></div>
<main class="ho-pagina">
<header class="ho-cab"><div><b>UNIDAD EDUCATIVA LEV VYGOTSKY</b><small>Reglamento institucional de fútbol y básquet · 2026-2027</small></div>
<h1>ANEXO 1. HOJA OFICIAL DE VOCALÍA – FÚTBOL / BÁSQUET</h1>
<div class="ho-der">${p.hoja_estado === 'validada' ? 'VALIDADA POR EL COMITÉ' : p.hoja_estado === 'cerrada' ? 'CERRADA' : 'BORRADOR'}<small>laliga.lev.edu.ec · N.º ${p.id}</small></div></header>
<table class="ho-tabla">
<tr><th>Deporte</th><td>${e(torneo.competencia || d.nombre)}</td><th>Categoría</th><td>${e(torneo.nivel)}</td><th>Fase</th><td>${e(FASES[p.fase] || p.fase)}</td><th>N.º partido</th><td>${p.id}</td></tr>
<tr><th>Fecha</th><td>${p.fecha ? e(fechaFija(p.fecha.slice(0, 10))) : p.dia ? 'Día de juego ' + p.dia : ''}</td><th>Cancha</th><td>${e(p.lugar || '')}</td><th>Hora programada</th><td>${e(p.hora || (p.fecha || '').slice(11, 16))}</td><th>Inicio / fin</th><td>${e(local(p.inicio_real).slice(11, 16))} / ${e(local(p.fin_real).slice(11, 16))}</td></tr>
<tr><th>Equipo A</th><td>${e(p.local_nombre)}</td><th>Equipo B</th><td>${e(p.visita_nombre)}</td><th>Árbitro</th><td>${e(arbitro?.nombre || arbitro?.email || '')}</td><th>Vocal</th><td>${e(vocal?.nombre || vocal?.email || '')}</td></tr>
</table>
<div class="ho-dos">
<table class="ho-tabla">${cabNomina('A')}${filas(nominas.local)}</table>
<table class="ho-tabla">${cabNomina('B')}${filas(nominas.visita)}</table>
</div>
<table class="ho-tabla">
<tr><th>Marcador</th>${cols.map((i) => `<th class="c">${i < marcador.regulares ? `${i + 1}.${i ? 'º' : 'er'} tiempo` : 'Prórroga'}</th>`).join('')}<th class="c">Penales/TL</th><th class="c">Final</th><th class="c">Puntos tabla</th><th class="c">Ganador</th><th class="c">Incomparecencia</th><th class="c">Suspendido</th><th class="c">Lesión</th><th class="c">Fair play</th></tr>
${[['A', p.local_nombre, marcador.local, p.penales_local, p.goles_local, marcador.puntosLocal, 'local', marcador.lesionesLocal, marcador.disciplinaLocal],
    ['B', p.visita_nombre, marcador.visita, p.penales_visita, p.goles_visita, marcador.puntosVisita, 'visita', marcador.lesionesVisita, marcador.disciplinaVisita]]
    .map(([letra, nombre, por, pen, fin, pts, lado, les, fp], i) => `<tr><td>Equipo ${letra} · ${e(nombre)}</td>${por.map((x) => `<td class="c">${x}</td>`).join('')}<td class="c">${pen ?? '—'}</td><td class="c"><b>${fin}</b></td><td class="c">${pts ?? '—'}</td>${i === 0 ? `<td class="c" rowspan="2"><b>${e(marcador.ganador)}</b></td>` : ''}<td class="c">${p.incomparecencia === lado || p.incomparecencia === 'ambos' ? 'Sí' : 'No'}</td><td class="c">${p.estado === 'suspendido' ? 'Sí' : 'No'}</td><td class="c">${les}</td><td class="c">${fp}</td></tr>`).join('')}
</table>
${estadisticas && estadisticas.length ? `<table class="ho-tabla ho-est">
<tr><th rowspan="2">Estadísticas</th><th class="c" colspan="${cols.length + 1}">Equipo A · ${e(p.local_nombre)}</th><th class="c" colspan="${cols.length + 1}">Equipo B · ${e(p.visita_nombre)}</th></tr>
<tr>${[0, 1].map(() => cols.map((i) => `<th class="c">${i < marcador.regulares ? `${i + 1}.${i ? 'º' : 'er'} T` : 'Prórr.'}</th>`).join('') + '<th class="c">Total</th>').join('')}</tr>
${estadisticas.map((f) => `<tr><td>${e(f.titulo)}</td>${f.local.map((x, i) => `<td class="c">${i === f.local.length - 1 ? `<b>${x}</b>` : x}</td>`).join('')}${f.visita.map((x, i) => `<td class="c">${i === f.visita.length - 1 ? `<b>${x}</b>` : x}</td>`).join('')}</tr>`).join('')}
</table>` : ''}
<table class="ho-tabla">
<tr><th class="ho-min">Minuto</th><th>Equipo</th><th>Estudiante / persona</th><th>Novedad: tarjeta, falta, lesión o conducta</th><th>Decisión del árbitro</th><th>Seguimiento</th></tr>
${novedades.length ? novedades.map((ev) => `<tr><td>${ev.minuto ?? ''}'</td><td>${e(ev.equipo || '')}</td><td>${e(ev.jugador || '')}</td><td>${e(textoNovedad({ ...ev, jugador: null, equipo: null }))}</td><td>${e(ev.decision || '')}</td><td>${ev.tipo === 'roja' || ev.tipo === 'descalificante' ? 'Comité (Art. 36)' : ev.tipo === 'lesion' ? 'Protocolo de atención (Art. 17)' : ev.tipo === 'barras' ? 'Art. 35' : ''}</td></tr>`).join('') : '<tr><td colspan="6" class="c">Sin novedades</td></tr>'}
</table>
<div class="ho-dos ho-obs">
<table class="ho-tabla"><tr><th>OBSERVACIONES OBJETIVAS DEL VOCAL</th></tr><tr><td class="ho-alto">${e(p.observaciones || '')}${p.estado === 'suspendido' ? `<br>Partido suspendido: ${e(p.motivo_suspension || '')} (Art. 40).` : ''}</td></tr></table>
<table class="ho-tabla"><tr><th>CONTROL DE BARRAS / SEGURIDAD</th></tr><tr><td class="ho-alto">${marca(0)} Sin novedad &nbsp; ${marca(1)} Advertencia &nbsp; ${marca(2)} Retiro &nbsp; ${marca(3)} Suspensión<br>Detalle: ${e(barras.detalle || '')}</td></tr></table>
</div>
<div class="ho-firmas">${FIRMAS.map((r) => (roles.includes(r) ? firma(r) : `<div class="ho-firma"><b>VOCAL</b><div class="ho-trazo"><span>Sin vocal en este nivel</span></div><small></small></div>`)).join('')}<div class="ho-firma"><b>SELLO INSTITUCIONAL</b><div class="ho-trazo"></div><small></small></div></div>
${correcciones.length ? `<table class="ho-tabla ho-correcciones"><tr><th colspan="3">CORRECCIONES DEL COMITÉ DESPUÉS DE LAS FIRMAS</th></tr>
${correcciones.map((c) => `<tr><td class="c">${e(fechaFija(local(c.fecha)))}</td><td>${e(c.quien || '')}</td><td>${e(c.accion.replace(/^Corrección con la hoja cerrada \(#\d+\):\s*/, '').replace(/^./, (x) => x.toUpperCase()))}</td></tr>`).join('')}
<tr><td colspan="3" class="ho-nota">La hoja muestra los datos ya corregidos; las firmas corresponden al cierre original.</td></tr></table>` : ''}
<p class="ho-pie">Entrega: el vocal remite esta hoja el mismo día al Comité Organizador o a Inspección.${p.hoja_cerrada ? ` Cerrada el ${e(fechaFija(local(p.hoja_cerrada)))}.` : ''} Firmas tomadas en el celular del vocal.</p>
</main>
</body>
</html>`;
}
