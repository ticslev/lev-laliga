// Vistas del Comité Organizador y de la asignación de árbitros y vocales.
import { e, fechaCorta } from '../util.js';
import { panelPagina, campo, opciones, textoSemana } from './panel.js';
import { ROLES } from '../auth.js';
import { FASES } from '../datos.js';
import { llevaVocal } from '../reglamento.js';
import { iconoDeporte } from './logo.js';

const nombrePartido = (p) => `${p.local_nombre || p.etiqueta_local || '?'} vs ${p.visita_nombre || p.etiqueta_visita || '?'}`;
const cuandoPartido = (p) => (p.fecha ? fechaCorta(p.fecha) : p.dia ? `Día de juego ${p.dia}${p.hora ? ' · ' + p.hora : ''}` : 'Sin fecha');

// ---------- Asignar ----------

export function vistaAsignar({ yo, dias, dia, partidos, personas, aviso, errorTexto }) {
  const lista = (actual, soloVocal) => `<option value="">Sin asignar</option>${personas.filter((u) => (soloVocal ? true : u.rol !== 'vocal'))
    .map((u) => `<option value="${e(u.email)}"${u.email === actual ? ' selected' : ''}>${e(u.nombre || u.email.split('@')[0])} · ${e(ROLES[u.rol] || u.rol)}</option>`).join('')}`;
  const i = dia ? dias.findIndex((d) => d.numero === dia.numero) : -1;
  const ant = i > 0 ? dias[i - 1] : null;
  const sig = i >= 0 && i < dias.length - 1 ? dias[i + 1] : null;
  const cuerpo = `
<p class="nota-panel">El Comité designa un árbitro y un vocal para cada partido (Art. 6). La asignación es opcional: si alguien no puede ir, cualquier árbitro o vocal registrado toma el partido desde su celular y queda a su nombre. El vocal es obligatorio en Básica Superior y Bachillerato; de 2do a 7mo es opcional (por ejemplo, para llevar las estadísticas) y, si no hay, todo lo registra el árbitro. Las personas aparecen aquí cuando tienen rol en <a href="/panel/usuarios/">Usuarios y roles</a>.</p>
${dia ? `<nav class="dia-nav" aria-label="Días de juego">${ant ? `<a href="/panel/asignar/?dia=${ant.numero}">‹ Día ${ant.numero}</a>` : '<span></span>'}
<form method="get" class="dia-elegir"><select name="dia" aria-label="Día de juego">${dias.map((d) => `<option value="${d.numero}"${d.numero === dia.numero ? ' selected' : ''}>Día ${d.numero}${d.fecha ? ' · ' + e(fechaCorta(d.fecha, { hora: false })) : ''}${d.sin_arbitro ? ` · ${d.sin_arbitro} sin árbitro` : ''}</option>`).join('')}</select><button class="boton boton-chico boton-claro">Ir</button></form>
${sig ? `<a href="/panel/asignar/?dia=${sig.numero}">Día ${sig.numero} ›</a>` : '<span></span>'}</nav>
<form method="post" class="caja formulario">
<input type="hidden" name="dia" value="${dia.numero}">
${partidos.map((p) => `<div class="asig-fila">
<div class="asig-partido">${iconoDeporte(p.disciplina, p.rama, 'm')}<b>${e(nombrePartido(p))}</b><small>${e(p.hora || '')} · ${e(p.lugar || 'Sin cancha')} · ${e(p.torneo_nombre)}${p.fase !== 'grupos' ? ' · ' + e(FASES[p.fase]) : ''}</small></div>
<label class="campo"><span>Árbitro</span><select name="a_${p.id}">${lista(p.arbitro_email, false)}</select></label>
<label class="campo"><span>${llevaVocal(p) ? 'Vocal' : 'Vocal (opcional)'}</span><select name="v_${p.id}">${lista(p.vocal_email, true)}</select></label>
</div>`).join('') || '<p class="vacio-panel">Este día no tiene partidos.</p>'}
${partidos.length ? '<button class="boton boton-morado">Guardar asignaciones</button>' : ''}
</form>` : '<p class="vacio-panel">Todavía no hay días de juego. Importa el campeonato primero.</p>'}`;
  return panelPagina({ titulo: 'Árbitros y vocales', actual: 'asignar', yo, cuerpo, aviso, errorTexto });
}

