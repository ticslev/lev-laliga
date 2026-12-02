// Panel → Publicaciones: una imagen por paralelo (post del día o historia de la semana).
import { e, fechaCorta } from '../util.js';
import { panelPagina } from './panel.js';
import { simbolo, iconoDeporte, BALONES } from './logo.js';

export function vistaPublicaciones({ yo, dias, dia, modo, clave, formato, items, qrSitio, semanaTexto, hoy, faltanArb = 0, faltanVoc = 0 }) {
  if (!dia) {
    return panelPagina({ titulo: 'Publicaciones', actual: 'publicaciones', yo, cuerpo: '<p class="vacio-panel">Todavía no hay días de juego. Importa el campeonato primero.</p>' });
  }
  const i = dias.findIndex((d) => d.numero === dia.numero);
  const ant = dias[i - 1];
  const sig = dias[i + 1];
  const enlace = (d, m = modo) => `/panel/publicaciones/?dia=${d}&modo=${m}`;
  const pendientes = items.filter((x) => x.estado !== 'enviado').length;
  const cambios = items.filter((x) => x.estado === 'cambio').length;
  const resumen = (it) => it.arbitros ? `${it.filas.length} ${it.filas.length === 1 ? 'partido' : 'partidos'}${it.pospuestos.length ? ` · ${it.pospuestos.length} pospuesto${it.pospuestos.length === 1 ? '' : 's'}` : ''}${it.faltanArb || it.faltanVoc ? ' · faltan por agendar' : ' · todo agendado'}` : it.local ? it.partidos.map((x) => `${x.competencia} · ${x.hora || 'hora por confirmar'}${x.cancha ? ' · ' + x.cancha : ''}${x.porConfirmar ? ' · fecha por confirmar' : ''}`).join('') : it.partidos.map((x) => `${x.competencia.replace('masculino', 'M').replace('femenino', 'F')} ${x.hora}${modo === 'semana' && x.fecha ? ' (' + fechaCorta(x.fecha, { hora: false }) + ')' : ''} · vs ${x.rival.nombre}`).join(' · ');
  const cuerpo = `
<p class="nota-panel">${modo === 'arbitros' ? 'Para el chat de docentes, árbitros y vocales: todos los partidos del día con quién arbitra y quién es vocal.' : modo === 'dia' ? 'Un post por partido, con los dos equipos: la misma imagen y el mismo mensaje sirven para el chat de los dos cursos.' : 'Una historia por paralelo con todos sus partidos de la semana.'} Las imágenes se arman con los datos actuales del calendario. Si cambias una fecha, una hora o una cancha, la imagen se actualiza sola; las que ya se enviaron quedan marcadas como <b>“Cambió: reenviar”</b>.</p>
<nav class="dia-nav" aria-label="Días de juego">${ant ? `<a href="${enlace(ant.numero)}">‹ Día ${ant.numero}</a>` : '<span></span>'}
<form method="get" class="dia-elegir"><input type="hidden" name="modo" value="${modo}"><select name="dia" aria-label="Día de juego">${dias.map((d) => `<option value="${d.numero}"${d.numero === dia.numero ? ' selected' : ''}>Día ${d.numero}${d.fecha ? ' · ' + e(fechaCorta(d.fecha, { hora: false })) : ''}</option>`).join('')}</select><button class="boton boton-chico boton-claro">Ir</button></form>
${sig ? `<a href="${enlace(sig.numero)}">Día ${sig.numero} ›</a>` : '<span></span>'}</nav>
<div class="pub-modos" role="group" aria-label="Formato">
<a href="${enlace(dia.numero, 'dia')}"${modo === 'dia' ? ' aria-current="page"' : ''}><b>Post del día</b><small>4:5 · con la fecha</small></a>
<a href="${enlace(dia.numero, 'semana')}"${modo === 'semana' ? ' aria-current="page"' : ''}><b>Historia de la semana</b><small>9:16 · ${e(semanaTexto || 'toda la semana')}</small></a>
<a href="${enlace(dia.numero, 'arbitros')}"${modo === 'arbitros' ? ' aria-current="page"' : ''}><b>Árbitros y vocales</b><small>personal del día</small></a>
</div>
${modo === 'arbitros' && (faltanArb || faltanVoc) ? `<p class="aviso aviso-error pub-faltan">Faltan ${[faltanArb ? `<b>${faltanArb} ${faltanArb === 1 ? 'árbitro' : 'árbitros'}</b>` : '', faltanVoc ? `<b>${faltanVoc} ${faltanVoc === 1 ? 'vocal' : 'vocales'}</b>` : ''].filter(Boolean).join(' y ')} por agendar. <a href="/panel/asignar/">Asignar</a></p>` : ''}
${!dia.fecha ? '<p class="aviso">Este día de juego todavía no tiene fecha: la imagen dirá “Día de juego ' + dia.numero + '”. Pon las fechas en <a href="/panel/dias/">Días de juego</a>.</p>' : ''}
${items.length && modo !== 'arbitros' ? `<button type="button" class="boton-grande pub-todas" id="pub-todas"><span><b>Descargar las ${items.length} imágenes</b><small>Un .zip con un archivo por ${modo === 'dia' ? 'partido' : 'paralelo'}${pendientes ? ` · ${pendientes} sin enviar` : ' · todas enviadas'}${cambios ? ` · ${cambios} con cambios` : ''}</small></span><span class="flecha-grande">↓</span></button>` : ''}
<div class="caja pub-lista">${items.map((it, n) => `<article class="pub-item" data-i="${n}">
<button type="button" class="pub-mini" data-ver="${n}" aria-label="Ver la imagen de ${e(it.titulo)}"><span class="pub-cargando">…</span></button>
<div class="pub-texto"><b>${e(it.titulo)}</b>
<span class="pub-resumen">${iconoDeporte(it.partidos[0].disciplina, it.partidos[0].rama, 's')} ${e(resumen(it))}</span>
<div class="pub-acciones"><button type="button" class="boton boton-chico pub-compartir" data-compartir="${n}">Compartir</button><button type="button" class="boton boton-chico boton-claro" data-mensaje="${n}">Mensaje</button><button type="button" class="boton boton-chico boton-claro" data-descargar="${n}">Descargar</button>
<span class="pub-estado pub-${it.estado}" data-estado="${n}">${it.estado === 'enviado' ? '✓ Enviado' : it.estado === 'cambio' ? 'Cambió: reenviar' : ''}</span></div></div>
</article>`).join('') || `<p class="vacio-panel">No hay partidos ${modo === 'dia' ? 'en este día' : 'de paralelos en esta semana'}.</p>`}</div>
<dialog class="hoja pub-grande" id="pub-grande"><form method="dialog" class="hoja-caja"><img id="pub-grande-img" alt=""><div class="hoja-pie"><button value="cerrar" class="boton boton-claro">Cerrar</button></div></form></dialog>
<dialog class="hoja pub-mensaje" id="pub-mensaje" aria-labelledby="pub-msj-titulo"><form method="dialog" class="hoja-caja">
<h2 id="pub-msj-titulo" class="hoja-titulo">Mensaje</h2>
<p class="nota">${modo === 'arbitros' ? 'Para el grupo de WhatsApp de docentes, árbitros y vocales.' : `Para el grupo de WhatsApp de padres de familia y docentes${modo === 'dia' ? ' de los dos cursos' : ' del curso'}.`} Puedes editarlo; <b>Compartir</b> lo envía junto con la imagen.</p>
<textarea id="pub-msj-texto" rows="14" aria-label="Mensaje de WhatsApp"></textarea>
<div class="pub-msj-acciones"><button type="button" class="boton pub-compartir" id="pub-msj-compartir">Compartir con la imagen</button>
<button type="button" class="boton boton-claro" id="pub-msj-copiar">Copiar mensaje</button>
<button type="button" class="boton boton-claro" id="pub-msj-wa">Abrir WhatsApp (solo texto)</button></div>
<div class="hoja-pie"><button type="button" class="boton-texto" id="pub-msj-restaurar">Volver al mensaje original</button><button value="cerrar" class="boton boton-claro">Cerrar</button></div>
</form></dialog>
<div class="toast" id="toast" role="status" hidden><span id="toast-texto"></span></div>
<script type="application/json" id="datos-publicaciones">${JSON.stringify({
    modo, clave, formato, dia: dia.numero, fechaDia: dia.fecha, hoy, semanaTexto, items, qrSitio,
    simbolo: simbolo(120, ''), balones: BALONES,
  }).replace(/</g, '\\u003c')}</script>`;
  return panelPagina({ titulo: 'Publicaciones', actual: 'publicaciones', yo, cuerpo, scripts: ['/_app/publicaciones.js'] });
}
