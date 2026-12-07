// Base de datos D1 "lev-laliga". Las tablas se crean solas la primera vez.

const ESQUEMA = [
  `CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    nombre TEXT,
    foto TEXT,
    rol TEXT NOT NULL DEFAULT 'ninguno',
    estado TEXT NOT NULL DEFAULT 'pendiente',
    creado TEXT NOT NULL,
    ultimo_acceso TEXT
  )`,
  // Un torneo = una disciplina en un nivel (p. ej. "Fútbol · Básica Superior").
  `CREATE TABLE IF NOT EXISTS torneos (
    id INTEGER PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    nombre TEXT NOT NULL,
    disciplina TEXT NOT NULL DEFAULT 'futbol',
    nivel TEXT NOT NULL DEFAULT '',
    temporada TEXT NOT NULL DEFAULT '',
    periodos INTEGER NOT NULL DEFAULT 2,
    minutos_periodo INTEGER NOT NULL DEFAULT 20,
    puntos_ganar INTEGER NOT NULL DEFAULT 3,
    puntos_empatar INTEGER NOT NULL DEFAULT 1,
    puntos_perder INTEGER NOT NULL DEFAULT 0,
    clasifican INTEGER NOT NULL DEFAULT 4,
    amarillas_suspension INTEGER NOT NULL DEFAULT 3,
    reglamento TEXT,
    orden INTEGER NOT NULL DEFAULT 0,
    visible INTEGER NOT NULL DEFAULT 1,
    creado TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS equipos (
    id INTEGER PRIMARY KEY,
    torneo_id INTEGER NOT NULL REFERENCES torneos(id) ON DELETE CASCADE,
    nombre TEXT NOT NULL,
    sigla TEXT NOT NULL,
    color TEXT NOT NULL DEFAULT 'morado',
    tutor TEXT,
    descripcion TEXT,
    creado TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS equipos_torneo ON equipos (torneo_id)`,
  `CREATE TABLE IF NOT EXISTS jugadores (
    id INTEGER PRIMARY KEY,
    equipo_id INTEGER NOT NULL REFERENCES equipos(id) ON DELETE CASCADE,
    nombre TEXT NOT NULL,
    dorsal INTEGER,
    posicion TEXT,
    capitan INTEGER NOT NULL DEFAULT 0,
    activo INTEGER NOT NULL DEFAULT 1
  )`,
  `CREATE INDEX IF NOT EXISTS jugadores_equipo ON jugadores (equipo_id)`,
  // fecha: hora local de Ecuador "2026-11-26T13:30".
  // Reloj: reloj_base = segundos acumulados; reloj_inicio = ms (epoch) desde que corre, o NULL si está pausado.
  `CREATE TABLE IF NOT EXISTS partidos (
    id INTEGER PRIMARY KEY,
    torneo_id INTEGER NOT NULL REFERENCES torneos(id) ON DELETE CASCADE,
    fase TEXT NOT NULL DEFAULT 'grupos',
    jornada INTEGER,
    fecha TEXT,
    lugar TEXT,
    local_id INTEGER REFERENCES equipos(id) ON DELETE CASCADE,
    visita_id INTEGER REFERENCES equipos(id) ON DELETE CASCADE,
    arbitro_email TEXT,
    estado TEXT NOT NULL DEFAULT 'programado',
    goles_local INTEGER NOT NULL DEFAULT 0,
    goles_visita INTEGER NOT NULL DEFAULT 0,
    periodo INTEGER NOT NULL DEFAULT 0,
    reloj_base INTEGER NOT NULL DEFAULT 0,
    reloj_inicio INTEGER,
    nota TEXT,
    actualizado TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS partidos_torneo ON partidos (torneo_id, fecha)`,
  `CREATE INDEX IF NOT EXISTS partidos_estado ON partidos (estado)`,
  // tipo: gol, amarilla, roja, cambio, inicio, entretiempo, reanuda, fin, nota
  `CREATE TABLE IF NOT EXISTS eventos (
    id INTEGER PRIMARY KEY,
    partido_id INTEGER NOT NULL REFERENCES partidos(id) ON DELETE CASCADE,
    tipo TEXT NOT NULL,
    equipo_id INTEGER,
    jugador_id INTEGER,
    jugador2_id INTEGER,
    valor INTEGER NOT NULL DEFAULT 1,
    minuto INTEGER,
    periodo INTEGER,
    detalle TEXT,
    anulado INTEGER NOT NULL DEFAULT 0,
    cliente_id TEXT UNIQUE,
    autor TEXT,
    creado TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS eventos_partido ON eventos (partido_id)`,
  // Cursos y alumnos del colegio (se importan desde el panel; no se guardan correos).
  `CREATE TABLE IF NOT EXISTS cursos (
    id INTEGER PRIMARY KEY,
    nivel TEXT NOT NULL,
    nombre TEXT NOT NULL,
    clave TEXT NOT NULL UNIQUE,
    orden INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS alumnos (
    id INTEGER PRIMARY KEY,
    curso_id INTEGER NOT NULL REFERENCES cursos(id) ON DELETE CASCADE,
    nombre_completo TEXT NOT NULL,
    nombre TEXT NOT NULL,
    activo INTEGER NOT NULL DEFAULT 1,
    UNIQUE (curso_id, nombre_completo)
  )`,
  `CREATE INDEX IF NOT EXISTS alumnos_curso ON alumnos (curso_id)`,
  // Días de juego: el N.º de la planificación y la fecha real (se asigna en el panel).
  `CREATE TABLE IF NOT EXISTS dias_juego (
    numero INTEGER PRIMARY KEY,
    fecha TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS ajustes (
    clave TEXT PRIMARY KEY,
    valor TEXT
  )`,
  // Reglamento 2026-2027: suspensiones preventivas (Arts. 26 y 36) que el Comité confirma o levanta.
  `CREATE TABLE IF NOT EXISTS sanciones (
    id INTEGER PRIMARY KEY,
    torneo_id INTEGER NOT NULL,
    equipo_id INTEGER NOT NULL,
    jugador_id INTEGER NOT NULL,
    partido_id INTEGER NOT NULL,
    motivo TEXT NOT NULL,
    minuto INTEGER,
    estado TEXT NOT NULL DEFAULT 'preventiva',
    partidos INTEGER NOT NULL DEFAULT 1,
    nota TEXT,
    resuelto_por TEXT,
    resuelto TEXT,
    creado TEXT NOT NULL,
    UNIQUE (partido_id, jugador_id)
  )`,
  // Nómina verificada por el vocal para un partido (hasta 10 por equipo, con camiseta).
  `CREATE TABLE IF NOT EXISTS nominas (
    partido_id INTEGER NOT NULL,
    equipo_id INTEGER NOT NULL,
    jugador_id INTEGER NOT NULL,
    camiseta INTEGER,
    PRIMARY KEY (partido_id, jugador_id)
  )`,
  // Firmas de la hoja de vocalía: trazo (atributo "d" de un SVG) o constancia de que no firmó.
  `CREATE TABLE IF NOT EXISTS firmas (
    partido_id INTEGER NOT NULL,
    rol TEXT NOT NULL,
    nombre TEXT,
    trazo TEXT,
    estado TEXT NOT NULL,
    fecha TEXT NOT NULL,
    PRIMARY KEY (partido_id, rol)
  )`,
  // Reclamos de los tutores (Art. 38) y resoluciones del Comité.
  `CREATE TABLE IF NOT EXISTS reclamos (
    id INTEGER PRIMARY KEY,
    partido_id INTEGER NOT NULL,
    equipo_id INTEGER,
    presentado_por TEXT,
    motivo TEXT NOT NULL,
    estado TEXT NOT NULL DEFAULT 'pendiente',
    resolucion TEXT,
    resuelto_por TEXT,
    creado TEXT NOT NULL,
    resuelto TEXT
  )`,
  // Publicaciones por paralelo ya enviadas, con la huella de los datos que tenían.
  `CREATE TABLE IF NOT EXISTS publicaciones (
    curso_id INTEGER NOT NULL,
    clave TEXT NOT NULL,
    formato TEXT NOT NULL,
    huella TEXT NOT NULL,
    por TEXT,
    fecha TEXT NOT NULL,
    PRIMARY KEY (curso_id, clave, formato)
  )`,
  `CREATE TABLE IF NOT EXISTS historial (
    id INTEGER PRIMARY KEY,
    usuario TEXT,
    accion TEXT NOT NULL,
    fecha TEXT NOT NULL
  )`,
];

