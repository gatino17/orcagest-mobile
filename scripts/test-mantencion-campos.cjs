const { test, mock } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'app/(tabs)/informes.tsx'), 'utf8');
const ast = ts.createSourceFile('informes.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

function cargar(file, mocks = {}) {
  const filename = path.join(root, file);
  const result = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  const loaded = new Module(filename, module);
  loaded.require = (name) => mocks[name] || require(name);
  loaded._compile(result.outputText, filename);
  return loaded.exports;
}

test('mantencion e instalacion muestran los mismos componentes; retiro no los muestra', () => {
  assert.equal(ast.parseDiagnostics.length, 0);
  for (const componente of ['BocaConexion', 'TrabajoPendiente']) {
    const index = source.indexOf(`<${componente}`);
    assert.match(source.slice(index - 55, index), /permisoContexto !== 'retiro'/);
    assert.match(source.slice(index, index + 240), /editable=\{permisoEditable\}/);
  }
  assert.match(source, /if \(permisoContexto !== 'retiro'\) \{\s+const errorBoca = validarBocaConexion/);
  assert.match(source, /permisoContexto !== 'retiro' \? datosBocaConexion/);
  assert.match(source, /permisoContexto !== 'retiro' \? datosTrabajoPendiente/);
});

const setters = ['setPermBocaConexionNumero', 'setPermBocaConexionNombre', 'setPermTrabajoPendiente', 'setPermPendienteHabilitado'];
function cargarCampos(editingMantencion, selectedMantencion) {
  const valores = {};
  const visitar = (node) => {
    if (ts.isCallExpression(node) && setters.includes(node.expression.getText(ast)) && node.arguments[0]?.getText(ast).includes('selectedMantencion')) {
      const expression = ts.transpile(node.arguments[0].getText(ast), { target: ts.ScriptTarget.ES2020 }).trim().replace(/;$/, '');
      valores[node.expression.getText(ast)] = Function('editingMantencion', 'selectedMantencion', `return (${expression});`)(editingMantencion, selectedMantencion);
    }
    ts.forEachChild(node, visitar);
  };
  visitar(ast);
  return valores;
}
const informe = { boca_conexion_numero: '01', boca_conexion_nombre: 'Router', trabajo_pendiente: 'Cambiar cable' };
test('editar mantencion restaura sus propios campos y activa el pendiente', () => {
  assert.deepEqual(cargarCampos(true, informe), {
    setPermBocaConexionNumero: '01', setPermBocaConexionNombre: 'Router',
    setPermTrabajoPendiente: 'Cambiar cable', setPermPendienteHabilitado: true,
  });
});
for (const [caso, editar, datos] of [['nueva mantencion', false, informe], ['informe anterior', true, {}]]) {
  test(`${caso} no hereda datos de instalacion ni obliga a completar campos`, () => {
    assert.deepEqual(cargarCampos(editar, datos), {
      setPermBocaConexionNumero: '', setPermBocaConexionNombre: '',
      setPermTrabajoPendiente: '', setPermPendienteHabilitado: false,
    });
  });
}
test('la vista local sin conexion incluye boca y pendiente en el registro de mantencion', () => {
  const inicio = source.indexOf('upsertMantencionLocal({');
  const fin = source.indexOf('} as Permiso)', inicio);
  assert.ok(inicio > 0 && fin > inicio);
  for (const campo of ['boca_conexion_numero', 'boca_conexion_nombre', 'trabajo_pendiente']) {
    assert.ok(source.slice(inicio, fin).includes(`${campo}: payloadBase.${campo} || ''`));
  }
});
test('la carga inicial no pisa los campos restaurados de un borrador', () => {
  let protegido = false;
  const visitar = (node) => {
    if (ts.isIfStatement(node) && node.expression.getText(ast) === '!restoringInformesDraftRef.current') {
      protegido ||= setters.every((setter) => node.thenStatement.getText(ast).includes(setter));
    }
    ts.forEachChild(node, visitar);
  };
  visitar(ast);
  assert.ok(protegido);
});
for (const tipo of ['create_mantencion', 'update_mantencion']) {
  test(`la cola offline sincroniza todos los campos de ${tipo}`, async () => {
    const storage = new Map(), guardar = mock.fn(async () => ({}));
    const cola = cargar('lib/offline-queue.ts', {
      'expo-secure-store': { getItemAsync: async (k) => storage.get(k), setItemAsync: async (k, v) => storage.set(k, v), deleteItemAsync: async (k) => storage.delete(k) },
      '@/lib/api': { createMantencionTerreno: guardar, updateMantencionTerreno: guardar },
    });
    await cola.enqueueOfflineOp(tipo, { id: 12, data: informe });
    assert.deepEqual((await cola.listPendingOfflineOps())[0].payload.data, informe);
    assert.deepEqual(await cola.syncOfflineQueue(), { synced: 1, pending: 0 });
    assert.deepEqual(guardar.mock.calls[0].arguments, tipo === 'create_mantencion' ? [informe] : [12, informe]);
  });
}
