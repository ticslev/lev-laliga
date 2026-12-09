// Hoja de vocalía digital (Anexo 1 del reglamento): verificación antes del partido,
// cierre con firmas y la hoja oficial para imprimir.
import { uno, todos, ejecutar, anotar } from './db.js';
import { html, json, error, redirigir, entero, textoCorto, ahoraISO, nombreOrdenado } from './util.js';
import { partido as leerPartido, estadoPartido, alumnosDelEquipo, sancionesVigentes, fairPlay, disciplina, generarSanciones } from './datos.js';
import { llevaVocal, enCancha, MAX_NOMINA, FIRMAS } from './reglamento.js';
import { puedeArbitrar, puedeVocalia, jugadorDeAlumno, quedarComo } from './arbitro.js';
import { vistaVerificar, vistaCierre, vistaHoja } from './vistas/vocalia.js';

const ESTADOS_TUTOR = new Set(['presente', 'delegado', 'no']);

// Firmas que pide la hoja: sin vocal (2do a 7mo) no hay casilla de vocal.
export function firmasDe(torneo) {
  return llevaVocal(torneo) ? FIRMAS : FIRMAS.filter(([r]) => r !== 'vocal');
}
const TRAZO = /^[ML0-9 .-]{3,40000}$/;

export async function rutaVocalia(request, env, url, yo, partidoId, pagina) {
  const db = env.DB;
  const p = await leerPartido(db, partidoId);
  if (!p) return null;
  const torneo = await uno(db, 'SELECT * FROM torneos WHERE id = ?', p.torneo_id);
  if (!p.local_id || !p.visita_id) return redirigir('/panel/?error=' + encodeURIComponent('El partido todavía no tiene los dos equipos.'), 303);

  if (pagina === 'hoja') {
    if (!puedeArbitrar(yo, p)) return redirigir('/panel/?error=' + encodeURIComponent('Tu rol no permite ver la hoja.'), 303);
    // Correcciones del Comité hechas después de cerrar la hoja (quedan al pie de la hoja oficial).
    const correcciones = p.hoja_estado && p.hoja_estado !== 'abierta' ? await todos(db,
      `SELECT h.fecha, h.accion, COALESCE(u.nombre, h.usuario) AS quien FROM historial h LEFT JOIN usuarios u ON u.email = h.usuario
       WHERE h.accion LIKE ? ORDER BY h.fecha`, `Corrección con la hoja cerrada (#${p.id}):%`) : [];
    return html(vistaHoja({ ...(await datosHoja(db, p, torneo)), roles: firmasDe(torneo), correcciones }));
  }
  if (!puedeVocalia(yo, p, torneo)) {
    return redirigir('/panel/?error=' + encodeURIComponent('La hoja de vocalía la llena un vocal (o el árbitro si el nivel no lleva vocal).'), 303);
  }
  const cerrada = p.hoja_estado && p.hoja_estado !== 'abierta';
  if (request.method === 'POST' && cerrada && !yo.comite) {
    return pagina === 'cierre' ? error('La hoja ya se cerró. Solo el Comité puede corregirla (Art. 10).', 409)
      : redirigir(`/arbitro/${p.id}/verificar/?error=` + encodeURIComponent('La hoja ya se cerró (Art. 10).'), 303);
  }

  if (pagina === 'verificar') {
    if (request.method === 'POST') {
      await quedarComo(db, yo, p);
      return guardarVerificacion(db, request, yo, p, torneo);
    }
    return html(vistaVerificar({ yo, ...(await datosVerificar(db, p, torneo)), aviso: textoCorto(url.searchParams.get('ok'), 200), errorTexto: textoCorto(url.searchParams.get('error'), 300) }));
  }
  if (pagina === 'cierre') {
    if (request.method === 'POST') return accionCierre(db, request, yo, p, torneo);
    const datos = await datosHoja(db, p, torneo);
    return html(vistaCierre({ yo, ...datos, nombres: await nombresParaFirmar(db, p, yo), roles: firmasDe(torneo) }));
  }
  return null;
}

// ---------- Antes del partido ----------

