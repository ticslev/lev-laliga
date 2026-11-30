// La Liga Lev — cinta de resultados bajo el menú: partidos en juego y los ya jugados.
// Los de "Mi curso" van primero y resaltados. Se actualiza sola: cada 20 s si hay partidos en juego, si no cada 2 min.
(function () {
  'use strict';
  var caja = document.getElementById('cinta');
  if (!caja || !window.fetch) return;
  var temporizador = null;
  var ultimo = '';

  function miCurso() {
    try { var c = JSON.parse(localStorage.getItem('laliga-mi-curso') || 'null'); return c && c.id ? String(c.id) : null; } catch (e) { return null; }
  }

  function ordenar() {
    var fila = caja.querySelector('.cinta-fila');
    if (!fila) return;
    var mio = miCurso();
    var tarjetas = Array.prototype.slice.call(fila.querySelectorAll('.ci[data-cursos]'));
    var mias = [];
    tarjetas.forEach(function (t) {
      var es = Boolean(mio) && t.dataset.cursos.split(',').indexOf(mio) >= 0;
      t.classList.toggle('ci-mio', es);
      if (es) mias.push(t);
    });
    // Los de mi curso adelante, sin cambiar el orden entre ellos (en juego primero, luego los más recientes).
    for (var i = mias.length - 1; i >= 0; i--) fila.insertBefore(mias[i], fila.firstChild);
  }

  function reordenar() { if (ultimo) { caja.innerHTML = ultimo; ordenar(); } }

  function cargar() {
    clearTimeout(temporizador);
    if (document.hidden) { temporizador = setTimeout(cargar, 20000); return; }
    fetch('/api/cinta', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d) return;
        if (d.html !== ultimo) {
          var desplazado = (caja.querySelector('.cinta-fila') || {}).scrollLeft || 0;
          caja.innerHTML = d.html; // HTML armado y escapado por el servidor
          ultimo = d.html;
          ordenar();
          var fila = caja.querySelector('.cinta-fila');
          if (fila) fila.scrollLeft = desplazado;
        }
        caja.hidden = !d.html;
        temporizador = setTimeout(cargar, d.vivo ? 20000 : 120000);
      })
      .catch(function () { temporizador = setTimeout(cargar, 60000); });
  }

  document.addEventListener('visibilitychange', function () { if (!document.hidden) cargar(); });
  // Si cambian "Mi curso" en esta u otra pestaña, se reordena.
  window.addEventListener('storage', function (e) { if (e.key === 'laliga-mi-curso') reordenar(); });
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-mi-curso], .hc-curso')) setTimeout(reordenar, 300); });
  cargar();
})();
