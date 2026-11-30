// La Liga Lev — hoja de vocalía: verificación de nóminas, firmas con el dedo y hoja oficial.
(function () {
  'use strict';
  var $ = function (s) { return document.getElementById(s); };

  function aviso(texto, malo) {
    var t = $('toast');
    if (!t) { if (malo) alert(texto); return; }
    $('toast-texto').textContent = texto;
    t.hidden = false;
    t.classList.toggle('toast-error', Boolean(malo));
    clearTimeout(aviso.temp);
    aviso.temp = setTimeout(function () { t.hidden = true; }, 3500);
  }

  function enviar(url, datos) {
    return fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(datos),
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) throw new Error(d.error || 'No se pudo guardar.');
        return d;
      });
    });
  }

  function abrir(dialogo) { if (dialogo.showModal) dialogo.showModal(); else dialogo.setAttribute('open', ''); }

  // ---------- Hoja oficial ----------
  if ($('imprimir')) $('imprimir').addEventListener('click', function () { window.print(); });

  // ---------- Antes del partido ----------
  var form = $('form-verificar');
  if (form) {
    form.querySelectorAll('.mesa-equipo').forEach(function (caja) {
      var max = Number(caja.dataset.maximo);
      var min = Number(caja.dataset.minimo);
      var cuenta = caja.querySelector('[data-cuenta]');
      var casillas = caja.querySelectorAll('input[type=checkbox]');
      function contar() {
        var n = 0;
        casillas.forEach(function (c) { if (c.checked) n++; c.closest('.mesa-jugador').classList.toggle('elegido', c.checked); });
        cuenta.textContent = n + '/' + max + (n < min ? ' · faltan ' + (min - n) : ' ✓');
        cuenta.classList.toggle('falta', n < min);
        return n;
      }
      casillas.forEach(function (c) {
        c.addEventListener('change', function () {
          if (contar() > max) { c.checked = false; contar(); alert('Máximo ' + max + ' jugadores por equipo en la hoja.'); return; }
          if (c.checked) {
            var cam = c.closest('.mesa-jugador').querySelector('.mesa-camiseta');
            if (cam && !cam.value) cam.focus();
          }
        });
      });
      contar();
    });

    var ausente = $('hoja-ausente');
    $('no-se-presento').addEventListener('click', function () { abrir(ausente); });
    ausente.addEventListener('close', function () {
      var lado = ausente.returnValue;
      if (!lado || lado === 'cancelar') return;
      var texto = lado === 'ambos' ? 'ninguno de los dos equipos se presentó' : 'no se presentó el equipo elegido';
      if (!confirm('Confirmas que ' + texto + '? El partido se cierra con el resultado del reglamento.')) return;
      var id = $('no-se-presento').dataset.partido;
      enviar('/api/arbitro/' + id, { accion: 'no_se_presento', lado: lado, t: Date.now() })
        .then(function () { location.href = '/arbitro/' + id + '/cierre/'; })
        .catch(function (e) { alert(e.message); });
    });
  }

  // ---------- Cierre y firmas ----------
  var mesa = $('mesa-cierre');
  if (!mesa) return;
  var url = location.pathname;

  // Antes de recargar (al firmar), se guarda lo escrito para no perderlo.
  function datosCierre() {
    return { accion: 'guardar', observaciones: $('observaciones').value, penalesLocal: $('penales-local') ? $('penales-local').value : '', penalesVisita: $('penales-visita') ? $('penales-visita').value : '' };
  }
  function recargar(texto) {
    aviso(texto);
    var seguir = function () { setTimeout(function () { location.reload(); }, 500); };
    if ($('guardar-cierre')) enviar(url, datosCierre()).then(seguir, seguir); else seguir();
  }

  if ($('guardar-cierre')) {
    $('guardar-cierre').addEventListener('click', function () {
      enviar(url, datosCierre()).then(function (d) { aviso(d.mensaje); }).catch(function (e) { aviso(e.message, true); });
    });
  }

  if ($('cerrar-hoja')) {
    $('cerrar-hoja').addEventListener('click', function () {
      // Guarda primero lo escrito y luego cierra.
      enviar(url, datosCierre())
        .then(function () { return enviar(url, { accion: 'cerrar' }); })
        .then(function (d) { aviso(d.mensaje); setTimeout(function () { location.href = d.ir || url; }, 900); })
        .catch(function (e) { aviso(e.message, true); });
    });
  }

  mesa.querySelectorAll('[data-nego]').forEach(function (b) {
    b.addEventListener('click', function () {
      var nombre = prompt('Nombre de quien no firma (queda constancia, Art. 12):', b.dataset.nombre || '');
      if (nombre === null) return;
      enviar(url, { accion: 'firma', rol: b.dataset.nego, nombre: nombre, nego: true })
        .then(function (d) { recargar(d.mensaje); }).catch(function (e) { aviso(e.message, true); });
    });
  });
  mesa.querySelectorAll('[data-borrar]').forEach(function (b) {
    b.addEventListener('click', function () {
      enviar(url, { accion: 'borrar_firma', rol: b.dataset.borrar })
        .then(function (d) { recargar(d.mensaje); }).catch(function (e) { aviso(e.message, true); });
    });
  });

  // Lienzo de firma: los trazos se guardan como el atributo "d" de un SVG de 300 × 120.
  var dialogo = $('hoja-firma');
  var lienzo = $('firma-canvas');
  var ctx = lienzo.getContext('2d');
  var trazos = [];
  var actual = null;
  var rol = null;

  function limpiar() {
    trazos = [];
    ctx.clearRect(0, 0, lienzo.width, lienzo.height);
  }
  function punto(ev) {
    var r = lienzo.getBoundingClientRect();
    return [(ev.clientX - r.left) / r.width * 300, (ev.clientY - r.top) / r.height * 120];
  }
  function dibujar(a, b) {
    var k = lienzo.width / 300;
    ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#17112b';
    ctx.beginPath(); ctx.moveTo(a[0] * k, a[1] * k); ctx.lineTo(b[0] * k, b[1] * k); ctx.stroke();
  }
  lienzo.addEventListener('pointerdown', function (ev) {
    ev.preventDefault();
    lienzo.setPointerCapture(ev.pointerId);
    actual = [punto(ev)];
    trazos.push(actual);
  });
  lienzo.addEventListener('pointermove', function (ev) {
    if (!actual) return;
    var p = punto(ev);
    var ult = actual[actual.length - 1];
    if (Math.abs(p[0] - ult[0]) + Math.abs(p[1] - ult[1]) < 1.2) return;
    dibujar(ult, p);
    actual.push(p);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { lienzo.addEventListener(n, function () { actual = null; }); });

  function camino() {
    return trazos.filter(function (t) { return t.length > 1; }).map(function (t) {
      return t.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    }).join(' ');
  }

  mesa.querySelectorAll('[data-firmar]').forEach(function (b) {
    b.addEventListener('click', function () {
      rol = b.dataset.firmar;
      $('firma-rol').textContent = b.dataset.etiqueta;
      $('firma-nombre').value = b.dataset.nombre || '';
      limpiar();
      abrir(dialogo);
    });
  });
  $('firma-borrar').addEventListener('click', limpiar);
  $('firma-listo').addEventListener('click', function () {
    var d = camino();
    if (!d) { aviso('Dibuja la firma con el dedo.', true); return; }
    if (!$('firma-nombre').value.trim()) { $('firma-nombre').focus(); aviso('Escribe el nombre de quien firma.', true); return; }
    enviar(url, { accion: 'firma', rol: rol, nombre: $('firma-nombre').value, trazo: d })
      .then(function (res) { dialogo.close(); recargar(res.mensaje); })
      .catch(function (e) { aviso(e.message, true); });
  });
})();