async function datosVerificar(db, p, torneo) {
  const vigentes = await sancionesVigentes(db, { equipoIds: [p.local_id, p.visita_id], excepto: p.id });
  const lado = async (equipoId, clave) => {
    const equipo0 = await uno(db, 'SELECT id, nombre, tutor, color, curso_id FROM equipos WHERE id = ?', equipoId);
    if (!equipo0.curso_id) {
      // Equipo sin curso (profes, exhibición): la nómina sale de los jugadores cargados en el panel.
      const [jugs, nom] = await Promise.all([
        jugadoresSinCurso(db, equipoId),
        todos(db, 'SELECT jugador_id, camiseta FROM nominas WHERE partido_id = ? AND equipo_id = ?', p.id, equipoId),
      ]);
      const enNom = new Map(nom.map((n) => [n.jugador_id, n]));
      return {
        clave, equipo: equipo0, sinCurso: true,
        tutor: p[`tutor_${clave}`] || '', tutorNombre: p[`tutor_${clave}_nombre`] || equipo0.tutor || '',
        alumnos: jugs.map((j) => ({ id: 'j' + j.id, nombre: j.nombre, elegido: enNom.has(j.id) || (!nom.length && j.convocado !== 0), camiseta: enNom.get(j.id)?.camiseta ?? j.dorsal ?? null, suspendido: null })),
      };
    }
    const [equipo, alumnos, jugadores, nomina] = await Promise.all([
      equipo0,
      alumnosDelEquipo(db, equipoId),
      todos(db, 'SELECT id, alumno_id, dorsal, convocado FROM jugadores WHERE equipo_id = ? AND alumno_id IS NOT NULL', equipoId),
      todos(db, 'SELECT n.jugador_id, n.camiseta, j.alumno_id FROM nominas n JOIN jugadores j ON j.id = n.jugador_id WHERE n.partido_id = ? AND n.equipo_id = ?', p.id, equipoId),
    ]);
    const porAlumno = new Map(jugadores.map((j) => [j.alumno_id, j]));
    const enNomina = new Map(nomina.map((n) => [n.alumno_id, n]));
    const susp = new Map(vigentes.filter((s) => s.equipo_id === equipoId && s.alumno_id).map((s) => [s.alumno_id, s]));
    return {
      clave, equipo,
      tutor: p[`tutor_${clave}`] || '', tutorNombre: p[`tutor_${clave}_nombre`] || equipo.tutor || '',
      alumnos: alumnos.map((a) => {
        const j = porAlumno.get(a.id);
        const n = enNomina.get(a.id);
        const s = susp.get(a.id);
        return {
          id: a.id, nombre: nombreOrdenado(a.nombre_completo),
          elegido: Boolean(n) || (!nomina.length && j?.convocado === 1 && !s),
          camiseta: n ? n.camiseta : j?.dorsal ?? null,
          suspendido: s ? `${s.motivo}${s.estado === 'preventiva' ? ' · preventiva' : ''}` : null,
        };
      }),
    };
  };
  const [local, visita, arbitro] = await Promise.all([
    lado(p.local_id, 'local'), lado(p.visita_id, 'visita'),
    p.arbitro_email ? uno(db, 'SELECT nombre, email FROM usuarios WHERE email = ?', p.arbitro_email) : null,
  ]);
  return { p, torneo, local, visita, arbitro, reglas: enCancha(torneo), conVocal: llevaVocal(torneo) };
}