// ---------- Comité ----------

export function vistaComite({ yo, vista, hojas, validadas, vigentes, resueltas, reclamos, suspendidos, sorteos, fechas = [], origenes, aviso, errorTexto }) {
  const pendientesReclamos = reclamos.filter((r) => r.estado === 'pendiente').length;
  const pestanas = [
    ['hojas', 'Hojas por revisar', hojas.length],
    ['fechas', 'Fechas por confirmar', fechas.length],
    ['sanciones', 'Suspensiones', vigentes.length],
    ['reclamos', 'Reclamos', pendientesReclamos],
    ['suspendidos', 'Partidos suspendidos', suspendidos.length],
    ['sorteos', 'Sorteos', null],
  ];
  let contenido = '';
  if (vista === 'fechas') {
    // Agrupadas por semana (lunes), con "Confirmar semana" que publica las fechas como definitivas.
    const lunesDe = (f) => { const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
    const semanas = [...new Set(fechas.map((d) => lunesDe(d.fecha)))];
    contenido = `<p class="nota-panel">Un editor programó estos días de juego. Mientras no los confirmes, el sitio público los muestra con la etiqueta “Fecha por confirmar”. Al confirmar, las publicaciones de esos partidos aparecen como “Cambió: reenviar” para enviar la versión definitiva.</p>
${semanas.map((l) => `<section class="caja sem-grupo"><div class="sem-cab"><h2 class="subtitulo-caja">${textoSemana(l)}</h2>
<form method="post" action="/panel/dias/"><input type="hidden" name="accion" value="confirmar_semana"><input type="hidden" name="lunes" value="${l}"><button class="boton boton-chico boton-morado">Confirmar semana</button></form>
<a class="boton boton-chico boton-claro" href="/panel/dias/?semana=${l}">Revisar o cambiar</a></div>
${fechas.filter((d) => lunesDe(d.fecha) === l).map((d) => `<div class="pp-fila"><span class="pp-fecha">${e(fechaCorta(d.fecha))}</span><span class="pp-partido"><b>Día de juego ${d.numero}</b><small>${d.partidos} ${d.partidos === 1 ? 'partido' : 'partidos'} por jugar</small></span>
<span class="pp-acciones"><a class="boton boton-chico boton-claro" href="/panel/dias/${d.numero}/">Ver partidos</a></span></div>`).join('')}</section>`).join('') || '<p class="vacio-panel">No hay fechas por confirmar.</p>'}`;
  } else if (vista === 'hojas') {
    contenido = `<div class="caja">${hojas.map((p) => `<div class="pp-fila">
<span class="pp-fecha">N.º ${p.id}</span>
<span class="pp-partido"><b>${e(p.local_nombre)} <span class="pp-marcador">${p.goles_local} – ${p.goles_visita}</span> ${e(p.visita_nombre)}</b><small>${e(p.torneo_nombre)} · ${e(cuandoPartido(p))}${p.incomparecencia ? ' · incomparecencia' : ''}${p.estado === 'suspendido' ? ' · suspendido' : ''}</small></span>
<span class="pp-acciones"><a class="boton boton-chico boton-claro" href="/arbitro/${p.id}/hoja/">Ver hoja</a>
<form method="post" class="en-linea-form"><input type="hidden" name="accion" value="validar"><input type="hidden" name="id" value="${p.id}"><button class="boton boton-chico boton-morado">Validar</button></form>
<form method="post" class="en-linea-form" data-confirmar="¿Reabrir la hoja para que el vocal la corrija? La corrección queda en el historial (Art. 10)."><input type="hidden" name="accion" value="reabrir_hoja"><input type="hidden" name="id" value="${p.id}"><button class="boton boton-chico boton-texto">Reabrir</button></form></span>
</div>`).join('') || '<p class="vacio-panel">No hay hojas esperando revisión.</p>'}</div>
${validadas.length ? `<h2 class="subtitulo-panel">Validadas hace poco</h2><div class="caja">${validadas.map((p) => `<a class="fila-enlace" href="/arbitro/${p.id}/hoja/"><span><b>N.º ${p.id} · ${e(nombrePartido(p))} ${p.goles_local}–${p.goles_visita}</b><small>${e(p.torneo_nombre)}</small></span><span class="flecha">›</span></a>`).join('')}</div>` : ''}`;
  } else if (vista === 'sanciones') {
    contenido = `<p class="nota-panel">Una roja, dos amarillas en el mismo partido o una falta descalificante dejan al jugador sin el siguiente partido como medida preventiva, hasta que el Comité revise la hoja de vocalía (Arts. 26 y 36). Separar a alguien del torneo solo lo decide la autoridad, con debido proceso.</p>
<div class="grilla-tarjetas">${vigentes.map((s) => {
    const o = origenes.get(s.partido_id);
    return `<section class="caja tarjeta-sancion">
<div class="ts-cab"><b>${e(s.nombre)} · ${e(s.equipo)}</b><span class="chip-estado ${s.estado === 'confirmada' ? 'chip-rojo' : 'chip-lila'}">${s.estado === 'confirmada' ? `Confirmada · ${s.restantes} por cumplir` : 'Preventiva · por revisar'}</span></div>
<p class="nota-panel">${e(s.motivo)}${s.minuto ? `, min ${s.minuto}` : ''}${o ? ` · ${e(nombrePartido(o))} (${e(cuandoPartido(o))})` : ''} · <a href="/arbitro/${s.partido_id}/hoja/">Ver hoja</a></p>
${s.nota ? `<p class="nota-panel">Nota: ${e(s.nota)}</p>` : ''}
<form method="post" class="ts-acciones">
<input type="hidden" name="id" value="${s.id}">
<label class="campo campo-corto"><span>Partidos</span><input type="number" name="partidos" value="${s.partidos}" min="1" max="20"></label>
<label class="campo"><span>Nota (opcional)</span><input name="nota" maxlength="300" value="${e(s.nota || '')}"></label>
<button class="boton boton-chico boton-morado" name="accion" value="confirmar">Confirmar</button>
<button class="boton boton-chico boton-claro" name="accion" value="levantar">Levantar</button>
</form></section>`;
  }).join('') || '<p class="vacio-panel">Nadie tiene una suspensión vigente.</p>'}</div>
${resueltas.length ? `<h2 class="subtitulo-panel">Resueltas hace poco</h2><div class="caja">${resueltas.map((s) => `<div class="hist-fila"><b>${e(s.nombre)} · ${e(s.equipo)}</b><span>${e(s.estado === 'levantada' ? 'Levantada' : `Confirmada (${s.partidos})`)} · ${e(s.motivo)}${s.nota ? ' · ' + e(s.nota) : ''}</span></div>`).join('')}</div>` : ''}`;
  } else if (vista === 'reclamos') {
    contenido = `<p class="nota-panel">El tutor presenta el reclamo por escrito hasta el siguiente día hábil. No se admiten reclamos solo por una apreciación técnica del árbitro, salvo error verificable en identidad, marcador, elegibilidad o aplicación del reglamento (Art. 38).</p>
<form method="post" class="caja formulario"><input type="hidden" name="accion" value="reclamo">
<h2 class="subtitulo-caja">Registrar un reclamo</h2>
<div class="grilla-campos">
${campo('N.º de partido (en la hoja)', '<input type="number" name="partido" min="1" required>')}
${campo('Presentado por', '<input name="presentado_por" maxlength="80" placeholder="Tutor de 1ro BGU Justos">')}
</div>
${campo('Motivo', '<textarea name="motivo" rows="3" maxlength="1000" required></textarea>')}
<button class="boton boton-morado">Registrar</button></form>
<div class="caja">${reclamos.map((r) => `<div class="reclamo">
<div class="ts-cab"><b>Partido N.º ${r.partido_id} · ${e(r.local_nombre || '?')} vs ${e(r.visita_nombre || '?')}</b><span class="chip-estado ${r.estado === 'pendiente' ? 'chip-lila' : r.estado === 'aceptado' ? 'chip-ok' : 'chip-gris'}">${e(r.estado === 'pendiente' ? 'Pendiente' : r.estado === 'aceptado' ? 'Aceptado' : 'Rechazado')}</span></div>
<p class="nota-panel">${e(r.torneo_nombre)}${r.presentado_por ? ' · ' + e(r.presentado_por) : ''} · ${e(r.creado.slice(0, 10))}</p>
<p>${e(r.motivo)}</p>
${r.estado === 'pendiente' ? `<form method="post" class="ts-acciones"><input type="hidden" name="accion" value="resolver"><input type="hidden" name="id" value="${r.id}">
<label class="campo"><span>Resolución</span><input name="resolucion" maxlength="500" required></label>
<select name="estado" aria-label="Decisión">${opciones({ aceptado: 'Aceptado', rechazado: 'Rechazado' }, 'rechazado')}</select>
<button class="boton boton-chico boton-morado">Resolver</button> <a class="boton boton-chico boton-claro" href="/arbitro/${r.partido_id}/hoja/">Ver hoja</a></form>`
    : `<p class="nota-panel">Resolución: ${e(r.resolucion || '')}</p>`}
</div>`).join('') || '<p class="vacio-panel">No hay reclamos.</p>'}</div>`;
  } else if (vista === 'suspendidos') {
    contenido = `<p class="nota-panel">El Comité fija la continuación o reprogramación de un partido suspendido (Art. 40). Al reprogramar se continúa desde el minuto en que se suspendió.</p>
<div class="caja">${suspendidos.map((p) => `<div class="reclamo">
<div class="ts-cab"><b>N.º ${p.id} · ${e(p.local_nombre)} ${p.goles_local} – ${p.goles_visita} ${e(p.visita_nombre)}</b><span class="chip-estado chip-gris">Min ${Math.ceil((p.reloj_base || 0) / 60)}</span></div>
<p class="nota-panel">${e(p.torneo_nombre)} · ${e(cuandoPartido(p))} · Motivo: ${e(p.motivo_suspension || '—')}</p>
<form method="post" class="ts-acciones"><input type="hidden" name="id" value="${p.id}">
<label class="campo campo-corto"><span>Día de juego</span><input type="number" name="dia" min="1" max="999" value="${p.dia || ''}"></label>
<label class="campo campo-corto"><span>Hora</span><input type="time" name="hora" value="${e(p.hora || '')}"></label>
<button class="boton boton-chico boton-morado" name="accion" value="reprogramar">Reprogramar</button>
<button class="boton boton-chico boton-claro" name="accion" value="terminar" data-confirmar="¿Dar por terminado con el marcador actual?">Terminar con este marcador</button>
</form></div>`).join('') || '<p class="vacio-panel">No hay partidos suspendidos.</p>'}</div>`;
  } else {
    contenido = `<p class="nota-panel">Cuando dos equipos quedan iguales en todos los criterios del reglamento, se hace un sorteo público (Arts. 25 y 33). Aquí aparecen los que afectan la clasificación.</p>
<div class="caja">${sorteos.map((s) => `<a class="fila-enlace" href="/panel/torneos/${s.torneo.id}/"><span><b>${e(s.equipos.join(' y '))}</b><small>${e(s.torneo.nombre)} · ${s.puesto}.º puesto${s.grupo ? ' del grupo ' + e(s.grupo) : ''}</small></span><span class="flecha">Anotar sorteo ›</span></a>`).join('') || '<p class="vacio-panel">No hay empates totales por sortear.</p>'}</div>`;
  }
  const cuerpo = `<nav class="pastillas-panel" aria-label="Secciones del Comité">${pestanas.map(([v, t, n]) => `<a href="/panel/comite/?v=${v}"${v === vista ? ' aria-current="page"' : ''}>${t}${n ? ` (${n})` : ''}</a>`).join('')}</nav>
${contenido}`;
  return panelPagina({ titulo: 'Comité Organizador', actual: 'comite', yo, cuerpo, aviso, errorTexto });
}
