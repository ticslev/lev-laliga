// Acciones del árbitro y del vocal: reloj, goles, tarjetas, faltas, novedades, cambios, deshacer.
// Cada acción guarda en D1 y avisa a la sala en vivo del partido.
// Reglamento 2026-2027: en Básica Superior y Bachillerato anotan árbitro y vocal a la vez.
import { uno, todos, ejecutar, anotar } from './db.js';
import { json, error, entero, textoCorto, ahoraISO } from './util.js';
import {
  estadoPartido, paraPublico, recalcularMarcador, segundosReloj, minutoActual, convocadosDe, alumnosDelEquipo, partido as leerPartido,
  disciplina, ganadorFinal, completarCruces, generarSanciones, sancionesVigentes,
} from './datos.js';
import { llevaVocal, marcadorIncomparecencia, BARRAS } from './reglamento.js';
import { nombreOrdenado } from './util.js';
import { avisar } from './vivo.js';
import { avisarGol } from './avisos.js';

const mismo = (a, b) => Boolean(a && b && a.toLowerCase() === b.toLowerCase());

// La asignación es una sugerencia: cualquier árbitro o vocal registrado puede registrar
// cualquier partido (si el asignado no puede ir, lo reemplaza otro). Editores y Comité también.
export function puedeArbitrar(yo, p) {
  return Boolean(yo && (yo.editor || yo.rol === 'arbitro' || yo.rol === 'vocal'));
}

// Verificación previa, cierre y firmas: cualquier vocal o un editor.
// Si el partido no lleva vocal (2do a 7mo), también el árbitro.
export function puedeVocalia(yo, p, torneo) {
  if (!yo) return false;
  if (yo.editor || yo.rol === 'vocal') return true;
  return !llevaVocal(torneo) && yo.rol === 'arbitro';
}

// Quien registra un partido sin árbitro o vocal asignado queda como tal (para la hoja de vocalía).
// Con "tomar", reemplaza al asignado que no pudo ir.
export async function quedarComo(db, yo, p, tomar = false) {
  const papel = yo.rol === 'vocal' ? 'vocal' : yo.rol === 'arbitro' ? 'arbitro' : null;
  if (!papel) return null;
  const actual = papel === 'vocal' ? p.vocal_email : p.arbitro_email;
  if (mismo(actual, yo.email) || (actual && !tomar)) return null;
  if (papel === 'vocal' && !llevaVocal(p)) return null;
  await ejecutar(db, `UPDATE partidos SET ${papel}_email = ? WHERE id = ?`, yo.email, p.id);
  if (papel === 'vocal') p.vocal_email = yo.email; else p.arbitro_email = yo.email;
  if (actual) await anotar(db, yo.email, `Tomó el partido #${p.id} como ${papel === 'vocal' ? 'vocal' : 'árbitro'} (estaba asignado a ${actual})`);
  return papel;
}

// Estadísticas por equipo (sin jugador): no salen en el minuto a minuto ni cuentan para el fair play.
export const TIPOS_ESTADISTICA = ['est_arco', 'est_fuera', 'est_esquina', 'est_falta', 'est_atajada', 'est_rebote', 'est_robo'];
const TIPOS_EVENTO = new Set(['gol', 'amarilla', 'roja', 'cambio', 'nota', 'falta', 'tecnica', 'descalificante', 'lesion', 'conducta', 'barras', ...TIPOS_ESTADISTICA]);
const SIN_EQUIPO = new Set(['nota', 'conducta', 'lesion']);
// Registros que el árbitro y el vocal pueden marcar los dos: se revisa si son el mismo.
const DUPLICABLES = new Set(['gol', 'amarilla', 'roja', 'falta', 'tecnica', 'descalificante']);