// Columnas agregadas después de la primera versión: se crean solas si faltan.
const COLUMNAS = {
  torneos: {
    competencia: "TEXT NOT NULL DEFAULT ''",
    rama: "TEXT NOT NULL DEFAULT 'mixto'",
    desempate: "TEXT NOT NULL DEFAULT 'ganados'",
  },
  equipos: {
    grupo: 'TEXT',
    exhibicion: 'INTEGER NOT NULL DEFAULT 0',
    desempate: 'INTEGER NOT NULL DEFAULT 0',
    curso_id: 'INTEGER',
    sorteo: 'INTEGER NOT NULL DEFAULT 0',
  },
  jugadores: {
    alumno_id: 'INTEGER',
    convocado: 'INTEGER NOT NULL DEFAULT 1',
  },
  partidos: {
    dia: 'INTEGER',
    // Partido pospuesto: motivo (mientras no tenga nueva fecha) y la fecha que tenía antes.
    pospuesto: 'TEXT',
    antes: 'TEXT',
    hora: 'TEXT',
    llave: 'TEXT',
    codigo_local: 'TEXT',
    codigo_visita: 'TEXT',
    etiqueta_local: 'TEXT',
    etiqueta_visita: 'TEXT',
    ganador: 'TEXT',
    marcador: 'INTEGER NOT NULL DEFAULT 1',
    // Vocalía (reglamento 2026-2027)
    vocal_email: 'TEXT',
    verificado: 'INTEGER NOT NULL DEFAULT 0',
    tutor_local: 'TEXT',
    tutor_visita: 'TEXT',
    tutor_local_nombre: 'TEXT',
    tutor_visita_nombre: 'TEXT',
    uniforme: 'INTEGER NOT NULL DEFAULT 0',
    incomparecencia: 'TEXT',
    hoja_estado: "TEXT NOT NULL DEFAULT 'abierta'",
    hoja_cerrada: 'TEXT',
    observaciones: 'TEXT',
    penales_local: 'INTEGER',
    penales_visita: 'INTEGER',
    inicio_real: 'TEXT',
    fin_real: 'TEXT',
    motivo_suspension: 'TEXT',
    fecha_confirmada: 'INTEGER NOT NULL DEFAULT 0',
  },
  // Programación por semana: el editor programa (por confirmar) y el Comité confirma.
  dias_juego: {
    confirmada: 'INTEGER NOT NULL DEFAULT 0',
    confirmada_por: 'TEXT',
    confirmada_en: 'TEXT',
  },
  eventos: {
    decision: 'TEXT',
    duplicado_de: 'INTEGER',
    momento: 'INTEGER',
  },
};

