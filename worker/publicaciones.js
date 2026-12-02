// Publicaciones por paralelo: un post del día (con su fecha) y una historia con la semana.
// Las imágenes no se guardan: el navegador las dibuja con los datos actuales del calendario.
// Al marcar una como enviada se guarda una "huella" de sus datos; si después cambia la fecha,
// la hora, la cancha o el rival, el panel avisa que hay que reenviarla.
import { todos, ejecutar, anotar } from './db.js';
import { html, json, error, entero, ahoraISO, hoyEcuador, sumarDias } from './util.js';
import { formaEscudo, cintaNivel, COLOR_HEX } from './vistas/logo.js';
import { qrRuta } from './qr.js';
import { vistaPublicaciones } from './vistas/publicaciones.js';
import { llevaVocal } from './reglamento.js';

// La fecha y la confirmación salen del partido y, si faltan, del día de juego (por si el
// partido todavía no recibió la copia de aplicarFechas).
const SELECT = `SELECT p.id, p.dia, p.hora, COALESCE(p.fecha, dd.fecha) AS fecha, p.lugar, p.fase, p.estado, p.local_id, p.visita_id,
    COALESCE(p.fecha_confirmada, 0) OR COALESCE(dd.confirmada, 0) AS confirmada,
    t.disciplina, t.rama, t.competencia, t.nivel,
    l.nombre AS l_nombre, l.sigla AS l_sigla, l.color AS l_color, l.curso_id AS l_curso, l.exhibicion AS l_exh,
    v.nombre AS v_nombre, v.sigla AS v_sigla, v.color AS v_color, v.curso_id AS v_curso, v.exhibicion AS v_exh
  FROM partidos p JOIN torneos t ON t.id = p.torneo_id
  JOIN equipos l ON l.id = p.local_id JOIN equipos v ON v.id = p.visita_id
  LEFT JOIN dias_juego dd ON dd.numero = p.dia`;

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

