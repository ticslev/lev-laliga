// Panel del Comité Organizador (Arts. 6, 26, 36, 38 y 40) y asignación de árbitros y vocales.
import { uno, todos, ejecutar, anotar } from './db.js';
import { html, redirigir, entero, textoCorto, ahoraISO } from './util.js';
import { sancionesVigentes, posiciones, empatesEnLaLinea, completarCruces, generarSanciones, ganadorFinal } from './datos.js';
import { aplicarFechas } from './importar.js';
import { vistaComite, vistaAsignar } from './vistas/comite.js';

const SELECT_PARTIDO = `SELECT p.*, t.nombre AS torneo_nombre, t.disciplina, t.nivel, t.competencia, t.rama, t.puntos_empatar,
  l.nombre AS local_nombre, v.nombre AS visita_nombre
  FROM partidos p JOIN torneos t ON t.id = p.torneo_id
  LEFT JOIN equipos l ON l.id = p.local_id LEFT JOIN equipos v ON v.id = p.visita_id`;

function volver(url, mensaje, esError = false, extra = {}) {
  const destino = new URL(url);
  destino.search = '';
  for (const [k, v] of Object.entries(extra)) destino.searchParams.set(k, v);
  destino.searchParams.set(esError ? 'error' : 'ok', mensaje);
  return redirigir(destino.pathname + destino.search, 303);
}

// ---------- Asignar árbitros y vocales por día de juego ----------

export async function rutaAsignar(db, url, yo, f, { aviso, errorTexto }) {
  if (f) {
    const ids = [...f.keys()].map((k) => k.match(/^a_(\d+)$/)?.[1]).filter(Boolean).map(Number);
    const validos = new Set((await todos(db, `SELECT email FROM usuarios WHERE estado = 'aprobado'`)).map((u) => u.email));
    const leer = (k) => {
      const v = String(f.get(k) || '').toLowerCase().trim();
      return validos.has(v) ? v : null;
    };
    const sentencias = ids.map((id) => db.prepare('UPDATE partidos SET arbitro_email = ?, vocal_email = ?, actualizado = ? WHERE id = ?')
      .bind(leer(`a_${id}`), leer(`v_${id}`), ahoraISO(), id));
    if (sentencias.length) await db.batch(sentencias);
    await anotar(db, yo.email, `Asignó árbitros y vocales del día de juego ${f.get('dia') || ''}`);
    return volver(url, `${sentencias.length} partido(s) guardado(s).`, false, { dia: f.get('dia') || '' });
  }
  const dias = await todos(db, `SELECT d.numero, d.fecha, COUNT(p.id) AS total,
      SUM(CASE WHEN p.arbitro_email IS NULL THEN 1 ELSE 0 END) AS sin_arbitro
    FROM dias_juego d JOIN partidos p ON p.dia = d.numero GROUP BY d.numero ORDER BY d.numero`);
  const pedido = entero(url.searchParams.get('dia'), 1, 999);
  const dia = dias.find((d) => d.numero === pedido) || dias.find((d) => d.sin_arbitro > 0) || dias[0] || null;
  const [partidos, personas] = await Promise.all([
    dia ? todos(db, `${SELECT_PARTIDO} WHERE p.dia = ? ORDER BY p.hora, p.lugar, p.id`, dia.numero) : [],
    todos(db, `SELECT email, nombre, rol FROM usuarios WHERE estado = 'aprobado' AND rol IN ('arbitro','vocal','editor','comite','admin') ORDER BY rol = 'arbitro' DESC, rol = 'vocal' DESC, nombre`),
  ]);
  return html(vistaAsignar({ yo, dias, dia, partidos, personas, aviso, errorTexto }));
}

// ---------- Comité Organizador ----------