async function migrar(db) {
  const sentencias = [];
  for (const [tabla, columnas] of Object.entries(COLUMNAS)) {
    const existentes = new Set(((await db.prepare(`PRAGMA table_info(${tabla})`).all()).results || []).map((c) => c.name));
    for (const [col, tipo] of Object.entries(columnas)) {
      if (!existentes.has(col)) sentencias.push(db.prepare(`ALTER TABLE ${tabla} ADD COLUMN ${col} ${tipo}`));
    }
  }
  if (sentencias.length) await db.batch(sentencias);
  await db.batch([
    db.prepare('CREATE INDEX IF NOT EXISTS partidos_dia ON partidos (dia)'),
    db.prepare('CREATE INDEX IF NOT EXISTS jugadores_alumno ON jugadores (alumno_id)'),
    db.prepare('CREATE INDEX IF NOT EXISTS sanciones_torneo ON sanciones (torneo_id, estado)'),
    db.prepare('CREATE INDEX IF NOT EXISTS partidos_vocal ON partidos (vocal_email)'),
    // Para no recorrer tablas enteras en cada visita (D1 cobra por fila leída).
    db.prepare('CREATE INDEX IF NOT EXISTS partidos_local ON partidos (local_id)'),
    db.prepare('CREATE INDEX IF NOT EXISTS partidos_visita ON partidos (visita_id)'),
    db.prepare('CREATE INDEX IF NOT EXISTS eventos_equipo ON eventos (equipo_id, tipo)'),
    db.prepare('CREATE INDEX IF NOT EXISTS eventos_jugador ON eventos (jugador_id)'),
    db.prepare('CREATE INDEX IF NOT EXISTS nominas_jugador ON nominas (jugador_id)'),
    db.prepare('CREATE INDEX IF NOT EXISTS equipos_curso ON equipos (curso_id)'),
  ]);
  // Una sola vez: ajustes del reglamento 2026-2027 en los torneos ya cargados
  // (básquet a 2 tiempos de 10 min, Art. 28; sin suspensión por amarillas acumuladas, Art. 26).
  const colores = await db.prepare("SELECT valor FROM ajustes WHERE clave = 'colores_paralelo'").first();
  if (!colores) {
    await db.batch([db.prepare(SQL_COLORES_PARALELO), db.prepare("INSERT INTO ajustes (clave, valor) VALUES ('colores_paralelo', '1') ON CONFLICT (clave) DO NOTHING")]);
  }
  // Una vez: los días ya jugados o pasados quedan confirmados; los futuros, por confirmar (los aprueba el Comité).
  const semanas = await db.prepare("SELECT valor FROM ajustes WHERE clave = 'semanas_confirmacion'").first();
  if (!semanas) {
    await db.batch([
      db.prepare(`UPDATE dias_juego SET confirmada = 1 WHERE fecha IS NOT NULL AND (fecha < date('now', '-5 hours')
        OR numero IN (SELECT dia FROM partidos WHERE estado IN ('finalizado','en_vivo','entretiempo')))`),
      db.prepare('UPDATE partidos SET fecha_confirmada = COALESCE((SELECT d.confirmada FROM dias_juego d WHERE d.numero = partidos.dia), 0)'),
      db.prepare("INSERT INTO ajustes (clave, valor) VALUES ('semanas_confirmacion', '1') ON CONFLICT (clave) DO NOTHING"),
    ]);
  }
  const grado = await db.prepare("SELECT valor FROM ajustes WHERE clave = 'nombres_grado'").first();
  if (!grado) {
    await nombresConGrado(db);
    await db.prepare("INSERT INTO ajustes (clave, valor) VALUES ('nombres_grado', '1') ON CONFLICT (clave) DO NOTHING").run();
  }
  const hecho = await db.prepare("SELECT valor FROM ajustes WHERE clave = 'reglamento_2026'").first();
  if (!hecho) {
    await db.batch([
      db.prepare("UPDATE torneos SET periodos = 2, minutos_periodo = 10 WHERE disciplina = 'basquet' AND periodos = 4"),
      db.prepare('UPDATE torneos SET amarillas_suspension = 0'),
      db.prepare("INSERT INTO ajustes (clave, valor) VALUES ('reglamento_2026', '1') ON CONFLICT (clave) DO NOTHING"),
    ]);
  }
}