async function guardarVerificacion(db, request, yo, p, torneo) {
  const f = await request.formData().catch(() => new FormData());
  const volver = (texto, malo = false) => redirigir(`/arbitro/${p.id}/verificar/?${malo ? 'error' : 'ok'}=` + encodeURIComponent(texto), 303);
  if (p.estado === 'finalizado') return volver('El partido ya terminó.', true);
  const reglas = enCancha(torneo);
  const vigentes = await sancionesVigentes(db, { equipoIds: [p.local_id, p.visita_id], excepto: p.id });
  const bloqueados = new Set(vigentes.map((s) => s.alumno_id).filter(Boolean));
  const faltas = [];
  const sentencias = [db.prepare('DELETE FROM nominas WHERE partido_id = ?').bind(p.id)];
  const cuentas = {};
  for (const [clave, equipoId] of [['local', p.local_id], ['visita', p.visita_id]]) {
    const nombre = clave === 'local' ? p.local_nombre : p.visita_nombre;
    const eq = await uno(db, 'SELECT curso_id FROM equipos WHERE id = ?', equipoId);
    if (!eq?.curso_id) {
      // Equipo sin curso: se eligen sus jugadores cargados; el tutor no es obligatorio (exhibición).
      const jugs = await jugadoresSinCurso(db, equipoId);
      const elegidos = jugs.filter((j) => f.get(`${clave}_j${j.id}`));
      if (elegidos.length > MAX_NOMINA) return volver(`${nombre}: máximo ${MAX_NOMINA} en la nómina.`, true);
      for (const j of elegidos) {
        const camiseta = entero(f.get(`${clave}_c_j${j.id}`), 0, 99);
        sentencias.push(db.prepare('INSERT INTO nominas (partido_id, equipo_id, jugador_id, camiseta) VALUES (?, ?, ?, ?)').bind(p.id, equipoId, j.id, camiseta));
        if (camiseta !== null) sentencias.push(db.prepare('UPDATE jugadores SET dorsal = ? WHERE id = ?').bind(camiseta, j.id));
      }
      cuentas[clave] = elegidos.length;
      const tutor = ESTADOS_TUTOR.has(f.get(`tutor_${clave}`)) ? f.get(`tutor_${clave}`) : null;
      sentencias.push(db.prepare(`UPDATE partidos SET tutor_${clave} = ?, tutor_${clave}_nombre = ? WHERE id = ?`).bind(tutor, textoCorto(f.get(`tutor_${clave}_nombre`), 80), p.id));
      if (!jugs.length) faltas.push(`${nombre} no tiene jugadores cargados (Panel → Equipos)`);
      else if (elegidos.length < reglas.minimo) faltas.push(`${nombre} tiene ${elegidos.length} de ${reglas.minimo} jugadores mínimos`);
      continue;
    }
    const alumnos = await alumnosDelEquipo(db, equipoId);
    const elegidos = alumnos.filter((a) => f.get(`${clave}_${a.id}`));
    if (elegidos.length > MAX_NOMINA) return volver(`${nombre}: máximo ${MAX_NOMINA} en la nómina.`, true);
    const prohibido = elegidos.find((a) => bloqueados.has(a.id));
    if (prohibido) return volver(`${nombreOrdenado(prohibido.nombre_completo)} no puede jugar: tiene una suspensión vigente (Art. 36).`, true);
    for (const a of elegidos) {
      const jugador = await jugadorDeAlumno(db, a.id, equipoId);
      const camiseta = entero(f.get(`${clave}_c_${a.id}`), 0, 99);
      sentencias.push(db.prepare('INSERT INTO nominas (partido_id, equipo_id, jugador_id, camiseta) VALUES (?, ?, ?, ?)').bind(p.id, equipoId, jugador, camiseta));
      if (camiseta !== null) sentencias.push(db.prepare('UPDATE jugadores SET dorsal = ? WHERE id = ?').bind(camiseta, jugador));
    }
    cuentas[clave] = elegidos.length;
    const tutor = ESTADOS_TUTOR.has(f.get(`tutor_${clave}`)) ? f.get(`tutor_${clave}`) : null;
    sentencias.push(db.prepare(`UPDATE partidos SET tutor_${clave} = ?, tutor_${clave}_nombre = ? WHERE id = ?`).bind(tutor, textoCorto(f.get(`tutor_${clave}_nombre`), 80), p.id));
    if (elegidos.length < reglas.minimo) faltas.push(`${nombre} tiene ${elegidos.length} de ${reglas.minimo} jugadores mínimos`);
    if (!tutor || tutor === 'no') faltas.push(`falta el tutor o docente delegado de ${nombre} (Art. 7)`);
  }
  const verificado = faltas.length ? 0 : 1;
  sentencias.push(db.prepare('UPDATE partidos SET verificado = ?, uniforme = ?, actualizado = ? WHERE id = ?').bind(verificado, f.get('uniforme') ? 1 : 0, ahoraISO(), p.id));
  await db.batch(sentencias);
  await anotar(db, yo.email, `Verificó la nómina del partido #${p.id} (${cuentas.local} y ${cuentas.visita} jugadores)`);
  if (!verificado) return volver(`Guardado, pero todavía no se puede iniciar: ${faltas.join('; ')}. Si pasaron los 5 minutos de espera, usa “No se presentó”.`, true);
  return redirigir(`/arbitro/${p.id}/?ok=` + encodeURIComponent('Nóminas verificadas. Ya se puede iniciar el partido.'), 303);
}