export async function rutaComite(db, url, yo, f, { aviso, errorTexto }) {
  const vista = ['hojas', 'fechas', 'sanciones', 'reclamos', 'suspendidos', 'sorteos'].includes(url.searchParams.get('v')) ? url.searchParams.get('v') : 'hojas';
  if (f) return accionComite(db, url, yo, f);

  const [hojas, validadas, vigentes, resueltas, reclamos, suspendidos, torneos, fechas] = await Promise.all([
    todos(db, `${SELECT_PARTIDO} WHERE p.hoja_estado = 'cerrada' ORDER BY p.hoja_cerrada`),
    todos(db, `${SELECT_PARTIDO} WHERE p.hoja_estado = 'validada' ORDER BY p.hoja_cerrada DESC LIMIT 15`),
    sancionesVigentes(db),
    todos(db, `SELECT s.*, j.nombre, eq.nombre AS equipo FROM sanciones s JOIN jugadores j ON j.id = s.jugador_id JOIN equipos eq ON eq.id = s.equipo_id
      WHERE s.estado = 'levantada' OR s.resuelto IS NOT NULL ORDER BY s.resuelto DESC LIMIT 15`),
    todos(db, `SELECT r.*, p.local_id, p.visita_id, l.nombre AS local_nombre, v.nombre AS visita_nombre, t.nombre AS torneo_nombre, eq.nombre AS equipo
      FROM reclamos r JOIN partidos p ON p.id = r.partido_id JOIN torneos t ON t.id = p.torneo_id
      LEFT JOIN equipos l ON l.id = p.local_id LEFT JOIN equipos v ON v.id = p.visita_id LEFT JOIN equipos eq ON eq.id = r.equipo_id
      ORDER BY r.estado = 'pendiente' DESC, r.id DESC LIMIT 50`),
    todos(db, `${SELECT_PARTIDO} WHERE p.estado = 'suspendido' ORDER BY p.dia, p.id`),
    todos(db, 'SELECT * FROM torneos ORDER BY orden, id'),
    // Días programados que esperan la confirmación del Comité (con partidos por jugar).
    todos(db, `SELECT d.numero, d.fecha, COUNT(p.id) AS partidos FROM dias_juego d JOIN partidos p ON p.dia = d.numero AND p.estado NOT IN ('finalizado','suspendido')
      WHERE d.fecha IS NOT NULL AND d.confirmada = 0 GROUP BY d.numero ORDER BY d.fecha`),
  ]);
  // Partidos de origen de las sanciones (para mostrar contra quién fue).
  const origenes = vigentes.length ? await todos(db, `${SELECT_PARTIDO} WHERE p.id IN (${[...new Set(vigentes.map((s) => s.partido_id))].join(',')})`) : [];
  let sorteos = [];
  if (vista === 'sorteos') {
    for (const t of torneos) {
      const tabla = await posiciones(db, t);
      for (const a of empatesEnLaLinea(tabla, t)) sorteos.push({ ...a, torneo: t });
    }
  }
  return html(vistaComite({
    yo, vista, hojas, validadas, vigentes, resueltas, reclamos, suspendidos, sorteos, fechas,
    origenes: new Map(origenes.map((p) => [p.id, p])), aviso, errorTexto,
  }));
}

