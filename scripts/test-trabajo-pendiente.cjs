const { test, mock } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');

function cargar(file, mocks = {}) {
  const filename = path.join(root, file);
  const result = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.React, esModuleInterop: true },
  });
  assert.equal(result.diagnostics.filter((d) => d.category === ts.DiagnosticCategory.Error).length, 0);
  const loaded = new Module(filename, module);
  loaded.require = (name) => mocks[name] || require(name);
  loaded._compile(result.outputText, filename);
  return loaded.exports;
}
const pendiente = cargar('lib/trabajo-pendiente.ts');

test('por defecto no envia pendientes y no obliga a completar detalle', () => {
  assert.deepEqual(pendiente.datosTrabajoPendiente(false, 'Texto anterior'), { trabajo_pendiente: null });
  assert.equal(pendiente.validarTrabajoPendiente(false, ''), '');
});
test('al habilitar exige detalle y valida limite', () => {
  assert.notEqual(pendiente.validarTrabajoPendiente(true, '   '), '');
  assert.notEqual(pendiente.validarTrabajoPendiente(true, 'x'.repeat(5001)), '');
  assert.equal(pendiente.validarTrabajoPendiente(true, 'x'.repeat(5000)), '');
  assert.deepEqual(pendiente.datosTrabajoPendiente(true, '  Cambiar cable\nRevisar equipo  '), { trabajo_pendiente: 'Cambiar cable\nRevisar equipo' });
});

function nodos(tree) {
  if (!tree || typeof tree !== 'object') return [];
  return [tree, ...tree.props.children.flat(Infinity).flatMap(nodos)];
}
function formulario(habilitado, editable) {
  const onToggle = mock.fn(), onChange = mock.fn();
  const component = cargar('components/trabajo-pendiente.tsx', {
    react: { createElement: (type, props, ...children) => ({ type, props: { ...props, children } }) },
    'react-native': { View: 'View', Text: 'Text', TextInput: 'TextInput', Pressable: 'Pressable', StyleSheet: { create: (s) => s } },
    '@expo/vector-icons': { Ionicons: 'Ionicons' }, '@/lib/trabajo-pendiente': pendiente,
  }).default;
  return { tree: component({ habilitado, editable, detalle: 'Cambiar cable', onToggle, onChange }), onToggle, onChange };
}
test('sin pendiente muestra solo boton naranjo con mas y habilita al pulsarlo', () => {
  const { tree, onToggle } = formulario(false, true);
  assert.equal(nodos(tree).filter((n) => n.type === 'TextInput').length, 0);
  assert.ok(nodos(tree).some((n) => n.type === 'Ionicons' && n.props.name === 'add-circle-outline'));
  tree.props.onPress();
  assert.deepEqual(onToggle.mock.calls[0].arguments, [true]);
});
test('habilitado permite escribir y quitar limpia detalle y desactiva', () => {
  const { tree, onToggle, onChange } = formulario(true, true);
  const input = nodos(tree).find((n) => n.type === 'TextInput');
  assert.equal(input.props.maxLength, 5000);
  assert.equal(input.props.multiline, true);
  input.props.onChangeText('Pendiente nuevo');
  assert.deepEqual(onChange.mock.calls[0].arguments, ['Pendiente nuevo']);
  nodos(tree).find((n) => n.props.accessibilityLabel === 'Quitar trabajo pendiente').props.onPress();
  assert.deepEqual(onToggle.mock.calls[0].arguments, [false]);
  assert.deepEqual(onChange.mock.calls[1].arguments, ['']);
});
test('solo lectura muestra detalle y distintivo sin controles de edicion', () => {
  const { tree } = formulario(true, false);
  assert.equal(nodos(tree).filter((n) => ['TextInput', 'Pressable'].includes(n.type)).length, 0);
  assert.ok(nodos(tree).some((n) => n.type === 'Text' && n.props.selectable));
  assert.ok(nodos(tree).some((n) => n.props.children.includes('Con pendientes')));
  assert.equal(formulario(false, false).tree, null);
});

for (const tipo of ['create_permiso', 'update_permiso']) {
  test(`la cola sin conexion conserva el pendiente al sincronizar ${tipo}`, async () => {
    const storage = new Map(), guardar = mock.fn(async () => ({}));
    const cola = cargar('lib/offline-queue.ts', {
      'expo-secure-store': { getItemAsync: async (k) => storage.get(k), setItemAsync: async (k, v) => storage.set(k, v), deleteItemAsync: async (k) => storage.delete(k) },
      '@/lib/api': { createPermisoTrabajo: guardar, updatePermisoTrabajo: guardar },
    });
    const data = pendiente.datosTrabajoPendiente(true, 'Cambiar cable');
    await cola.enqueueOfflineOp(tipo, { id: 9, data });
    assert.deepEqual((await cola.listPendingOfflineOps())[0].payload.data, data);
    assert.deepEqual(await cola.syncOfflineQueue(), { synced: 1, pending: 0 });
    assert.deepEqual(guardar.mock.calls[0].arguments, tipo === 'create_permiso' ? [data] : [9, data]);
  });
}
test('el permiso ubica pendiente despues de descripcion y conserva borrador, edicion y vista offline', () => {
  const source = fs.readFileSync(path.join(root, 'app/(tabs)/informes.tsx'), 'utf8');
  const descripcion = source.indexOf('>Descripcion del trabajo</Text>');
  const campo = source.indexOf('<TrabajoPendiente', descripcion);
  const cliente = source.indexOf('>Cliente</Text>', descripcion);
  assert.ok(descripcion > 0 && campo > descripcion && cliente > campo);
  assert.match(source.slice(campo - 60, campo), /permisoContexto !== 'retiro'/);
  assert.match(source.slice(campo, cliente), /editable=\{permisoEditable\}/);
  assert.ok(source.includes("setPermTrabajoPendiente(String(draft.permiso?.permTrabajoPendiente || ''))"));
  assert.ok(source.includes("setPermTrabajoPendiente(permisoCentroSeleccionado.trabajo_pendiente || '')"));
  assert.ok(source.includes("trabajo_pendiente: payloadBase.trabajo_pendiente || ''"));
  assert.ok(source.includes('validarTrabajoPendiente(permPendienteHabilitado, permTrabajoPendiente)'));
  assert.ok(source.includes('datosTrabajoPendiente(permPendienteHabilitado, permTrabajoPendiente)'));
  const ast = ts.createSourceFile('informes.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  assert.equal(ast.parseDiagnostics.length, 0);
  let borrador = false;
  const visitar = (node) => {
    if (ts.isPropertyAssignment(node) && node.name.getText(ast) === 'permiso' && ts.isObjectLiteralExpression(node.initializer)) {
      const campos = node.initializer.properties.map((p) => p.name?.getText(ast));
      if (campos.includes('permPendienteHabilitado') && campos.includes('permTrabajoPendiente')) borrador = true;
    }
    ts.forEachChild(node, visitar);
  };
  visitar(ast);
  assert.ok(borrador);
});