function jugadoresSinCurso(db, equipoId) {
  return todos(db, 'SELECT id, nombre, dorsal, convocado FROM jugadores WHERE equipo_id = ? AND activo = 1 ORDER BY nombre', equipoId);
}

// ---------- Cierre y firmas ----------

async function nombresParaFirmar(db, p, yo) {
  const arbitro = p.arbitro_email ? await uno(db, 'SELECT nombre FROM usuarios WHERE email = ?', p.arbitro_email) : null;
  const vocal = p.vocal_email ? await uno(db, 'SELECT nombre FROM usuarios WHERE email = ?', p.vocal_email) : null;
  return {
    vocal: vocal?.nombre || (yo.rol === 'vocal' ? yo.nombre : '') || '',
    arbitro: arbitro?.nombre || '',
    tutor_local: p.tutor_local_nombre || '',
    tutor_visita: p.tutor_visita_nombre || '',
    inspeccion: '',
  };
}

async function accionCierre(db, request, yo, p, torneo) {
  let d;
  try {
    d = await request.json();
  } catch {
    return error('Datos no válidos.');
  }
  const iso = ahoraISO();
  switch (String(d.accion || '')) {
    case 'guardar':
      await ejecutar(db, `UPDATE partidos SET observaciones = ?, penales_local = ?, penales_visita = ?, actualizado = ? WHERE id = ?`,
        String(d.observaciones || '').trim().slice(0, 2000) || null, entero(d.penalesLocal, 0, 99), entero(d.penalesVisita, 0, 99), iso, p.id);
      return json({ ok: true, mensaje: 'Guardado.' });
    case 'firma': {
      const rol = FIRMAS.find(([r]) => r === d.rol)?.[0];
      if (!rol) return error('Firma no válida.');
      const nego = Boolean(d.nego);
      const trazo = nego ? null : String(d.trazo || '');
      if (!nego && !TRAZO.test(trazo)) return error('Dibuja la firma antes de guardar.');
      if (nego && rol === (llevaVocal(torneo) ? 'vocal' : 'arbitro')) return error(llevaVocal(torneo) ? 'El vocal debe firmar la hoja.' : 'El árbitro debe firmar la hoja.');
      await ejecutar(db, `INSERT INTO firmas (partido_id, rol, nombre, trazo, estado, fecha) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT (partido_id, rol) DO UPDATE SET nombre = excluded.nombre, trazo = excluded.trazo, estado = excluded.estado, fecha = excluded.fecha`,
        p.id, rol, textoCorto(d.nombre, 80), trazo, nego ? 'nego' : 'firmo', iso);
      return json({ ok: true, mensaje: nego ? 'Queda constancia de que no firmó (Art. 12).' : 'Firma guardada.' });
    }
    case 'borrar_firma':
      await ejecutar(db, 'DELETE FROM firmas WHERE partido_id = ? AND rol = ?', p.id, String(d.rol || ''));
      return json({ ok: true, mensaje: 'Firma borrada.' });
    case 'cerrar': {
      if (p.estado !== 'finalizado' && p.estado !== 'suspendido') return error('Primero termina el partido (o suspéndelo).', 409);
      const firmas = await todos(db, 'SELECT rol, estado FROM firmas WHERE partido_id = ?', p.id);
      const por = new Map(firmas.map((x) => [x.rol, x.estado]));
      // Sin vocal (2do a 7mo) la hoja la llena y firma el árbitro.
      const quien = llevaVocal(torneo) ? 'vocal' : 'arbitro';
      if (por.get(quien) !== 'firmo') return error(`Falta la firma del ${quien === 'vocal' ? 'vocal' : 'árbitro'}.`, 409);
      const faltan = firmasDe(torneo).filter(([r]) => !por.has(r)).map(([, t]) => t);
      if (faltan.length) return error(`Falta: ${faltan.join(', ')}. Si alguien no quiere firmar, marca “No firma” (Art. 12).`, 409);
      await ejecutar(db, `UPDATE partidos SET hoja_estado = 'cerrada', hoja_cerrada = ?, actualizado = ? WHERE id = ?`, iso, iso, p.id);
      if (p.estado === 'finalizado') await generarSanciones(db, p.id);
      await anotar(db, yo.email, `Cerró la hoja de vocalía del partido #${p.id} y la envió al Comité`);
      return json({ ok: true, mensaje: 'Hoja cerrada y enviada al Comité Organizador.', ir: `/arbitro/${p.id}/hoja/` });
    }
    default:
      return error('Acción desconocida.');
  }
}

