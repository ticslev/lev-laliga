// La Liga Lev — página del reglamento: ficha por nivel y buscador.
(function () {
  'use strict';
  document.querySelectorAll('[data-nivel]').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('[data-nivel]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      document.querySelectorAll('.rg-ficha').forEach(function (f) { f.hidden = f.dataset.cat !== b.dataset.nivel; });
    });
  });
  var buscar = document.getElementById('rg-buscar');
  if (!buscar) return;
  var limpio = function (t) { return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
  buscar.addEventListener('input', function () {
    var q = limpio(buscar.value.trim());
    var alguno = false;
    document.querySelectorAll('.rg-cap').forEach(function (cap) {
      var visibles = 0;
      cap.querySelectorAll('.rg-art').forEach(function (a) {
        var si = !q || limpio(a.textContent).indexOf(q) >= 0;
        a.hidden = !si;
        if (si) visibles++;
      });
      cap.hidden = !visibles;
      if (q) cap.open = visibles > 0;
      if (visibles) alguno = true;
    });
    document.getElementById('rg-sin').hidden = alguno;
  });
})();
