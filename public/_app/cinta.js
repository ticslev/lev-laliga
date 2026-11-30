// La Liga Lev — cinta de resultados bajo el menú: partidos en juego y los ya jugados.
// La primera tarjeta es "Mi curso" (o «Elige tu curso»); sus partidos van primero y resaltados.
// Queda fija bajo el menú y se recoge al bajar; al subir un poco, vuelve. Se actualiza sola: cada 20 s si hay partidos en juego, si no cada 2 min.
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
    var primera = fila.querySelector('.ci-curso');
    var mias = [];
    tarjetas.forEach(function (t) {
      var es = Boolean(mio) && t.dataset.cursos.split(',').indexOf(mio) >= 0;
      t.classList.toggle('ci-mio', es);
      if (es) mias.push(t);
    });
    // Los de mi curso adelante, sin cambiar el orden entre ellos (en juego primero, luego los más recientes).
    var ancla = primera ? primera.nextSibling : fila.firstChild;
    for (var i = 0; i < mias.length; i++) fila.insertBefore(mias[i], ancla);
  }

  function cargar() {
    clearTimeout(temporizador);
    if (document.hidden) { temporizador = setTimeout(cargar, 20000); return; }
    var mio = miCurso();
    fetch('/api/cinta' + (mio ? '?curso=' + encodeURIComponent(mio) : ''), { cache: 'no-store' })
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
        document.body.classList.toggle('con-cinta', Boolean(d.html));
        medir();
        temporizador = setTimeout(cargar, d.vivo ? 20000 : 120000);
      })
      .catch(function () { temporizador = setTimeout(cargar, 60000); });
  }

  document.addEventListener('visibilitychange', function () { if (!document.hidden) cargar(); });
  // Si cambian "Mi curso" en esta u otra pestaña, se reordena.
  window.addEventListener('storage', function (e) { if (e.key === 'laliga-mi-curso') { ultimo = ''; cargar(); } });
  window.addEventListener('laliga:mi-curso', function () { ultimo = ''; cargar(); });

  // Fija bajo el menú; se recoge al bajar y vuelve al subir.
  var cab = document.querySelector('.cabecera');
  function medir() { if (cab) document.documentElement.style.setProperty('--alto-cab', cab.offsetHeight + 'px'); }
  var previo = window.scrollY;
  var esperando = false;
  window.addEventListener('scroll', function () {
    if (esperando) return;
    esperando = true;
    requestAnimationFrame(function () {
      esperando = false;
      var y = window.scrollY;
      if (y > previo + 6 && y > 140) caja.classList.add('recogida');
      else if (y < previo - 6 || y < 80) caja.classList.remove('recogida');
      document.body.classList.toggle('cinta-recogida', caja.classList.contains('recogida'));
      previo = y;
    });
  }, { passive: true });
  window.addEventListener('resize', medir);
  medir();
  cargar();
})();