export async function accionArbitro(request, env, ctx, yo, partidoId) {
  const db = env.DB;
  const p = await uno(db, 'SELECT p.*, t.periodos, t.minutos_periodo, t.disciplina, t.nivel FROM partidos p JOIN torneos t ON t.id = p.torneo_id WHERE p.id = ?', partidoId);
  if (!p) return error('Ese partido no existe.', 404);
  if (!puedeArbitrar(yo, p)) return error('Tu rol no permite registrar partidos.', 403);

  // Lectura completa (con novedades internas) para sincronizar otro celular.
  if (request.method === 'GET') return json(await estadoPartido(db, partidoId, { completo: true }));

  let datos;
  try {
    datos = await request.json();
  } catch {
    return error('Datos no válidos.');
  }
  const accion = String(datos.accion || '');
  // El primero que registra un partido sin asignar queda como su árbitro o vocal.
  if (accion !== 'tomar') await quedarComo(db, yo, p);
  // Momento del toque (si el celular estuvo sin señal, llega después): máximo 15 minutos atrás.
  const real = Date.now();
  const t = Number(datos.t);
  const ahora = Number.isFinite(t) ? Math.min(real, Math.max(real - 15 * 60 * 1000, t)) : real;
  const iso = ahoraISO();
  const corriendo = Boolean(p.reloj_inicio);
  const acumulado = segundosReloj(p, ahora);
  const conVocal = llevaVocal(p);

  // Art. 10: después de cerrar la hoja, solo el Comité corrige (y queda en el historial).
  if (p.hoja_estado && p.hoja_estado !== 'abierta' && !yo.comite) {
    return error('La hoja de vocalía ya se cerró. Solo el Comité Organizador puede corregirla (Art. 10).', 409);
  }
  if (p.estado === 'finalizado' && !['reabrir', 'duplicado', 'asignar'].includes(accion)) {
    return error('El partido ya terminó. Un editor puede reabrirlo.', 409);
  }
  if (p.estado === 'programado' && p.pospuesto && !p.dia && accion !== 'asignar') {
    return error(`El partido está pospuesto (${p.pospuesto}). Primero el Comité o un editor le pone nueva fecha.`, 409);
  }
  if (p.estado === 'suspendido' && !['continuar', 'anular', 'asignar'].includes(accion)) {
    return error('El partido está suspendido (Art. 40). El Comité fija cuándo se continúa.', 409);
  }

  const evento = async (tipo, extra = {}) => {
    const r = await ejecutar(db, `INSERT INTO eventos (partido_id, tipo, equipo_id, jugador_id, jugador2_id, valor, minuto, periodo, detalle, decision, cliente_id, autor, momento, creado)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (cliente_id) DO NOTHING`,
      partidoId, tipo, extra.equipo ?? null, extra.jugador ?? null, extra.jugador2 ?? null, extra.valor ?? 1,
      extra.minuto ?? null, extra.periodo ?? p.periodo, extra.detalle ?? null, extra.decision ?? null, extra.clienteId ?? null, yo.email, ahora, iso);
    return r.meta.changes ? r.meta.last_row_id : null;
  };
  const cambios = (texto) => (yo.comite && p.hoja_estado !== 'abierta' ? anotar(db, yo.email, `Corrección con la hoja cerrada (#${partidoId}): ${texto}`) : null);
  const terminar = async () => {
    await completarCruces(db, p.torneo_id);
    await generarSanciones(db, partidoId);
  };
  let aviso = null;

  switch (accion) {
    case 'iniciar': {
      // Empieza el primer periodo o el siguiente (también la prórroga).
      if (p.estado === 'en_vivo') return error('El partido ya está en juego.', 409);
      if (!p.periodo && conVocal && !p.verificado) {
        return error('Antes de iniciar, el vocal debe verificar las nóminas y los tutores (Art. 9).', 409);
      }
      const periodo = Math.min((p.periodo || 0) + 1, Math.max(p.periodos, 1) + 2);
      const base = (periodo - 1) * (p.minutos_periodo || 0) * 60;
      await ejecutar(db, `UPDATE partidos SET estado = 'en_vivo', periodo = ?, reloj_base = ?, reloj_inicio = ?,
        inicio_real = COALESCE(inicio_real, ?), actualizado = ? WHERE id = ?`, periodo, base, ahora, iso, iso, partidoId);
      await evento('inicio', { periodo, minuto: Math.floor(base / 60) });
      if (periodo === 1) await anotar(db, yo.email, `Inició el partido #${partidoId}`);
      break;
    }
    case 'tomar': {
      const papel = await quedarComo(db, yo, p, true);
      if (!papel) return error('Solo un árbitro o un vocal puede tomar el partido.', 409);
      break;
    }
    case 'pausar':
      if (!corriendo) return error('El reloj ya está detenido.', 409);
      await ejecutar(db, 'UPDATE partidos SET reloj_base = ?, reloj_inicio = NULL, actualizado = ? WHERE id = ?', acumulado, iso, partidoId);
      break;
    case 'reanudar':
      if (corriendo) return error('El reloj ya está corriendo.', 409);
      if (p.estado !== 'en_vivo') return error('Primero inicia el periodo.', 409);
      await ejecutar(db, 'UPDATE partidos SET reloj_inicio = ?, actualizado = ? WHERE id = ?', ahora, iso, partidoId);
      break;
    case 'fin_periodo':
      if (p.estado !== 'en_vivo') return error('No hay un periodo en juego.', 409);
      await ejecutar(db, `UPDATE partidos SET estado = 'entretiempo', reloj_base = ?, reloj_inicio = NULL, actualizado = ? WHERE id = ?`, acumulado, iso, partidoId);
      await evento('entretiempo', { minuto: Math.max(1, Math.ceil(acumulado / 60)) });
      break;
    case 'finalizar': {
      if (p.estado === 'programado') return error('El partido no ha empezado.', 409);
      const ganador = ganadorFinal(p, p, datos.ganador);
      if (!ganador) return error('El partido está empatado y en esta fase debe haber un ganador: elige quién ganó (penales o tiros libres).', 409);
      const pl = entero(datos.penalesLocal, 0, 99);
      const pv = entero(datos.penalesVisita, 0, 99);
      await ejecutar(db, `UPDATE partidos SET estado = 'finalizado', ganador = ?, reloj_base = ?, reloj_inicio = NULL, fin_real = ?,
        penales_local = COALESCE(?, penales_local), penales_visita = COALESCE(?, penales_visita), actualizado = ? WHERE id = ?`,
        ganador, acumulado, iso, pl, pv, iso, partidoId);
      await evento('fin', { minuto: Math.max(1, Math.ceil(acumulado / 60)), detalle: datos.ganador && p.goles_local === p.goles_visita ? 'penales' : null });
      await anotar(db, yo.email, `Finalizó el partido #${partidoId} (${p.goles_local}–${p.goles_visita})`);
      await terminar();
      break;
    }
    case 'no_se_presento': {
      // Arts. 18, 21 y 29: tras 5 minutos de espera, o si durante el juego queda bajo el mínimo.
      const lado = String(datos.lado || '');
      if (!['local', 'visita', 'ambos'].includes(lado)) return error('Elige qué equipo no se presentó.');
      if (lado === 'ambos' && p.estado !== 'programado') return error('Si el partido ya empezó, elige qué equipo quedó bajo el mínimo.');
      const n = marcadorIncomparecencia(p.disciplina);
      let gl = 0;
      let gv = 0;
      if (lado === 'local') { gv = n; if (p.estado !== 'programado' && p.goles_visita - p.goles_local > n) { gl = p.goles_local; gv = p.goles_visita; } }
      if (lado === 'visita') { gl = n; if (p.estado !== 'programado' && p.goles_local - p.goles_visita > n) { gl = p.goles_local; gv = p.goles_visita; } }
      const ganador = lado === 'ambos' ? null : lado === 'local' ? 'visita' : 'local';
      await ejecutar(db, `UPDATE partidos SET estado = 'finalizado', incomparecencia = ?, goles_local = ?, goles_visita = ?, marcador = 1, ganador = ?,
        reloj_base = ?, reloj_inicio = NULL, fin_real = ?, actualizado = ? WHERE id = ?`, lado, gl, gv, ganador, acumulado, iso, iso, partidoId);
      const quien = lado === 'ambos' ? 'ninguno de los dos equipos' : lado === 'local' ? 'el equipo local' : 'el equipo visitante';
      await evento('fin', { minuto: p.estado === 'programado' ? 0 : Math.max(1, Math.ceil(acumulado / 60)), detalle: 'incomparecencia',
        decision: p.estado === 'programado' ? `No se presentó ${quien} (Arts. 21 y 29)` : `Quedó bajo el mínimo ${quien} (Art. 21)` });
      await anotar(db, yo.email, `Incomparecencia en el partido #${partidoId}: ${quien}`);
      await terminar();
      break;
    }
    case 'suspender': {
      // Art. 40: se guarda el marcador; el Comité fija la continuación.
      if (p.estado === 'finalizado') return error('El partido ya terminó.', 409);
      const motivo = textoCorto(datos.motivo, 200) || 'Sin motivo';
      await ejecutar(db, `UPDATE partidos SET estado = 'suspendido', reloj_base = ?, reloj_inicio = NULL, motivo_suspension = ?, actualizado = ? WHERE id = ?`,
        acumulado, motivo, iso, partidoId);
      await evento('nota', { minuto: Math.max(1, Math.ceil(acumulado / 60)), detalle: `Partido suspendido: ${motivo}`, decision: 'Suspensión (Art. 40)' });
      await anotar(db, yo.email, `Suspendió el partido #${partidoId}: ${motivo}`);
      break;
    }
    case 'continuar':
      if (p.estado !== 'suspendido') return error('El partido no está suspendido.', 409);
      await ejecutar(db, `UPDATE partidos SET estado = ?, reloj_inicio = NULL, actualizado = ? WHERE id = ?`, p.periodo ? 'en_vivo' : 'programado', iso, partidoId);
      await evento('nota', { minuto: Math.max(1, Math.ceil(acumulado / 60)), detalle: 'Se continúa el partido suspendido' });
      break;
    case 'reabrir':
      if (!yo.editor) return error('Solo un editor puede reabrir un partido terminado.', 403);
      // Vuelve al último periodo con el reloj detenido, para corregir o seguir.
      await ejecutar(db, `UPDATE partidos SET estado = ?, ganador = NULL, incomparecencia = NULL, reloj_inicio = NULL, actualizado = ? WHERE id = ?`,
        p.periodo ? 'en_vivo' : 'programado', iso, partidoId);
      await ejecutar(db, `UPDATE eventos SET anulado = 1 WHERE partido_id = ? AND tipo = 'fin'`, partidoId);
      await ejecutar(db, `DELETE FROM sanciones WHERE partido_id = ? AND estado = 'preventiva'`, partidoId);
      if (p.incomparecencia) await recalcularMarcador(db, partidoId);
      await anotar(db, yo.email, `Reabrió el partido #${partidoId}`);
      break;
    case 'ajustar_reloj': {
      const seg = entero(datos.segundos, 0, 6 * 3600);
      if (seg === null) return error('Tiempo no válido.');
      await ejecutar(db, 'UPDATE partidos SET reloj_base = ?, reloj_inicio = ?, actualizado = ? WHERE id = ?', seg, corriendo ? ahora : null, iso, partidoId);
      break;
    }
    case 'evento': {
      const tipo = String(datos.tipo || '');
      if (!TIPOS_EVENTO.has(tipo)) return error('Tipo de evento no válido.');
      if (p.estado === 'programado' && tipo !== 'conducta' && tipo !== 'barras' && tipo !== 'nota') return error('Primero inicia el partido.', 409);
      const equipo = datos.equipo === null || datos.equipo === undefined || datos.equipo === '' ? null : Number(datos.equipo);
      if (equipo === null ? !SIN_EQUIPO.has(tipo) : equipo !== p.local_id && equipo !== p.visita_id) return error('Equipo no válido.');
      const autogol = tipo === 'gol' && datos.detalle === 'autogol';
      // En un autogol el jugador es del equipo contrario al que suma.
      const equipoJugador = autogol ? (equipo === p.local_id ? p.visita_id : p.local_id) : equipo;
      const validarJugador = async (id, eq) => {
        if (id === null || id === undefined || id === '') return null;
        const j = await uno(db, 'SELECT id FROM jugadores WHERE id = ? AND equipo_id = ?', Number(id), eq);
        return j ? j.id : undefined;
      };
      // Alumno del curso que no estaba en la nómina: se agrega al equipo (sin marcarlo como convocado).
      const desdeAlumno = async (alumnoId, equipoDelAlumno) => {
        if (alumnoId === null || alumnoId === undefined || alumnoId === '') return null;
        return jugadorDeAlumno(db, alumnoId, equipoDelAlumno);
      };
      const eqJ = tipo === 'cambio' ? equipo : equipoJugador;
      const jugador = !eqJ || tipo.startsWith('est_') ? null : datos.alumno ? await desdeAlumno(datos.alumno, eqJ) : await validarJugador(datos.jugador, eqJ);
      const jugador2 = tipo === 'cambio' ? (datos.alumno2 ? await desdeAlumno(datos.alumno2, equipo) : await validarJugador(datos.jugador2, equipo)) : null;
      if (jugador === undefined || jugador2 === undefined) return error('Ese jugador no es de este equipo.');
      const d = disciplina(p);
      const valores = new Set(d.botones.map((b) => b.valor));
      const valor = tipo === 'gol' ? (valores.has(Number(datos.valor)) ? Number(datos.valor) : 1)
        : tipo === 'barras' ? entero(datos.valor, 0, BARRAS.length - 1, 1) : 1;
      const minuto = entero(datos.minuto, 0, 300, p.estado === 'programado' ? 0 : minutoActual(p, ahora));
      const clienteId = typeof datos.clienteId === 'string' && /^[\w-]{8,64}$/.test(datos.clienteId) ? datos.clienteId : null;
      const nuevo = await evento(tipo, {
        equipo, jugador, jugador2, valor, minuto, clienteId,
        detalle: autogol ? 'autogol' : textoCorto(datos.detalle, 300),
        decision: textoCorto(datos.decision, 140),
      });
      if (!nuevo) break; // ya estaba (reintento sin señal)
      // Árbitro y vocal marcaron lo mismo en pocos segundos: se pregunta si es el mismo registro.
      if (conVocal && DUPLICABLES.has(tipo) && equipo) {
        const otro = await uno(db, `SELECT id FROM eventos WHERE partido_id = ? AND id != ? AND tipo = ? AND equipo_id = ? AND valor = ? AND anulado = 0
          AND autor != ? AND duplicado_de IS NULL AND momento BETWEEN ? AND ? ORDER BY id DESC LIMIT 1`,
          partidoId, nuevo, tipo, equipo, valor, yo.email, ahora - 20000, ahora + 20000);
        if (otro) await ejecutar(db, 'UPDATE eventos SET duplicado_de = ? WHERE id = ?', otro.id, nuevo);
      }
      // Art. 17: una lesión detiene el reloj.
      if (tipo === 'lesion' && corriendo) {
        await ejecutar(db, 'UPDATE partidos SET reloj_base = ?, reloj_inicio = NULL WHERE id = ?', acumulado, partidoId);
      }
      if (tipo === 'gol') {
        await recalcularMarcador(db, partidoId);
        await avisoDeGol(env, ctx, partidoId, equipo, jugador, valor);
      }
      if (jugador) aviso = await avisoDeJugador(db, partidoId, tipo, jugador);
      await cambios(`registró ${tipo}`);
      break;
    }
    case 'asignar': {
      // Gol, falta o tarjeta registrado primero, jugador elegido después.
      // Por el id del registro (corrección desde el registro) o por su clienteId (recién marcado).
      const ev = datos.evento
        ? await uno(db, 'SELECT * FROM eventos WHERE id = ? AND partido_id = ? AND anulado = 0', Number(datos.evento), partidoId)
        : typeof datos.clienteId === 'string'
          ? await uno(db, 'SELECT * FROM eventos WHERE cliente_id = ? AND partido_id = ? AND anulado = 0', datos.clienteId, partidoId)
          : null;
      if (!ev) return error('Ese registro ya no existe.', 404);
      const equipoJugador = ev.detalle === 'autogol' ? (ev.equipo_id === p.local_id ? p.visita_id : p.local_id) : ev.equipo_id;
      let jugadorId = null;
      if (datos.alumno) {
        jugadorId = await jugadorDeAlumno(db, datos.alumno, equipoJugador);
        if (!jugadorId) return error('Ese alumno no es del curso.');
      } else if (datos.jugador) {
        const j = await uno(db, 'SELECT id FROM jugadores WHERE id = ? AND equipo_id = ?', Number(datos.jugador), equipoJugador);
        if (!j) return error('Ese jugador no es de este equipo.');
        jugadorId = j.id;
      }
      await ejecutar(db, 'UPDATE eventos SET jugador_id = ? WHERE id = ?', jugadorId, ev.id);
      if (jugadorId) aviso = await avisoDeJugador(db, partidoId, ev.tipo, jugadorId);
      if (p.estado === 'finalizado') await generarSanciones(db, partidoId);
      const nj = jugadorId ? await uno(db, 'SELECT nombre FROM jugadores WHERE id = ?', jugadorId) : null;
      const ne = await uno(db, 'SELECT nombre FROM equipos WHERE id = ?', ev.equipo_id);
      const TIPO = { gol: ev.detalle === 'autogol' ? 'autogol' : 'gol', amarilla: 'amarilla', roja: 'roja', falta: 'falta', tecnica: 'técnica', descalificante: 'descalificante' };
      await cambios(`${nj ? 'puso' : 'quitó'} el jugador del ${TIPO[ev.tipo] || ev.tipo} de ${ne?.nombre || 'un equipo'}${ev.minuto != null ? ` (min ${ev.minuto})` : ''}${nj ? ': ' + nj.nombre : ''}`);
      break;
    }
    case 'duplicado': {
      // "Es el mismo": se anula el registro repetido y se conserva el jugador si solo uno lo tenía.
      const ev = await uno(db, 'SELECT * FROM eventos WHERE id = ? AND partido_id = ? AND anulado = 0 AND duplicado_de IS NOT NULL', entero(datos.evento, 1, 1e12), partidoId);
      if (!ev) return error('Ese registro ya se revisó.', 404);
      if (datos.mismo) {
        const original = await uno(db, 'SELECT * FROM eventos WHERE id = ?', ev.duplicado_de);
        await ejecutar(db, 'UPDATE eventos SET anulado = 1 WHERE id = ?', ev.id);
        if (original && !original.jugador_id && ev.jugador_id) await ejecutar(db, 'UPDATE eventos SET jugador_id = ? WHERE id = ?', ev.jugador_id, original.id);
        if (ev.tipo === 'gol') await recalcularMarcador(db, partidoId);
      } else {
        await ejecutar(db, 'UPDATE eventos SET duplicado_de = NULL WHERE id = ?', ev.id);
      }
      if (p.estado === 'finalizado') await generarSanciones(db, partidoId);
      break;
    }
    case 'anular': {
      const id = entero(datos.evento, 1, Number.MAX_SAFE_INTEGER);
      const ev = id ? await uno(db, 'SELECT id, tipo FROM eventos WHERE id = ? AND partido_id = ? AND anulado = 0', id, partidoId) : null;
      if (!ev) return error('Ese registro ya no existe.', 404);
      await ejecutar(db, 'UPDATE eventos SET anulado = 1 WHERE id = ?', ev.id);
      if (ev.tipo === 'gol') await recalcularMarcador(db, partidoId);
      await anotar(db, yo.email, `Anuló un registro (${ev.tipo}) en el partido #${partidoId}`);
      break;
    }
    default:
      return error('Acción desconocida.');
  }

  const estado = await estadoPartido(db, partidoId, { completo: true });
  avisar(env, ctx, partidoId, paraPublico(estado));
  return json(aviso ? { ...estado, aviso } : estado);
}

