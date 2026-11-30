// La Liga Lev — cómo se cuenta cada registro del partido (lo usan la página pública y el panel del árbitro).
(function () {
  'use strict';
  var PERIODO = { futbol: 'tiempo', futsal: 'tiempo', basquet: 'tiempo', voley: 'set', otro: 'periodo' };
  var BARRAS = ['sin novedad', 'advertencia', 'retiro o reubicación', 'suspensión'];

  function crear(etiqueta, clase, texto) {
    var el = document.createElement(etiqueta);
    if (clase) el.className = clase;
    if (texto !== undefined && texto !== null) el.textContent = texto;
    return el;
  }

  // Balón del deporte (el mismo de los íconos de cada partido): fútbol blanco y negro, básquet naranja.
  var BALON = {
    futbol: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><clipPath id="ic-cb"><circle cx="12" cy="12" r="10"/></clipPath></defs><circle cx="12" cy="12" r="10" fill="#fff"/><g clip-path="url(#ic-cb)" fill="#17112b"><polygon points="12.00,8.10 15.71,10.79 14.29,15.16 9.71,15.16 8.29,10.79"/><polygon points="12.00,5.40 8.67,2.98 9.94,-0.93 14.06,-0.93 15.33,2.98"/><polygon points="18.28,9.96 19.55,6.05 23.66,6.05 24.93,9.96 21.61,12.38"/><polygon points="15.88,17.34 19.99,17.34 21.27,21.25 17.94,23.67 14.61,21.25"/><polygon points="8.12,17.34 9.39,21.25 6.06,23.67 2.73,21.25 4.01,17.34"/><polygon points="5.72,9.96 2.39,12.38 -0.93,9.96 0.34,6.05 4.45,6.05"/></g><path d="M12.00 8.10L12.00 5.20M15.71 10.79L18.47 9.90M14.29 15.16L16.00 17.50M9.71 15.16L8.00 17.50M8.29 10.79L5.53 9.90" stroke="#17112b" stroke-width="1.3"/><circle cx="12" cy="12" r="10" fill="none" stroke="#17112b" stroke-width="1.6"/></svg>',
    basquet: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#ef8a2e" stroke="#5a2a08" stroke-width="1.6"/><path d="M2 12h20M12 2v20M5 4.8c3 2.4 4.4 4.8 4.4 7.2S8 16.8 5 19.2M19 4.8c-3 2.4-4.4 4.8-4.4 7.2s1.4 4.8 4.4 7.2" stroke="#5a2a08" stroke-width="1.4" fill="none"/></svg>',
  };
  BALON.futsal = BALON.futbol;

  // Íconos de las estadísticas (trazo simple).
  var ICONOS_EST = {
    est_arco: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
    est_fuera: '<path d="M5 19 19 5"/><path d="M9 5h10v10"/>',
    est_esquina: '<path d="M6 21V4"/><path d="M6 4h11l-3 4 3 4H6"/>',
    est_falta: '<path d="M7 7l10 10M17 7 7 17"/>',
    est_atajada: '<path d="M8 13V6a1.5 1.5 0 0 1 3 0v5M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6a1.5 1.5 0 0 1 3 0v7a6 6 0 0 1-6 6h-1a5 5 0 0 1-4-2l-2.5-3.5a1.5 1.5 0 0 1 2.4-1.8L8 13"/>',
    est_rebote: '<path d="M4 18c3-9 5-12 8-12s5 3 8 12"/><path d="M17 15l3 3 1-4"/>',
    est_robo: '<path d="M5 12h12"/><path d="M13 7l5 5-5 5"/><circle cx="5" cy="12" r="1.5"/>',
  };

  function icono(ev, disciplina) {
    if (ev.tipo === 'gol' && BALON[disciplina]) {
      var span = crear('span', 'ic-dep ic-dep-ev');
      span.innerHTML = BALON[disciplina]; // SVG fijo de este archivo
      span.setAttribute('aria-hidden', 'true');
      return span;
    }
    if (ev.tipo === 'gol') {
      var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('class', 'ic-gol');
      svg.setAttribute('aria-hidden', 'true');
      svg.innerHTML = '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z" fill="currentColor"/>';
      return svg;
    }
    if (ev.tipo === 'amarilla' || ev.tipo === 'roja') return crear('span', 'ic-tarjeta ic-' + ev.tipo);
    if (ev.tipo === 'descalificante') return crear('span', 'ic-tarjeta ic-roja');
    if (ev.tipo === 'falta' || ev.tipo === 'tecnica') return crear('span', 'ic-falta', ev.tipo === 'tecnica' ? 'T' : 'F');
    if (ev.tipo === 'lesion') return crear('span', 'ic-falta', '+');
    if (ev.tipo === 'cambio') return crear('span', 'ic-cambio', '⇄');
    if (ICONOS_EST[ev.tipo]) {
      var est = crear('span', 'ic-est');
      est.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONOS_EST[ev.tipo] + '</svg>'; // SVG fijo de este archivo
      return est;
    }
    return crear('span');
  }

  function nombreJugador(ev) {
    return ev.jugador ? (ev.dorsal !== null && ev.dorsal !== undefined ? ev.jugador + ' (' + ev.dorsal + ')' : ev.jugador) : null;
  }

  // Devuelve { titulo, detalle, destacado }
  function describir(ev, disciplina) {
    var periodo = PERIODO[disciplina] || 'tiempo';
    var n = ev.periodo || 1;
    var j = nombreJugador(ev);
    switch (ev.tipo) {
      case 'gol':
        if (disciplina === 'voley') return { titulo: 'Set para ' + (ev.equipo || ''), detalle: '', destacado: true };
        if (disciplina === 'basquet' || disciplina === 'otro') return { titulo: '+' + ev.valor + (j ? ' · ' + j : ''), detalle: ev.equipo, destacado: ev.valor >= 3 };
        if (ev.detalle === 'autogol') return { titulo: '¡GOL! (en contra)', detalle: (j ? j + ' · ' : '') + 'suma para ' + ev.equipo, destacado: true };
        return { titulo: '¡GOL!' + (j ? ' ' + j : ''), detalle: ev.equipo, destacado: true };
      case 'amarilla': return { titulo: 'Amarilla' + (j ? ' a ' + j : ''), detalle: ev.equipo };
      case 'roja': return { titulo: 'Roja' + (j ? ' a ' + j : ''), detalle: ev.equipo };
      case 'cambio': return { titulo: 'Cambio en ' + ev.equipo, detalle: [ev.jugador ? 'Entra ' + ev.jugador : '', ev.jugador2 ? 'sale ' + ev.jugador2 : ''].filter(Boolean).join(', ') };
      case 'inicio': return { titulo: n === 1 ? 'Comienza el partido' : 'Comienza el ' + n + '.º ' + periodo, sistema: true };
      case 'entretiempo': return { titulo: 'Fin del ' + n + '.º ' + periodo, sistema: true };
      case 'falta': return { titulo: 'Falta' + (j ? ' de ' + j : ''), detalle: ev.equipo };
      case 'tecnica': return { titulo: 'Falta técnica' + (j ? ' a ' + j : ''), detalle: ev.equipo };
      case 'descalificante': return { titulo: 'Falta descalificante' + (j ? ' a ' + j : ''), detalle: ev.equipo };
      case 'lesion': return { titulo: 'Lesión' + (j ? ' · ' + j : ''), detalle: [ev.equipo, ev.detalle].filter(Boolean).join(' · ') };
      case 'conducta': return { titulo: 'Conducta' + (j ? ' · ' + j : ''), detalle: [ev.equipo, ev.detalle].filter(Boolean).join(' · ') };
      case 'barras': return { titulo: 'Barras: ' + (BARRAS[ev.valor] || ''), detalle: [ev.equipo, ev.detalle].filter(Boolean).join(' · ') };
      case 'fin':
        if (ev.detalle === 'incomparecencia') return { titulo: 'Final: ' + (ev.decision || 'incomparecencia'), sistema: true };
        return { titulo: ev.detalle === 'penales' ? 'Final del partido (se definió por ' + (disciplina === 'basquet' ? 'tiros libres' : 'penales') + ')' : 'Final del partido', sistema: true };
      case 'est_arco': return { titulo: 'Remate al arco', detalle: ev.equipo, menor: true };
      case 'est_fuera': return { titulo: 'Remate afuera', detalle: ev.equipo, menor: true };
      case 'est_esquina': return { titulo: 'Tiro de esquina', detalle: ev.equipo, menor: true };
      case 'est_falta': return { titulo: 'Falta', detalle: ev.equipo, menor: true };
      case 'est_atajada': return { titulo: 'Atajada', detalle: ev.equipo, menor: true };
      case 'est_rebote': return { titulo: 'Rebote', detalle: ev.equipo, menor: true };
      case 'est_robo': return { titulo: 'Robo', detalle: ev.equipo, menor: true };
      default: return { titulo: ev.detalle || 'Nota', detalle: ev.equipo };
    }
  }

  function fila(ev, disciplina) {
    var d = describir(ev, disciplina);
    var li = crear('li', d.destacado ? 'r-gol' : d.sistema ? 'r-sistema' : d.menor ? 'r-menor' : '');
    li.appendChild(crear('span', 'r-min', ev.minuto !== null && ev.minuto !== undefined ? ev.minuto + "'" : ''));
    li.appendChild(icono(ev, disciplina));
    var cuerpo = crear('span', 'r-texto');
    cuerpo.appendChild(crear('b', '', d.titulo));
    if (d.menor && ev.sigla) cuerpo.appendChild(crear('span', '', ev.sigla));
    else if (d.detalle) cuerpo.appendChild(crear('span', '', d.detalle));
    li.appendChild(cuerpo);
    return li;
  }

  function reloj(p, ahora, formato) {
    var seg = (p.relojBase || 0) + (p.relojInicio ? Math.max(0, Math.floor((ahora - p.relojInicio) / 1000)) : 0);
    if (formato === 'minuto') return (Math.floor(seg / 60) + 1) + "'";
    var m = Math.floor(seg / 60);
    var s = seg % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  // ---------- Estadísticas por equipo ----------
  // Cada fila: título y cómo contar un registro. Los goles cuentan solos como remate al arco.
  function esEstadistica(ev) { return String(ev.tipo || '').indexOf('est_') === 0; }
  function golPropio(ev) { return ev.tipo === 'gol' && ev.detalle !== 'autogol'; }
  var FILAS = {
    futbol: [
      { titulo: 'Goles', cuenta: function (ev) { return ev.tipo === 'gol' ? 1 : 0; } },
      { titulo: 'Remates al arco', cuenta: function (ev) { return ev.tipo === 'est_arco' || golPropio(ev) ? 1 : 0; } },
      { titulo: 'Remates afuera', cuenta: function (ev) { return ev.tipo === 'est_fuera' ? 1 : 0; } },
      { titulo: 'Tiros de esquina', cuenta: function (ev) { return ev.tipo === 'est_esquina' ? 1 : 0; } },
      { titulo: 'Faltas', cuenta: function (ev) { return ev.tipo === 'est_falta' ? 1 : 0; } },
      { titulo: 'Atajadas', cuenta: function (ev) { return ev.tipo === 'est_atajada' ? 1 : 0; } },
      { titulo: 'Tarjetas amarillas', cuenta: function (ev) { return ev.tipo === 'amarilla' ? 1 : 0; } },
      { titulo: 'Tarjetas rojas', cuenta: function (ev) { return ev.tipo === 'roja' ? 1 : 0; }, siHay: true },
    ],
    basquet: [
      { titulo: 'Puntos', cuenta: function (ev) { return ev.tipo === 'gol' ? ev.valor || 1 : 0; } },
      { titulo: 'Dobles', cuenta: function (ev) { return ev.tipo === 'gol' && ev.valor === 2 ? 1 : 0; } },
      { titulo: 'Triples', cuenta: function (ev) { return ev.tipo === 'gol' && ev.valor === 3 ? 1 : 0; } },
      { titulo: 'Tiros libres', cuenta: function (ev) { return ev.tipo === 'gol' && ev.valor === 1 ? 1 : 0; } },
      { titulo: 'Faltas', cuenta: function (ev) { return ev.tipo === 'falta' || ev.tipo === 'tecnica' || ev.tipo === 'descalificante' ? 1 : 0; } },
      { titulo: 'Rebotes', cuenta: function (ev) { return ev.tipo === 'est_rebote' ? 1 : 0; }, siHay: true },
      { titulo: 'Robos', cuenta: function (ev) { return ev.tipo === 'est_robo' ? 1 : 0; }, siHay: true },
    ],
  };
  FILAS.futsal = FILAS.futbol;

  // periodo: número del tiempo, o null para todo el partido. Devuelve [{ titulo, l, v }].
  function estadisticas(eventos, p, periodo) {
    var filas = FILAS[p.torneo.disciplina];
    if (!filas) return [];
    var lista = eventos.filter(function (ev) { return !ev.duplicadoDe && (periodo == null || (ev.periodo || 1) === periodo); });
    return filas.map(function (f) {
      var l = 0, v = 0;
      lista.forEach(function (ev) {
        var n = f.cuenta(ev);
        if (!n) return;
        if (ev.equipoId === p.local.id) l += n; else if (ev.equipoId === p.visita.id) v += n;
      });
      return { titulo: f.titulo, l: l, v: v, siHay: f.siHay };
    }).filter(function (f) { return !f.siHay || f.l || f.v; });
  }
  function hayEstadisticas(eventos) { return eventos.some(esEstadistica); }

  // Tiempos ya terminados: al final del partido, todos; en el descanso, hasta el actual; jugando, los anteriores.
  function tiemposCerrados(p) {
    if (p.estado === 'finalizado') return p.periodo || 0;
    if (p.estado === 'entretiempo') return p.periodo || 0;
    if (p.estado === 'en_vivo') return Math.max(0, (p.periodo || 1) - 1);
    return 0;
  }

  // Dibuja el resumen con barras y pestañas (1.er tiempo, 2.º tiempo… y Partido al final).
  function pintarEstadisticas(caja, estado, elegido) {
    var p = estado.partido;
    var cerrados = tiemposCerrados(p);
    var vivo = p.estado === 'en_vivo' || p.estado === 'entretiempo';
    caja.textContent = '';
    // Visible desde que empieza el partido (con barras en vivo); al terminar, solo si alguien llevó estadísticas.
    if (!FILAS[p.torneo.disciplina] || (!vivo && (!cerrados || !hayEstadisticas(estado.eventos)))) { caja.hidden = true; return elegido; }
    caja.hidden = false;
    var nombre = PERIODO[p.torneo.disciplina] || 'tiempo';
    var pestanas = [];
    if (vivo) pestanas.push({ clave: 'v', texto: 'En vivo' });
    for (var i = 1; i <= cerrados; i++) pestanas.push({ clave: i, texto: i + (i === 1 ? '.er ' : '.º ') + nombre });
    if (p.estado === 'finalizado') pestanas.push({ clave: 'p', texto: 'Partido' });
    var claves = pestanas.map(function (x) { return x.clave; });
    if (claves.indexOf(elegido) < 0) elegido = vivo ? 'v' : claves[claves.length - 1];
    var cab = crear('div', 'est-cab');
    cab.appendChild(crear('h2', 'titulo-panel', 'ESTADÍSTICAS'));
    cab.appendChild(crear('span', 'est-fuente', p.estado === 'finalizado' ? 'Final del partido' : elegido === 'v' ? 'Se actualiza en vivo' : 'Fin del ' + elegido + (elegido === 1 ? '.er ' : '.º ') + nombre));
    caja.appendChild(cab);
    var tabs = crear('div', 'est-pestanas');
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', 'Periodo');
    pestanas.forEach(function (x) {
      var b = crear('button', '', x.texto);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(x.clave === elegido));
      b.addEventListener('click', function () { caja.dataset.elegido = String(x.clave); pintarEstadisticas(caja, estado, x.clave); });
      tabs.appendChild(b);
    });
    if (pestanas.length > 1) caja.appendChild(tabs);
    var nombres = crear('div', 'est-equipos');
    nombres.appendChild(crear('b', '', p.local.nombre));
    nombres.appendChild(crear('b', '', p.visita.nombre));
    caja.appendChild(nombres);
    estadisticas(estado.eventos, p, elegido === 'p' || elegido === 'v' ? null : elegido).forEach(function (f) {
      var m = Math.max(f.l, f.v, 1);
      var fila = crear('div', 'est-fila');
      var cab2 = crear('div', 'est-fila-cab');
      cab2.appendChild(crear('b', f.l >= f.v ? '' : 'menor', String(f.l)));
      cab2.appendChild(crear('span', '', f.titulo));
      cab2.appendChild(crear('b', f.v >= f.l ? '' : 'menor', String(f.v)));
      fila.appendChild(cab2);
      var barras = crear('div', 'est-barras');
      ['l', 'v'].forEach(function (lado) {
        var pista = crear('div', 'est-pista est-' + lado);
        var lleno = crear('div', 'est-lleno');
        lleno.style.width = Math.round(100 * f[lado] / m) + '%';
        pista.appendChild(lleno);
        barras.appendChild(pista);
      });
      fila.appendChild(barras);
      caja.appendChild(fila);
    });
    return elegido;
  }

  window.LigaEventos = {
    fila: fila, describir: describir, reloj: reloj, PERIODO: PERIODO, crear: crear,
    esEstadistica: esEstadistica, estadisticas: estadisticas, pintarEstadisticas: pintarEstadisticas, BALON: BALON,
  };
})();