// Nombre de cada equipo con su grado: «3RO BGU VANGUARDISTAS», «2DO EGB AMABLES».
// Toma el grado del curso enlazado; si el nombre ya lo trae, no lo repite.
export async function nombresConGrado(db) {
  const { results } = await db.prepare(`SELECT q.id, q.nombre, c.nivel FROM equipos q JOIN cursos c ON c.id = q.curso_id
    WHERE q.exhibicion = 0 AND c.nivel IS NOT NULL AND c.nivel <> ''`).all();
  const sentencias = [];
  for (const q of results || []) {
    const grado = String(q.nivel).trim().toLocaleUpperCase('es');
    let base = String(q.nombre).trim().toLocaleUpperCase('es');
    if (base.startsWith(grado + ' ')) base = base.slice(grado.length + 1).trim();
    const nombre = `${grado} ${base}`;
    if (nombre !== q.nombre) sentencias.push(db.prepare('UPDATE equipos SET nombre = ? WHERE id = ?').bind(nombre, q.id));
  }
  for (let i = 0; i < sentencias.length; i += 80) await db.batch(sentencias.slice(i, i + 80));
  return sentencias.length;
}

// Color de cada paralelo: el mismo en todas sus competencias, distinto dentro de su nivel
// (todo Bachillerato cuenta como un solo nivel). Se usa en su escudo.
const GRUPO_CURSO = "CASE WHEN nivel LIKE '%BGU%' OR nivel LIKE '%achiller%' THEN 'BGU' ELSE nivel END";
export const SQL_COLORES_PARALELO = `UPDATE equipos SET color = CASE (
    (SELECT COUNT(*) FROM cursos c, cursos c2 WHERE c.id = equipos.curso_id
      AND (${GRUPO_CURSO.replaceAll('nivel', 'c2.nivel')}) = (${GRUPO_CURSO.replaceAll('nivel', 'c.nivel')}) AND c2.id < c.id) % 9)
    WHEN 0 THEN 'turquesa' WHEN 1 THEN 'morado' WHEN 2 THEN 'naranja' WHEN 3 THEN 'azul' WHEN 4 THEN 'rojo'
    WHEN 5 THEN 'verde' WHEN 6 THEN 'rosa' WHEN 7 THEN 'celeste' ELSE 'dorado' END
  WHERE curso_id IS NOT NULL AND exhibicion = 0`;