// ---------- Datos de la hoja (cierre y hoja oficial) ----------

export async function datosHoja(db, p, torneo) {
  const estado = await estadoPartido(db, p.id, { completo: true });
  const eventos = [...estado.eventos].reverse(); // en orden
  const d = disciplina(torneo);
  const nominaDe = async (equipoId) => {
    const filas = await todos(db, `SELECT j.id, j.nombre, a.nombre_completo, n.camiseta FROM nominas n JOIN jugadores j ON j.id = n.jugador_id
      LEFT JOIN alumnos a ON a.id = j.alumno_id WHERE n.partido_id = ? AND n.equipo_id = ? ORDER BY a.nombre_completo, j.nombre`, p.id, equipoId);
    return filas.map((j) => {
      const suyos = eventos.filter((ev) => ev.jugadorId === j.id);
      return {
        id: j.id, nombre: j.nombre_completo || j.nombre, camiseta: j.camiseta,
        puntos: suyos.filter((ev) => ev.tipo === 'gol' && ev.detalle !== 'autogol').reduce((s, ev) => s + ev.valor, 0),
        faltas: suyos.filter((ev) => ['falta', 'tecnica', 'descalificante'].includes(ev.tipo)).length,
        amarillas: suyos.filter((ev) => ev.tipo === 'amarilla').length,
        rojas: suyos.filter((ev) => ev.tipo === 'roja' || ev.tipo === 'descalificante').length,
        cambios: suyos.filter((ev) => ev.tipo === 'cambio').length + eventos.filter((ev) => ev.tipo === 'cambio' && ev.jugador2 && ev.jugador2 === j.nombre).length,
      };
    });
  };
  // Marcador por periodo (los periodos después del último son prórroga).
  const periodos = Math.max(torneo.periodos, p.periodo || 0);
  const porPeriodo = (equipoId) => Array.from({ length: periodos }, (_, i) => eventos
    .filter((ev) => ev.tipo === 'gol' && ev.equipoId === equipoId && (ev.periodo || 1) === i + 1).reduce((s, ev) => s + ev.valor, 0));
  const [nominaLocal, nominaVisita, firmas, fp, arbitro, vocal, sanciones] = await Promise.all([
    nominaDe(p.local_id), nominaDe(p.visita_id),
    todos(db, 'SELECT * FROM firmas WHERE partido_id = ?', p.id),
    fairPlay(db, torneo.id),
    p.arbitro_email ? uno(db, 'SELECT nombre, email FROM usuarios WHERE email = ?', p.arbitro_email) : null,
    p.vocal_email ? uno(db, 'SELECT nombre, email FROM usuarios WHERE email = ?', p.vocal_email) : null,
    todos(db, 'SELECT s.*, j.nombre FROM sanciones s JOIN jugadores j ON j.id = s.jugador_id WHERE s.partido_id = ?', p.id),
  ]);
  // Puntos que van a la tabla (Arts. 25 y 33).
  const r = p.incomparecencia === 'ambos' ? 'ninguno' : p.estado === 'finalizado' ? (p.ganador || (p.goles_local > p.goles_visita ? 'local' : p.goles_local < p.goles_visita ? 'visita' : 'empate')) : null;
  const puntosDe = (lado) => {
    if (!r || p.fase !== 'grupos') return null;
    if (r === 'ninguno') return 0;
    if (r === 'empate') return torneo.puntos_empatar;
    if (r === lado) return torneo.puntos_ganar;
    return p.incomparecencia === lado ? 0 : torneo.puntos_perder;
  };
  // Puntaje disciplinario de este partido (fair play): amarilla o técnica 1, roja o descalificante 3.
  const disciplinario = (equipoId) => eventos.filter((ev) => ev.equipoId === equipoId)
    .reduce((s, ev) => s + (ev.tipo === 'amarilla' || ev.tipo === 'tecnica' ? 1 : ev.tipo === 'roja' || ev.tipo === 'descalificante' ? 3 : 0), 0);
  const novedades = eventos.filter((ev) => ['amarilla', 'roja', 'tecnica', 'descalificante', 'lesion', 'conducta', 'barras', 'nota'].includes(ev.tipo) || (ev.tipo === 'fin' && ev.decision));
  const barras = eventos.filter((ev) => ev.tipo === 'barras');
  // Estadísticas por equipo y tiempo (solo si alguien las llevó). Cada gol cuenta como remate al arco.
  const FILAS_EST = torneo.disciplina === 'basquet'
    ? [['Rebotes', (ev) => ev.tipo === 'est_rebote'], ['Robos', (ev) => ev.tipo === 'est_robo']]
    : [['Remates al arco', (ev) => ev.tipo === 'est_arco' || (ev.tipo === 'gol' && ev.detalle !== 'autogol')], ['Remates afuera', (ev) => ev.tipo === 'est_fuera'],
      ['Tiros de esquina', (ev) => ev.tipo === 'est_esquina'], ['Faltas', (ev) => ev.tipo === 'est_falta'], ['Atajadas', (ev) => ev.tipo === 'est_atajada']];
  const validos = eventos.filter((ev) => !ev.duplicadoDe);
  const cuenta = (prueba, equipoId, periodo) => validos.filter((ev) => ev.equipoId === equipoId && prueba(ev) && (periodo == null || (ev.periodo || 1) === periodo)).length;
  const estadisticas = validos.some((ev) => String(ev.tipo).startsWith('est_'))
    ? FILAS_EST.map(([titulo, prueba]) => ({
      titulo,
      local: [...Array.from({ length: periodos }, (_, i) => cuenta(prueba, p.local_id, i + 1)), cuenta(prueba, p.local_id, null)],
      visita: [...Array.from({ length: periodos }, (_, i) => cuenta(prueba, p.visita_id, i + 1)), cuenta(prueba, p.visita_id, null)],
    }))
    : [];
  return {
    p, torneo, d, estado, eventos, novedades, arbitro, vocal, sanciones, fp, estadisticas,
    nominas: { local: nominaLocal, visita: nominaVisita },
    marcador: {
      periodos, regulares: torneo.periodos,
      local: porPeriodo(p.local_id), visita: porPeriodo(p.visita_id),
      puntosLocal: puntosDe('local'), puntosVisita: puntosDe('visita'),
      ganador: r === 'local' ? p.local_nombre : r === 'visita' ? p.visita_nombre : r === 'empate' ? 'Empate' : r === 'ninguno' ? 'Ninguno' : '',
      disciplinaLocal: disciplinario(p.local_id), disciplinaVisita: disciplinario(p.visita_id),
      lesionesLocal: eventos.filter((ev) => ev.tipo === 'lesion' && ev.equipoId === p.local_id).length,
      lesionesVisita: eventos.filter((ev) => ev.tipo === 'lesion' && ev.equipoId === p.visita_id).length,
    },
    barras: { nivel: barras.reduce((m, ev) => Math.max(m, ev.valor), 0), detalle: barras.map((ev) => ev.detalle).filter(Boolean).join(' · ') },
    firmas: new Map(firmas.map((f) => [f.rol, f])),
    sinJugador: eventos.filter((ev) => ['amarilla', 'roja', 'descalificante', 'tecnica'].includes(ev.tipo) && !ev.jugadorId).length,
    golesSinJugador: eventos.filter((ev) => ev.tipo === 'gol' && !ev.jugadorId && !ev.duplicadoDe).length,
    duplicados: eventos.filter((ev) => ev.duplicadoDe).length,
  };
}
