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
      default: return { titulo: ev.detalle || 'Nota', detalle: ev.equipo };
    }
  }

  function fila(ev, disciplina) {
    var d = describir(ev, disciplina);
    var li = crear('li', d.destacado ? 'r-gol' : d.sistema ? 'r-sistema' : '');
    li.appendChild(crear('span', 'r-min', ev.minuto !== null && ev.minuto !== undefined ? ev.minuto + "'" : ''));
    li.appendChild(icono(ev, disciplina));
    var cuerpo = crear('span', 'r-texto');
    cuerpo.appendChild(crear('b', '', d.titulo));
    if (d.detalle) cuerpo.appendChild(crear('span', '', d.detalle));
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

  window.LigaEventos = { fila: fila, describir: describir, reloj: reloj, PERIODO: PERIODO, crear: crear };
})();
