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
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020,
      jsx: ts.JsxEmit.React, esModuleInterop: true },
  });
  assert.equal(result.diagnostics.filter((item) => item.category === ts.DiagnosticCategory.Error).length, 0);
  const loaded = new Module(filename, module);
  loaded.filename = filename;
  loaded.require = (name) => mocks[name] || require(name);
  loaded._compile(result.outputText, filename);
  return loaded.exports;
}
const conexion = cargar('lib/boca-conexion.ts');
const data = conexion.datosBocaConexion(' 01 ', ' Switch principal ');

test('conserva ceros iniciales y normaliza nombre y numero al guardar', () => {
  assert.deepEqual(data, { boca_conexion_numero: '01', boca_conexion_nombre: 'Switch principal' });
  assert.equal(conexion.validarBocaConexion('01', 'Switch principal'), '');
  assert.equal(conexion.validarBocaConexion('0', 'Router'), '');
});

test('la seccion es opcional para permisos y borradores anteriores', () => {
  assert.equal(conexion.validarBocaConexion('', ''), '');
  assert.deepEqual(conexion.datosBocaConexion(' ', ''), { boca_conexion_numero: null, boca_conexion_nombre: null });
});

for (const [numero, nombre] of [['01', ''], ['', 'Switch'], ['-1', 'Router'], ['1.5', 'Router'], ['abc', 'Switch'], ['1'.repeat(21), 'Router'], ['1', 'x'.repeat(151)]]) {
  test(`valida los limites y los campos incompletos: ${numero}/${nombre.slice(0, 15)}`, () => {
    assert.ok(conexion.validarBocaConexion(numero, nombre));
  });
}

function nodos(tree) {
  if (!tree || typeof tree !== 'object') return [];
  return [tree, ...tree.props.children.flat(Infinity).flatMap(nodos)];
}
function formulario(editable) {
  const onChangeNumero = mock.fn(), onChangeNombre = mock.fn();
  const component = cargar('components/boca-conexion.tsx', {
    react: { createElement: (type, props, ...children) => ({ type, props: { ...props, children } }) },
    'react-native': { View: 'View', Text: 'Text', TextInput: 'TextInput', StyleSheet: { create: (styles) => styles } },
    '@expo/vector-icons': { Ionicons: 'Ionicons' }, '@/lib/boca-conexion': conexion,
  }).default;
  return { tree: component({ numero: '01', nombre: 'Switch', editable, onChangeNumero, onChangeNombre }), onChangeNumero, onChangeNombre };
}

test('incluye icono de red, numero y nombre con teclado numerico y limites de texto', () => {
  const { tree, onChangeNumero, onChangeNombre } = formulario(true);
  assert.ok(nodos(tree).some((node) => node.type === 'Ionicons' && node.props.name === 'git-network-outline'));
  const inputs = nodos(tree).filter((node) => node.type === 'TextInput');
  assert.equal(inputs.length, 2);
  assert.equal(inputs[0].props.value, '01');
  assert.equal(inputs[0].props.keyboardType, 'number-pad');
  assert.equal(inputs[0].props.maxLength, 20);
  assert.equal(inputs[1].props.maxLength, 150);
  inputs[0].props.onChangeText('0a1');
  inputs[1].props.onChangeText('Router principal');
  assert.deepEqual(onChangeNumero.mock.calls[0].arguments, ['01']);
  assert.deepEqual(onChangeNombre.mock.calls[0].arguments, ['Router principal']);
});

test('en vista de solo lectura no permite editar numero ni nombre', () => {
  const inputs = nodos(formulario(false).tree).filter((node) => node.type === 'TextInput');
  assert.ok(inputs.every((node) => node.props.editable === false));
  assert.equal(inputs[0].props.value, '01');
  assert.equal(inputs[1].props.value, 'Switch');
});

for (const type of ['create_permiso', 'update_permiso']) {
  test(`la cola offline conserva numero y nombre al sincronizar ${type}`, async () => {
    const storage = new Map();
    const guardar = mock.fn(async () => ({}));
    const cola = cargar('lib/offline-queue.ts', {
      'expo-secure-store': {
        getItemAsync: async (key) => storage.get(key), setItemAsync: async (key, value) => storage.set(key, value),
        deleteItemAsync: async (key) => storage.delete(key),
      },
      '@/lib/api': { createPermisoTrabajo: guardar, updatePermisoTrabajo: guardar },
    });
    await cola.enqueueOfflineOp(type, { id: 7, data });
    assert.deepEqual((await cola.listPendingOfflineOps())[0].payload.data, data);
    assert.deepEqual(await cola.syncOfflineQueue(), { synced: 1, pending: 0 });
    assert.deepEqual(guardar.mock.calls[0].arguments, type === 'create_permiso' ? [data] : [7, data]);
  });
}

test('el formulario ubica la seccion despues de Mediciones y antes de Sellos', () => {
  const source = fs.readFileSync(path.join(root, 'app/(tabs)/informes.tsx'), 'utf8');
  const inicio = source.indexOf('>Mediciones</Text>');
  const campo = source.indexOf('<BocaConexion', inicio);
  const sellos = source.indexOf('>Sellos</Text>', inicio);
  assert.ok(inicio > 0 && campo > inicio && sellos > campo);
  assert.match(source.slice(campo - 60, campo), /permisoContexto !== 'retiro'/);
  assert.match(source.slice(campo, sellos), /editable=\{permisoEditable\}/);
});

test('el borrador, la edicion y la vista offline incluyen ambos datos', () => {
  const source = fs.readFileSync(path.join(root, 'app/(tabs)/informes.tsx'), 'utf8');
  for (const parte of ['Numero', 'Nombre']) {
    const field = parte.toLowerCase();
    assert.ok(source.includes(`setPermBocaConexion${parte}(String(draft.permiso?.permBocaConexion${parte} || ''))`));
    assert.ok(source.includes(`setPermBocaConexion${parte}(String(permisoCentroSeleccionado.boca_conexion_${field} || ''))`));
    assert.ok(source.includes(`boca_conexion_${field}: payloadBase.boca_conexion_${field} || ''`));
    assert.ok(source.includes(`setPermBocaConexion${parte}('')`));
  }
  assert.match(source, /datosBocaConexion\(permBocaConexionNumero, permBocaConexionNombre\)/);
  assert.match(source, /validarBocaConexion\(permBocaConexionNumero, permBocaConexionNombre\)/);
  const ast = ts.createSourceFile('informes.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  assert.equal(ast.parseDiagnostics.length, 0);
  let borrador = false;
  const visitar = (node) => {
    if (ts.isPropertyAssignment(node) && node.name.getText(ast) === 'permiso' && ts.isObjectLiteralExpression(node.initializer)) {
      const nombres = node.initializer.properties.map((prop) => prop.name?.getText(ast));
      if (nombres.includes('permBocaConexionNumero') && nombres.includes('permBocaConexionNombre')) borrador = true;
    }
    ts.forEachChild(node, visitar);
  };
  visitar(ast);
  assert.ok(borrador);
});