let listo = null;

// Versión del esquema: cambia sola si cambian las tablas, las columnas o la migración.
function huellaTexto(t) { let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
const VERSION_ESQUEMA = huellaTexto(ESQUEMA.join('\n') + JSON.stringify(COLUMNAS) + migrar.toString());

// Cada copia nueva del Worker revisa el esquema UNA vez con una sola lectura. Solo si la versión
// guardada no coincide corre las tablas y la migración (antes lo hacía cada copia: con mucho tráfico,
// muchas a la vez, y D1 a veces respondía con error y la página fallaba).
// Si la revisión falla por algo pasajero, la página sigue igual (el esquema ya está) y se reintenta luego.
export function asegurarEsquema(db) {
  if (!listo) {
    listo = (async () => {
      let guardada = null;
      try { guardada = (await db.prepare("SELECT valor FROM ajustes WHERE clave = 'esquema_version'").first())?.valor ?? null; } catch { /* base nueva: aún no hay tabla */ }
      if (guardada === VERSION_ESQUEMA) return;
      await db.batch(ESQUEMA.map((sql) => db.prepare(sql)));
      await migrar(db);
      await db.prepare("INSERT INTO ajustes (clave, valor) VALUES ('esquema_version', ?) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor")
        .bind(VERSION_ESQUEMA).run();
    })().catch((e) => {
      listo = null; // se reintenta en la próxima visita
      console.error('Revisión del esquema:', e?.message || String(e));
    });
  }
  return listo;
}

export async function uno(db, sql, ...params) {
  return db.prepare(sql).bind(...params).first();
}

export async function todos(db, sql, ...params) {
  const r = await db.prepare(sql).bind(...params).all();
  return r.results || [];
}

export async function ejecutar(db, sql, ...params) {
  return db.prepare(sql).bind(...params).run();
}

export async function anotar(db, usuario, accion) {
  await ejecutar(db, 'INSERT INTO historial (usuario, accion, fecha) VALUES (?, ?, ?)', usuario || null, accion, new Date().toISOString());
}

export async function ajuste(db, clave, porDefecto = null) {
  const r = await uno(db, 'SELECT valor FROM ajustes WHERE clave = ?', clave);
  return r ? r.valor : porDefecto;
}

export async function guardarAjuste(db, clave, valor) {
  await ejecutar(db, 'INSERT INTO ajustes (clave, valor) VALUES (?, ?) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor', clave, valor);
}

// Ejecuta muchas sentencias en tandas (D1 acepta lotes, pero conviene no hacerlos gigantes).
export async function enTandas(db, sentencias, tam = 80) {
  for (let i = 0; i < sentencias.length; i += tam) await db.batch(sentencias.slice(i, i + tam));
}
