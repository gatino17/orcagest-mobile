const { test, mock } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
function cargar(file, mocks = {}) {
  const filename = path.join(root, file);
  const result = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.React, esModuleInterop: true } });
  assert.equal(result.diagnostics.filter((d) => d.category === ts.DiagnosticCategory.Error).length, 0);
  const loaded = new Module(filename, module);
  loaded.require = (name) => mocks[name] || require(name);
  loaded._compile(result.outputText, filename);
  return loaded.exports;
}
const logica = cargar('lib/retiro-centro.ts');
const registro = (fecha, puntos_gps, centro_id = 21) => ({ centro_id, fecha_ingreso: fecha, puntos_gps });
test('usa el GPS mas reciente del mismo centro aunque los registros esten desordenados', () => {
  const instalacion = registro('2026-06-16', '-41.1,-72.1');
  const mantencion = registro('2026-12-18', '-41.2,-72.2 | -41.3,-72.3');
  const otro = registro('2026-12-20', '-40,-70', 22);
  assert.deepEqual(logica.seleccionarGpsRetiro(21, [instalacion], [otro, mantencion]), {
    puntos: [{ lat: '-41.2', lng: '-72.2' }, { lat: '-41.3', lng: '-72.3' }], origen: 'Mantencion', fecha: '2026-12-18' });
  assert.equal(logica.seleccionarGpsRetiro(21, [registro('2026-12-19', '-42,-73')], [mantencion]).origen, 'Instalacion');
});
test('sin GPS en mantencion conserva el ultimo de instalacion y nunca inventa coordenadas', () => {
  assert.equal(logica.seleccionarGpsRetiro(21, [registro('2026-06-16', ' -41 , -72 ')], [registro('2026-12-18', '')]).origen, 'Instalacion');
  assert.deepEqual(logica.seleccionarGpsRetiro(21, [registro('2026-12-18', '-41,')], []), { puntos: [], origen: '', fecha: '' });
});
test('fecha de salida pendiente se resalta solo en retiro y no obliga a completarla', () => {
  assert.equal(logica.fechaSalidaRetiroPendiente('retiro', ''), true);
  assert.equal(logica.fechaSalidaRetiroPendiente('retiro', '2026-12-21'), false);
  assert.equal(logica.fechaSalidaRetiroPendiente('mantencion', ''), false);
  assert.equal(logica.fechaSalidaRetiroPendiente('instalacion', ''), false);
});
test('no encola una fecha de salida anterior al ingreso ni hace obligatoria la fecha', () => {
  assert.match(logica.validarFechaSalidaRetiro('retiro', '2026-12-21', '2026-12-20'), /anterior/);
  assert.equal(logica.validarFechaSalidaRetiro('retiro', '2026-12-21', '2026-12-21'), '');
  assert.equal(logica.validarFechaSalidaRetiro('retiro', '2026-12-21', ''), '');
  assert.equal(logica.validarFechaSalidaRetiro('mantencion', '2026-12-21', '2026-12-20'), '');
});
const reactMock = { createElement: (type, props, ...children) => ({ type, props: { ...props, children } }) };
const components = cargar('components/informacion-retiro-centro.tsx', {
  react: reactMock, 'react-native': { View: 'View', Text: 'Text', StyleSheet: { create: (v) => v } },
  '@expo/vector-icons': { Ionicons: 'Ionicons' },
});
function nodos(tree) { return !tree || typeof tree !== 'object' ? [] : [tree, ...(tree.props?.children || []).flat(Infinity).flatMap(nodos)]; }
test('GPS, base tierra y radares se presentan como texto sin controles de edicion', () => {
  const datos = components.DatosOperativosRetiro({ baseTierra: 'si', radares: '0' });
  const gps = components.GpsRetiroCentro({ gps: logica.seleccionarGpsRetiro(21, [registro('2026-06-16', '-41,-72')], []), cargando: false, aviso: '' });
  for (const tree of [datos, gps]) assert.ok(nodos(tree).every((n) => !['TextInput', 'Pressable'].includes(n.type)));
  assert.match(JSON.stringify(datos), /"0"/);
  assert.match(JSON.stringify(gps), /Solo consulta/);
  assert.match(JSON.stringify(gps), /-41/);
});
test('GPS vacio y errores se distinguen de una carga en curso', () => {
  const props = { gps: { puntos: [], origen: '', fecha: '' }, cargando: false, aviso: '' };
  assert.match(JSON.stringify(components.GpsRetiroCentro(props)), /Sin GPS registrado/);
  assert.match(JSON.stringify(components.GpsRetiroCentro({ ...props, cargando: true })), /Consultando GPS/);
  assert.match(JSON.stringify(components.GpsRetiroCentro({ ...props, aviso: 'Sin conexion' })), /Sin conexion/);
});
function hookFixture({ cache = null, instalaciones = [], mantenciones = [], fallo = false } = {}) {
  let effect, cleanup;
  const estados = [], guardar = mock.fn(async () => {});
  const api = {
    fetchPermisosTrabajo: mock.fn(async () => { if (fallo) throw Error('Sin conexion'); return instalaciones; }),
    fetchMantencionesTerreno: mock.fn(async () => mantenciones),
  };
  const hook = cargar('hooks/use-retiro-gps.ts', {
    react: { useEffect: (fn) => { effect = fn; }, useState: (inicial) => [inicial, (v) => estados.push(v)] },
    '@/lib/api': api, '@/lib/cache-store': { readCachedValue: async () => ({ value: cache }), writeCachedValue: guardar },
    '@/lib/retiro-centro': logica,
  }).default;
  return { api, estados, guardar, abrir: (centro = 21, activo = true) => { const valor = hook(centro, activo, 8); cleanup = effect(); return valor; },
    cerrar: () => cleanup?.() };
}
const esperar = () => new Promise((resolve) => setImmediate(resolve));
test('consulta por centro sin filtros de fecha ni tecnico y almacena solo el GPS', async () => {
  const f = hookFixture({ instalaciones: [registro('2025-06-16', '-41,-72')] });
  f.abrir(); await esperar();
  assert.deepEqual(f.api.fetchPermisosTrabajo.mock.calls[0].arguments, [{ centro_id: 21 }]);
  assert.deepEqual(f.api.fetchMantencionesTerreno.mock.calls[0].arguments, [{ centro_id: 21 }]);
  assert.equal(f.estados.at(-1).gps.origen, 'Instalacion');
  assert.equal(f.guardar.mock.calls[0].arguments[0], 'retiro_gps_v1_8_21');
  assert.equal(f.estados.at(-1).cargando, false);
});
test('si falla internet muestra la cache con aviso y sin cache no afirma que falte GPS', async () => {
  const cache = { puntos: [{ lat: '-41', lng: '-72' }], origen: 'Instalacion', fecha: '2025-06-16' };
  const f = hookFixture({ fallo: true, cache });
  f.abrir(); await esperar();
  assert.deepEqual(f.estados.at(-1).gps, cache);
  assert.match(f.estados.at(-1).aviso, /no se pudo actualizar/);
  const vacio = hookFixture({ fallo: true });
  vacio.abrir(); await esperar();
  assert.match(vacio.estados.at(-1).aviso, /No se pudo consultar/);
});
test('no consulta con el formulario cerrado y descarta respuestas al cambiar de centro', async () => {
  const cerrado = hookFixture(); cerrado.abrir(21, false); await esperar();
  assert.equal(cerrado.api.fetchPermisosTrabajo.mock.calls.length, 0);
  const f = hookFixture(); f.abrir(); f.cerrar(); await esperar();
  assert.equal(f.api.fetchPermisosTrabajo.mock.calls.length, 0);
  assert.equal(f.estados.at(-1).cargando, true);
});
const source = fs.readFileSync(path.join(root, 'app/(tabs)/informes.tsx'), 'utf8');
const ast = ts.createSourceFile('informes.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
function visitar(node, fn) { fn(node); ts.forEachChild(node, (child) => visitar(child, fn)); }
test('oculta sellos, mediciones y controles GPS solo en retiro', () => {
  assert.equal(ast.parseDiagnostics.length, 0);
  for (const titulo of ['GPS', 'Sellos', 'Mediciones', 'Datos operativos']) {
    let protegido = false;
    visitar(ast, (n) => {
      if (ts.isJsxText(n) && n.text.trim() === titulo) {
        for (let padre = n.parent; padre; padre = padre.parent) {
          if (ts.isJsxExpression(padre) && /permisoContexto (?:!== 'retiro' &&|=== 'retiro' \? null :)/.test(padre.getText(ast))) protegido = true;
        }
      }
    });
    assert.ok(protegido, titulo);
  }
  assert.ok(source.indexOf('<GpsRetiroCentro') > source.indexOf('>Correo centro</Text>'));
  assert.match(source, /permisoContexto !== 'retiro' && hasPartialGps/);
  assert.match(source, /permisoContexto !== 'retiro' && hasPartialSello/);
});
test('conserva fecha de salida en los cinco payloads y la restaura al editar', () => {
  let conteo = 0;
  visitar(ast, (n) => {
    if (ts.isObjectLiteralExpression(n) && n.properties.some((p) => p.name?.getText(ast) === 'fecha_retiro' && p.initializer?.getText(ast) === 'permFecha')) {
      assert.ok(n.properties.some((p) => p.name?.getText(ast) === 'fecha_salida'));
      conteo++;
    }
  });
  assert.equal(conteo, 5);
  assert.match(source, /setPermFechaSalida\(editingRetiro \? toInputDate\(selectedRetiro\?\.fecha_salida\)/);
});
for (const tipo of ['create_retiro', 'update_retiro']) {
  test(`sincroniza la fecha de salida en ${tipo}`, async () => {
    const storage = new Map(), guardar = mock.fn(async () => ({}));
    const cola = cargar('lib/offline-queue.ts', {
      'expo-secure-store': { getItemAsync: async (k) => storage.get(k), setItemAsync: async (k, v) => storage.set(k, v), deleteItemAsync: async (k) => storage.delete(k) },
      '@/lib/api': { createRetiroTerreno: guardar, updateRetiroTerreno: guardar },
    });
    const data = { centro_id: 21, fecha_retiro: '2026-12-18', fecha_salida: '2026-12-21' };
    await cola.enqueueOfflineOp(tipo, { id: 7, data });
    assert.deepEqual(await cola.syncOfflineQueue(), { synced: 1, pending: 0 });
    assert.deepEqual(guardar.mock.calls[0].arguments, tipo === 'create_retiro' ? [data] : [7, data]);
  });
}