// Jugador del equipo que corresponde a un alumno del curso (se crea si no existe).
export async function jugadorDeAlumno(db, alumnoId, equipoId) {
  const a = await uno(db, `SELECT a.id, a.nombre FROM alumnos a JOIN equipos q ON q.curso_id = a.curso_id WHERE a.id = ? AND q.id = ?`, Number(alumnoId), equipoId);
  if (!a) return undefined;
  const ya = await uno(db, 'SELECT id FROM jugadores WHERE equipo_id = ? AND alumno_id = ?', equipoId, a.id);
  if (ya) return ya.id;
  const r = await ejecutar(db, 'INSERT INTO jugadores (equipo_id, nombre, alumno_id, convocado, activo) VALUES (?, ?, ?, 0, 1)', equipoId, a.nombre, a.id);
  return r.meta.last_row_id;
}

// Avisos del reglamento para quien registra: 2.ª amarilla, 5 faltas, descalificación.
async function avisoDeJugador(db, partidoId, tipo, jugadorId) {
  const j = await uno(db, 'SELECT nombre FROM jugadores WHERE id = ?', jugadorId);
  if (!j) return null;
  if (tipo === 'amarilla') {
    const n = (await uno(db, `SELECT COUNT(*) AS n FROM eventos WHERE partido_id = ? AND jugador_id = ? AND tipo = 'amarilla' AND anulado = 0`, partidoId, jugadorId)).n;
    if (n >= 2) return `${j.nombre}: segunda amarilla = expulsión. No juega el próximo partido hasta que revise el Comité (Arts. 26 y 36).`;
  }
  if (tipo === 'roja') return `${j.nombre}: expulsado. No juega el próximo partido hasta que revise el Comité (Art. 36).`;
  if (tipo === 'descalificante') return `${j.nombre}: descalificado. No juega el próximo partido hasta que revise el Comité (Arts. 32 y 36).`;
  if (tipo === 'falta' || tipo === 'tecnica') {
    const n = (await uno(db, `SELECT COUNT(*) AS n FROM eventos WHERE partido_id = ? AND jugador_id = ? AND tipo IN ('falta','tecnica','descalificante') AND anulado = 0`, partidoId, jugadorId)).n;
    if (n >= 5) return `${j.nombre}: ${n}.ª falta · queda excluido del partido (Art. 31).`;
    if (n === 4) return `${j.nombre} lleva 4 faltas.`;
  }
  return null;
}

