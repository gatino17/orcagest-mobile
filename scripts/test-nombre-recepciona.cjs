const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
const filename = path.join(root, 'lib/nombre-recepciona.ts');
const compiled = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
});
const loaded = new Module(filename, module);
loaded._compile(compiled.outputText, filename);
const { filtrarNombreRecepciona, validarNombreRecepciona } = loaded.exports;

for (const nombre of ['', 'Ana Maria', 'Jos\u00e9 Mu\u00f1oz', 'Mar\u00eda Jos\u00e9', 'Jose\u0301 Mun\u0303oz']) {
  test(`conserva letras, tildes y espacios: ${nombre}`, () => {
    assert.equal(filtrarNombreRecepciona(nombre), nombre.normalize('NFC'));
    assert.equal(validarNombreRecepciona(nombre), '');
  });
}

for (const [entrada, esperado] of [['Ana123 Perez4', 'Ana Perez'], ['123456', ''], ['Ana@Perez!', 'AnaPerez'], ['Ana\nPerez', 'AnaPerez'], ['Ana\u0661\u0662 Perez', 'Ana Perez']]) {
  test(`filtra al escribir o pegar y rechaza valores invalidos restaurados: ${entrada}`, () => {
    assert.equal(filtrarNombreRecepciona(entrada), esperado);
    assert.notEqual(validarNombreRecepciona(entrada), '');
  });
}

test('ambos campos filtran el nombre y validan antes de guardar, sin modificar el RUT', () => {
  const source = fs.readFileSync(path.join(root, 'app/(tabs)/informes.tsx'), 'utf8');
  assert.match(source, /onChangeText=\{\(texto\) => setRecepcionaNombre\(filtrarNombreRecepciona\(texto\)\)\}/);
  assert.match(source, /onChangeText=\{\(texto\) => setPermRecepciona\(filtrarNombreRecepciona\(texto\)\)\}/);
  assert.match(source, /validarNombreRecepciona\(recepcionaNombre\)/);
  assert.match(source, /validarNombreRecepciona\(permRecepciona\)/);
  assert.match(source, /onChangeText=\{setPermRecepcionaRut\}/);
  assert.ok(source.includes('Solo letras y espacios.'));
  const ast = ts.createSourceFile('informes.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  assert.equal(ast.parseDiagnostics.length, 0);
  let validacionCompartida = false;
  const visitar = (node) => {
    if (ts.isCallExpression(node) && node.expression.getText(ast) === 'validarNombreRecepciona' && node.arguments[0]?.getText(ast) === 'permRecepciona') {
      let parent = node.parent;
      let restringido = false;
      while (parent && !ts.isArrowFunction(parent)) {
        if (ts.isIfStatement(parent) && parent.expression.getText(ast).includes('permisoContexto')) restringido = true;
        parent = parent.parent;
      }
      validacionCompartida = !restringido;
    }
    ts.forEachChild(node, visitar);
  };
  visitar(ast);
  assert.ok(validacionCompartida, 'Recepciona debe validar tambien mantencion, no solo instalacion');
});
