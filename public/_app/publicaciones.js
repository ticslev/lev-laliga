// La Liga Lev — Publicaciones por paralelo.
// Dibuja en el navegador (canvas) el post del día (1080 × 1350, con la fecha) o la historia de la semana
// (1080 × 1920) de cada paralelo con los datos actuales del calendario. Comparte con el menú del celular
// (WhatsApp, Instagram, Gmail…), descarga una por una o todas en un .zip, y avisa al sitio cuál se envió.
(function () {
  'use strict';
  var nodo = document.getElementById('datos-publicaciones');
  if (!nodo) return;
  var D = JSON.parse(nodo.textContent);
  var $ = function (s) { return document.getElementById(s); };
  var ORO = '#f5b82e', NOCHE = '#120b24', SUP = 'rgba(255,255,255,0.08)', LINEA = 'rgba(255,255,255,0.18)', T2 = '#cfc6ee', T3 = '#b9aee0';
  var TIT = '"Barlow Condensed", "Arial Narrow", sans-serif';
  var CUE = 'Inter, system-ui, sans-serif';
  var cache = {}; // n -> Promise<Blob>

  function aviso(t, malo) {
    var x = $('toast'); if (!x) return;
    $('toast-texto').textContent = t; x.hidden = false; x.classList.toggle('toast-error', Boolean(malo));
    clearTimeout(aviso.t); aviso.t = setTimeout(function () { x.hidden = true; }, 3500);
  }

  // ---------- Recursos ----------
  function imagenSvg(svg) {
    if (svg.indexOf('xmlns=') < 0) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    return new Promise(function (ok, mal) {
      var im = new Image();
      im.onload = function () { ok(im); };
      im.onerror = mal;
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }
  var recursos = Promise.all([
    imagenSvg(D.simbolo), imagenSvg(D.balones.futbol), imagenSvg(D.balones.basquet),
    document.fonts ? Promise.all(['800 100px "Barlow Condensed"', '700 100px "Barlow Condensed"', '400 30px Inter', '600 30px Inter', '700 30px Inter', '800 30px Inter']
      .map(function (f) { return document.fonts.load(f).catch(function () {}); })) : null,
  ]).then(function (r) { return { simbolo: r[0], futbol: r[1], basquet: r[2] }; });

  // ---------- Dibujo ----------
  function redondo(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function texto(c, t, x, y, o) {
    var tam = o.tam;
    c.font = (o.peso || 400) + ' ' + tam + 'px ' + (o.familia || CUE);
    if (o.max) while (c.measureText(t).width > o.max && tam > 10) { tam -= 2; c.font = (o.peso || 400) + ' ' + tam + 'px ' + (o.familia || CUE); }
    c.fillStyle = o.color || '#fff'; c.textAlign = o.alinear || 'left'; c.textBaseline = o.base || 'alphabetic';
    if (o.espacio && 'letterSpacing' in c) c.letterSpacing = o.espacio + 'px';
    c.fillText(t, x, y);
    if ('letterSpacing' in c) c.letterSpacing = '0px';
    return c.measureText(t).width;
  }
  // Escudo del paralelo (opción A): forma por nivel, color, 3 letras y cinta del curso.
  function escudo(c, eq, x, y, w, conCinta) {
    var s = w / 100, forma = new Path2D(eq.forma);
    c.save(); c.translate(x, y); c.scale(s, s);
    c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = eq.hex; c.fill(forma);
    c.shadowColor = 'transparent';
    c.save(); c.translate(50, 30); c.scale(0.98, 0.5); c.translate(-50, -30); c.fillStyle = 'rgba(255,255,255,.14)'; c.fill(forma); c.restore();
    c.save(); c.translate(50, 55); c.scale(0.84, 0.84); c.translate(-50, -55); c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 2.5; c.stroke(forma); c.restore();
    var cinta = conCinta !== false && eq.cinta;
    var sigla = String(eq.sigla || '?').slice(0, 4);
    texto(c, sigla, 50, cinta ? 62 : 68, { tam: sigla.length > 3 ? 28 : 34, peso: 800, familia: TIT, alinear: 'center' });
    if (cinta) {
      var ancho = eq.cinta.length * 8 + 16;
      c.fillStyle = ORO; redondo(c, 50 - ancho / 2, 72, ancho, 15, 4); c.fill();
      texto(c, eq.cinta, 50, 83.5, { tam: 10, peso: 800, color: '#17112b', alinear: 'center' });
    }
    c.restore();
  }
  // Ícono del deporte (balón real + M/F).
  function icono(c, R, disciplina, rama, x, y, t) {
    c.fillStyle = '#efeaff'; c.beginPath(); c.arc(x + t / 2, y + t / 2, t / 2, 0, Math.PI * 2); c.fill();
    var b = disciplina === 'basquet' ? R.basquet : R.futbol;
    c.drawImage(b, x + t * 0.1, y + t * 0.1, t * 0.8, t * 0.8);
    var letra = rama === 'masculino' ? 'M' : rama === 'femenino' ? 'F' : null;
    if (!letra) return;
    var r = t * 0.22, cx = x + t - r * 0.6, cy = y + t - r * 0.6;
    c.fillStyle = '#fff'; c.beginPath(); c.arc(cx, cy, r + 3, 0, Math.PI * 2); c.fill();
    c.fillStyle = letra === 'M' ? '#6a38d8' : '#c04683'; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
    texto(c, letra, cx, cy + r * 0.42, { tam: Math.round(r * 1.2), peso: 800, alinear: 'center' });
  }
  function qr(c, q, x, y, t) {
    c.fillStyle = '#fff'; redondo(c, x - 8, y - 8, t + 16, t + 16, 14); c.fill();
    c.save(); c.translate(x, y); c.scale(t / q.tam, t / q.tam); c.fillStyle = '#17112b'; c.fill(new Path2D(q.d)); c.restore();
  }
  function cabecera(c, R, derecha) {
    c.drawImage(R.simbolo, 60, 56, 76, 76);
    texto(c, 'LA LIGA', 152, 84, { tam: 19, peso: 800, color: T2, espacio: 4 });
    texto(c, 'LEV', 150, 128, { tam: 48, peso: 800, familia: TIT });
    if (derecha) {
      c.font = '800 22px ' + CUE;
      var w = c.measureText(derecha).width + 44;
      c.fillStyle = '#241a42'; redondo(c, 1020 - w, 70, w, 50, 25); c.fill();
      texto(c, derecha, 1020 - w / 2, 103, { tam: 22, peso: 800, color: ORO, alinear: 'center' });
    }
  }
  function mayus(t) { return String(t || '').toUpperCase(); }
  function titulo(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : t; }

  function relativo(fecha) {
    if (!fecha) return 'JUEGA';
    if (fecha === D.hoy) return 'HOY JUEGA';
    var m = new Date(D.hoy + 'T12:00:00Z'); m.setUTCDate(m.getUTCDate() + 1);
    return fecha === m.toISOString().slice(0, 10) ? 'MAÑANA JUEGA' : 'JUEGA';
  }

  // Post del día: 1080 × 1350.
  function quien(it) { return it.titulo || [it.cursoTexto, it.equipo.nombre].filter(Boolean).join(' '); }

  // Post del partido (uno por partido, los dos equipos frente a frente): 1080 × 1350.
  function dibujarPartido(R, it) {
    var c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
    var x = c.getContext('2d'), p = it.partidos[0], A = it.local, B = it.visita;
    var f = it.fondo || { brillo: '#3b1d8f', base: NOCHE };
    var g = x.createRadialGradient(540, 700, 0, 540, 700, 900); g.addColorStop(0, f.brillo); g.addColorStop(0.7, f.base); g.addColorStop(1, f.base);
    x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
    // Un resplandor del color de cada equipo detrás de su escudo
    [[A, 230], [B, 850]].forEach(function (q) {
      var h = x.createRadialGradient(q[1], 700, 0, q[1], 700, 330); h.addColorStop(0, q[0].hex + '77'); h.addColorStop(1, q[0].hex + '00');
      x.fillStyle = h; x.fillRect(0, 380, 1080, 640);
    });
    x.save(); x.translate(540, 1090); x.rotate(-8 * Math.PI / 180); x.fillStyle = ORO; x.fillRect(-800, -50, 1600, 100); x.fillStyle = '#26b0a4'; x.fillRect(-800, 66, 1600, 22); x.restore();
    cabecera(x, R, 'DÍA DE JUEGO ' + p.dia);
    // Título general (sirve se envíe el día que se envíe); en la fase final, la fase.
    var rel = p.fase === 'final' ? '¡GRAN FINAL!' : p.fase === 'semifinal' ? '¡SEMIFINAL!' : 'LA LIGA LEV SE JUEGA';
    texto(x, rel, 540, 300, { tam: rel.length > 14 ? 104 : 120, peso: 800, familia: TIT, color: ORO, alinear: 'center', max: 980 });
    texto(x, p.fecha ? mayus(p.fechaTexto) + (p.porConfirmar ? ' · POR CONFIRMAR' : '') : 'FECHA POR CONFIRMAR', 540, 380, { tam: 50, peso: 700, familia: TIT, color: p.porConfirmar || !p.fecha ? ORO : '#fff', alinear: 'center', max: 980 });
    // Frente a frente
    escudo(x, A, 130, 440, 200, true);
    escudo(x, B, 750, 440, 200, true);
    texto(x, 'VS', 540, 600, { tam: 110, peso: 800, familia: TIT, color: ORO, alinear: 'center' });
    [[A, 230], [B, 850]].forEach(function (q) {
      texto(x, mayus(q[0].nombre), q[1], 740, { tam: 54, peso: 800, familia: TIT, alinear: 'center', max: 440 });
      if (q[0].cursoTexto) texto(x, q[0].cursoTexto, q[1], 784, { tam: 28, peso: 600, color: T2, alinear: 'center', max: 440 });
    });
    // Tarjeta: deporte, hora, cancha y QR
    x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 40; x.shadowOffsetY = 18;
    x.fillStyle = f.base; redondo(x, 60, 850, 960, 300, 44); x.fill(); x.restore();
    x.fillStyle = SUP; redondo(x, 60, 850, 960, 300, 44); x.fill();
    x.strokeStyle = LINEA; x.lineWidth = 2; redondo(x, 60, 850, 960, 300, 44); x.stroke();
    icono(x, R, p.disciplina, p.rama, 96, 882, 56);
    texto(x, p.competencia + (p.fase && p.fase !== 'grupos' ? ' · ' + (p.fase === 'semifinal' ? 'Semifinal' : 'Final') : ''), 168, 922, { tam: 30, peso: 700, color: T2, max: 600 });
    var w = texto(x, p.hora || '--:--', 96, 1060, { tam: 120, peso: 800, familia: TIT, color: ORO });
    texto(x, p.cancha || 'Cancha por confirmar', 96, 1112, { tam: 32, peso: 600, color: '#efeaff', max: 680 });
    if (p.qr) { qr(x, p.qr, 830, 898, 156); texto(x, 'En vivo', 908, 1090, { tam: 20, peso: 700, color: T3, alinear: 'center' }); }
    texto(x, '¡Alentemos con respeto! Tutores y equipos: estar con anticipación.', 60, 1300, { tam: 24, peso: 600, color: T2, max: 700 });
    texto(x, 'laliga.lev.edu.ec', 1020, 1300, { tam: 24, peso: 700, color: T2, alinear: 'right' });
    return c;
  }

  // Post del personal: partidos del día con «Árbitro:» y «Vocal:». 1080 de ancho, alto según los partidos.
  function dibujarArbitros(R, it) {
    var FILA = 178, n = it.filas.length, extra = it.pospuestos.length ? 70 + it.pospuestos.length * 44 : 0;
    var alto = Math.max(1350, 420 + n * FILA + extra + 130);
    var c = document.createElement('canvas'); c.width = 1080; c.height = alto;
    var x = c.getContext('2d'), p = it.partidos[0];
    var g = x.createRadialGradient(540, 360, 0, 540, 360, 1100); g.addColorStop(0, '#3b1d8f'); g.addColorStop(0.7, NOCHE); g.addColorStop(1, NOCHE);
    x.fillStyle = g; x.fillRect(0, 0, 1080, alto);
    cabecera(x, R, 'DÍA DE JUEGO ' + p.dia);
    texto(x, 'ÁRBITROS Y VOCALES', 540, 268, { tam: 92, peso: 800, familia: TIT, color: ORO, alinear: 'center', max: 980 });
    texto(x, p.fecha ? mayus(p.fechaTexto) + (p.porConfirmar ? ' · POR CONFIRMAR' : '') : 'FECHA POR CONFIRMAR', 540, 336, { tam: 42, peso: 700, familia: TIT, color: p.porConfirmar || !p.fecha ? ORO : '#fff', alinear: 'center', max: 980 });
    var y = 390;
    it.filas.forEach(function (f) {
      x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(60, y, 960, 2);
      texto(x, f.hora || '--:--', 60, y + 66, { tam: 50, peso: 800, familia: TIT, color: ORO });
      icono(x, R, f.disciplina, f.rama, 60, y + 86, 40);
      texto(x, f.local + '  vs  ' + f.visita, 210, y + 54, { tam: 34, peso: 800, max: 810 });
      texto(x, f.competencia + (f.cancha ? ' · ' + f.cancha : ''), 210, y + 94, { tam: 25, peso: 600, color: T2, max: 810 });
      var cx = 210;
      [['Árbitro', f.arbitro, false], ['Vocal', f.vocal, f.vocalOpcional]].forEach(function (q) {
        var falta = !q[1] && !q[2];
        var valor = q[1] || (q[2] ? 'opcional' : 'sin agendar');
        x.font = '800 27px ' + CUE; var w1 = x.measureText(q[0] + ': ').width;
        x.font = '600 27px ' + CUE; var w2 = x.measureText(valor).width;
        var w = w1 + w2 + 36;
        if (falta) { x.fillStyle = 'rgba(255,90,90,.18)'; redondo(x, cx - 4, y + 112, w, 46, 23); x.fill(); }
        texto(x, q[0] + ':', cx + 14, y + 145, { tam: 27, peso: 800, color: falta ? '#ff8a8a' : q[2] && !q[1] ? T3 : ORO });
        texto(x, valor, cx + 14 + w1, y + 145, { tam: 27, peso: 600, color: falta ? '#ff8a8a' : q[2] && !q[1] ? T3 : '#fff' });
        cx += w + 18;
      });
      y += FILA;
    });
    if (it.pospuestos.length) {
      y += 20;
      x.fillStyle = 'rgba(245,184,46,.13)'; redondo(x, 60, y, 960, 40 + it.pospuestos.length * 44, 24); x.fill();
      it.pospuestos.forEach(function (q, i) {
        texto(x, 'Pospuesto: ' + q.titulo + ' (' + q.motivo + ')', 90, y + 54 + i * 44, { tam: 26, peso: 600, color: '#ffd77a', max: 900 });
      });
    }
    texto(x, 'Árbitros y vocales: estar con anticipación.', 60, alto - 50, { tam: 24, peso: 600, color: T2, max: 700 });
    texto(x, 'laliga.lev.edu.ec', 1020, alto - 50, { tam: 24, peso: 700, color: T2, alinear: 'right' });
    return c;
  }

  function dibujarPost(R, it) {
    var c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
    var x = c.getContext('2d'), p = it.partidos[0];
    var g = x.createRadialGradient(860, 260, 0, 860, 260, 900); var f = it.fondo || { brillo: '#3b1d8f', base: NOCHE }; g.addColorStop(0, f.brillo); g.addColorStop(0.7, f.base); g.addColorStop(1, f.base);
    x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
    x.save(); x.translate(540, 870); x.rotate(-12 * Math.PI / 180); x.fillStyle = ORO; x.fillRect(-800, -60, 1600, 120); x.fillStyle = '#26b0a4'; x.fillRect(-800, 78, 1600, 26); x.restore();
    cabecera(x, R, 'DÍA DE JUEGO ' + p.dia);
    // Título con la fecha
    var rel = relativo(p.fecha).split(' ');
    if (rel.length > 1) { texto(x, rel[0], 60, 300, { tam: 150, peso: 800, familia: TIT }); texto(x, rel[1], 60, 430, { tam: 150, peso: 800, familia: TIT, color: ORO }); }
    else texto(x, rel[0], 60, 330, { tam: 170, peso: 800, familia: TIT, color: ORO });
    // Fecha aún no aprobada por el Comité: en dorado y con «POR CONFIRMAR».
    texto(x, p.fecha ? mayus(p.fechaTexto) + (p.porConfirmar ? ' · POR CONFIRMAR' : '') : 'DÍA DE JUEGO ' + p.dia + ' · FECHA POR CONFIRMAR', 60, 500, { tam: 54, peso: 700, familia: TIT, color: p.porConfirmar || !p.fecha ? ORO : '#fff', max: 960 });
    // Paralelo
    escudo(x, it.equipo, 60, 540, 200, true);
    texto(x, mayus(it.equipo.nombre), 290, 650, { tam: 92, peso: 800, familia: TIT, max: 730 });
    texto(x, it.cursoTexto, 292, 700, { tam: 32, peso: 600, color: T2 });
    // Tarjeta del partido
    x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 40; x.shadowOffsetY = 18;
    x.fillStyle = f.base; redondo(x, 60, 930, 960, 300, 44); x.fill(); x.restore();
    x.fillStyle = SUP; redondo(x, 60, 930, 960, 300, 44); x.fill();
    x.strokeStyle = LINEA; x.lineWidth = 2; redondo(x, 60, 930, 960, 300, 44); x.stroke();
    icono(x, R, p.disciplina, p.rama, 96, 962, 56);
    texto(x, p.competencia + (p.fase && p.fase !== 'grupos' ? ' · ' + titulo(p.fase === 'semifinal' ? 'Semifinal' : 'Final') : ''), 168, 1002, { tam: 28, peso: 700, color: T2, max: 600 });
    texto(x, 'vs', 98, 1092, { tam: 28, peso: 600, color: T3 });
    escudo(x, p.rival, 140, 1040, 72, false);
    texto(x, p.rival.nombre, 228, 1094, { tam: 42, peso: 800, max: 520 });
    var w = texto(x, p.hora || '--:--', 96, 1200, { tam: 112, peso: 800, familia: TIT, color: ORO });
    texto(x, p.cancha, 96 + w + 22, 1192, { tam: 30, peso: 600, color: '#efeaff', max: 760 - w - 140 });
    if (p.qr) { qr(x, p.qr, 830, 978, 156); texto(x, 'En vivo', 908, 1170, { tam: 20, peso: 700, color: T3, alinear: 'center' }); }
    texto(x, '¡Vamos ' + it.equipo.nombre + '! Tutor y equipo 10 minutos antes.', 60, 1300, { tam: 24, peso: 600, color: T2, max: 700 });
    texto(x, 'laliga.lev.edu.ec', 1020, 1300, { tam: 24, peso: 700, color: T2, alinear: 'right' });
    return c;
  }

  // Historia de la semana: 1080 × 1920.
  function dibujarHistoria(R, it) {
    var c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
    var x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 0, 1920); var f = it.fondo || { brillo: '#3b1d8f', base: NOCHE }; g.addColorStop(0, f.brillo); g.addColorStop(0.55, f.base); g.addColorStop(1, f.base);
    x.fillStyle = g; x.fillRect(0, 0, 1080, 1920);
    var h = x.createRadialGradient(900, 420, 0, 900, 420, 420); h.addColorStop(0, it.equipo.hex + '88'); h.addColorStop(1, it.equipo.hex + '00');
    x.fillStyle = h; x.fillRect(0, 0, 1080, 1000);
    cabecera(x, R, null);
    escudo(x, it.equipo, 370, 200, 340, true);
    texto(x, mayus(it.equipo.nombre), 540, 690, { tam: 116, peso: 800, familia: TIT, alinear: 'center', max: 980 });
    texto(x, [it.cursoTexto, D.semanaTexto ? 'Semana del ' + D.semanaTexto : ''].filter(Boolean).join(' · '), 540, 742, { tam: 30, peso: 600, color: T2, alinear: 'center', max: 980 });
    texto(x, 'ESTA SEMANA JUEGAN', 60, 850, { tam: 64, peso: 800, familia: TIT, color: ORO });
    var lista = it.partidos.slice(0, 4);
    lista.forEach(function (p, i) {
      var y = 890 + i * 196;
      x.fillStyle = f.base; redondo(x, 60, y, 960, 176, 36); x.fill(); x.fillStyle = SUP; redondo(x, 60, y, 960, 176, 36); x.fill(); x.strokeStyle = LINEA; x.lineWidth = 2; redondo(x, 60, y, 960, 176, 36); x.stroke();
      var dia = p.fecha ? mayus(p.fechaTexto.split(' ').slice(0, 2).join(' ')) : 'DÍA ' + p.dia;
      texto(x, dia, 150, y + 62, { tam: 22, peso: 800, color: T3, alinear: 'center', max: 170 });
      texto(x, p.hora || '--:--', 150, y + 132, { tam: 66, peso: 800, familia: TIT, color: ORO, alinear: 'center' });
      x.fillStyle = LINEA; x.fillRect(250, y + 28, 2, 120);
      icono(x, R, p.disciplina, p.rama, 282, y + 26, 44);
      texto(x, p.competencia, 340, y + 58, { tam: 24, peso: 700, color: T2, max: 640 });
      escudo(x, p.rival, 282, y + 80, 52, false);
      texto(x, 'vs ' + p.rival.nombre, 346, y + 122, { tam: 36, peso: 800, max: 640 });
      texto(x, p.cancha + (p.porConfirmar ? ' · fecha por confirmar' : ''), 346, y + 156, { tam: 22, peso: 500, color: p.porConfirmar ? ORO : T3, max: 640 });
    });
    if (it.partidos.length > 4) texto(x, 'y ' + (it.partidos.length - 4) + ' partido(s) más en laliga.lev.edu.ec', 540, 1690, { tam: 26, peso: 600, color: T2, alinear: 'center' });
    x.fillStyle = ORO; redondo(x, 60, 1716, 960, 160, 36); x.fill();
    qr(x, D.qrSitio, 96, 1740, 112);
    texto(x, 'Síguelos en vivo', 250, 1790, { tam: 38, peso: 800, color: '#17112b' });
    texto(x, 'laliga.lev.edu.ec · activa “Mi curso”', 250, 1838, { tam: 26, peso: 600, color: '#17112b', max: 740 });
    return c;
  }

  function lienzo(n) {
    return recursos.then(function (R) { var it = D.items[n]; return D.formato === 'historia' ? dibujarHistoria(R, it) : it.arbitros ? dibujarArbitros(R, it) : it.local ? dibujarPartido(R, it) : dibujarPost(R, it); });
  }
  function imagen(n) {
    if (!cache[n]) cache[n] = lienzo(n).then(function (c) { return new Promise(function (ok) { c.toBlob(ok, 'image/png'); }); });
    return cache[n];
  }
  function nombreArchivo(n) {
    var it = D.items[n];
    if (it.arbitros) return 'Arbitros_y_vocales_dia_' + D.dia + (D.fechaDia ? '_' + D.fechaDia : '') + '.png';
    var base = (D.formato === 'historia' ? 'Semana' : 'Dia' + D.dia) + '_' + quien(it).replace(/ vs /g, '_vs_').replace(/ /g, '_');
    return base.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '_') + '.png';
  }
  // Mensaje para el grupo de WhatsApp de padres y docentes del curso (con formato de WhatsApp).
  // Se puede editar antes de enviar; lo editado queda en it.mensaje.
  function lineaPartido(q, conFecha) {
    var bola = q.disciplina === 'basquet' ? '🏀' : '⚽';
    return bola + ' *' + q.competencia + '* vs ' + q.rival.nombre + '\n' +
      (conFecha ? '📅 ' + (q.fecha ? titulo(q.fechaTexto) : 'Día de juego ' + q.dia) + (q.porConfirmar ? ' _(fecha por confirmar)_' : '') + '\n' : '') +
      '🕑 ' + (q.hora || 'Hora por confirmar') + '\n' +
      '📍 ' + (q.cancha || 'Cancha por confirmar');
  }
  function textoDe(n) {
    var it = D.items[n];
    if (it.mensaje != null) return it.mensaje;
    var saludo = 'Estimados padres de familia y docentes de *' + quien(it) + '*:';
    var cierre = '\n\nRecuerden: tutores y equipos deben estar con anticipación. Los jugadores vienen con la camiseta del curso, pantaloneta negra y zapatos deportivos (sin relojes, cadenas ni aretes). ' +
      '¡Alentemos con respeto! 💪';
    if (D.formato === 'historia') {
      return '🏆 *La Liga Lev* · Semana del ' + (D.semanaTexto || '') + '\n\n' + saludo + '\nEsta semana juega nuestro curso:\n\n' +
        it.partidos.map(function (q) { return lineaPartido(q, true); }).join('\n\n') + cierre +
        '\n\nResultados y partidos en vivo: https://laliga.lev.edu.ec';
    }
    var p = it.partidos[0];
    if (it.arbitros) {
      var lineas = it.filas.map(function (f) {
        var nada = !f.vocal && f.vocalOpcional;
        return (f.disciplina === 'basquet' ? '🏀 ' : '⚽ ') + (f.hora || '--:--') + ' · ' + f.local + ' vs ' + f.visita + '\n' +
          '📍 ' + (f.cancha || 'Cancha por confirmar') + ' · ' + f.competencia + '\n' +
          (f.arbitro ? '🟢' : '🔴') + ' *Árbitro:* ' + (f.arbitro || 'sin agendar') + '\n' +
          (f.vocal ? '🟢' : nada ? '⚪' : '🔴') + ' *Vocal:* ' + (f.vocal || (nada ? 'opcional' : 'sin agendar'));
      });
      return '🏆 *La Liga Lev* · Día de juego ' + p.dia + '\n' +
        '*Árbitros y vocales* · ' + (p.fecha ? titulo(p.fechaTexto) : 'fecha por confirmar') + (p.porConfirmar ? ' _(por confirmar)_' : '') + '\n\n' +
        lineas.join('\n\n') +
        (it.pospuestos.length ? '\n\n⏸️ ' + it.pospuestos.map(function (q) { return '*Pospuesto:* ' + q.titulo + ' (' + q.motivo + ')'; }).join('\n⏸️ ') : '') +
        '\n\nÁrbitros y vocales: estar con anticipación. Sus partidos están en *Mis partidos*: ' + it.url;
    }
    if (it.local) {
      var bola = p.disciplina === 'basquet' ? '🏀' : '⚽';
      return '🏆 *La Liga Lev* · Día de juego ' + p.dia + '\n\n' +
        'Estimados padres de familia y docentes de *' + it.local.completo + '* y *' + it.visita.completo + '*:\n' +
        'Les invitamos al juego de:\n\n' +
        bola + ' *' + p.competencia + '*\n' +
        '*' + it.local.completo + '* vs *' + it.visita.completo + '*\n' +
        '📅 ' + (p.fecha ? titulo(p.fechaTexto) : 'Día de juego ' + p.dia) + (p.porConfirmar ? ' _(fecha por confirmar)_' : '') + '\n' +
        '🕑 ' + (p.hora || 'Hora por confirmar') + '\n' +
        '📍 ' + (p.cancha || 'Cancha por confirmar') + cierre +
        '\n\nSigan el partido en vivo: ' + p.url;
    }
    return '🏆 *La Liga Lev* · Día de juego ' + p.dia + '\n\n' + saludo + '\nLes invitamos al juego de:\n\n' +
      it.partidos.map(function (q) { return lineaPartido(q, true); }).join('\n\n') + cierre +
      '\n\nSigan el partido en vivo: ' + p.url;
  }

  // ---------- Mensaje: ver, editar, copiar y abrir WhatsApp ----------
  var abierto = null;
  function abrirMensaje(n) {
    abierto = n;
    var it = D.items[n];
    $('pub-msj-titulo').textContent = 'Mensaje para ' + quien(it);
    $('pub-msj-texto').value = textoDe(n);
    $('pub-mensaje').showModal();
    $('pub-msj-texto').scrollTop = 0; $('pub-msj-texto').setSelectionRange(0, 0);
  }
  function guardarMensaje() {
    if (abierto == null) return;
    var v = $('pub-msj-texto').value;
    var it = D.items[abierto];
    delete it.mensaje;
    if (v !== textoDe(abierto)) it.mensaje = v;
  }
  function copiar(texto, listo) {
    if (navigator.clipboard) navigator.clipboard.writeText(texto).then(function () { aviso(listo); }, function () { aviso('No se pudo copiar: selecciona el texto y cópialo.', true); });
    else aviso('Selecciona el texto y cópialo.', true);
  }

  // ---------- Vistas previas ----------
  var orden = D.items.map(function (_, n) { return n; });
  (function siguiente() {
    var n = orden.shift();
    if (n === undefined) return;
    lienzo(n).then(function (c) {
      var m = document.createElement('canvas'); m.width = 216; m.height = Math.round(216 * c.height / c.width);
      m.getContext('2d').drawImage(c, 0, 0, m.width, m.height);
      var img = new Image(); img.alt = ''; img.src = m.toDataURL('image/jpeg', 0.85);
      var caja = document.querySelector('[data-ver="' + n + '"]');
      caja.textContent = ''; caja.appendChild(img);
      setTimeout(siguiente, 20);
    }).catch(function () { setTimeout(siguiente, 20); });
  })();

  // ---------- Marcar como enviada ----------
  function marcar(n) {
    var it = D.items[n];
    fetch(location.pathname, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
      body: JSON.stringify({ curso: it.curso, clave: D.clave, formato: D.formato, huella: it.huella }),
    }).then(function (r) {
      if (!r.ok) return;
      it.estado = 'enviado';
      var e = document.querySelector('[data-estado="' + n + '"]');
      e.textContent = '✓ Enviado'; e.className = 'pub-estado pub-enviado';
    }).catch(function () {});
  }

  function descargarBlob(blob, nombre) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = nombre;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }

  function compartir(n) {
    imagen(n).then(function (blob) {
      var archivo = new File([blob], nombreArchivo(n), { type: 'image/png' });
      var texto = textoDe(n);
      if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
        // Algunos celulares (sobre todo iPhone) pegan solo la imagen: el mensaje queda copiado para pegarlo abajo.
        if (navigator.clipboard) navigator.clipboard.writeText(texto).catch(function () {});
        return navigator.share({ files: [archivo], text: texto }).then(function () { marcar(n); }, function (e) {
          if (e && e.name !== 'AbortError') aviso('No se pudo compartir: ' + e.message, true);
        });
      }
      // Computador: se descarga la imagen y se copia el texto para pegarlo en WhatsApp Web o el correo.
      descargarBlob(blob, archivo.name);
      if (navigator.clipboard) navigator.clipboard.writeText(texto).catch(function () {});
      aviso('Imagen descargada y mensaje copiado. Adjunta la imagen en WhatsApp Web y pega el mensaje.');
      marcar(n);
    });
  }

  var dlg = $('pub-mensaje');
  if (dlg) dlg.addEventListener('close', guardarMensaje);

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.mensaje !== undefined) { abrirMensaje(Number(b.dataset.mensaje)); return; }
    if (b.id === 'pub-msj-copiar') { guardarMensaje(); copiar($('pub-msj-texto').value, 'Mensaje copiado. Pégalo en el chat del curso.'); return; }
    if (b.id === 'pub-msj-wa') {
      guardarMensaje();
      window.open('https://wa.me/?text=' + encodeURIComponent($('pub-msj-texto').value), '_blank', 'noopener');
      return;
    }
    if (b.id === 'pub-msj-restaurar') { delete D.items[abierto].mensaje; $('pub-msj-texto').value = textoDe(abierto); return; }
    if (b.id === 'pub-msj-compartir') { guardarMensaje(); $('pub-mensaje').close(); compartir(abierto); return; }
    if (b.dataset.compartir) compartir(Number(b.dataset.compartir));
    else if (b.dataset.descargar) {
      var n = Number(b.dataset.descargar);
      imagen(n).then(function (blob) { descargarBlob(blob, nombreArchivo(n)); marcar(n); });
    } else if (b.dataset.ver !== undefined) {
      lienzo(Number(b.dataset.ver)).then(function (c) {
        $('pub-grande-img').src = c.toDataURL('image/png');
        var d = $('pub-grande'); if (d.showModal) d.showModal(); else d.setAttribute('open', '');
      });
    }
  });

  // ---------- Todas en un .zip (sin compresión: las PNG ya vienen comprimidas) ----------
  var TABLA = (function () {
    var t = new Uint32Array(256);
    for (var i = 0; i < 256; i++) { var c = i; for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; }
    return t;
  })();
  function crc32(b) { var c = 0xffffffff; for (var i = 0; i < b.length; i++) c = TABLA[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function zip(archivos) {
    var partes = [], central = [], offset = 0, enc = new TextEncoder();
    archivos.forEach(function (a) {
      var nombre = enc.encode(a.nombre), crc = crc32(a.datos), n = a.datos.length;
      var h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint32(14, crc, true); h.setUint32(18, n, true); h.setUint32(22, n, true); h.setUint16(26, nombre.length, true);
      partes.push(h.buffer, nombre, a.datos);
      var cd = new DataView(new ArrayBuffer(46));
      cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true); cd.setUint16(8, 0x0800, true);
      cd.setUint32(16, crc, true); cd.setUint32(20, n, true); cd.setUint32(24, n, true); cd.setUint16(28, nombre.length, true); cd.setUint32(42, offset, true);
      central.push(cd.buffer, nombre);
      offset += 30 + nombre.length + n;
    });
    var tamCentral = central.reduce(function (s, x) { return s + (x.byteLength || x.length); }, 0);
    var fin = new DataView(new ArrayBuffer(22));
    fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, archivos.length, true); fin.setUint16(10, archivos.length, true);
    fin.setUint32(12, tamCentral, true); fin.setUint32(16, offset, true);
    return new Blob(partes.concat(central, [fin.buffer]), { type: 'application/zip' });
  }
  if ($('pub-todas')) {
    $('pub-todas').addEventListener('click', function () {
      var boton = this; boton.disabled = true;
      aviso('Preparando ' + D.items.length + ' imágenes…');
      var archivos = [];
      D.items.reduce(function (cadena, _, n) {
        return cadena.then(function () { return imagen(n); }).then(function (b) { return b.arrayBuffer(); })
          .then(function (buf) { archivos.push({ nombre: nombreArchivo(n), datos: new Uint8Array(buf) }); });
      }, Promise.resolve()).then(function () {
        descargarBlob(zip(archivos), (D.formato === 'historia' ? 'Historias_semana_' : 'Posts_dia_' + D.dia + '_') + (D.fechaDia || '') + '.zip');
        aviso('Listo: ' + archivos.length + ' imágenes en el .zip.');
        boton.disabled = false;
      }).catch(function (e) { aviso('No se pudo armar el .zip: ' + e.message, true); boton.disabled = false; });
    });
  }
})();