// Datos para el panel del árbitro y del vocal (incluye las nóminas).
export async function datosArbitro(db, partidoId) {
  const p = await leerPartido(db, partidoId);
  if (!p) return null;
  const vigentes = p.local_id && p.visita_id ? await sancionesVigentes(db, { equipoIds: [p.local_id, p.visita_id], excepto: p.id }) : [];
  const suspendidos = new Set(vigentes.map((s) => s.jugador_id));
  // Para cada equipo: la nómina verificada por el vocal (o los convocados) y todo el curso para buscar.
  const nomina = async (equipoId) => {
    if (!equipoId) return { convocados: [], curso: [] };
    const [deLaMesa, convocados, curso] = await Promise.all([
      todos(db, `SELECT j.id, j.nombre, j.alumno_id, n.camiseta AS dorsal FROM nominas n JOIN jugadores j ON j.id = n.jugador_id
        WHERE n.partido_id = ? AND n.equipo_id = ? ORDER BY n.camiseta IS NULL, n.camiseta, j.nombre`, p.id, equipoId),
      convocadosDe(db, equipoId),
      alumnosDelEquipo(db, equipoId),
    ]);
    const base = deLaMesa.length ? deLaMesa : convocados;
    const ya = new Set(base.map((j) => j.alumno_id).filter(Boolean));
    return {
      convocados: base.map((j) => ({ id: j.id, nombre: j.nombre, dorsal: j.dorsal, suspendido: suspendidos.has(j.id) })),
      curso: curso.filter((a) => !ya.has(a.id)).map((a) => ({ alumno: a.id, nombre: nombreOrdenado(a.nombre_completo) })),
    };
  };
  const [estado, local, visita] = await Promise.all([estadoPartido(db, partidoId, { completo: true }), nomina(p.local_id), nomina(p.visita_id)]);
  return { p, estado, nominas: { local, visita }, disciplina: disciplina(p) };
}

