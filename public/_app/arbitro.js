// La Liga Lev — panel del árbitro "con una mano".
// - El gol (o la tarjeta) se registra al primer toque y se abre de una la nómina para elegir quién fue (o «Elegir después»).
// - Pestaña Estadísticas: contadores por equipo (remates, esquinas, faltas, atajadas; rebotes y robos en básquet).
// - Cada toque se guarda primero en el celular (cola) y se envía en orden; sin señal, se reintenta solo.
// - El reloj se pausa tocándolo. "Deshacer" siempre visible y dice qué deshace.
(function () {
  'use strict';
  var L = window.LigaEventos;
  var nodo = document.getElementById('datos-arbitro');
  if (!nodo || !L) return;
  var inicial = JSON.parse(nodo.textContent);
  var estado = { partido: inicial.partido, eventos: inicial.eventos, ahora: inicial.ahora };
  var nominas = inicial.nominas;
  var disc = inicial.disciplina;
  var esEditor = inicial.editor;
  var yo = inicial.yo || {};
  var id = estado.partido.id;
  var desfase = estado.ahora - Date.now();
  var CLAVE = 'laliga-cola-' + id;
  var cola = leerCola();
  var enviando = false;
  var pendiente = null; // { clienteId, tipo, lado, valor, equipo, minuto }

  var $ = function (s) { return document.getElementById(s); };
  var hoja = $('hoja');

  function leerCola() { try { return JSON.parse(localStorage.getItem(CLAVE) || '[]'); } catch (e) { return []; } }
  function guardarCola() { try { localStorage.setItem(CLAVE, JSON.stringify(cola)); } catch (e) { /* sin almacenamiento */ } }
  function idCliente() { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
  function nombreLado(lado) { return lado === 'local' ? estado.partido.local.nombre : estado.partido.visita.nombre; }
  function ladoDe(equipoId) { return equipoId === estado.partido.local.id ? 'local' : 'visita'; }

  // ---------- Estado mostrado (servidor + cola) ----------
  function vista() {
    var p = Object.assign({}, estado.partido);
    var eventos = estado.eventos.map(function (ev) { return Object.assign({}, ev); });
    cola.forEach(function (a) {
      if (a.accion === 'evento') {
        if (a.tipo === 'gol') { if (a.equipo === p.local.id) p.golesLocal += a.valor || 1; else p.golesVisita += a.valor || 1; }
        eventos.unshift({ tipo: a.tipo, equipoId: a.equipo, equipo: nombreLado(ladoDe(a.equipo)), valor: a.valor || 1, minuto: a.minuto, jugador: a.nombreJugador, jugadorId: a.jugador, alumnoId: a.alumno, jugador2: a.nombreJugador2, detalle: a.detalle, periodo: p.periodo, clienteId: a.clienteId, pendiente: true });
      } else if (a.accion === 'asignar') {
        eventos.forEach(function (ev) { if (ev.clienteId === a.objetivo) { ev.jugador = a.nombreJugador; ev.jugadorId = a.jugador; ev.alumnoId = a.alumno; } });
      } else if (a.accion === 'anular') {
        var anulado = eventos.find(function (ev) { return ev.id === a.evento; });
        if (anulado && anulado.tipo === 'gol') { if (anulado.equipoId === p.local.id) p.golesLocal -= anulado.valor; else p.golesVisita -= anulado.valor; }
        eventos = eventos.filter(function (ev) { return ev.id !== a.evento; });
      } else if (a.accion === 'pausar' && p.relojInicio) {
        p.relojBase += Math.floor((a.t - p.relojInicio) / 1000); p.relojInicio = null;
      } else if (a.accion === 'reanudar' && !p.relojInicio) {
        p.relojInicio = a.t;
      } else if (a.accion === 'iniciar') {
        p.periodo = (p.periodo || 0) + 1; p.estado = 'en_vivo'; p.relojBase = (p.periodo - 1) * (p.torneo.minutos || 0) * 60; p.relojInicio = a.t;
      } else if (a.accion === 'fin_periodo') {
        if (p.relojInicio) p.relojBase += Math.floor((a.t - p.relojInicio) / 1000);
        p.relojInicio = null; p.estado = 'entretiempo';
      } else if (a.accion === 'reabrir') {
        p.estado = 'en_vivo'; p.relojInicio = null;
      } else if (a.accion === 'finalizar') {
        if (p.relojInicio) p.relojBase += Math.floor((a.t - p.relojInicio) / 1000);
        p.relojInicio = null; p.estado = 'finalizado';
      } else if (a.accion === 'ajustar_reloj') {
        p.relojBase = a.segundos; if (p.relojInicio) p.relojInicio = a.t;
      }
    });
    return { p: p, eventos: eventos, ahora: Date.now() + desfase };
  }

  var DESHACIBLES = { gol: 1, amarilla: 1, roja: 1, cambio: 1, nota: 1, falta: 1, tecnica: 1, descalificante: 1, lesion: 1, conducta: 1, barras: 1 };
  var NOMBRES_TIPO = { gol: 'gol', amarilla: 'amarilla', roja: 'roja', cambio: 'cambio', nota: 'nota', falta: 'falta', tecnica: 'técnica', descalificante: 'descalificante', lesion: 'lesión', conducta: 'conducta', barras: 'barras' };
  var FALTAS = { falta: 1, tecnica: 1, descalificante: 1 };

  function faltasDe(v, jugadorId, nombre) {
    return v.eventos.filter(function (ev) { return FALTAS[ev.tipo] && ((jugadorId && ev.jugadorId === jugadorId) || (nombre && ev.jugador === nombre)); }).length;
  }
  function faltasEquipo(v, lado) {
    var eq = lado === 'local' ? v.p.local.id : v.p.visita.id;
    return v.eventos.filter(function (ev) { return FALTAS[ev.tipo] && ev.equipoId === eq && (ev.periodo || 1) === (v.p.periodo || 1); }).length;
  }

  function ultimoDeshacible(v) {
    for (var i = 0; i < v.eventos.length; i++) {
      var t = v.eventos[i].tipo;
      if (DESHACIBLES[t]) return v.eventos[i];
    }
    return null;
  }

  function pintar() {
    var v = vista();
    var p = v.p;
    var nombre = disc.periodoNombre;
    $('arb-goles').textContent = p.golesLocal + ' – ' + p.golesVisita;
    $('arb-reloj').textContent = p.estado === 'programado' ? '00:00' : L.reloj(p, v.ahora, 'reloj');

    var relojBoton = $('arb-reloj-boton');
    var relojTexto = $('arb-reloj-texto');
    relojBoton.className = 'arb-reloj-boton';
    if (p.estado === 'programado') { relojTexto.textContent = 'Toca para iniciar el partido'; relojBoton.classList.add('detenido'); }
    else if (p.estado === 'en_vivo' && p.relojInicio) relojTexto.textContent = p.periodo + '.º ' + nombre + ' · toca para pausar';
    else if (p.estado === 'en_vivo') { relojTexto.textContent = 'Pausado · toca para seguir'; relojBoton.classList.add('detenido'); }
    else if (p.estado === 'entretiempo') { relojTexto.textContent = 'Descanso · toca para iniciar el ' + (p.periodo + 1) + '.º ' + nombre; relojBoton.classList.add('detenido'); }
    else if (p.estado === 'suspendido') { relojTexto.textContent = 'Partido suspendido (Art. 40)'; relojBoton.classList.add('terminado'); }
    else { relojTexto.textContent = 'Partido terminado'; relojBoton.classList.add('terminado'); }

    var periodo = $('arb-periodo-boton');
    var ultimoPeriodo = p.periodo >= (p.torneo.periodos || 2);
    periodo.hidden = false;
    if (p.estado === 'en_vivo') {
      periodo.textContent = ultimoPeriodo ? 'Finalizar' : 'Fin del ' + p.periodo + '.º ' + nombre;
      periodo.dataset.accion = ultimoPeriodo ? 'finalizar' : 'fin_periodo';
    } else if (p.estado === 'entretiempo') {
      periodo.textContent = 'Finalizar'; periodo.dataset.accion = 'finalizar';
    } else if (p.estado === 'finalizado' && esEditor) {
      periodo.textContent = 'Reabrir'; periodo.dataset.accion = 'reabrir';
    } else { periodo.hidden = true; }

    var activo = p.estado === 'en_vivo' || p.estado === 'entretiempo';
    document.querySelectorAll('.arb-equipos button').forEach(function (b) { b.disabled = !activo; });
    if ($('arb-cambio')) $('arb-cambio').disabled = !activo;

    var deshacible = ultimoDeshacible(v);
    var botonDeshacer = $('arb-deshacer');
    botonDeshacer.disabled = !activo || !deshacible;
    botonDeshacer.textContent = deshacible ? 'Deshacer ' + (NOMBRES_TIPO[deshacible.tipo] || deshacible.tipo) : 'Deshacer';

    var ultimo = v.eventos.filter(function (ev) { return !L.esEstadistica(ev); })[0];
    $('arb-ultimo').textContent = ultimo
      ? 'Último: ' + (ultimo.minuto != null ? ultimo.minuto + "' · " : '') + L.describir(ultimo, p.torneo.disciplina).titulo + (ultimo.equipo && ultimo.tipo !== 'gol' ? ' · ' + ultimo.equipo : ultimo.tipo === 'gol' && !ultimo.jugador ? ' · ' + ultimo.equipo : '')
      : 'Sin registros todavía.';

    pintarReglamento(v);
    pintarPendiente();
    pintarDuplicados(v);
    pintarEst(v);
  }

  // ---------- Pestaña Estadísticas: contadores por equipo ----------
  var EST = {
    futbol: [['est_arco', 'Remates al arco'], ['est_fuera', 'Remates afuera'], ['est_esquina', 'Tiros de esquina'], ['est_falta', 'Faltas'], ['est_atajada', 'Atajadas']],
    basquet: [['est_rebote', 'Rebotes'], ['est_robo', 'Robos']],
  };
  EST.futsal = EST.futbol;
  var NOMBRES_EST = {};
  Object.keys(EST).forEach(function (k) { EST[k].forEach(function (x) { NOMBRES_EST[x[0]] = x[1]; }); });
  var listaEst = EST[estado.partido.torneo.disciplina] || null;
  var botonesEst = [];

  function contarEst(v, tipo, lado) {
    var eq = lado === 'local' ? v.p.local.id : v.p.visita.id;
    return v.eventos.filter(function (ev) {
      if (ev.equipoId !== eq || ev.duplicadoDe) return false;
      return ev.tipo === tipo || (tipo === 'est_arco' && ev.tipo === 'gol' && ev.detalle !== 'autogol');
    }).length;
  }
  function ultimaEst(v) {
    for (var i = 0; i < v.eventos.length; i++) if (L.esEstadistica(v.eventos[i])) return v.eventos[i];
    return null;
  }
  function armarEst() {
    var grilla = $('arb-est-grilla');
    if (!grilla || !listaEst) return;
    ['local', 'visita'].forEach(function (lado) {
      var col = L.crear('div', 'arb-est-col arb-est-' + lado);
      col.appendChild(L.crear('h2', 'arb-est-equipo', nombreLado(lado)));
      listaEst.forEach(function (x) {
        var b = L.crear('button', 'arb-est-boton');
        b.type = 'button';
        b.dataset.tipo = x[0]; b.dataset.lado = lado;
        var num = L.crear('b', '', '0');
        b.appendChild(L.crear('span', '', x[1]));
        b.appendChild(num);
        b.addEventListener('click', function () {
          var eq = lado === 'local' ? estado.partido.local.id : estado.partido.visita.id;
          if (navigator.vibrate) navigator.vibrate(15);
          encolar({ accion: 'evento', tipo: x[0], equipo: eq, valor: 1, minuto: minutoAhora(), clienteId: idCliente() });
        });
        botonesEst.push({ b: b, num: num, tipo: x[0], lado: lado });
        col.appendChild(b);
      });
      grilla.appendChild(col);
    });
    var ver = function (est) {
      $('arb-est').hidden = !est; $('arb-registro').hidden = est;
      $('arb-ver-est').setAttribute('aria-pressed', String(est)); $('arb-ver-registro').setAttribute('aria-pressed', String(!est));
      try { sessionStorage.setItem('laliga-vista-' + id, est ? 'est' : 'reg'); } catch (e) { /* nada */ }
    };
    $('arb-ver-est').addEventListener('click', function () { ver(true); });
    $('arb-ver-registro').addEventListener('click', function () { ver(false); });
    try { if (sessionStorage.getItem('laliga-vista-' + id) === 'est') ver(true); } catch (e) { /* nada */ }
    $('arb-est-deshacer').addEventListener('click', function () {
      var ev = ultimaEst(vista());
      if (!ev) return;
      if (ev.id) encolar({ accion: 'anular', evento: ev.id }); else quitarEvento(ev.clienteId);
    });
  }
  function pintarEst(v) {
    if (!botonesEst.length) return;
    var activo = v.p.estado === 'en_vivo' || v.p.estado === 'entretiempo';
    botonesEst.forEach(function (x) { x.num.textContent = String(contarEst(v, x.tipo, x.lado)); x.b.disabled = !activo; });
    var u = ultimaEst(v);
    var d = $('arb-est-deshacer');
    d.disabled = !activo || !u;
    d.textContent = u ? 'Deshacer: ' + (NOMBRES_EST[u.tipo] || '').toLowerCase() + ' de ' + (ladoDe(u.equipoId) === 'local' ? estado.partido.local.sigla : estado.partido.visita.sigla) : 'Deshacer';
  }

  // ---------- Avisos del reglamento ----------
  function pintarReglamento(v) {
    var p = v.p;
    var avisos = [];
    if (p.torneo.vocal && !p.verificado && p.estado === 'programado') avisos.push({ texto: 'Falta la verificación del vocal: no se puede iniciar (Art. 9).', enlace: '/arbitro/' + id + '/verificar/', boton: 'Verificar' });
    if (disc.marcador === 'goles' && Math.abs(p.golesLocal - p.golesVisita) >= 10 && p.estado !== 'finalizado') avisos.push({ texto: 'Diferencia de 10 goles: el árbitro da por terminado el partido (Art. 24).' });
    if (p.estado === 'finalizado' && p.torneo.vocal && p.hoja === 'abierta') avisos.push({ texto: 'Partido terminado: falta cerrar la hoja de vocalía con las firmas.', enlace: '/arbitro/' + id + '/cierre/', boton: 'Ir al cierre' });
    if (p.estado === 'suspendido') avisos.push({ texto: 'Partido suspendido. El Comité fija la continuación (Art. 40).' });
    var asignado = yo.rol === 'vocal' ? p.vocal : yo.rol === 'arbitro' ? p.arbitro : null;
    if (asignado && asignado !== yo.email && p.estado !== 'finalizado') {
      avisos.push({ texto: 'Asignado a ' + asignado.split('@')[0] + '. Si no vino, toma el partido para que la hoja quede a tu nombre.', tomar: true });
    }
    var caja = $('arb-reglamento');
    caja.textContent = '';
    caja.hidden = !avisos.length && !alerta;
    if (alerta) caja.appendChild(L.crear('p', 'arb-alerta', alerta));
    avisos.forEach(function (a) {
      var fila = L.crear('p', '', a.texto + ' ');
      if (a.enlace) { var ln = L.crear('a', '', a.boton); ln.href = a.enlace; fila.appendChild(ln); }
      if (a.tomar) {
        var bt = L.crear('button', 'arb-tomar', 'Tomar el partido');
        bt.type = 'button';
        bt.addEventListener('click', function () { if (confirm('¿Quedas a cargo de este partido?')) encolar({ accion: 'tomar' }); });
        fila.appendChild(bt);
      }
      caja.appendChild(fila);
    });
    if (disc.faltas) {
      ['local', 'visita'].forEach(function (lado) {
        var n = faltasEquipo(v, lado);
        var el = $('arb-faltas-' + lado);
        if (!el) return;
        el.textContent = 'Faltas del equipo: ' + n + (n >= 5 ? ' · 2 TL al rival' : n === 4 ? ' · una más y hay 2 TL' : '');
        el.classList.toggle('bonus', n >= 5);
      });
    }
  }

  // ---------- Árbitro y vocal marcaron lo mismo ----------
  function pintarDuplicados(v) {
    var caja = $('arb-duplicados');
    var lista = v.eventos.filter(function (ev) { return ev.duplicadoDe && ev.id; });
    caja.textContent = '';
    caja.hidden = !lista.length;
    lista.slice(0, 2).forEach(function (ev) {
      var fila = L.crear('div', 'arb-dup');
      fila.appendChild(L.crear('p', '', '¿Es el mismo? Árbitro y vocal marcaron ' + L.describir(ev, v.p.torneo.disciplina).titulo + ' · ' + (ev.equipo || '') + ' (' + ev.minuto + "')."));
      var si = L.crear('button', 'arb-dup-si', 'Es el mismo');
      var no = L.crear('button', '', 'Son dos');
      si.type = no.type = 'button';
      si.addEventListener('click', function () { encolar({ accion: 'duplicado', evento: ev.id, mismo: true }); });
      no.addEventListener('click', function () { encolar({ accion: 'duplicado', evento: ev.id, mismo: false }); });
      fila.appendChild(si); fila.appendChild(no);
      caja.appendChild(fila);
    });
  }

  // ---------- Aviso "¿quién fue?" ----------
  function sugeridos(lado) {
    var lista = [];
    var vistos = {};
    // Primero quienes ya anotaron en este partido por ese equipo, luego los convocados.
    vista().eventos.forEach(function (ev) {
      if (ev.tipo === 'gol' && ev.jugador && ladoDe(ev.equipoId) === lado && ev.detalle !== 'autogol' && !vistos[ev.jugador]) {
        var j = nominas[lado].convocados.find(function (x) { return x.nombre === ev.jugador; });
        vistos[ev.jugador] = true;
        if (j) lista.push(j);
      }
    });
    nominas[lado].convocados.forEach(function (j) { if (!vistos[j.nombre] && !j.suspendido) { vistos[j.nombre] = true; lista.push(j); } });
    return lista.slice(0, 5);
  }

  function pintarFaltan() {
    var faltan = sinJugador(vista());
    var aviso = $('arb-faltan');
    if (!aviso) {
      aviso = L.crear('button', 'arb-faltan'); aviso.id = 'arb-faltan'; aviso.type = 'button';
      aviso.addEventListener('click', verRegistro);
      $('arb-pendiente').insertAdjacentElement('afterend', aviso);
    }
    aviso.hidden = !faltan.length;
    aviso.textContent = faltan.length === 1 ? 'Falta 1 goleador · Completar' : 'Faltan ' + faltan.length + ' goleadores · Completar';
  }

  function pintarPendiente() {
    var caja = $('arb-pendiente');
    pintarFaltan();
    if (!pendiente) { caja.hidden = true; return; }
    caja.hidden = false;
    var etiquetas = { gol: disc.marcador === 'goles' ? 'Gol' : '+' + pendiente.valor, amarilla: 'Amarilla', roja: 'Roja', falta: 'Falta', tecnica: 'Técnica', descalificante: 'Descalificante' };
    $('arb-pendiente-texto').textContent = etiquetas[pendiente.tipo] + ' · ' + nombreLado(pendiente.lado) + ' · ¿quién fue?';
    var cont = $('arb-sugeridos');
    cont.textContent = '';
    var nomina = nominas[pendiente.lado];
    var vv = vista();
    sugeridos(pendiente.lado).forEach(function (j) {
      var f = FALTAS[pendiente.tipo] ? faltasDe(vv, j.id, j.nombre) : 0;
      var b = L.crear('button', f >= 4 ? 'alerta' : '', (j.dorsal != null ? j.dorsal + ' · ' : '') + j.nombre + (FALTAS[pendiente.tipo] ? ' · ' + f + ' f.' : ''));
      b.type = 'button';
      b.addEventListener('click', function () { asignar({ jugador: j.id, nombre: j.nombre }); });
      cont.appendChild(b);
    });
    var hayNomina = nomina.curso.length || nomina.convocados.length;
    var buscar = L.crear('button', 'buscar', hayNomina ? 'Buscar en el curso' : 'Sin nómina');
    buscar.type = 'button';
    buscar.disabled = !hayNomina && !(pendiente.tipo === 'gol' && disc.marcador === 'goles');
    buscar.addEventListener('click', function () {
      var extras = [];
      if (pendiente.tipo === 'gol' && disc.marcador === 'goles') {
        extras.push({ texto: 'Fue autogol del rival', accion: function () {
          var rival = pendiente.lado === 'local' ? 'visita' : 'local';
          elegir('¿Quién hizo el autogol?', nominas[rival], [{ texto: 'Sin identificar', accion: function () { asignar({ nombre: null }, true); } }], function (j) { asignar(j, true); }, true);
        } });
      }
      elegir('¿Quién fue?', nomina, extras, function (j) { asignar(j); }, true);
    });
    cont.appendChild(buscar);
  }

  // ---------- La nómina de una: al tocar gol, tarjeta o falta ----------
  function mismoJugador(ev, j) {
    return (j.id && ev.jugadorId === j.id) || (j.alumno && ev.alumnoId === j.alumno) || (j.nombre && ev.jugador === j.nombre);
  }
  function abrirSeleccion() {
    var pd = pendiente;
    if (!pd) return;
    var etiquetas = { gol: disc.marcador === 'goles' ? 'Gol' : '+' + pd.valor, amarilla: 'Amarilla', roja: 'Roja', falta: 'Falta' };
    var titulo = pd.autogol ? 'Autogol · ¿quién de ' + nombreLado(pd.lado) + ' fue?' : (etiquetas[pd.tipo] || 'Registro') + ' · ' + nombreLado(pd.lado) + ' · ¿quién fue?';
    var nomina = nominas[pd.lado];
    var notaDe = function (j) {
      var vv = vista();
      if (pd.tipo === 'amarilla') {
        var am = vv.eventos.filter(function (ev) { return ev.tipo === 'amarilla' && mismoJugador(ev, j); }).length;
        return am ? { texto: 'Ya tiene amarilla: la 2.ª es expulsión', alerta: true } : null;
      }
      if (FALTAS[pd.tipo]) {
        var f = vv.eventos.filter(function (ev) { return FALTAS[ev.tipo] && mismoJugador(ev, j); }).length;
        return f ? { texto: f + (f === 1 ? ' falta' : ' faltas') + (f >= 4 ? ' · la 5.ª lo excluye' : ''), alerta: f >= 4 } : null;
      }
      if (pd.tipo === 'gol') {
        var g = vv.eventos.filter(function (ev) { return ev.tipo === 'gol' && ev.detalle !== 'autogol' && mismoJugador(ev, j); }).length;
        return g ? { texto: g + (disc.marcador === 'goles' ? (g === 1 ? ' gol' : ' goles') : (g === 1 ? ' canasta' : ' canastas')) + ' en este partido' } : null;
      }
      return null;
    };
    var extras = [];
    var hayCurso = nomina.curso.length && nomina.convocados.length;
    if (hayCurso) extras.push({ texto: 'Buscar en todo el curso', accion: function () { elegir(titulo, nomina, extrasSinBuscar, alElegir, true, notaDe); } });
    if (pd.tipo === 'gol' && disc.marcador === 'goles') {
      extras.push({ texto: 'Autogol del rival', accion: function () {
        var rival = pd.lado === 'local' ? 'visita' : 'local';
        elegir('¿Quién hizo el autogol?', nominas[rival], [{ texto: 'Sin identificar', accion: function () { asignar({ nombre: null }, true); } }], function (j) { asignar(j, true); }, true);
      } });
    }
    extras.push({ texto: 'Elegir después', accion: function () { pintar(); } });
    var extrasSinBuscar = extras.filter(function (x) { return x.texto !== 'Buscar en todo el curso'; });
    var alElegir = function (j) { asignar(j); };
    elegir(titulo, nomina, extras, alElegir, false, notaDe);
  }

  function asignar(persona, autogol) {
    if (!pendiente) return;
    var p = pendiente;
    pendiente = null;
    if (autogol) {
      // El gol sin dueño se quita y se registra de nuevo como autogol.
      if (p.eventoId && !p.clienteId) encolar({ accion: 'anular', evento: p.eventoId }); else quitarEvento(p.clienteId);
      var nuevo = { accion: 'evento', tipo: 'gol', equipo: p.equipo, valor: p.valor, minuto: p.minuto, detalle: 'autogol' };
      if (persona.alumno) nuevo.alumno = persona.alumno;
      else if (persona.jugador) nuevo.jugador = persona.jugador;
      if (persona.nombre) nuevo.nombreJugador = persona.nombre;
      encolar(nuevo);
      return;
    }
    var a = { accion: 'asignar', objetivo: p.clienteId, nombreJugador: persona.nombre };
    if (p.eventoId) a.evento = p.eventoId;
    if (persona.alumno) a.alumno = persona.alumno; else a.jugador = persona.jugador;
    encolar(a);
  }

  // Si el registro aún no se envió, se quita de la cola; si ya se guardó, se anula.
  function quitarEvento(clienteId) {
    var i = cola.findIndex(function (a) { return a.clienteId === clienteId; });
    if (i > 0 || (i === 0 && !enviando)) { cola.splice(i, 1); guardarCola(); return; }
    var ev = estado.eventos.find(function (x) { return x.clienteId === clienteId; });
    if (ev) encolar({ accion: 'anular', evento: ev.id });
    else if (i === 0) { setTimeout(function () { quitarEvento(clienteId); }, 800); }
  }

  $('arb-pendiente-cerrar').addEventListener('click', function () { pendiente = null; pintar(); });

  // ---------- Hojas ----------
  function abrirHoja() { if (!hoja.open) { if (hoja.showModal) hoja.showModal(); else hoja.setAttribute('open', ''); } }

  function elegir(titulo, nomina, extras, alElegir, todoElCurso, notaDe) {
    $('hoja-titulo').textContent = titulo;
    var cont = $('hoja-lista');
    cont.textContent = '';
    var lista = todoElCurso || !nomina.convocados.length ? nomina.convocados.concat(nomina.curso) : nomina.convocados;
    if (lista.length > 8) {
      var buscar = L.crear('input', 'hoja-buscar');
      buscar.type = 'search';
      buscar.placeholder = 'Buscar por nombre o apellido';
      buscar.setAttribute('aria-label', 'Buscar jugador');
      buscar.addEventListener('input', function () {
        var q = buscar.value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
        cont.querySelectorAll('button[data-buscar]').forEach(function (b) { b.hidden = Boolean(q) && b.dataset.buscar.indexOf(q) < 0; });
      });
      cont.appendChild(buscar);
    }
    lista.forEach(function (p) {
      var b = L.crear('button');
      b.type = 'button';
      b.appendChild(L.crear('b', '', p.dorsal !== null && p.dorsal !== undefined ? String(p.dorsal) : '·'));
      var nombreEl = L.crear('span', 'hoja-nombre', p.nombre + (p.suspendido ? ' · suspendido' : ''));
      var nota = notaDe ? notaDe(p) : null;
      if (nota) { nombreEl.appendChild(L.crear('small', 'hoja-nota', nota.texto)); if (nota.alerta) b.classList.add('alerta'); }
      b.appendChild(nombreEl);
      b.dataset.buscar = p.nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
      b.addEventListener('click', function () {
        hoja.close();
        alElegir(p.alumno ? { alumno: p.alumno, nombre: p.nombre } : { jugador: p.id, nombre: p.nombre });
      });
      cont.appendChild(b);
    });
    if (!lista.length) cont.appendChild(L.crear('p', 'nota-panel', 'Este equipo no tiene nómina.'));
    (extras || []).forEach(function (x) {
      var b = L.crear('button', 'otro', x.texto);
      b.type = 'button';
      b.addEventListener('click', function () { hoja.close(); x.accion(); });
      cont.appendChild(b);
    });
    abrirHoja();
  }

  function opciones(titulo, lista) {
    $('hoja-titulo').textContent = titulo;
    var cont = $('hoja-lista');
    cont.textContent = '';
    lista.forEach(function (x) {
      var b = L.crear('button', 'otro', x.texto);
      b.type = 'button';
      b.addEventListener('click', function () { hoja.close(); x.accion(); });
      cont.appendChild(b);
    });
    abrirHoja();
  }

  function minutoAhora() {
    var v = vista();
    var seg = (v.p.relojBase || 0) + (v.p.relojInicio ? Math.max(0, Math.floor((v.ahora - v.p.relojInicio) / 1000)) : 0);
    return Math.floor(seg / 60) + 1;
  }

  // ---------- Botones grandes: se registra al primer toque ----------
  document.querySelectorAll('.arb-equipos button[data-tipo]').forEach(function (b) {
    b.addEventListener('click', function () {
      var lado = b.dataset.lado;
      var equipo = lado === 'local' ? estado.partido.local.id : estado.partido.visita.id;
      var tipo = b.dataset.tipo;
      var valor = Number(b.dataset.valor || 1);
      var a = { accion: 'evento', tipo: tipo, equipo: equipo, valor: valor, minuto: minutoAhora(), clienteId: idCliente() };
      pendiente = b.dataset.sinJugador ? null : { clienteId: a.clienteId, tipo: tipo, lado: lado, valor: valor, equipo: equipo, minuto: a.minuto };
      if (navigator.vibrate) navigator.vibrate(tipo === 'gol' ? [40, 30, 40] : 30);
      encolar(a);
      if (pendiente) abrirSeleccion();
      var goles = $('arb-goles');
      if (tipo === 'gol') { goles.classList.remove('salta'); void goles.offsetWidth; goles.classList.add('salta'); }
    });
  });

  if ($('arb-cambio')) {
    $('arb-cambio').addEventListener('click', function () {
      opciones('Cambio: ¿de qué equipo?', ['local', 'visita'].map(function (lado) {
        return { texto: nombreLado(lado), accion: function () {
          var base = { accion: 'evento', tipo: 'cambio', equipo: lado === 'local' ? estado.partido.local.id : estado.partido.visita.id, minuto: minutoAhora() };
          var salir = function (entra) {
            var conEntra = Object.assign({}, base);
            if (entra) { if (entra.alumno) conEntra.alumno = entra.alumno; else conEntra.jugador = entra.jugador; conEntra.nombreJugador = entra.nombre; }
            elegir('¿Quién sale?', nominas[lado], [{ texto: 'Omitir', accion: function () { encolar(conEntra); } }], function (s) {
              var final = Object.assign({}, conEntra, { nombreJugador2: s.nombre });
              if (s.alumno) final.alumno2 = s.alumno; else final.jugador2 = s.jugador;
              encolar(final);
            });
          };
          elegir('¿Quién entra?', nominas[lado], [{ texto: 'Omitir', accion: function () { salir(null); } }], salir);
        } };
      }));
    });
  }

  // Reloj: un toque para iniciar, pausar o seguir.
  $('arb-reloj-boton').addEventListener('click', function () {
    var p = vista().p;
    if (p.estado === 'programado' || p.estado === 'entretiempo') encolar({ accion: 'iniciar' });
    else if (p.estado === 'en_vivo') encolar({ accion: p.relojInicio ? 'pausar' : 'reanudar' });
  });

  $('arb-periodo-boton').addEventListener('click', function () {
    var accion = this.dataset.accion;
    if (accion === 'finalizar') finalizar();
    else if (accion === 'reabrir') { if (confirm('¿Reabrir el partido para corregir registros?')) encolar({ accion: 'reabrir' }); }
    else encolar({ accion: accion });
  });

  function finalizar() {
    var p = vista().p;
    var empate = p.golesLocal === p.golesVisita;
    var debeHaberGanador = (p.faseCodigo !== 'grupos' && p.faseCodigo !== 'amistoso') || !p.torneo.empates;
    if (empate && debeHaberGanador) {
      var basquet = p.torneo.disciplina === 'basquet';
      var lista = [];
      if (basquet && p.periodo <= (p.torneo.periodos || 2)) {
        lista.push({ texto: 'Jugar prórroga de 3 minutos (Art. 30)', accion: function () {
          if (p.estado === 'en_vivo') encolar({ accion: 'fin_periodo' });
          encolar({ accion: 'iniciar' });
        } });
      }
      ['local', 'visita'].forEach(function (lado) {
        lista.push({ texto: 'Ganó ' + nombreLado(lado) + (basquet ? ' (tiros libres)' : ' (penales)'), accion: function () {
          var pen = prompt((basquet ? 'Tiros libres' : 'Penales') + ' convertidos, por ejemplo 4-3 (opcional):', '');
          var m = pen && pen.match(/(\d+)\D+(\d+)/);
          encolar({ accion: 'finalizar', ganador: lado, penalesLocal: m ? Number(m[1]) : null, penalesVisita: m ? Number(m[2]) : null });
        } });
      });
      opciones(basquet ? 'Empate: prórroga o tiros libres' : 'Empate: ¿quién ganó los penales? (Art. 23)', lista);
      return;
    }
    if (confirm('¿Finalizar el partido con ' + p.local.nombre + ' ' + p.golesLocal + ' – ' + p.golesVisita + ' ' + p.visita.nombre + '?')) encolar({ accion: 'finalizar' });
  }

  $('arb-mas').addEventListener('click', function () {
    var p = vista().p;
    var lista = [];
    if (p.estado === 'programado' || p.estado === 'en_vivo' || p.estado === 'entretiempo') {
      lista.push({ texto: 'Verificar nóminas y tutores', accion: function () { location.href = '/arbitro/' + id + '/verificar/'; } });
    }
    if (p.estado === 'en_vivo' || p.estado === 'entretiempo') {
      lista.push({ texto: 'Ajustar reloj', accion: ajustarReloj });
      lista.push({ texto: 'Finalizar partido', accion: finalizar });
    }
    if (p.estado !== 'finalizado' && p.estado !== 'suspendido') {
      lista.push({ texto: p.estado === 'programado' ? 'No se presentó un equipo' : 'Un equipo quedó bajo el mínimo', accion: noSePresento });
      lista.push({ texto: 'Suspender partido (lluvia, riesgo…)', accion: suspender });
    }
    if (p.estado === 'suspendido') lista.push({ texto: 'Continuar el partido suspendido', accion: function () { encolar({ accion: 'continuar' }); } });
    lista.push({ texto: 'Cierre y firmas de la hoja', accion: function () { location.href = '/arbitro/' + id + '/cierre/'; } });
    lista.push({ texto: 'Ver la hoja oficial', accion: function () { location.href = '/arbitro/' + id + '/hoja/'; } });
    if (p.estado === 'finalizado' && esEditor) lista.push({ texto: 'Reabrir partido', accion: function () { encolar({ accion: 'reabrir' }); } });
    lista.push({ texto: 'Ver registro completo', accion: verRegistro });
    lista.push({ texto: 'Ver la página pública', accion: function () { window.open('/partido/' + id + '/', '_blank'); } });
    opciones('Más acciones', lista);
  });

  function noSePresento() {
    var p = vista().p;
    var antes = p.estado === 'programado';
    var lados = ['local', 'visita'].map(function (lado) {
      return { texto: nombreLado(lado), accion: function () {
        if (confirm((antes ? 'No se presentó ' : 'Quedó bajo el mínimo ') + nombreLado(lado) + '. El partido termina con el resultado del reglamento. ¿Confirmas?')) encolar({ accion: 'no_se_presento', lado: lado });
      } };
    });
    if (antes) lados.push({ texto: 'Ninguno de los dos', accion: function () { if (confirm('Ningún equipo se presentó: los dos reciben 0 puntos. ¿Confirmas?')) encolar({ accion: 'no_se_presento', lado: 'ambos' }); } });
    opciones(antes ? '¿Qué equipo no se presentó? (Arts. 18, 21 y 29)' : '¿Qué equipo quedó bajo el mínimo? (Art. 21)', lados);
  }

  function suspender() {
    var motivo = prompt('Motivo de la suspensión (lluvia intensa, cancha insegura, emergencia…):', '');
    if (motivo === null) return;
    encolar({ accion: 'suspender', motivo: motivo || 'Sin motivo' });
  }

  function verRegistro() {
    var v = vista();
    $('hoja-titulo').textContent = 'Registro del partido';
    var cont = $('hoja-lista');
    cont.textContent = '';
    var ol = L.crear('ol', 'arb-eventos');
    v.eventos.forEach(function (ev) {
      if (L.esEstadistica(ev)) return;
      var li = L.fila(ev, v.p.torneo.disciplina);
      if (ev.pendiente) li.classList.add('pendiente');
      if (v.p.torneo.vocal && ev.origen && ev.origen !== 'panel') li.appendChild(L.crear('span', 'r-origen r-' + ev.origen, ev.origen === 'vocal' ? 'Vocal' : 'Árbitro'));
      if (ev.decision) li.querySelector('.r-texto').appendChild(L.crear('span', '', 'Decisión: ' + ev.decision));
      if (corregible(ev)) {
        var b = L.crear('button', 'r-elegir' + (ev.jugador ? ' r-cambiar' : ''), ev.jugador ? 'Cambiar' : 'Elegir jugador');
        b.type = 'button';
        b.addEventListener('click', function () { corregirJugador(ev); });
        li.appendChild(b);
      }
      ol.appendChild(li);
    });
    if (!v.eventos.length) ol.appendChild(L.crear('li', 'r-sistema', 'Sin registros.'));
    cont.appendChild(ol);
    abrirHoja();
  }

  // ---------- Completar o cambiar quién fue (goles, tarjetas, faltas ya registrados) ----------
  var CORREGIBLES = { gol: 1, amarilla: 1, roja: 1, falta: 1, tecnica: 1, descalificante: 1 };
  function corregible(ev) {
    return CORREGIBLES[ev.tipo] && ev.equipoId && ev.id && !ev.pendiente && !(disc.botones && disc.botones[0] && disc.botones[0].sinJugador && ev.tipo === 'gol');
  }
  function sinJugador(v) {
    return v.eventos.filter(function (ev) { return ev.tipo === 'gol' && corregible(ev) && !ev.jugador && !ev.duplicadoDe && !(pendiente && ev.clienteId && ev.clienteId === pendiente.clienteId); });
  }
  function corregirJugador(ev) {
    var lado = ladoDe(ev.equipoId);
    var autogol = ev.tipo === 'gol' && ev.detalle === 'autogol';
    pendiente = { tipo: ev.tipo, lado: autogol ? (lado === 'local' ? 'visita' : 'local') : lado, clienteId: ev.clienteId || null, eventoId: ev.id, valor: ev.valor, equipo: ev.equipoId, minuto: ev.minuto, corrigiendo: true, autogol: autogol };
    if (hoja.open) hoja.close();
    abrirSeleccion();
  }

  function ajustarReloj() {
    var v = vista();
    var texto = prompt('Escribe el tiempo del reloj (minutos:segundos)', L.reloj(v.p, v.ahora, 'reloj'));
    if (!texto) return;
    var m = texto.trim().match(/^(\d{1,3})(?::(\d{1,2}))?$/);
    if (!m) { alert('Usa el formato 25:00'); return; }
    encolar({ accion: 'ajustar_reloj', segundos: Number(m[1]) * 60 + Number(m[2] || 0) });
  }

  $('arb-deshacer').addEventListener('click', function () {
    var ev = ultimoDeshacible(vista());
    if (!ev) return;
    if (pendiente && ev.clienteId === pendiente.clienteId) pendiente = null;
    if (ev.pendiente) { quitarEvento(ev.clienteId); pintar(); return; }
    encolar({ accion: 'anular', evento: ev.id });
  });

  // ---------- Novedad: lesión, técnica, descalificante, conducta, barras (Anexo 1) ----------
  var novedad = $('novedad');
  var nov = null;
  var EFECTOS = {
    lesion: 'Al guardar se detiene el reloj y se activa el protocolo de atención (Art. 17).',
    tecnica: 'Cuenta como falta del jugador y del equipo (Arts. 31 y 32).',
    descalificante: 'Sale del partido y no juega el siguiente hasta que revise el Comité (Arts. 32 y 36).',
    conducta: 'Queda en la hoja para revisión institucional (Art. 37).',
    barras: 'Secuencia del Art. 35: advertencia, retiro o reubicación y, si persiste, suspensión.',
    nota: 'Queda en la hoja de vocalía.',
  };
  var CON_PERSONA = { lesion: 1, tecnica: 1, descalificante: 1, conducta: 1 };

  function pintarNovedad() {
    novedad.querySelectorAll('[data-nov]').forEach(function (b) { b.classList.toggle('activo', b.dataset.nov === nov.tipo); });
    novedad.querySelectorAll('[data-nov-lado]').forEach(function (b) { b.classList.toggle('activo', b.dataset.novLado === nov.lado); });
    novedad.querySelectorAll('[data-nivel]').forEach(function (b) { b.classList.toggle('activo', Number(b.dataset.nivel) === nov.nivel); });
    $('nov-barras').hidden = nov.tipo !== 'barras';
    $('nov-efecto').textContent = EFECTOS[nov.tipo] || '';
    var cont = $('nov-personas');
    cont.textContent = '';
    cont.hidden = !CON_PERSONA[nov.tipo] || !nov.lado;
    if (cont.hidden) return;
    sugeridos(nov.lado).forEach(function (j) {
      var b = L.crear('button', nov.persona && nov.persona.nombre === j.nombre ? 'activo' : '', j.nombre);
      b.type = 'button';
      b.addEventListener('click', function () { nov.persona = { jugador: j.id, nombre: j.nombre }; pintarNovedad(); });
      cont.appendChild(b);
    });
    var buscar = L.crear('button', 'buscar', nov.persona && !sugeridos(nov.lado).some(function (j) { return j.nombre === nov.persona.nombre; }) ? nov.persona.nombre : 'Buscar en el curso');
    buscar.type = 'button';
    buscar.addEventListener('click', function () {
      elegir('¿Quién?', nominas[nov.lado], [], function (j) { nov.persona = j; pintarNovedad(); }, true);
    });
    cont.appendChild(buscar);
  }

  if (novedad) {
    $('arb-novedad').addEventListener('click', function () {
      nov = { tipo: disc.faltas ? 'tecnica' : 'lesion', lado: null, persona: null, nivel: 1 };
      $('nov-detalle').value = '';
      $('nov-decision').value = '';
      pintarNovedad();
      abrirDialogo(novedad);
    });
    novedad.querySelectorAll('[data-nov]').forEach(function (b) { b.addEventListener('click', function () { nov.tipo = b.dataset.nov; nov.persona = null; pintarNovedad(); }); });
    novedad.querySelectorAll('[data-nov-lado]').forEach(function (b) { b.addEventListener('click', function () { nov.lado = nov.lado === b.dataset.novLado ? null : b.dataset.novLado; nov.persona = null; pintarNovedad(); }); });
    novedad.querySelectorAll('[data-nivel]').forEach(function (b) { b.addEventListener('click', function () { nov.nivel = Number(b.dataset.nivel); pintarNovedad(); }); });
    $('nov-guardar').addEventListener('click', function () {
      var necesitaEquipo = nov.tipo === 'tecnica' || nov.tipo === 'descalificante' || nov.tipo === 'barras';
      if (necesitaEquipo && !nov.lado) { alert('Elige el equipo.'); return; }
      var detalle = $('nov-detalle').value.trim();
      if (!detalle && nov.tipo !== 'tecnica' && nov.tipo !== 'descalificante') { $('nov-detalle').focus(); return; }
      var a = { accion: 'evento', tipo: nov.tipo, equipo: nov.lado ? (nov.lado === 'local' ? estado.partido.local.id : estado.partido.visita.id) : null,
        minuto: minutoAhora(), clienteId: idCliente(), detalle: detalle, decision: $('nov-decision').value.trim() };
      if (nov.tipo === 'barras') a.valor = nov.nivel;
      if (nov.persona) {
        if (nov.persona.alumno) a.alumno = nov.persona.alumno; else a.jugador = nov.persona.jugador;
        a.nombreJugador = nov.persona.nombre;
      }
      novedad.close();
      encolar(a);
    });
  }

  function abrirDialogo(d) { if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); } }

  // ---------- Cola y envío ----------
  function encolar(accion) {
    accion.t = Date.now() + desfase;
    cola.push(accion);
    guardarCola();
    pintar();
    enviar();
  }

  var alerta = null;
  function mostrarAlerta(texto) {
    alerta = texto;
    if (navigator.vibrate) navigator.vibrate([80, 60, 80]);
    clearTimeout(mostrarAlerta.t);
    mostrarAlerta.t = setTimeout(function () { alerta = null; pintar(); }, 9000);
  }

  function estadoConexion(texto, mal) {
    var c = $('arb-conexion');
    c.textContent = texto;
    c.className = 'arb-conexion' + (mal ? ' mal' : '');
  }

  function enviar() {
    if (enviando || !cola.length) {
      if (!cola.length) estadoConexion('Todo guardado ✓');
      return;
    }
    enviando = true;
    var a = cola[0];
    var cuerpo = Object.assign({}, a);
    delete cuerpo.nombreJugador; delete cuerpo.nombreJugador2;
    if (a.accion === 'asignar') { if (a.objetivo) cuerpo.clienteId = a.objetivo; delete cuerpo.objetivo; }
    estadoConexion('Guardando…');
    fetch('/api/arbitro/' + id, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo), credentials: 'same-origin',
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, status: r.status, datos: d }; });
    }).then(function (res) {
      enviando = false;
      if (res.ok) {
        cola.shift(); guardarCola();
        if (res.datos.aviso) mostrarAlerta(res.datos.aviso);
        estado = res.datos; desfase = res.datos.ahora - Date.now();
        pintar(); enviar();
      } else if (res.status === 401) {
        estadoConexion('Tu sesión terminó. Abre el panel otra vez; lo pendiente se enviará después.', true);
      } else {
        cola.shift(); guardarCola();
        estadoConexion(res.datos.error || 'No se pudo guardar.', true);
        pintar();
        setTimeout(enviar, 1500);
      }
    }).catch(function () {
      enviando = false;
      estadoConexion('Sin señal: ' + cola.length + ' pendiente(s). Se enviarán solos.', true);
      setTimeout(enviar, 4000);
    });
  }

  // Cambios hechos desde otro celular.
  setInterval(function () {
    if (cola.length || enviando || document.hidden) return;
    fetch('/api/arbitro/' + id, { cache: 'no-store', credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (d && !cola.length) { estado = d; desfase = d.ahora - Date.now(); pintar(); }
    }).catch(function () {});
  }, 10000);

  setInterval(function () {
    var v = vista();
    if (v.p.estado !== 'programado') $('arb-reloj').textContent = L.reloj(v.p, v.ahora, 'reloj');
  }, 500);
  window.addEventListener('online', enviar);
  window.addEventListener('beforeunload', function (e) { if (cola.length) { e.preventDefault(); e.returnValue = ''; } });

  armarEst();
  pintar();
  enviar();
})();