async function accionComite(db, url, yo, f) {
  const accion = f.get('accion');
  const v = url.searchParams.get('v') || 'hojas';
  const ir = (texto, malo = false) => volver(url, texto, malo, { v });
  const iso = ahoraISO();
  const id = entero(f.get('id'), 1, 1e12);

  if (accion === 'validar' || accion === 'reabrir_hoja') {
    const p = id ? await uno(db, 'SELECT id, hoja_estado FROM partidos WHERE id = ?', id) : null;
    if (!p) return ir('Ese partido no existe.', true);
    const nuevo = accion === 'validar' ? 'validada' : 'abierta';
    await ejecutar(db, 'UPDATE partidos SET hoja_estado = ?, actualizado = ? WHERE id = ?', nuevo, iso, id);
    await anotar(db, yo.email, accion === 'validar' ? `Validó la hoja de vocalía del partido #${id}` : `Reabrió la hoja de vocalía del partido #${id} para corregirla (Art. 10)`);
    return ir(accion === 'validar' ? `Hoja N.º ${id} validada.` : `Hoja N.º ${id} reabierta: el vocal puede corregirla y volver a cerrarla.`);
  }

  if (accion === 'confirmar' || accion === 'levantar') {
    const s = id ? await uno(db, 'SELECT s.*, j.nombre FROM sanciones s JOIN jugadores j ON j.id = s.jugador_id WHERE s.id = ?', id) : null;
    if (!s) return ir('Esa sanción no existe.', true);
    const partidos = accion === 'confirmar' ? entero(f.get('partidos'), 1, 20, 1) : s.partidos;
    await ejecutar(db, 'UPDATE sanciones SET estado = ?, partidos = ?, nota = ?, resuelto_por = ?, resuelto = ? WHERE id = ?',
      accion === 'confirmar' ? 'confirmada' : 'levantada', partidos, textoCorto(f.get('nota'), 300), yo.email, iso, id);
    await anotar(db, yo.email, accion === 'confirmar' ? `Confirmó la suspensión de ${s.nombre} (${partidos} partido/s)` : `Levantó la suspensión de ${s.nombre}`);
    return ir(accion === 'confirmar' ? `Suspensión de ${s.nombre} confirmada: ${partidos} partido(s).` : `Suspensión de ${s.nombre} levantada: puede jugar.`);
  }

  if (accion === 'reclamo') {
    const p = await uno(db, 'SELECT id, local_id, visita_id FROM partidos WHERE id = ?', entero(f.get('partido'), 1, 1e12));
    if (!p) return ir('Escribe el N.º de un partido que exista (está en la hoja de vocalía).', true);
    const motivo = String(f.get('motivo') || '').trim().slice(0, 1000);
    if (!motivo) return ir('Escribe el motivo del reclamo.', true);
    const equipo = entero(f.get('equipo'), 1, 1e12);
    await ejecutar(db, 'INSERT INTO reclamos (partido_id, equipo_id, presentado_por, motivo, creado) VALUES (?, ?, ?, ?, ?)',
      p.id, equipo === p.local_id || equipo === p.visita_id ? equipo : null, textoCorto(f.get('presentado_por'), 80), motivo, iso);
    await anotar(db, yo.email, `Registró un reclamo sobre el partido #${p.id}`);
    return ir('Reclamo registrado.');
  }

  if (accion === 'resolver') {
    const r = id ? await uno(db, 'SELECT id, partido_id FROM reclamos WHERE id = ?', id) : null;
    if (!r) return ir('Ese reclamo no existe.', true);
    const estado = ['aceptado', 'rechazado'].includes(f.get('estado')) ? f.get('estado') : 'rechazado';
    await ejecutar(db, 'UPDATE reclamos SET estado = ?, resolucion = ?, resuelto_por = ?, resuelto = ? WHERE id = ?',
      estado, textoCorto(f.get('resolucion'), 500), yo.email, iso, id);
    await anotar(db, yo.email, `Resolvió el reclamo #${id} (partido #${r.partido_id}): ${estado}`);
    return ir(`Reclamo ${estado}.`);
  }

  if (accion === 'reprogramar' || accion === 'terminar') {
    const p = id ? await uno(db, `SELECT p.*, t.disciplina FROM partidos p JOIN torneos t ON t.id = p.torneo_id WHERE p.id = ? AND p.estado = 'suspendido'`, id) : null;
    if (!p) return ir('Ese partido no está suspendido.', true);
    if (accion === 'reprogramar') {
      const dia = entero(f.get('dia'), 1, 999);
      const hora = /^\d{2}:\d{2}$/.test(f.get('hora') || '') ? f.get('hora') : p.hora;
      if (!dia) return ir('Elige el día de juego en que se continúa.', true);
      await ejecutar(db, 'INSERT INTO dias_juego (numero) VALUES (?) ON CONFLICT (numero) DO NOTHING', dia);
      await ejecutar(db, 'UPDATE partidos SET dia = ?, hora = ?, nota = ?, actualizado = ? WHERE id = ?', dia, hora,
        `Continúa desde el minuto ${Math.ceil((p.reloj_base || 0) / 60)} (Art. 40)`, iso, id);
      await aplicarFechas(db);
      await anotar(db, yo.email, `Reprogramó el partido suspendido #${id} para el día de juego ${dia}`);
      return ir(`Partido N.º ${id} reprogramado para el día ${dia}. En la cancha, el árbitro toca “Continuar el partido suspendido”.`);
    }
    const ganador = ganadorFinal(p, p, f.get('ganador'));
    if (!ganador) return ir('Está empatado y en esta fase debe haber un ganador: elígelo.', true);
    await ejecutar(db, `UPDATE partidos SET estado = 'finalizado', ganador = ?, reloj_inicio = NULL, nota = ?, actualizado = ? WHERE id = ?`,
      ganador, 'Terminado por el Comité con el marcador al momento de la suspensión (Art. 40)', iso, id);
    await completarCruces(db, p.torneo_id);
    await generarSanciones(db, id);
    await anotar(db, yo.email, `Dio por terminado el partido suspendido #${id} con ${p.goles_local}–${p.goles_visita}`);
    return ir(`Partido N.º ${id} terminado con ${p.goles_local}–${p.goles_visita}.`);
  }
  return ir('Acción desconocida.', true);
}