// "lunes 1 de diciembre"
export function fechaLarga(dia) {
  if (!dia) return '';
  const d = new Date(dia.slice(0, 10) + 'T12:00:00Z');
  return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`;
}

function lunesDe(dia) {
  const d = new Date(dia + 'T12:00:00Z');
  return sumarDias(dia, -((d.getUTCDay() + 6) % 7));
}

// Huella corta (FNV-1a) de los datos que se ven en la imagen.
function huella(texto) {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36);
}

const equipoDe = (p, lado) => ({
  nombre: p[`${lado}_nombre`], sigla: p[`${lado}_sigla`], hex: COLOR_HEX[p[`${lado}_color`]] || COLOR_HEX.morado,
  forma: formaEscudo(p.nivel), cinta: cintaNivel(p.nivel),
});

function partidoPara(p, lado, origen) {
  const rival = lado === 'l' ? 'v' : 'l';
  const fecha = p.fecha ? p.fecha.slice(0, 10) : null;
  return {
    id: p.id, dia: p.dia, fecha, fechaTexto: fechaLarga(fecha), hora: p.hora || (p.fecha || '').slice(11, 16) || '',
    porConfirmar: p.estado === 'programado' && !p.confirmada,
    cancha: p.lugar || '', disciplina: p.disciplina, rama: p.rama, competencia: p.competencia,
    rival: equipoDe(p, rival), url: `${origen}/partido/${p.id}/`, fase: p.fase,
  };
}

// Fondo del post por nivel (grado del curso), para que cada nivel se distinga en el chat:
// brillo = color del resplandor; base = fondo oscuro, que mantiene legible el texto blanco y dorado.
export const FONDOS_NIVEL = {
  '2do EGB': { nombre: 'Rojo', brillo: '#a3182e', base: '#1c0910' },
  '3ro EGB': { nombre: 'Naranja', brillo: '#b04a0c', base: '#1d0e06' },
  '4to EGB': { nombre: 'Mostaza', brillo: '#8c6a06', base: '#171005' },
  '5to EGB': { nombre: 'Lima', brillo: '#4f7d0e', base: '#0e1506' },
  '6to EGB': { nombre: 'Verde', brillo: '#0f7a4c', base: '#06150e' },
  '7mo EGB': { nombre: 'Turquesa', brillo: '#0b7479', base: '#051415' },
  '8vo EGB': { nombre: 'Celeste', brillo: '#1665a8', base: '#06111d' },
  '9no EGB': { nombre: 'Azul', brillo: '#2443b0', base: '#080c22' },
  '10mo EGB': { nombre: 'Índigo', brillo: '#3b1d8f', base: '#120b24' },
  '1ro BGU': { nombre: 'Violeta', brillo: '#7420a0', base: '#160a21' },
  '2do BGU': { nombre: 'Magenta', brillo: '#a01c78', base: '#1d0817' },
  '3ro BGU': { nombre: 'Grafito', brillo: '#55607a', base: '#0f1219' },
};
const FONDO_BASE = { brillo: '#3b1d8f', base: '#120b24' };
export function fondoNivel(nivel) {
  const clave = Object.keys(FONDOS_NIVEL).find((k) => k.toLowerCase() === String(nivel || '').trim().toLowerCase());
  return clave ? FONDOS_NIVEL[clave] : FONDO_BASE;
}

export async function rutaPublicaciones(request, env, url, yo) {
  const db = env.DB;
  // Los enlaces y QR de las publicaciones siempre apuntan al sitio oficial, aunque el panel
  // se abra desde otra dirección (pruebas, workers.dev). SITIO_URL permite cambiarlo.
  const origen = String(env.SITIO_URL || 'https://laliga.lev.edu.ec').replace(/\/+$/, '');
  if (request.method === 'POST') {
    let d;
    try { d = await request.json(); } catch { return error('Datos no válidos.'); }
    const curso = entero(d.curso, 1, 1e9);
    const clave = /^(dia|semana):[\w-]{1,20}$/.test(d.clave || '') ? d.clave : null;
    // En el post del día se guarda por partido (curso = id del partido, formato «partido»).
    const formato = ['historia', 'partido', 'arbitros'].includes(d.formato) ? d.formato : 'post';
    if (!curso || !clave || typeof d.huella !== 'string') return error('Datos no válidos.');
    await ejecutar(db, `INSERT INTO publicaciones (curso_id, clave, formato, huella, por, fecha) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT (curso_id, clave, formato) DO UPDATE SET huella = excluded.huella, por = excluded.por, fecha = excluded.fecha`,
      curso, clave, formato, d.huella.slice(0, 20), yo.email, ahoraISO());
    return json({ ok: true });
  }

  const dias = await todos(db, 'SELECT d.numero, d.fecha FROM dias_juego d WHERE EXISTS (SELECT 1 FROM partidos p WHERE p.dia = d.numero) ORDER BY d.numero');
  if (!dias.length) return html(vistaPublicaciones({ yo, dias, dia: null, modo: 'dia', items: [] }));
  const hoy = hoyEcuador();
  const pedido = entero(url.searchParams.get('dia'), 1, 999);
  const dia = dias.find((x) => x.numero === pedido) || dias.find((x) => x.fecha && x.fecha >= hoy) || dias.find((x) => !x.fecha) || dias[0];
  const modo = ['semana', 'arbitros'].includes(url.searchParams.get('modo')) ? url.searchParams.get('modo') : 'dia';
  if (modo === 'arbitros') return html(vistaPublicaciones(await postArbitros(db, { yo, dias, dia, hoy, origen })));

  // Partidos que entran: los del día, o los de la semana (lunes a domingo) de ese día.
  let partidos;
  let clave;
  let rango = null;
  if (modo === 'dia') {
    partidos = await todos(db, `${SELECT} WHERE p.dia = ? ORDER BY p.hora, p.id`, dia.numero);
    clave = `dia:${dia.numero}`;
  } else if (dia.fecha) {
    const lunes = lunesDe(dia.fecha);
    rango = [lunes, sumarDias(lunes, 4)];
    partidos = await todos(db, `${SELECT} JOIN dias_juego dj ON dj.numero = p.dia WHERE dj.fecha BETWEEN ? AND ? ORDER BY dj.fecha, p.hora, p.id`, lunes, sumarDias(lunes, 6));
    clave = `semana:${lunes}`;
  } else {
    // Sin fechas todavía: los 5 días de juego desde el elegido.
    partidos = await todos(db, `${SELECT} WHERE p.dia BETWEEN ? AND ? ORDER BY p.dia, p.hora, p.id`, dia.numero, dia.numero + 4);
    clave = `semana:d${dia.numero}`;
  }

  if (modo === 'dia') return html(vistaPublicaciones(await postsPorPartido(db, { yo, dias, dia, clave, partidos, hoy, origen })));

  // Historia de la semana: agrupar por paralelo (curso). Los equipos de profes no tienen curso: no llevan historia.
  const porCurso = new Map();
  for (const p of partidos) {
    for (const lado of ['l', 'v']) {
      const curso = p[`${lado}_curso`];
      if (!curso || p[`${lado}_exh`]) continue;
      if (!porCurso.has(curso)) porCurso.set(curso, { curso, equipo: equipoDe(p, lado), partidos: [] });
      porCurso.get(curso).partidos.push(partidoPara(p, lado, origen));
    }
  }
  const cursos = porCurso.size ? await todos(db, `SELECT id, nivel, nombre FROM cursos WHERE id IN (${[...porCurso.keys()].join(',')})`) : [];
  const nombreCurso = new Map(cursos.map((c) => [c.id, c]));
  const formato = modo === 'dia' ? 'post' : 'historia';
  const enviados = new Map((await todos(db, 'SELECT curso_id, huella, fecha FROM publicaciones WHERE clave = ? AND formato = ?', clave, formato))
    .map((x) => [x.curso_id, x]));
  const qrs = new Map();
  const qrDe = (texto) => { if (!qrs.has(texto)) qrs.set(texto, qrRuta(texto)); return qrs.get(texto); };

  const items = [...porCurso.values()].map((it) => {
    const c = nombreCurso.get(it.curso);
    // Si la fecha pasa de «por confirmar» a confirmada, la huella cambia y aparece «Cambió: reenviar».
    const datos = it.partidos.map((x) => [x.id, x.fecha, x.hora, x.cancha, x.rival.nombre, x.competencia, x.porConfirmar ? 'pc' : ''].join('|')).join(';');
    const h = huella(datos);
    const env = enviados.get(it.curso);
    const cursoTexto = conGrado(it.equipo.nombre, c?.nivel);
    return {
      ...it,
      titulo: [cursoTexto, it.equipo.nombre].filter(Boolean).join(' '),
      // Si el nombre del equipo ya trae el grado («3RO EGB CREATIVOS»), no se repite.
      cursoTexto,
      partidos: it.partidos.map((x) => ({ ...x, qr: modo === 'dia' ? qrDe(x.url) : null })),
      fondo: fondoNivel(c?.nivel),
      huella: h,
      estado: !env ? 'nuevo' : env.huella === h ? 'enviado' : 'cambio',
    };
  }).sort((a, b) => (a.partidos[0].hora || '').localeCompare(b.partidos[0].hora || '') || a.cursoTexto.localeCompare(b.cursoTexto, 'es'));

  return html(vistaPublicaciones({
    yo, dias, dia, modo, clave, formato, rango, items, hoy,
    qrSitio: qrDe(`${origen}/`),
    semanaTexto: rango ? `${fechaLarga(rango[0])} al ${fechaLarga(rango[1])}` : modo === 'semana' ? `días de juego ${dia.numero} al ${dia.numero + 4}` : '',
  }));
}

// Si el nombre del equipo ya trae el grado («3RO EGB CREATIVOS»), no se repite.
function conGrado(nombre, nivel) {
  if (!nivel) return '';
  return String(nombre).toLocaleUpperCase('es').startsWith(String(nivel).toLocaleUpperCase('es') + ' ') ? '' : nivel;
}

// Post del día: UNO por partido, con los dos equipos frente a frente. La misma imagen y el mismo
// mensaje sirven para el chat de los dos cursos.
async function postsPorPartido(db, { yo, dias, dia, clave, partidos, hoy, origen }) {
  const ids = [...new Set(partidos.flatMap((p) => [p.l_curso, p.v_curso]).filter(Boolean))];
  const cursos = new Map((ids.length ? await todos(db, `SELECT id, nivel FROM cursos WHERE id IN (${ids.join(',')})`) : []).map((c) => [c.id, c]));
  const formato = 'partido';
  const enviados = new Map((await todos(db, 'SELECT curso_id, huella FROM publicaciones WHERE clave = ? AND formato = ?', clave, formato))
    .map((x) => [x.curso_id, x]));
  const qrs = new Map();
  const qrDe = (texto) => { if (!qrs.has(texto)) qrs.set(texto, qrRuta(texto)); return qrs.get(texto); };
  const lado = (p, l) => {
    const eq = equipoDe(p, l);
    const nivel = p[`${l}_exh`] ? null : cursos.get(p[`${l}_curso`])?.nivel;
    const cursoTexto = conGrado(eq.nombre, nivel);
    return { ...eq, cursoTexto, completo: [cursoTexto, eq.nombre].filter(Boolean).join(' '), nivel };
  };
  const items = partidos.map((p) => {
    const local = lado(p, 'l');
    const visita = lado(p, 'v');
    const x = partidoPara(p, 'l', origen);
    const datos = [p.id, x.fecha, x.hora, x.cancha, local.nombre, visita.nombre, x.competencia, x.porConfirmar ? 'pc' : ''].join('|');
    const h = huella(datos);
    const env = enviados.get(p.id);
    return {
      curso: p.id, // clave del registro de enviado
      titulo: `${local.completo} vs ${visita.completo}`,
      local, visita, equipo: local,
      partidos: [{ ...x, qr: qrDe(x.url) }],
      fondo: fondoNivel(local.nivel || visita.nivel),
      huella: h,
      estado: !env ? 'nuevo' : env.huella === h ? 'enviado' : 'cambio',
    };
  });
  return { yo, dias, dia, modo: 'dia', clave, formato, rango: null, items, hoy, qrSitio: qrDe(`${origen}/`), semanaTexto: '' };
}

// Post para el personal: los partidos del día con «Árbitro:» y «Vocal:» (en rojo si falta).
async function postArbitros(db, { yo, dias, dia, hoy, origen }) {
  const clave = `dia:${dia.numero}`;
  const formato = 'arbitros';
  const [partidos, staff, pospuestos, env] = await Promise.all([
    todos(db, `${SELECT} WHERE p.dia = ? AND p.estado != 'finalizado' ORDER BY p.hora IS NULL, p.hora, p.lugar, p.id`, dia.numero),
    todos(db, `SELECT p.id, p.arbitro_email, p.vocal_email, ua.nombre AS arbitro_nombre, uv.nombre AS vocal_nombre
      FROM partidos p LEFT JOIN usuarios ua ON ua.email = p.arbitro_email LEFT JOIN usuarios uv ON uv.email = p.vocal_email WHERE p.dia = ?`, dia.numero),
    todos(db, `${SELECT.replace('p.estado,', 'p.estado, p.pospuesto,')} WHERE p.dia IS NULL AND p.pospuesto IS NOT NULL AND p.estado = 'programado' ORDER BY p.actualizado DESC LIMIT 6`),
    todos(db, 'SELECT curso_id, huella FROM publicaciones WHERE clave = ? AND formato = ?', clave, formato),
  ]);
  const ids = [...new Set([...partidos, ...pospuestos].flatMap((p) => [p.l_curso, p.v_curso]).filter(Boolean))];
  const cursos = new Map((ids.length ? await todos(db, `SELECT id, nivel FROM cursos WHERE id IN (${ids.join(',')})`) : []).map((c) => [c.id, c]));
  const nombreLado = (p, l) => {
    const nivel = p[`${l}_exh`] ? null : cursos.get(p[`${l}_curso`])?.nivel;
    return [conGrado(p[`${l}_nombre`], nivel), p[`${l}_nombre`]].filter(Boolean).join(' ');
  };
  const persona = (email, nombre) => (email ? (nombre || String(email).split('@')[0]) : null);
  const porId = new Map(staff.map((x) => [x.id, x]));
  const filas = partidos.map((p) => {
    const st = porId.get(p.id) || {};
    const x = partidoPara(p, 'l', origen);
    return {
      id: p.id, hora: x.hora, cancha: x.cancha, competencia: x.competencia, disciplina: p.disciplina, rama: p.rama,
      local: nombreLado(p, 'l'), visita: nombreLado(p, 'v'),
      arbitro: persona(st.arbitro_email, st.arbitro_nombre),
      vocal: persona(st.vocal_email, st.vocal_nombre),
      vocalOpcional: !llevaVocal(p),
    };
  });
  const faltanArb = filas.filter((f) => !f.arbitro).length;
  const faltanVoc = filas.filter((f) => !f.vocal && !f.vocalOpcional).length;
  const posp = pospuestos.map((p) => ({ titulo: `${nombreLado(p, 'l')} vs ${nombreLado(p, 'v')}`, motivo: p.pospuesto }));
  const items = [];
  if (filas.length) {
    const h = huella(JSON.stringify([dia.fecha, filas.map((f) => [f.id, f.hora, f.cancha, f.arbitro, f.vocal]), posp]));
    const e0 = env.find((x) => x.curso_id === dia.numero);
    const pc = partidos.some((p) => p.estado === 'programado' && !p.confirmada);
    items.push({
      curso: dia.numero,
      titulo: `Árbitros y vocales · Día ${dia.numero}`,
      arbitros: true,
      filas, pospuestos: posp, faltanArb, faltanVoc,
      partidos: [{ dia: dia.numero, fecha: dia.fecha, fechaTexto: fechaLarga(dia.fecha), porConfirmar: pc, disciplina: filas[0].disciplina, rama: filas[0].rama }],
      url: `${origen}/panel/`,
      huella: h,
      estado: !e0 ? 'nuevo' : e0.huella === h.slice(0, 20) || e0.huella === h ? 'enviado' : 'cambio',
    });
  }
  return { yo, dias, dia, modo: 'arbitros', clave, formato, rango: null, items, hoy, qrSitio: null, semanaTexto: '', faltanArb, faltanVoc };
}

export async function registrarEnvio(db, yo, texto) {
  await anotar(db, yo.email, texto);
}
