// Reglamento institucional de fútbol y básquet 2026-2027 (Unidad Educativa Lev Vygotsky).
// Aquí viven las reglas que el sitio aplica solo y el texto que se publica en /reglamento/.

// Categoría del Art. 3 según el nivel del torneo ("8vo de básica", "Bachillerato", ...).
export function categoriaNivel(nivel) {
  const t = String(nivel || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (/bach|bgu/.test(t)) return 'bachillerato';
  const m = t.match(/(\d+)/);
  if (m) {
    const n = Number(m[1]);
    if (n <= 1) return 'preescolar';
    if (n <= 4) return 'elemental';
    if (n <= 7) return 'media';
    return 'superior';
  }
  if (/inicial|prepa|preesc/.test(t)) return 'preescolar';
  return 'superior';
}

export const CATEGORIAS = {
  preescolar: 'Preescolar',
  elemental: 'Básica Elemental',
  media: 'Básica Media',
  superior: 'Básica Superior',
  bachillerato: 'Bachillerato',
};

// Vocal en el partido: Básica Superior (8vo a 10mo) y Bachillerato (decisión del Comité, 30-nov-2026).
export function llevaVocal(torneo) {
  const c = categoriaNivel(torneo?.nivel);
  return c === 'superior' || c === 'bachillerato';
}

// Arts. 20 y 28: jugadores en cancha, mínimo para iniciar o continuar, duración y balón.
export const EN_CANCHA = {
  futbol: {
    preescolar: { cancha: 5, minimo: 4, periodos: 2, minutos: 10, balon: 'N.º 3' },
    elemental: { cancha: 7, minimo: 5, periodos: 2, minutos: 12, balon: 'N.º 4' },
    media: { cancha: 7, minimo: 5, periodos: 2, minutos: 12, balon: 'N.º 4' },
    superior: { cancha: 6, minimo: 4, periodos: 2, minutos: 12, balon: 'N.º 4 o futsal' },
    bachillerato: { cancha: 6, minimo: 4, periodos: 2, minutos: 12, balon: 'N.º 4 o futsal' },
  },
  basquet: {
    preescolar: { cancha: 4, minimo: 3, periodos: 2, minutos: 8, balon: 'N.º 5' },
    elemental: { cancha: 5, minimo: 4, periodos: 2, minutos: 8, balon: 'N.º 5' },
    media: { cancha: 5, minimo: 4, periodos: 2, minutos: 10, balon: 'N.º 6' },
    superior: { cancha: 5, minimo: 4, periodos: 2, minutos: 10, balon: 'N.º 6 femenino / N.º 7 masculino' },
    bachillerato: { cancha: 5, minimo: 4, periodos: 2, minutos: 10, balon: 'N.º 6 femenino / N.º 7 masculino' },
  },
};

export function enCancha(torneo) {
  const d = torneo?.disciplina === 'basquet' ? 'basquet' : 'futbol';
  return EN_CANCHA[d][categoriaNivel(torneo?.nivel)];
}

export const MAX_NOMINA = 10; // Anexo 1: 10 filas por equipo
export const FALTAS_EXCLUSION = 5; // Art. 31
export const FALTAS_BONUS = 5; // Art. 31: desde la 5.ª falta colectiva por tiempo, 2 TL
export const DIFERENCIA_FINAL = 10; // Art. 24

// Arts. 21 y 29: marcador cuando un equipo no se presenta (o queda bajo el mínimo).
export function marcadorIncomparecencia(disciplina) {
  return disciplina === 'basquet' ? 20 : 3;
}

// Niveles de control de barras (Art. 35).
export const BARRAS = ['Sin novedad', 'Advertencia', 'Retiro o reubicación', 'Suspensión'];

// Firmas de la hoja de vocalía (Anexo 1).
export const FIRMAS = [
  ['vocal', 'Vocal'],
  ['arbitro', 'Árbitro'],
  ['tutor_local', 'Tutor equipo A'],
  ['tutor_visita', 'Tutor equipo B'],
  ['inspeccion', 'Inspección / organización'],
];

// Orden de la tabla (Arts. 25 y 33). Cada fila trae pts, dg, gf, fairplay, sorteo y las
// demás se calculan con los partidos entre los empatados (resultado directo).
// Devuelve las filas ordenadas; las que quedan iguales en todo llevan "empateCon".
export function ordenarTabla(filas, partidos, disciplinaTorneo, puntos) {
  const basquet = disciplinaTorneo === 'basquet';
  // Grupos iguales en el primer criterio: fútbol → pts, dg, gf; básquet → pts.
  const clave1 = (f) => (basquet ? `${f.pts}` : `${f.pts}|${f.dg}|${f.gf}`);
  const base = [...filas].sort((a, b) => b.pts - a.pts || (basquet ? 0 : b.dg - a.dg || b.gf - a.gf));
  const resultado = [];
  for (let i = 0; i < base.length;) {
    let j = i;
    while (j < base.length && clave1(base[j]) === clave1(base[i])) j++;
    const grupo = base.slice(i, j);
    if (grupo.length > 1) {
      const ids = new Set(grupo.map((f) => f.id));
      const directo = new Map(grupo.map((f) => [f.id, 0]));
      for (const p of partidos) {
        if (!ids.has(p.local_id) || !ids.has(p.visita_id)) continue;
        const r = p.resultado;
        if (r === 'local') directo.set(p.local_id, directo.get(p.local_id) + puntos.ganar);
        else if (r === 'visita') directo.set(p.visita_id, directo.get(p.visita_id) + puntos.ganar);
        else if (r === 'empate') {
          directo.set(p.local_id, directo.get(p.local_id) + puntos.empatar);
          directo.set(p.visita_id, directo.get(p.visita_id) + puntos.empatar);
        }
      }
      for (const f of grupo) f.directo = directo.get(f.id);
      grupo.sort((a, b) => b.directo - a.directo ||
        (basquet ? b.dg - a.dg || b.gf - a.gf : 0) ||
        a.fairplay - b.fairplay ||
        (a.sorteo || 99) - (b.sorteo || 99));
      const igual = (a, b) => a.directo === b.directo && (!basquet || (a.dg === b.dg && a.gf === b.gf)) &&
        a.fairplay === b.fairplay && (a.sorteo || 99) === (b.sorteo || 99);
      for (let k = 0; k < grupo.length - 1; k++) {
        if (igual(grupo[k], grupo[k + 1])) {
          grupo[k].empateCon = grupo[k + 1].id;
          grupo[k + 1].empateCon ||= grupo[k].id;
        }
      }
    }
    resultado.push(...grupo);
    i = j;
  }
  return resultado;
}

export function textoOrden(disciplinaTorneo) {
  return disciplinaTorneo === 'basquet'
    ? 'puntos, resultado directo, diferencia de puntos, puntos a favor, fair play y sorteo (Art. 33)'
    : 'puntos, diferencia de goles, goles a favor, resultado entre los empatados, fair play y sorteo (Art. 25)';
}

// ---------- Texto del reglamento (para /reglamento/) ----------
// Cada artículo: [número, título, texto, lo que hace el sitio (opcional)].
export const CAPITULOS = [
  ['Disposiciones generales', [
    [1, 'Objeto', 'Regular la organización y el desarrollo de los partidos de fútbol y básquet intercursos, garantizando seguridad, participación, juego limpio, inclusión y respeto entre todos los integrantes de la comunidad educativa.'],
    [2, 'Ámbito de aplicación', 'Este reglamento es obligatorio para estudiantes, tutores, docentes, árbitros, vocales, delegados, inspectores, organizadores, familias y espectadores que intervengan en las actividades deportivas internas de la Unidad Educativa Lev Vygotsky.'],
    [3, 'Niveles participantes', 'La institución atiende una población aproximada de 1.300 estudiantes. Agrupaciones: Preescolar (Inicial y Preparatoria, formativo, recreativo y seguro); Básica Elemental (2.º a 4.º EGB, formativo y de iniciación competitiva); Básica Media (5.º a 7.º EGB, formativo y competitivo); Básica Superior (8.º a 10.º EGB, competitivo con énfasis en juego limpio); Bachillerato (1.º a 3.º BGU, competitivo y representativo).'],
    [4, 'Principios', 'Toda decisión se orientará por el interés superior del estudiante, la integridad física y emocional, la igualdad de oportunidades, la no discriminación, el respeto, la corresponsabilidad, el debido proceso y la resolución pacífica de conflictos.'],
    [5, 'Carácter educativo', 'El campeonato es una actividad formativa. Ningún resultado deportivo justifica agresiones, burlas, humillaciones, discriminación, presión indebida o exposición pública de un estudiante.'],
  ]],
  ['Organización y responsabilidades', [
    [6, 'Comité Organizador', 'Integrado por la autoridad o su delegado, el responsable institucional de deportes, un representante de Inspección y los representantes estudiantiles que se designen. Aprueba el calendario, las categorías, las canchas y los horarios; designa árbitros y un vocal para cada partido; resuelve novedades deportivas y reclamos con base en la hoja de vocalía; coordina seguridad, primeros auxilios, hidratación y suspensión por riesgo; y remite a la autoridad competente las faltas de convivencia que excedan el ámbito deportivo.', 'Árbitro y vocal se asignan a cada partido en el panel.'],
    [7, 'Tutor o docente delegado', 'Cada equipo deberá estar acompañado durante todo el encuentro por su tutor. Si no puede asistir, delegará previamente y por escrito a otro docente del mismo nivel. Verifica nómina, uniforme, salud y puntualidad; dirige y acompaña a los estudiantes (no puede delegarse a familiares ni estudiantes); controla a la barra de su curso; comunica a las familias; y firma la hoja de vocalía al concluir.', 'El vocal registra si el tutor está presente o delegó.'],
    [8, 'Árbitro', 'Es la máxima autoridad técnica dentro del campo de juego. Aplica las reglas del deporte y las adaptaciones de este reglamento, controla el tiempo, autoriza cambios y registra junto con el vocal las amonestaciones, expulsiones, lesiones e interrupciones.'],
  ]],
  ['El vocal como regulador del encuentro', [
    [9, 'Designación obligatoria', 'Todo partido deberá contar con un vocal designado por el Comité Organizador. El encuentro no iniciará hasta que el vocal disponga de la hoja de vocalía y haya verificado los datos esenciales.', 'En Básica Superior y Bachillerato el partido no se puede iniciar sin la verificación del vocal.'],
    [10, 'Funciones del vocal', 'Presentarse al menos diez minutos antes; comprobar deporte, categoría, fase, cancha, equipos, nóminas, tutores y árbitro; registrar hora de inicio y fin, marcador por período, resultado final y puntos; controlar cambios, tarjetas, faltas relevantes, expulsiones, lesiones, interrupciones y conducta de las barras; informar cualquier situación de riesgo; redactar los hechos de forma objetiva, sin opiniones ni calificativos (toda corrección se salva con firma); recoger las firmas del árbitro y de los tutores; y entregar la hoja el mismo día.', 'Las correcciones después de cerrar la hoja quedan en el historial.'],
    [11, 'Límites de actuación', 'El vocal no reemplaza al árbitro ni impone sanciones institucionales. Puede solicitar una pausa para verificar datos o advertir un riesgo; las decisiones técnicas corresponden al árbitro y las medidas disciplinarias posteriores a las autoridades competentes, con respeto al debido proceso.'],
    [12, 'Validez documental', 'La hoja de vocalía completada, firmada y sellada es el registro oficial del partido. Si una persona se niega a firmar, el vocal deja constancia; la negativa no invalida el documento.', 'Se marca “Se negó a firmar”.'],
  ]],
  ['Inscripción, uniforme y seguridad', [
    [13, 'Nóminas', 'Cada estudiante participa únicamente con el equipo, curso y paralelo en el que está matriculado, salvo modalidad mixta o integración autorizada por el Comité. No se permite incorporar jugadores durante un partido para completar el equipo.', 'La nómina se elige de la lista del curso.'],
    [14, 'Participación inclusiva', 'Los equipos podrán ser masculinos, femeninos o mixtos según la convocatoria. La participación se realiza en igualdad de condiciones; no se utiliza el género como sustitución de emergencia ni como criterio de desventaja.'],
    [15, 'Uniforme', 'Camiseta identificativa del curso o paralelo, pantaloneta negra institucional, medias y calzado deportivo adecuado. No se permite jugar con jean, pantalón calentador, camiseta distinta, zapatos de suela, plataformas o calzado con pupos.'],
    [16, 'Seguridad personal', 'Antes de ingresar se retiran relojes, cadenas, aretes, pulseras, anillos y objetos que puedan causar lesiones. Uñas cortas. Se permiten lentes deportivos o protectores médicos seguros.'],
    [17, 'Condición de salud', 'Un estudiante con lesión, malestar evidente o restricción médica no participa hasta contar con autorización. Ante golpe fuerte, desmayo, dificultad respiratoria o sospecha de lesión grave, el partido se detiene y se activa el protocolo institucional.', 'Registrar una lesión detiene el reloj.'],
    [18, 'Puntualidad', 'Los equipos se presentan al menos diez minutos antes. Se conceden cinco minutos de espera desde la hora oficial; cumplido el plazo se aplica la incomparecencia de cada deporte.', 'Botón “No se presentó”.'],
  ]],
  ['Fútbol', [
    [19, 'Modalidad', 'Fútbol reducido, sin fuera de juego y con cambios ilimitados con reingreso, previa autorización del árbitro. Equipos masculinos, femeninos o mixtos según la convocatoria.'],
    [20, 'Jugadores y duración', 'Preescolar: 5 en cancha, mínimo 4, 2 tiempos de 10 min, balón N.º 3. Básica Elemental y Media: 7 en cancha, mínimo 5, 2 tiempos de 12 min, balón N.º 4. Básica Superior y Bachillerato: 6 en cancha, mínimo 4, 2 tiempos de 12 min, balón N.º 4 o futsal. Descanso de tres minutos. En Preescolar se prioriza que todos participen.', 'El vocal ve el mínimo de su nivel al verificar la nómina.'],
    [21, 'Incomparecencia o número insuficiente', 'Si un equipo no reúne el mínimo después de los cinco minutos de espera, pierde 3-0. Si ambos incumplen, cada uno recibe cero puntos y -3 en diferencia de goles. Si durante el juego un equipo queda por debajo del mínimo, pierde 3-0; si el rival ya tenía una diferencia mayor, se conserva ese marcador.', 'Se aplica solo.'],
    [22, 'Reglas de reanudación', 'Saque lateral con las manos desde el punto de salida del balón (en Preescolar y Básica Elemental se puede repetir con explicación). Saque de meta con el pie y desde el piso (en Preescolar puede ser con la mano). No hay fuera de juego. Tiros libres y penales desde la distancia indicada por el árbitro.'],
    [23, 'Definición por penales', 'En partidos eliminatorios empatados, cinco penales alternados por equipo; si persiste la igualdad, uno por equipo hasta que haya ganador. El guardameta que termina el encuentro inicia la tanda; solo se reemplaza por lesión o salud.'],
    [24, 'Finalización por diferencia amplia', 'Cuando un equipo alcance diez goles de diferencia, el árbitro da por terminado el partido. En Preescolar y Básica Elemental se pueden acordar rotaciones o actividades técnicas sin seguir contando el marcador.', 'Aviso en la pantalla del árbitro y del vocal.'],
    [25, 'Puntaje', 'Victoria: tres puntos; empate: un punto; derrota: cero. Para desempatar: puntos, diferencia de goles, goles a favor, resultado entre los equipos empatados, menor puntaje disciplinario y sorteo público.', 'Así se ordena la tabla.'],
    [26, 'Tarjetas y disciplina deportiva', 'La amarilla es amonestación; dos amarillas en el mismo partido equivalen a expulsión. La roja impide continuar y genera suspensión preventiva del siguiente partido, hasta que el Comité revise la hoja de vocalía. No hay acumulación automática de amarillas entre partidos, salvo disposición previa de la convocatoria.', 'Suspensión preventiva que el Comité confirma o levanta.'],
  ]],
  ['Básquet', [
    [27, 'Modalidad y cancha', 'Los partidos se juegan en la cancha azul de básquet o en el escenario que determine la programación, con las reglas esenciales de FIBA y estas adaptaciones.'],
    [28, 'Jugadores, duración y balón', 'Preescolar: 4 en cancha, mínimo 3, 2 tiempos de 8 min, balón N.º 5. Básica Elemental: 5, mínimo 4, 2 × 8 min, N.º 5. Básica Media: 5, mínimo 4, 2 × 10 min, N.º 6. Básica Superior y Bachillerato: 5, mínimo 4, 2 × 10 min, N.º 6 femenino / N.º 7 masculino. Descanso de tres minutos; reloj continuo que se detiene por lesión, tiempo solicitado por el árbitro o situación excepcional.'],
    [29, 'Incomparecencia', 'Si un equipo no reúne el mínimo después de cinco minutos de espera, pierde 20-0. Si ambos incumplen, reciben cero puntos y se registra la novedad.', 'Se aplica solo.'],
    [30, 'Empate', 'En fases que requieran ganador se juega una prórroga de tres minutos. Si persiste, tres tiros libres alternados por equipo; luego uno por equipo hasta definir.'],
    [31, 'Faltas', 'Un jugador queda excluido al acumular cinco faltas personales. Desde la quinta falta colectiva de un equipo en cada tiempo, el rival ejecuta dos tiros libres. En Preescolar y Básica Elemental el árbitro explica brevemente la infracción.', 'Contador de faltas por jugador y por equipo.'],
    [32, 'Falta técnica o descalificante', 'Se sancionan el irrespeto, el lenguaje ofensivo, la protesta reiterada, la demora intencional, el ingreso no autorizado y cualquier acción antideportiva. Una conducta grave o agresiva puede producir descalificación y se registra para revisión institucional.'],
    [33, 'Puntaje', 'Victoria: dos puntos; derrota jugada: un punto; incomparecencia o pérdida por resolución disciplinaria: cero. Desempates: resultado directo, diferencia de puntos, puntos a favor, menor puntaje disciplinario y sorteo público.', 'Así se ordena la tabla.'],
  ]],
  ['Convivencia, barras y medidas', [
    [34, 'Conducta esperada', 'Jugadores, tutores, delegados, familias y espectadores mantienen trato respetuoso. Se prohíben insultos, burlas, amenazas, discriminación, escupitajos, agresiones, invasión de cancha y lanzamiento de objetos.'],
    [35, 'Control de barras', 'Cada barra permanece en la zona asignada bajo corresponsabilidad del tutor. Secuencia, salvo riesgo grave: 1) advertencia y pedido de corrección; 2) retiro de la persona responsable o reubicación de la barra; 3) suspensión temporal o definitiva del partido por decisión del árbitro con Inspección; 4) el Comité resuelve la consecuencia sobre el resultado, sin sanciones colectivas automáticas.', 'Novedad “Barras” en la hoja.'],
    [36, 'Expulsión deportiva', 'El jugador expulsado no continúa el partido y, como medida preventiva, no participa en el siguiente encuentro hasta la revisión del caso. Agresión física, intento de agresión, amenaza grave, escupitajo, insulto discriminatorio o reincidencia pueden motivar separación del torneo, solo por resolución de la autoridad competente y con debido proceso.'],
    [37, 'Competencia disciplinaria', 'El árbitro aplica decisiones técnicas durante el juego; el vocal registra; el Comité resuelve efectos deportivos; y las autoridades institucionales conocen las posibles faltas de convivencia.'],
    [38, 'Reclamos', 'El tutor puede presentar un reclamo escrito al Comité hasta el siguiente día hábil. No se admiten reclamos basados solo en desacuerdo con una apreciación técnica del árbitro, salvo error verificable en identidad, marcador, elegibilidad o aplicación expresa de este reglamento.', 'El Comité los registra y resuelve en su panel.'],
  ]],
  ['Programación, suspensión y cierre', [
    [39, 'Programación', 'El Consejo Estudiantil colabora con la elaboración y difusión de la programación bajo supervisión institucional. Subdirecciones, tutores, árbitros y vocales son informados con anticipación razonable.'],
    [40, 'Suspensión o reprogramación', 'Un encuentro puede suspenderse por lluvia intensa, tormenta eléctrica, cancha insegura, emergencia médica, alteración grave del orden, ausencia de árbitro o vocal, o disposición de autoridad. El Comité fija la continuación o reprogramación.', '“Suspender partido” guarda el marcador para continuarlo.'],
    [41, 'Semifinales y finales', 'Dirigidas preferentemente por docentes o árbitros designados por la institución, con vocal, presencia de los tutores e intervención preventiva de Inspección cuando corresponda.'],
    [42, 'Premiación', 'A cargo de la institución y del Consejo Estudiantil. Se promueven reconocimientos al desempeño, juego limpio, participación e integración.'],
    [43, 'Casos no previstos', 'Los resuelven el Comité Organizador y la autoridad institucional, atendiendo a la seguridad, la equidad, el carácter educativo del evento y la normativa vigente.'],
    [44, 'Vigencia', 'Rige desde su aprobación por la autoridad institucional durante el año lectivo 2026-2027. Puede actualizarse cuando cambien las condiciones organizativas o la normativa.'],
  ]],
];