// Aviso a los celulares que siguen al curso que anotó.
async function avisoDeGol(env, ctx, partidoId, equipoId, jugadorId, valor) {
  try {
    const p = await uno(env.DB, `SELECT p.goles_local, p.goles_visita, p.local_id, t.disciplina, t.competencia,
        l.nombre AS local, v.nombre AS visita FROM partidos p JOIN torneos t ON t.id = p.torneo_id
        JOIN equipos l ON l.id = p.local_id JOIN equipos v ON v.id = p.visita_id WHERE p.id = ?`, partidoId);
    const j = jugadorId ? await uno(env.DB, 'SELECT nombre FROM jugadores WHERE id = ?', jugadorId) : null;
    const anota = equipoId === p.local_id ? p.local : p.visita;
    const que = p.disciplina === 'basquet' ? `+${valor}` : p.disciplina === 'voley' ? 'Set' : '¡Gol!';
    await avisarGol(env, ctx, {
      equipoId, partidoId,
      titulo: `${que} ${anota}${j ? ' · ' + j.nombre : ''}`,
      cuerpo: `${p.local} ${p.goles_local} – ${p.goles_visita} ${p.visita}${p.competencia ? ' · ' + p.competencia : ''}`,
    });
  } catch (e) {
    console.error('Aviso de gol', e);
  }
}
