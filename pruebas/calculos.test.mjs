// Pruebas de los cálculos que no dependen de la base: node --test pruebas/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rondasTodosContraTodos, segundosReloj, minutoActual } from '../worker/datos.js';
import { siglaDe, slug, fechaValida } from '../worker/util.js';

test('todos contra todos: cada par se enfrenta una sola vez', () => {
  for (const n of [2, 3, 4, 5, 6, 7, 8]) {
    const ids = Array.from({ length: n }, (_, i) => i + 1);
    const rondas = rondasTodosContraTodos(ids);
    const pares = new Set();
    for (const ronda of rondas) {
      const enRonda = new Set();
      for (const [a, b] of ronda) {
        assert.notEqual(a, b);
        assert.ok(!enRonda.has(a) && !enRonda.has(b), 'nadie juega dos veces en una jornada');
        enRonda.add(a); enRonda.add(b);
        pares.add([a, b].sort().join('-'));
      }
    }
    assert.equal(pares.size, (n * (n - 1)) / 2);
  }
});

test('ida y vuelta duplica las jornadas con localía invertida', () => {
  const r = rondasTodosContraTodos([1, 2, 3, 4], true);
  assert.equal(r.length, 6);
  assert.deepEqual(r[3][0], [...r[0][0]].reverse());
});

test('reloj del partido', () => {
  const p = { reloj_base: 600, reloj_inicio: 1_000_000 };
  assert.equal(segundosReloj(p, 1_000_000 + 90_000), 690);
  assert.equal(minutoActual(p, 1_000_000 + 90_000), 12);
  assert.equal(segundosReloj({ reloj_base: 300, reloj_inicio: null }, 9e12), 300);
});

test('siglas, slugs y fechas', () => {
  assert.equal(siglaDe('9no Solidarios'), '9S');
  assert.equal(siglaDe('2do BGU Honestos'), '2H');
  assert.equal(siglaDe('Docentes'), 'D');
  assert.equal(slug('Fútbol · Básica Superior'), 'futbol-basica-superior');
  assert.equal(fechaValida('2026-11-26T13:30'), '2026-11-26T13:30');
  assert.equal(fechaValida('2026-02-30'), undefined);
  assert.equal(fechaValida(''), null);
});

import { ordenarTabla, categoriaNivel, llevaVocal, enCancha } from '../worker/reglamento.js';

const fila = (id, pts, dg, gf, extra = {}) => ({ id, nombre: 'E' + id, pts, dg, gf, fairplay: 0, sorteo: 0, ...extra });

test('fútbol (Art. 25): puntos, diferencia, goles a favor, entre sí, fair play, sorteo', () => {
  const pts = { ganar: 3, empatar: 1 };
  // 1 y 2 iguales en puntos y diferencia: decide goles a favor.
  let r = ordenarTabla([fila(1, 6, 2, 4), fila(2, 6, 2, 7), fila(3, 3, 0, 2)], [], 'futbol', pts);
  assert.deepEqual(r.map((f) => f.id), [2, 1, 3]);
  // Iguales en puntos, diferencia y goles: decide el partido entre ellos (ganó 2).
  r = ordenarTabla([fila(1, 6, 2, 4), fila(2, 6, 2, 4)], [{ local_id: 1, visita_id: 2, resultado: 'visita' }], 'futbol', pts);
  assert.deepEqual(r.map((f) => f.id), [2, 1]);
  // Empataron entre sí: decide fair play (menos es mejor).
  r = ordenarTabla([fila(1, 4, 0, 3, { fairplay: 3 }), fila(2, 4, 0, 3, { fairplay: 1 })], [{ local_id: 1, visita_id: 2, resultado: 'empate' }], 'futbol', pts);
  assert.deepEqual(r.map((f) => f.id), [2, 1]);
  // Iguales en todo: empate total hasta el sorteo.
  r = ordenarTabla([fila(1, 4, 0, 3), fila(2, 4, 0, 3)], [], 'futbol', pts);
  assert.equal(r[0].empateCon, r[1].id);
  r = ordenarTabla([fila(1, 4, 0, 3, { sorteo: 2 }), fila(2, 4, 0, 3, { sorteo: 1 })], [], 'futbol', pts);
  assert.deepEqual(r.map((f) => f.id), [2, 1]);
  assert.equal(r[0].empateCon, undefined);
});

test('básquet (Art. 33): el resultado directo va antes que la diferencia', () => {
  const r = ordenarTabla([fila(1, 5, 30, 90), fila(2, 5, 4, 70)], [{ local_id: 2, visita_id: 1, resultado: 'local' }], 'basquet', { ganar: 2, empatar: 0 });
  assert.deepEqual(r.map((f) => f.id), [2, 1]);
});

test('niveles, vocal y duración según el reglamento', () => {
  assert.equal(categoriaNivel('2do de básica'), 'elemental');
  assert.equal(categoriaNivel('7mo de básica'), 'media');
  assert.equal(categoriaNivel('10mo de básica'), 'superior');
  assert.equal(categoriaNivel('Bachillerato'), 'bachillerato');
  assert.equal(llevaVocal({ nivel: '8vo de básica' }), true);
  assert.equal(llevaVocal({ nivel: '6to de básica' }), false);
  assert.deepEqual(enCancha({ disciplina: 'basquet', nivel: 'Bachillerato' }).minutos, 10);
  assert.deepEqual(enCancha({ disciplina: 'futbol', nivel: '3ero de básica' }).minimo, 5);
});
