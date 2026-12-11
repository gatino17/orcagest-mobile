const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
const filename = path.join(root, 'lib/armado-alerta-serie.ts');
const result = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  reportDiagnostics: true,
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
});
assert.equal(result.diagnostics.filter((item) => item.category === ts.DiagnosticCategory.Error).length, 0);
const loaded = new Module(filename, module);
loaded._compile(result.outputText, filename);
const { alertaConflictoSerie } = loaded.exports;
const reserva = {
  tipo: 'equipo_reservado', entregado_bodega: false, departamento_revision: 'energia',
  reserva: { centro: 'Milagro', etiqueta: 'Mantencion / Soporte #1227' },
};

test('reserva pendiente de entrega muestra departamento y no se confunde con serie duplicada', () => {
  const alerta = alertaConflictoSerie('421010013', reserva);
  assert.equal(alerta.titulo, 'Equipo reservado');
  assert.match(alerta.mensaje, /421010013.*Milagro.*Soporte #1227/);
  assert.match(alerta.mensaje, /departamento de revision de Energia/);
  assert.match(alerta.mensaje, /Falta registrar su entrega a bodega/);
  assert.match(alerta.mensaje, /No se puede registrar en este armado/);
  assert.doesNotMatch(alerta.mensaje, /ya esta registrada|\//);
});

test('reserva ya entregada no afirma que sigue en el departamento', () => {
  const alerta = alertaConflictoSerie('S1', { ...reserva, entregado_bodega: true });
  assert.match(alerta.mensaje, /Ya fue entregado a bodega, pero sigue reservado/);
  assert.doesNotMatch(alerta.mensaje, /Aun permanece|Falta registrar/);
});

test('backend anterior o ubicacion desconocida no inventan una entrega pendiente', () => {
  for (const entregado_bodega of [undefined, null]) {
    const alerta = alertaConflictoSerie('S1', { ...reserva, entregado_bodega });
    assert.equal(alerta.titulo, 'Equipo reservado');
    assert.match(alerta.mensaje, /Confirma su entrega y reserva/);
    assert.doesNotMatch(alerta.mensaje, /Aun permanece|Ya fue entregado/);
  }
});

test('datos parciales y departamentos desconocidos conservan un mensaje comprensible', () => {
  const alerta = alertaConflictoSerie('S1', { tipo: 'equipo_reservado', entregado_bodega: false, departamento_revision: 'otro' });
  assert.match(alerta.mensaje, /reservada para un trabajo/);
  assert.match(alerta.mensaje, /departamento de revision\./);
  assert.doesNotMatch(alerta.mensaje, /undefined|null/);
});

test('series instaladas conservan el aviso de duplicidad y su centro', () => {
  const alerta = alertaConflictoSerie('S2', { tipo: 'serie_duplicada', equipo: { centro_nombre: 'Lin Lin', nombre: 'UPS' } });
  assert.equal(alerta.titulo, 'Serie ya registrada');
  assert.match(alerta.mensaje, /S2 ya esta registrada en Lin Lin \(UPS\)/);
  assert.doesNotMatch(alerta.mensaje, /departamento de revision/);
});

test('validacion sin datos conserva el mensaje generico sin fallar', () => {
  assert.match(alertaConflictoSerie('S2').mensaje, /otro centro \(equipo\)/);
});

test('escaneo y guardado usan la alerta y no encolan rechazos por reserva', () => {
  const source = fs.readFileSync(path.join(root, 'app/(tabs)/armado.tsx'), 'utf8');
  assert.match(source, /const alerta = alertaConflictoSerie\(serie, conflicto\)/);
  assert.match(source, /mostrarSerieDuplicada\(serie, validacion\)/);
  assert.match(source, /mostrarSerieDuplicada\(conflicto.serie, conflicto.validacion\)/);
  assert.equal((source.match(/if \(notificarReserva\(_err, op.data.numero_serie\)\) return;/g) || []).length, 2);
});
