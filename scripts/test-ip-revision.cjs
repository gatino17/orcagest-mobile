const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
global.__DEV__ = false;

function cargarApi(alerta = () => {}, handlers = {}) {
  const filename = path.resolve(__dirname, '../lib/api.ts');
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText;
  const loaded = new Module(filename, module);
  loaded.require = (name) => ({
    axios: { create: () => ({ ...handlers, interceptors: { request: { use() {} } } }) },
    'react-native': { Platform: { OS: 'android' }, Alert: { alert: alerta } },
    'expo-secure-store': {},
  })[name] || require(name);
  loaded._compile(source, filename);
  return loaded.exports;
}
const conflicto = () => ({ response: { status: 409, data: {
  tipo: 'ip_revision_conflicto', ip_actual: '10.0.0.1', ip_configurada: '10.0.0.2',
} } });

test('aceptar confirma la IP exacta recibida del backend sin modificar el payload original', async () => {
  const llamadas = [];
  const api = cargarApi((titulo, mensaje, botones) => {
    assert.equal(titulo, 'Confirmar cambio de IP');
    assert.match(mensaje, /10.0.0.1.*10.0.0.2/s);
    botones[1].onPress();
  });
  const payload = { numero_serie: 'S1', armado_id: 27 };
  const resultado = await api.guardarConConfirmacionIp(async (data) => {
    llamadas.push(data);
    if (llamadas.length === 1) throw conflicto();
    return 'guardado';
  }, payload);
  assert.equal(resultado, 'guardado');
  assert.deepEqual(llamadas[1], { ...payload, confirmar_cambio_ip: true, confirmar_ip_revision: '10.0.0.2' });
  assert.equal(payload.confirmar_cambio_ip, undefined);
});

test('cancelar o cerrar no reintenta ni cambia la IP', async () => {
  for (const cerrar of [false, true]) {
    let llamadas = 0;
    const error = conflicto();
    const api = cargarApi((titulo, mensaje, botones, opciones) => cerrar ? opciones.onDismiss() : botones[0].onPress());
    await assert.rejects(api.guardarConConfirmacionIp(async () => { llamadas++; throw error; }, {}), (value) => value === error);
    assert.equal(llamadas, 1);
  }
});

test('una IP repetida en el centro no ofrece forzar su registro', async () => {
  const error = { response: { status: 409, data: { tipo: 'ip_duplicada_centro' } } };
  const api = cargarApi(() => assert.fail('No debe pedir confirmacion'));
  await assert.rejects(api.guardarConConfirmacionIp(async () => { throw error; }, {}), (value) => value === error);
});

test('prevalidacion envia el trabajo exacto ademas del centro', async () => {
  let llamada;
  const api = cargarApi(undefined, { get: async (...args) => { llamada = args; return { data: { duplicado: false, ip_configurada: '10.0.0.2' } }; } });
  const data = await api.validarSerieEquipo('S1', { centro_id: 2, armado_id: 27, exclude_equipo_id: 3 });
  assert.equal(data.ip_configurada, '10.0.0.2');
  assert.deepEqual(llamada[1].params, { numero_serie: 'S1', centro_id: 2, armado_id: 27, exclude_equipo_id: 3 });
});

test('conflictos simultaneos esperan su turno sin superponer alertas', async () => {
  const botones = [];
  const api = cargarApi((titulo, mensaje, opciones) => botones.push(opciones));
  const guardar = () => { let intento = 0; return api.guardarConConfirmacionIp(async () => { if (!intento++) throw conflicto(); return true; }, {}); };
  const primero = guardar(), segundo = guardar();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(botones.length, 1);
  botones[0][1].onPress();
  await primero;
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(botones.length, 2);
  botones[1][1].onPress();
  assert.equal(await segundo, true);
});
